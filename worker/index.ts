import { DurableObject } from "cloudflare:workers";
import type { Color } from "chess.js";
import {
  parseCommand,
  Table,
  type State,
  type Snapshot,
} from "../src/core/table";

interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ROOM_CREATION: RateLimit;
}
interface Seats {
  w: string;
  b?: string;
  invite?: string;
  expires: number;
}
type Connection = { seat: Color; window: number; count: number };
const lifetime = 7 * 24 * 3600 * 1000;
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function error(status: number) {
  return new Response(null, { status });
}
function seatCookie(url: URL, id: string, key: string) {
  return (
    "seat=" +
    key +
    "; HttpOnly; SameSite=Strict; Path=/api/rooms/" +
    id +
    "; Max-Age=" +
    lifetime / 1000 +
    (url.protocol === "https:" ? "; Secure" : "")
  );
}

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    if (req.headers.get("Origin") !== url.origin) return error(403);
    const parts = url.pathname.split("/");
    const create = url.pathname === "/api/rooms" && req.method === "POST";
    if (create) {
      const { success } = await env.ROOM_CREATION.limit({
        key: req.headers.get("CF-Connecting-IP") ?? "local",
      });
      if (!success) return error(429);
    }
    const id = create ? crypto.randomUUID() : parts[3];
    if (
      !create &&
      (parts.length !== 5 ||
        parts[1] !== "api" ||
        parts[2] !== "rooms" ||
        !uuid.test(id))
    )
      return error(404);
    if (!create && parts[4] === "join" && req.method === "POST") {
      if (!uuid.test(req.headers.get("X-Invite") ?? "")) return error(400);
    } else if (
      !create &&
      (parts[4] !== "live" ||
        req.method !== "GET" ||
        req.headers.get("Upgrade") !== "websocket")
    )
      return error(404);
    const room = env.ROOMS.get(env.ROOMS.idFromName(id));
    url.pathname = "/api/rooms/" + id + "/" + (create ? "create" : parts[4]);
    return room.fetch(url.toString(), {
      method: req.method,
      headers: req.headers,
    });
  },
} satisfies ExportedHandler<Env>;

export class Room extends DurableObject<Env> {
  private table?: Table;
  private get kv() {
    return this.ctx.storage.kv;
  }
  private state() {
    return (this.table ??= new Table(this.kv.get<State>("match")));
  }
  async fetch(req: Request) {
    const url = new URL(req.url);
    const [, , , id, action] = url.pathname.split("/");
    const seats = this.kv.get<Seats>("seats");
    const key = req.headers
      .get("Cookie")
      ?.split(/; */)
      .find((s) => s.startsWith("seat="))
      ?.slice(5);
    const seat =
      key && seats
        ? key === seats.w
          ? "w"
          : key === seats.b
            ? "b"
            : undefined
        : undefined;
    if (action === "create" && !seats) {
      const host = {
        w: crypto.randomUUID(),
        invite: crypto.randomUUID(),
        expires: Date.now() + lifetime,
      };
      this.kv.put("seats", host);
      await this.ctx.storage.setAlarm(host.expires);
      return Response.json(
        { id },
        {
          headers: {
            "Set-Cookie": seatCookie(url, id, host.w),
            "Cache-Control": "no-store",
          },
        },
      );
    }
    if (!seats || Date.now() >= seats.expires) return error(410);
    if (action === "join") {
      if (seat) return new Response(null, { status: 204 });
      if (!seats.invite || seats.invite !== req.headers.get("X-Invite"))
        return error(409);
      seats.b = crypto.randomUUID();
      delete seats.invite;
      this.kv.put("seats", seats);
      this.broadcast();
      return new Response(null, {
        status: 204,
        headers: { "Set-Cookie": seatCookie(url, id, seats.b) },
      });
    }
    if (!seat || action !== "live") return error(403);
    const pair = new WebSocketPair();
    const client = pair[0],
      server = pair[1];
    const others = this.ctx.getWebSockets(seat);
    if (others.length >= 4) others[0].close(1000, "Too many tabs");
    this.ctx.acceptWebSocket(server, [seat]);
    server.serializeAttachment({ seat, window: Date.now(), count: 0 });
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }
  private snapshot(ws: WebSocket, error?: string) {
    const seats = this.kv.get<Seats>("seats");
    if (!seats || Date.now() >= seats.expires) {
      ws.close(4001, "Expired");
      return;
    }
    const { seat } = ws.deserializeAttachment() as Connection;
    const opponent = seat === "w" ? "b" : "w";
    const state: Snapshot = {
      ...this.state().save(),
      seat: this.state().color(seat),
      joined: !!seats.b,
      connected: this.ctx
        .getWebSockets(opponent)
        .some((peer) => peer.readyState === 1),
      invite: seat === "w" ? seats.invite : undefined,
      error,
    };
    if (ws.readyState === 1) ws.send(JSON.stringify(state));
  }
  private broadcast() {
    for (const peer of this.ctx.getWebSockets()) this.snapshot(peer);
  }
  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const conn = ws.deserializeAttachment() as Connection;
    if (Date.now() - conn.window >= 10000) {
      conn.count = 0;
      conn.window = Date.now();
    }
    if (++conn.count > 40 || typeof raw !== "string" || raw.length > 1024) {
      ws.close(1008, "Invalid traffic");
      return;
    }
    ws.serializeAttachment(conn);
    const seats = this.kv.get<Seats>("seats");
    if (!seats || Date.now() >= seats.expires) {
      ws.close(4001, "Expired");
      return;
    }
    if (!seats.b) {
      this.snapshot(ws, "Waiting for opponent");
      return;
    }
    try {
      const command = parseCommand(raw);
      const key = "ack:" + command.id;
      const canonical = JSON.stringify([conn.seat, command]);
      const previous = this.kv.get<string>(key);
      if (previous) {
        this.snapshot(
          ws,
          previous === canonical ? undefined : "Command ID conflict",
        );
        return;
      }
      const table = this.state();
      table.apply(conn.seat, command);
      this.ctx.storage.transactionSync(() => {
        this.kv.put("match", table.save());
        this.kv.put(key, canonical);
      });
    } catch {
      this.table = undefined;
      this.snapshot(ws, "Order rejected. The board has been refreshed.");
      return;
    }
    this.broadcast();
  }
  webSocketClose(ws: WebSocket) {
    ws.close(1000, "Disconnected");
    this.broadcast();
  }
  webSocketError(ws: WebSocket) {
    ws.close(1011, "Connection error");
    this.broadcast();
  }
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) ws.close(4001, "Expired");
    await this.ctx.storage.deleteAll();
    this.table = undefined;
  }
}

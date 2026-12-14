import { Match } from "../core/match";
import type { Action, Snapshot } from "../core/table";

export const roomId = new URL(location.href).searchParams.get("room");
const api = "/api/rooms";
export async function createRoom() {
  const response = await fetch(api, { method: "POST" });
  if (!response.ok)
    throw Error(
      "Could not create an online match. Try again on the hosted site.",
    );
  const { id } = await response.json();
  location.assign("/?room=" + id);
}

export class RemoteSession {
  game = new Match();
  state?: Snapshot;
  online = false;
  notice = "Connecting…";
  #pending = false;
  #retries = 0;
  #ws?: WebSocket;
  #reconnect?: number;
  #api: string;
  constructor(
    readonly id: string,
    private update: (changed: boolean, animate: boolean) => void,
  ) {
    this.#api = api + "/" + id;
  }
  get seat() {
    return this.state?.seat;
  }
  get canSend() {
    return this.online && !!this.state?.joined && !this.#pending;
  }
  get invitation() {
    if (!this.state?.invite) return "";
    return (
      location.origin + "/?room=" + this.id + "#invite=" + this.state.invite
    );
  }
  async start() {
    if (!/^[a-f0-9-]{36}$/.test(this.id)) {
      this.failed("Invalid room address.");
      return;
    }
    const invite = new URLSearchParams(location.hash.slice(1)).get("invite");
    if (invite) {
      try {
        const result = await fetch(this.#api + "/join", {
          method: "POST",
          headers: { "X-Invite": invite },
        });
        if (!result.ok) {
          this.failed("Invitation expired or already used.");
          return;
        }
        history.replaceState(null, "", location.pathname + location.search);
      } catch {
        this.failed("Unable to join. Reload to retry.");
        return;
      }
    }
    this.connect();
    window.addEventListener("online", () => {
      if (this.#ws?.readyState === WebSocket.CLOSED) this.connect();
    });
    window.addEventListener("pagehide", () => this.#ws?.close());
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) this.connect();
    });
  }
  private failed(message: string) {
    this.online = false;
    this.notice = message;
    this.update(false, false);
  }
  private connect() {
    clearTimeout(this.#reconnect);
    const url = new URL(this.#api + "/live", location.origin);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = (this.#ws = new WebSocket(url));
    ws.onmessage = (event) => {
      if (ws !== this.#ws) return;
      const next: Snapshot = JSON.parse(event.data);
      const previous = this.state;
      const changed = !previous || previous.version !== next.version;
      const animate =
        changed &&
        !!previous &&
        (previous.round ?? 1) === (next.round ?? 1) &&
        this.game.tryAppend(next.record);
      if (changed && !animate) this.game = Match.restore(next.record);
      if (changed || next.error || !this.online) this.#pending = false;
      this.online = true;
      this.#retries = 0;
      this.state = next;
      this.notice = next.error ?? "";
      this.update(changed, animate);
    };
    ws.onclose = (event) => {
      if (ws !== this.#ws) return;
      if (event.code === 4001) {
        this.failed("This match expired.");
        return;
      }
      if (!this.state && this.#retries >= 3) {
        this.failed(
          "Room unavailable. Open your invitation in the original browser.",
        );
        return;
      }
      this.failed("Connection lost. Reconnecting…");
      this.#reconnect = window.setTimeout(
        () => this.connect(),
        Math.min(10000, 600 * 2 ** this.#retries++),
      );
    };
  }
  send(action: Action) {
    if (!this.canSend || this.#ws?.readyState !== WebSocket.OPEN)
      throw Error("Waiting for the room.");
    if (
      (action.kind === "move" || action.kind === "claim") &&
      this.game.turn !== this.seat
    )
      throw Error("Wait for your turn.");
    this.#pending = true;
    this.#ws.send(
      JSON.stringify({
        version: this.state!.version,
        id: crypto.randomUUID(),
        action,
      }),
    );
  }
}

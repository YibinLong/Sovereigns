import type { Color, Square } from "chess.js";
import { Match, type MoveIntent, type RecordV1 } from "./match";

export type Action =
  | { kind: "move"; move: MoveIntent }
  | { kind: "resign" | "offer" | "accept" | "decline" }
  | { kind: "rematch" | "withdraw" | "playAgain" | "declineRematch" }
  | { kind: "claim"; intended?: MoveIntent };
export type Command = { id: string; version: number; action: Action };
export type State = {
  version: number;
  record: RecordV1;
  offer?: Color;
  rematch?: Color;
  round?: number;
};
export type Snapshot = State & {
  seat: Color;
  joined: boolean;
  connected: boolean;
  invite?: string;
  error?: string;
};

function move(raw: unknown, id: string): MoveIntent {
  const m = raw as MoveIntent;
  const square = (s: Square) => typeof s === "string" && /^[a-h][1-8]$/.test(s);
  if (
    !m ||
    !square(m.from) ||
    !square(m.to) ||
    !Number.isSafeInteger(m.expectedPly) ||
    (m.promotion !== undefined && !["q", "r", "b", "n"].includes(m.promotion))
  )
    throw Error("Invalid move");
  return {
    id,
    from: m.from,
    to: m.to,
    expectedPly: m.expectedPly,
    promotion: m.promotion,
  };
}
export function parseCommand(text: string): Command {
  if (text.length > 1024) throw Error("Message too large");
  const { version, id, action } = JSON.parse(text);
  if (
    typeof id !== "string" ||
    !/^[a-zA-Z0-9-]{1,64}$/.test(id) ||
    !Number.isSafeInteger(version) ||
    version < 0
  )
    throw Error("Invalid command");
  const kind = action?.kind;
  switch (kind) {
    case "move":
      return { id, version, action: { kind, move: move(action.move, id) } };
    case "claim":
      return {
        id,
        version,
        action: {
          kind,
          intended:
            action.intended === undefined
              ? undefined
              : move(action.intended, id),
        },
      };
    case "resign":
    case "offer":
    case "accept":
    case "decline":
    case "rematch":
    case "withdraw":
    case "playAgain":
    case "declineRematch":
      return { id, version, action: { kind } };
    default:
      throw Error("Unknown action");
  }
}

// Each seat is derived from an authenticated connection, never from the payload.
export class Table {
  game: Match;
  version: number;
  offer?: Color;
  rematch?: Color;
  round: number;
  constructor(state?: State) {
    this.game = state ? Match.restore(state.record) : new Match();
    this.version = state?.version ?? 0;
    this.offer = state?.offer;
    this.rematch = state?.rematch;
    this.round = state?.round ?? 1;
  }
  // Connections keep their original room identity across side changes.
  color(identity: Color): Color {
    return this.round % 2 ? identity : identity === "w" ? "b" : "w";
  }
  save(): State {
    return {
      version: this.version,
      record: this.game.save(),
      offer: this.offer,
      rematch: this.rematch,
      round: this.round,
    };
  }
  apply(identity: Color, { version, action }: Command) {
    if (version !== this.version) throw Error("Position changed");
    const seat = this.color(identity);
    if (this.game.result) {
      switch (action.kind) {
        case "rematch":
          if (this.rematch) throw Error("Rematch pending");
          this.rematch = seat;
          break;
        case "withdraw":
          if (this.rematch !== seat) throw Error("No outgoing rematch");
          this.rematch = undefined;
          break;
        case "playAgain":
        case "declineRematch":
          if (!this.rematch || this.rematch === seat)
            throw Error("No opponent rematch");
          if (action.kind === "playAgain") {
            this.round++;
            this.game = new Match();
          }
          this.rematch = undefined;
          break;
        default:
          throw Error("Match complete");
      }
      this.version++;
      return;
    }
    const mine = this.game.turn === seat;
    switch (action.kind) {
      case "move":
        if (!mine) throw Error("Wait for your turn");
        this.game.play(action.move);
        if (this.offer !== seat || this.game.result) this.offer = undefined;
        break;
      case "resign":
        this.game.declare({ kind: "resign", by: seat });
        this.offer = undefined;
        break;
      case "claim":
        if (!mine) throw Error("Wait for your turn");
        this.game.declare(action);
        this.offer = undefined;
        break;
      case "offer":
        if (this.offer) throw Error("Offer pending");
        this.offer = seat;
        break;
      case "accept":
      case "decline":
        if (!this.offer || this.offer === seat)
          throw Error("No opponent offer");
        if (action.kind === "accept") this.game.declare({ kind: "agreement" });
        this.offer = undefined;
        break;
      default:
        throw Error("Match still in progress");
    }
    this.version++;
  }
}

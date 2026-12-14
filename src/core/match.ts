import {
  Chess,
  DEFAULT_POSITION,
  type Square,
  type Piece,
  type Color,
} from "chess.js";

export type MoveIntent = Readonly<{
  id: string;
  expectedPly: number;
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
}>;
export type Declaration =
  | { kind: "resign"; by: Color }
  | { kind: "agreement" }
  | { kind: "claim"; intended?: MoveIntent };

type Resignation =
  { reason: "resignation"; winner: Color } | { reason: "no-mating-material" };
export type Result =
  | Resignation
  | { reason: "agreement" | "threefold" | "50-move" }
  | { reason: "checkmate"; winner: Color }
  | { reason: "stalemate" | "insufficient-material" | "fivefold" | "75-move" };

export type Accepted = Readonly<{
  move: MoveIntent;
  role: Piece["type"];
  ply: number;
  san: string;
  fenAfter: string;
  capture?: Readonly<{ square: Square; piece: Readonly<Piece> }>;
  rookMove?: Readonly<{ from: Square; to: Square }>;
  check: boolean;
  result?: Readonly<Result>;
}>;

export type RecordV1 = {
  version: 1;
  initialFen: string;
  moves: MoveIntent[];
  declaration?: Declaration;
};

export class Match {
  readonly #board: Chess;
  readonly #events = new Map<string, Accepted>();
  readonly #positions = new Map<string, number>();
  readonly #initialFen: string;
  #ending?: { declaration: Declaration; result: Result };

  constructor(initialFen = DEFAULT_POSITION) {
    this.#board = new Chess(initialFen);
    this.#initialFen = this.#board.fen();
    this.#countPosition();
  }

  // FEN's first four fields include side, castling rights and legal en passant.
  #key() {
    return this.#board.fen().split(" ").slice(0, 4).join(" ");
  }
  #countPosition() {
    const key = this.#key();
    this.#positions.set(key, (this.#positions.get(key) ?? 0) + 1);
  }
  get ply() {
    return this.#events.size;
  }
  get fen() {
    return this.#board.fen();
  }
  get turn() {
    return this.#board.turn();
  }
  get check() {
    return this.#board.inCheck();
  }
  king(color: Color) {
    return this.#board.findPiece({ type: "k", color })[0];
  }
  get checkingSquares(): Square[] {
    if (!this.check) return [];
    return this.#board.attackers(
      this.king(this.turn),
      this.turn === "w" ? "b" : "w",
    );
  }
  get repetitions() {
    return this.#positions.get(this.#key()) ?? 0;
  }
  get halfMoves() {
    return Number(this.fen.split(" ")[4]);
  }
  get result(): Result | undefined {
    if (this.#ending) return this.#ending.result;
    if (this.#board.isCheckmate())
      return { reason: "checkmate", winner: this.turn === "w" ? "b" : "w" };
    if (this.#board.isStalemate()) return { reason: "stalemate" };
    if (this.#board.isInsufficientMaterial())
      return { reason: "insufficient-material" };
    if (this.repetitions >= 5) return { reason: "fivefold" };
    if (this.halfMoves >= 150) return { reason: "75-move" };
  }
  get canClaimDraw() {
    return !this.result && (this.repetitions >= 3 || this.halfMoves >= 100);
  }
  get canAnnounceDraw() {
    if (
      this.result ||
      !(
        this.halfMoves >= 99 ||
        [...this.#positions.values()].some((count) => count >= 2)
      )
    )
      return false;
    return this.#board.moves({ verbose: true }).some((m) => {
      const parts = m.after.split(" ");
      return (
        Number(parts[4]) >= 100 ||
        (this.#positions.get(parts.slice(0, 4).join(" ")) ?? 0) >= 2
      );
    });
  }
  // Resignation depends on whether the other side could ever give mate,
  // even with help. This material test does not search for locked positions.
  resignation(by: Color): Resignation {
    if (by !== "w" && by !== "b") throw new Error("Invalid side");
    const winner = by === "w" ? "b" : "w";
    const win = { reason: "resignation", winner } as const;
    const draw = { reason: "no-mating-material" } as const;
    const pieces = this.#board
      .board()
      .flat()
      .filter((p) => p !== null)
      .filter((p) => p.type !== "k");
    const army = pieces.filter((p) => p.color === winner);
    if (!army.length) return draw;
    // Defending pieces can make even a lone knight's check inescapable.
    // A queen alone cannot provide that help.
    if (army.length === 1 && army[0].type === "n")
      return pieces.some((p) => p.color === by && p.type !== "q") ? win : draw;
    if (army.every((p) => p.type === "b")) {
      // Include promoted bishops. With only one diagonal color, a pawn,
      // knight or opposite-color bishop can help close an escape square.
      const shade = this.#board.squareColor(army[0].square);
      const help = pieces.some(
        (p) =>
          p.type === "p" ||
          p.type === "n" ||
          (p.type === "b" && this.#board.squareColor(p.square) !== shade),
      );
      return help ? win : draw;
    }
    return win;
  }
  declare(action: Declaration) {
    if (this.result) throw new Error("Match finished");
    let result: Result;
    switch (action.kind) {
      case "resign":
        result = this.resignation(action.by);
        break;
      case "agreement":
        result = { reason: "agreement" };
        break;
      case "claim": {
        // An announced move is evidence for the claim, never a move on the live board.
        if (
          action.intended &&
          (action.intended.expectedPly !== this.ply ||
            this.#events.has(action.intended.id))
        )
          throw new Error("Stale claim");
        const position = action.intended ? Match.restore(this.save()) : this;
        if (action.intended) position.play(action.intended);
        if (position.repetitions >= 3) result = { reason: "threefold" };
        else if (position.halfMoves >= 100) result = { reason: "50-move" };
        else throw new Error("No draw available");
        break;
      }
      default:
        throw new Error("Invalid declaration");
    }
    this.#ending = {
      declaration: structuredClone(action),
      result: Object.freeze(result),
    };
  }
  piece(square: Square) {
    return this.#board.get(square);
  }
  legal(square: Square) {
    return this.result ? [] : this.#board.moves({ square, verbose: true });
  }
  get history() {
    return [...this.#events.values()];
  }

  play(intent: MoveIntent): Accepted {
    const { from, to, promotion, id, expectedPly } = intent;
    if (typeof id !== "string" || !id.trim() || id.length > 128)
      throw new Error("Invalid command ID");
    const previous = this.#events.get(id);
    if (previous) {
      const old = previous.move;
      if (
        old.from !== from ||
        old.to !== to ||
        old.promotion !== promotion ||
        old.expectedPly !== expectedPly
      )
        throw new Error("Command ID conflict");
      return previous;
    }
    if (expectedPly !== this.ply) throw new Error("Stale move");
    if (this.result) throw new Error("Match finished");
    const candidate = this.#board
      .moves({ square: from, verbose: true })
      .find((m) => m.from === from && m.to === to && m.promotion === promotion);
    if (!candidate) throw new Error("Illegal move");
    const square: Square = candidate.isEnPassant()
      ? (`${to[0]}${from[1]}` as Square)
      : to;
    const victim = this.#board.get(square);
    const capture = victim
      ? Object.freeze({ square, piece: Object.freeze(victim) })
      : undefined;
    const rank = from[1];
    const short = candidate.isKingsideCastle();
    const rookMove =
      short || candidate.isQueensideCastle()
        ? Object.freeze({
            from: `${short ? "h" : "a"}${rank}` as Square,
            to: `${short ? "f" : "d"}${rank}` as Square,
          })
        : undefined;
    const move = Object.freeze({ id, expectedPly, from, to, promotion });
    this.#board.move(move);
    this.#countPosition();
    const event = Object.freeze({
      move,
      role: candidate.piece,
      ply: this.ply + 1,
      san: candidate.san,
      fenAfter: this.fen,
      capture,
      rookMove,
      check: this.check,
      result: Object.freeze(this.result),
    });
    this.#events.set(id, event);
    return event;
  }
  save(): RecordV1 {
    return {
      version: 1,
      initialFen: this.#initialFen,
      moves: this.history.map((e) => e.move),
      declaration: structuredClone(this.#ending?.declaration),
    };
  }
  // Only extend an identical history by one legal move. A reconnect may
  // carry a different line, a declaration or several missing moves.
  tryAppend(record: RecordV1) {
    if (
      record.version !== 1 ||
      record.initialFen !== this.#initialFen ||
      record.declaration !== undefined ||
      this.#ending ||
      record.moves.length !== this.ply + 1
    )
      return false;
    for (const { move } of this.#events.values()) {
      const other = record.moves[move.expectedPly];
      if (
        other.id !== move.id ||
        other.expectedPly !== move.expectedPly ||
        other.from !== move.from ||
        other.to !== move.to ||
        other.promotion !== move.promotion
      )
        return false;
    }
    const next = record.moves[this.ply];
    if (next.expectedPly !== this.ply || this.#events.has(next.id))
      return false;
    this.play(next);
    return true;
  }
  static restore(record: RecordV1) {
    if (
      record.version !== 1 ||
      typeof record.initialFen !== "string" ||
      !Array.isArray(record.moves)
    )
      throw new Error("Invalid match record");
    const game = new Match(record.initialFen);
    for (const move of record.moves) {
      if (move.expectedPly !== game.ply)
        throw new Error("Invalid replay order");
      game.play(move);
    }
    if (record.declaration !== undefined) game.declare(record.declaration);
    return game;
  }
}

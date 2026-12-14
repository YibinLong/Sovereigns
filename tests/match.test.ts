import { expect, test } from "vitest";
import type { Square } from "chess.js";
import { Match, type MoveIntent } from "../src/core/match";

function play(
  game: Match,
  from: Square,
  to: Square,
  promotion?: MoveIntent["promotion"],
) {
  return game.play({
    id: String(game.ply),
    expectedPly: game.ply,
    from,
    to,
    promotion,
  });
}

test("command retries are idempotent, conflicting or stale requests never mutate the match", () => {
  const game = new Match();
  const event = play(game, "e2", "e4");
  expect(game.play(event.move)).toBe(event);
  expect(() => game.play({ ...event.move, to: "e3" })).toThrow(/conflict/);
  expect(() => game.play({ ...event.move, id: "other" })).toThrow(/Stale/);
  expect(() => play(game, "d2", "d4")).toThrow(/Illegal/);
  expect(game.ply).toBe(1);
  expect(game.fen).toBe(event.fenAfter);
});
test("a pinned rook cannot leave its file", () => {
  const game = new Match("4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1");
  expect(() => play(game, "e2", "d2")).toThrow(/Illegal/);
});
test("castle both sides, with exact rook displacements", () => {
  const game = new Match("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  expect(play(game, "e1", "g1").rookMove).toEqual({ from: "h1", to: "f1" });
  expect(play(game, "e8", "c8").rookMove).toEqual({ from: "a8", to: "d8" });
});
test("cannot castle through check", () => {
  const game = new Match("k4r2/8/8/8/8/8/8/4K2R w K - 0 1");
  expect(() => play(game, "e1", "g1")).toThrow(/Illegal/);
});
test("en passant captures off destination unless it exposes the king", () => {
  const game = new Match("7k/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
  expect(play(game, "e5", "d6").capture).toEqual({
    square: "d5",
    piece: { type: "p", color: "b" },
  });
  expect(game.piece("d5")).toBeUndefined();
  const pinned = new Match("4r2k/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
  expect(() => play(pinned, "e5", "d6")).toThrow(/Illegal/);
});
test("promotion choice is explicit, including underpromotion on capture", () => {
  const game = new Match("1r5k/P7/8/8/8/8/8/4K3 w - - 0 1");
  expect(() => play(game, "a7", "b8")).toThrow(/Illegal/);
  const move = play(game, "a7", "b8", "n");
  expect(move.capture?.piece.type).toBe("r");
  expect(game.piece("b8")?.type).toBe("n");
  expect(move.result?.reason).toBe("insufficient-material");
});
test("mate ends play and survives JSON restore", () => {
  const game = new Match();
  play(game, "f2", "f3");
  play(game, "e7", "e5");
  play(game, "g2", "g4");
  const mate = play(game, "d8", "h4");
  expect(mate.san).toBe("Qh4#");
  expect(mate.result).toEqual({ reason: "checkmate", winner: "b" });
  expect(() => play(game, "a2", "a4")).toThrow(/finished/);
  expect(
    Match.restore(JSON.parse(JSON.stringify(game.save()))).history,
  ).toEqual(game.history);
});
test("stalemate ends without a winner", () => {
  expect(new Match("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1").result).toEqual({
    reason: "stalemate",
  });
});
test("threefold claim survives reload, fivefold ends automatically", () => {
  let game = new Match();
  for (let i = 0; i < 4; i++) {
    play(game, "g1", "f3");
    play(game, "g8", "f6");
    play(game, "f3", "g1");
    play(game, "f6", "g8");
    game = Match.restore(game.save());
    if (i === 1) {
      expect(game.canClaimDraw).toBe(true);
      expect(game.result).toBeUndefined();
    }
  }
  expect(game.result?.reason).toBe("fivefold");
});
test("50 moves allow a claim, 75 end the game unless the last move mates", () => {
  const game = new Match("7k/8/6K1/8/8/8/8/R7 w - - 149 80");
  expect(game.canClaimDraw).toBe(true);
  expect(play(game, "a1", "a2").result?.reason).toBe("75-move");
  const other = new Match("7k/8/6K1/8/8/8/8/R7 w - - 149 80");
  expect(play(other, "a1", "a8").result?.reason).toBe("checkmate");
});

test("online updates reuse matching history and keep repetition counts through a draw", () => {
  const source = new Match();
  const client = new Match();
  for (let i = 0; i < 4; i++) {
    for (const [from, to] of [
      ["g1", "f3"],
      ["g8", "f6"],
      ["f3", "g1"],
      ["f6", "g8"],
    ] as const) {
      play(source, from, to);
      const first = client.history[0];
      expect(client.tryAppend(source.save())).toBe(true);
      if (first) expect(client.history[0]).toBe(first);
      expect(client.repetitions).toBe(source.repetitions);
      expect(client.fen).toBe(source.fen);
      expect(client.tryAppend(source.save())).toBe(false);
    }
  }
  expect(client.result).toEqual({ reason: "fivefold" });
});

test("divergence, gaps, stale orders and declarations cannot silently append", () => {
  const client = new Match(),
    source = new Match();
  play(client, "e2", "e4");
  const before = client.save();
  play(source, "d2", "d4");
  play(source, "e7", "e5");
  expect(client.tryAppend(source.save())).toBe(false);
  const aligned = new Match();
  expect(aligned.tryAppend(source.save())).toBe(false);
  play(aligned, "d2", "d4");
  const stale = source.save();
  stale.moves[1] = { ...stale.moves[1], expectedPly: 0 };
  expect(aligned.tryAppend(stale)).toBe(false);
  const duplicate = source.save();
  duplicate.moves[1] = { ...duplicate.moves[1], id: "0" };
  expect(aligned.tryAppend(duplicate)).toBe(false);
  const illegal = source.save();
  illegal.moves[1] = { ...illegal.moves[1], to: "e4" };
  expect(() => aligned.tryAppend(illegal)).toThrow(/Illegal/);
  expect(aligned.ply).toBe(1);
  source.declare({ kind: "agreement" });
  expect(aligned.tryAppend(source.save())).toBe(false);
  expect(aligned.ply).toBe(1);
  expect(client.save()).toEqual(before);
});

test.each([
  ["7k/8/8/8/8/8/R7/K7 w - - 0 1", "w"],
  ["7k/8/8/8/8/8/r7/K7 b - - 0 1", "b"],
  ["6nk/8/8/8/8/8/Q7/K7 w - - 0 1", "w"],
  ["6bk/8/8/8/8/8/R7/K7 w - - 0 1", "w"],
  ["6bk/5b2/8/8/8/8/Q7/K7 w - - 0 1", "w"],
] as const)("resignation draws without mating material in %s", (fen, by) => {
  const game = new Match(fen);
  expect(game.result).toBeUndefined();
  const preview = game.resignation(by);
  expect(preview).toEqual({ reason: "no-mating-material" });
  expect(game.result).toBeUndefined();
  game.declare({ kind: "resign", by });
  expect(game.result).toEqual(preview);
  expect(Match.restore(game.save()).result).toEqual(preview);
});

test("resignation distinguishes an impossible mate from a possible assisted mate", () => {
  // The defending rook or knight occupies the king's last escape square.
  for (const [fen, from, to] of [
    ["k1K5/r2N4/8/8/8/8/8/8 w - - 0 1", "d7", "b6"],
    ["k1B5/n1K5/8/8/8/8/8/8 w - - 0 1", "c8", "b7"],
  ] as const) {
    const game = new Match(fen);
    expect(game.resignation("b")).toEqual({
      reason: "resignation",
      winner: "w",
    });
    expect(play(game, from, to).san).toMatch(/#$/);
  }
});

import { test, expect } from "vitest";
import { Match } from "../src/core/match";
import { LocalSession } from "../src/session/local";
import type { Square } from "chess.js";

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
}
function intent(game: Match, from: Square, to: Square) {
  return { from, to, expectedPly: game.ply, id: String(game.ply) };
}
function repeat() {
  const game = new Match();
  for (const [from, to] of [
    ["g1", "f3"],
    ["g8", "f6"],
    ["f3", "g1"],
    ["f6", "g8"],
    ["g1", "f3"],
    ["g8", "f6"],
    ["f3", "g1"],
  ] as const)
    game.play(intent(game, from, to));
  return game;
}
test("announce the third occurrence without changing the board", () => {
  const game = repeat(),
    fen = game.fen;
  expect(game.canAnnounceDraw).toBe(true);
  expect(game.canClaimDraw).toBe(false);
  expect(() =>
    game.declare({ kind: "claim", intended: intent(game, "e7", "e5") }),
  ).toThrow(/No draw/);
  game.declare({ kind: "claim", intended: intent(game, "f6", "g8") });
  const copy = Match.restore(JSON.parse(JSON.stringify(game.save())));
  expect(copy.fen).toBe(fen);
  expect(copy.ply).toBe(7);
  expect(copy.result?.reason).toBe("threefold");
  expect(() => copy.play(intent(copy, "e7", "e5"))).toThrow(/finished/);
});
test("claim current position and reject subsequent declarations", () => {
  const game = repeat();
  game.play(intent(game, "f6", "g8"));
  game.declare({ kind: "claim" });
  expect(game.result?.reason).toBe("threefold");
  expect(() => game.declare({ kind: "agreement" })).toThrow(/finished/);
});
test("announced 50-move claim excludes a counter reset", () => {
  const game = new Match("7k/8/6K1/8/8/8/1P6/R7 w - - 99 51");
  expect(game.canAnnounceDraw).toBe(true);
  expect(() =>
    game.declare({ kind: "claim", intended: intent(game, "b2", "b3") }),
  ).toThrow(/No draw/);
  game.declare({ kind: "claim", intended: intent(game, "a1", "a2") });
  expect(game.result?.reason).toBe("50-move");
});
test("a session survives reload and replacement including result", () => {
  const store = storage();
  const session = new LocalSession(() => store);
  session.game.play(intent(session.game, "d2", "d4"));
  session.game.declare({ kind: "resign", by: "b" });
  session.persist();
  const copy = new LocalSession(() => store);
  expect(copy.game.ply).toBe(1);
  expect(copy.game.result).toEqual({ reason: "resignation", winner: "w" });
  copy.reset();
  expect(new LocalSession(() => store).game.ply).toBe(0);
  copy.game.declare({ kind: "agreement" });
  copy.persist();
  expect(new LocalSession(() => store).game.result?.reason).toBe("agreement");
});
test("corrupt save backed up and stale writers refused", () => {
  const store = storage();
  store.setItem("sovereigns.local.v1", "broken");
  const session = new LocalSession(() => store);
  expect(session.notice).toMatch(/restore/);
  const stale = new LocalSession(() => store);
  session.game.play(intent(session.game, "e2", "e4"));
  session.persist();
  expect(store.getItem("sovereigns.local.v1.recovery")).toBe("broken");
  stale.persist();
  expect(stale.notice).toMatch(/Another tab/);
  expect(new LocalSession(() => store).game.ply).toBe(1);
});
test("unavailable storage does not interrupt play", () => {
  const session = new LocalSession(() => {
    throw new Error("disabled");
  });
  session.game.play(intent(session.game, "g1", "f3"));
  session.persist();
  expect(session.game.ply).toBe(1);
  expect(session.notice).toMatch(/save/);
});

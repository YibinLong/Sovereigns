import { test, expect } from "vitest";
import { Match } from "../src/core/match";
import { royalState, responseDuration } from "../src/direction/royal";
import { cues } from "../src/audio/cues";

test("the king faces the revealed rook and a double check marks both attackers", () => {
  for (const to of ["d3", "b5"] as const) {
    const match = new Match("4k3/8/8/8/8/8/4B3/K3R3 w - - 0 1");
    match.play({ id: "A", expectedPly: 0, from: "e2", to });
    expect(match.checkingSquares.sort()).toEqual(
      to === "b5" ? ["b5", "e1"] : ["e1"],
    );
    const state = royalState(match);
    expect(state).toEqual({
      kind: "check",
      king: "e8",
      threats: match.checkingSquares,
    });
    expect(royalState(Match.restore(match.save()))).toEqual(state);
    match.play({ id: "B", expectedPly: 1, from: "e8", to: "f8" });
    expect(royalState(match)).toBeUndefined();
  }
});
test("a resignation by the off-turn player bows the correct king", () => {
  const match = new Match();
  match.declare({ kind: "resign", by: "b" });
  expect(royalState(match)).toEqual({
    kind: "surrender",
    loser: "b",
    king: "e8",
  });
});
test("a draw acknowledges both kings and Instant never starts a response", () => {
  const match = new Match();
  match.declare({ kind: "agreement" });
  const state = royalState(match);
  expect(state).toEqual({ kind: "draw", dawn: "e1", veil: "e8" });
  expect(responseDuration(state, "Instant")).toBe(0);
  expect(responseDuration(state, "Epic")).toBeGreaterThan(1000);
});
test("the Epic victory cue follows the decisive capture", () => {
  const match = new Match("7k/6p1/5KQ1/8/8/8/8/8 w - - 0 1");
  const move = match.play({ id: "1", expectedPly: 0, from: "g6", to: "g7" });
  expect(move.result?.reason).toBe("checkmate");
  expect(
    cues(move, "Epic").find((c) => c.sound === "victory")?.time,
  ).toBeGreaterThan(3.8);
});

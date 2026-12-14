import { test, expect } from "vitest";
import {
  captureSignal,
  restSignal,
  verdictSignal,
} from "../src/direction/reserves";
import { Match } from "../src/core/match";
import { impactFraction } from "../src/direction/timing";

test("the reserves answer the accepted capture on its impact beat", () => {
  const game = new Match();
  const advance = game.play({ id: "1", expectedPly: 0, from: "e2", to: "e4" });
  game.play({ id: "2", expectedPly: 1, from: "d7", to: "d5" });
  const capture = game.play({ id: "3", expectedPly: 2, from: "e4", to: "d5" });
  const reply = game.play({ id: "4", expectedPly: 3, from: "d8", to: "d5" });
  expect(captureSignal(advance, "Epic", 0.72)).toEqual(restSignal);
  for (const mode of ["Epic", "Classic"] as const) {
    const impact = impactFraction(mode);
    expect(captureSignal(capture, mode, impact)[0]).toBe(0);
    expect(captureSignal(capture, mode, 1)).toEqual([1, 1, -0.5, false]);
    expect(captureSignal(reply, mode, 1)).toEqual([1, -1, -0.5, false]);
  }
  for (const mode of ["Instant", "Blitz"] as const)
    expect(captureSignal(capture, mode, 0.75)).toEqual(restSignal);
});
test("only a verdict leaves a persistent pose", () => {
  expect(verdictSignal(undefined, 1)).toEqual(restSignal);
  expect(
    verdictSignal({ kind: "check", king: "e1", threats: ["a1"] }, 1),
  ).toEqual(restSignal);
  expect(verdictSignal({ kind: "draw", dawn: "e1", veil: "e8" }, 1)).toEqual([
    1,
    0,
    0,
    true,
  ]);
  expect(
    verdictSignal({ kind: "surrender", king: "g1", loser: "w" }, 1),
  ).toEqual([1, -1, 2.5, true]);
});

import { expect, test } from "vitest";
import { Match } from "../src/core/match";
import { cues, dynamics } from "../src/audio/cues";

test("a capture lands with the animation at every tempo", () => {
  const game = new Match();
  game.play({ id: "1", expectedPly: 0, from: "e2", to: "e4" });
  game.play({ id: "2", expectedPly: 1, from: "d7", to: "d5" });
  const event = game.play({ id: "3", expectedPly: 2, from: "e4", to: "d5" });
  for (const mode of ["Epic", "Classic", "Blitz", "Instant"] as const) {
    expect(
      cues(event, mode).find((c) => c.sound === "clash")?.time,
    ).toBeCloseTo(
      { Epic: 1.862, Classic: 0.8085, Blitz: 0.1476, Instant: 0 }[mode],
      4,
    );
  }
});
test("percussion builds, withdraws at low material and stops on mate", () => {
  const level = (n: number, check = false, ended = false) =>
    dynamics(24, n, check, ended).siege;
  expect(level(8)).toBeGreaterThan(level(0));
  expect(level(24)).toBeLessThan(level(8));
  expect(level(24, true)).toBeGreaterThan(level(8));
  expect(level(24, true, true)).toBe(0);
});

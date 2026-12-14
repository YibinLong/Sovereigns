import { expect, test } from "vitest";
import { Match } from "../src/core/match";
import { cues, dynamics, loss } from "../src/audio/cues";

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

test("major losses interrupt the score at impact and the queen answers in her own motif", () => {
  const game = new Match("4k3/8/8/3q4/2B5/8/8/4K2R w - - 0 1");
  const event = game.play({ id: "take", expectedPly: 0, from: "c4", to: "d5" });
  for (const pace of ["Epic", "Classic"] as const) {
    const response = loss(event, pace)!;
    expect(response.impact).toBeCloseTo(
      cues(event, pace).find((c) => c.sound === "clash")!.time,
    );
    expect(response.chant?.sound).toBe("veilLoss");
    expect(response.chant!.time).toBeGreaterThan(response.impact);
    expect(response.chant!.time).toBeLessThan(response.impact + response.hold);
  }
  const other = new Match("4k2r/8/8/3b4/2Q5/8/8/4K3 b - - 0 1");
  const dawn = other.play({ id: "take", expectedPly: 0, from: "d5", to: "c4" });
  expect(loss(dawn, "Epic")?.chant?.sound).toBe("dawnLoss");
  for (const pace of ["Instant", "Blitz"] as const)
    expect(loss(event, pace)).toBeUndefined();
  const rook = new Match("4k3/8/8/3r4/2B5/8/8/4K2R w - - 0 1");
  const heavy = loss(
    rook.play({ id: "take", expectedPly: 0, from: "c4", to: "d5" }),
    "Epic",
  )!;
  expect(heavy.chant).toBeUndefined();
  expect(heavy.hold).toBeLessThan(loss(event, "Epic")!.hold);
  expect(
    loss({ ...event, result: { reason: "stalemate" } }, "Epic"),
  ).toBeUndefined();
  expect(
    loss({ ...event, move: { ...event.move, promotion: "q" } }, "Epic"),
  ).toBeUndefined();
});

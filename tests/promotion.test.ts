import { expect, test } from "vitest";
import { Match } from "../src/core/match";
import { cues } from "../src/audio/cues";
import { ascensionMs, revealAt, timings } from "../src/direction/timing";
import { blessing } from "../src/direction/promotion";

test("the model changes at peak light and settles without residual lift", () => {
  expect(blessing(revealAt - 0.001).revealed).toBe(false);
  expect(blessing(revealAt)).toMatchObject({
    revealed: true,
    blaze: 1,
    strength: 1,
  });
  for (const t of [0, 1]) {
    const state = blessing(t);
    expect(state.strength).toBeCloseTo(0);
    expect(state.lift).toBeCloseTo(0);
    expect(state.blaze).toBeCloseTo(0);
  }
});
for (const promotion of ["q", "r", "b", "n"] as const) {
  test(
    "promotion to " + promotion + " precedes check or draw audio at each tempo",
    () => {
      const game = new Match("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
      const move = game.play({
        from: "a7",
        to: "a8",
        id: "0",
        expectedPly: 0,
        promotion,
      });
      expect(game.piece("a8")?.type).toBe(promotion);
      for (const mode of ["Epic", "Classic", "Blitz", "Instant"] as const) {
        const seq = cues(move, mode);
        expect(seq.find((c) => c.sound === "crown")?.time).toBeCloseTo(
          (timings[mode].move + ascensionMs[mode] * revealAt) / 1000,
        );
        expect(seq.at(-1)?.sound).toBe(
          ["q", "r"].includes(promotion) ? "check" : "truce",
        );
        expect(seq.at(-1)!.time).toBeGreaterThan(
          (timings[mode].move + ascensionMs[mode]) / 1000,
        );
      }
    },
  );
}

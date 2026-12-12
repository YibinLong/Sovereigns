import { test, expect } from "vitest";
import { beat, pace } from "../src/direction/timing";
import { Match } from "../src/core/match";
import { direct, type Actor } from "../src/direction/direct";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { effects } from "../src/direction/effects";

test("ordinary movement never performs a combat strike", () => {
  expect(beat(0.49, "Classic", false, 1).strike).toBe(0);
  expect(pace("toString")).toBe("Classic");
});
for (const mode of ["Epic", "Classic", "Blitz"] as const) {
  test(
    mode + " converges after a capture and keeps pace-specific framing",
    () => {
      for (const d of [1, Math.SQRT2, 7, 9.89]) {
        let prev = 0;
        for (let i = 0; i <= 100; i++) {
          const b = beat(i / 100, mode, true, d);
          expect(b.advance).toBeGreaterThanOrEqual(prev);
          prev = b.advance;
        }
        expect(prev).toBeCloseTo(1);
        expect(beat(0.5, mode, true, d).focus).toBe(mode === "Epic" ? 1 : 0);
      }
    },
  );
}
test("castling displaces both actors and clears the king path", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const cam = new FreeCamera("test", new Vector3(0, 8, 5), scene);
    const fixture = (): Actor => ({
      root: new TransformNode("root", scene),
      body: new TransformNode("body", scene),
      base: new TransformNode("base", scene),
      role: "k",
      yaw: 0,
    });
    const game = new Match("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const move = game.play({ id: "1", from: "e1", to: "g1", expectedPly: 0 });
    const king = fixture(),
      rook = fixture();
    const shot = direct(
      move,
      new Map([
        ["e1", king],
        ["h1", rook],
      ]),
      cam,
      effects(scene),
      "Classic",
    );
    shot.frame(0.55);
    expect(rook.root.position.z - king.root.position.z).toBeGreaterThan(0.7);
    shot.frame(1);
    expect(king.root.position.x).toBe(2.5);
    expect(rook.root.position.x).toBe(1.5);
  } finally {
    engine.dispose();
  }
});

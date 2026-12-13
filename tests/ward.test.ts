import { expect, test } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Match } from "../src/core/match";
import { cues } from "../src/audio/cues";
import { effects } from "../src/direction/effects";
import { direct, rest, type Actor } from "../src/direction/direct";

function encounter() {
  const game = new Match("4k3/8/8/5b2/3N4/8/8/4K3 w - - 0 1");
  return game.play({ from: "d4", to: "f5", id: "capture", expectedPly: 0 });
}
test("glass rings at contact only in the two longer presentations", () => {
  const event = encounter();
  for (const pace of ["Epic", "Classic", "Blitz", "Instant"] as const) {
    const sounds = cues(event, pace);
    const glass = sounds.find((c) => c.sound === "glass");
    if (pace === "Epic" || pace === "Classic")
      expect(glass?.time).toBe(sounds.find((c) => c.sound === "clash")!.time);
    else expect(glass).toBeUndefined();
  }
});
test("bishop ward forms once, breaks, and clears on skip or subdued effects", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const camera = new FreeCamera("test", new Vector3(0, 10, 6), scene);
    const fx = effects(scene);
    const window = scene.getMeshByName("Rose window")!;
    const unit = (role: string, color: "w" | "b"): Actor => ({
      role,
      color,
      yaw: 0,
      height: 1,
      root: new TransformNode("root", scene),
      base: new TransformNode("base", scene),
      body: new TransformNode("body", scene),
      arm: new TransformNode("arm", scene),
    });
    const knight = unit("n", "w"),
      bishop = unit("b", "b");
    for (const [pace, flashes] of [
      ["Epic", true],
      ["Classic", true],
      ["Epic", false],
      ["Blitz", true],
    ] as const) {
      const shot = direct(
        encounter(),
        new Map([
          ["d4", knight],
          ["f5", bishop],
        ]),
        camera,
        fx,
        pace,
        { flashes },
      );
      const visible = flashes && pace !== "Blitz";
      shot.frame(0.4);
      expect(window.isEnabled()).toBe(visible);
      expect(window.isPickable).toBe(false);
      expect(window.getTotalIndices()).toBe(360);
      shot.frame(0.56);
      expect(window.isEnabled()).toBe(visible);
      shot.frame(0.93);
      expect(window.isEnabled()).toBe(false);
      shot.frame(0.41);
      shot.reset();
      rest(knight);
      rest(bishop);
      expect(window.isEnabled()).toBe(false);
      expect(bishop.body.position.y).toBe(0);
      expect(bishop.arm!.position.z).toBe(0);
      expect(bishop.base.isEnabled()).toBe(true);
    }
  } finally {
    engine.dispose();
  }
});

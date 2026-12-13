import { expect, test } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Match } from "../src/core/match";
import { direct, rest, type Actor } from "../src/direction/direct";
import { effects } from "../src/direction/effects";
import { coordinates } from "../src/world/grid";
import { cues } from "../src/audio/cues";

function actor(scene: Scene, role: string, color: "w" | "b"): Actor {
  const part = (name: string) => new TransformNode(name, scene);
  return {
    role,
    color,
    yaw: color === "w" ? 0 : Math.PI,
    height: 1,
    root: part("root"),
    base: part("base"),
    body: part("body"),
    torso: part("torso"),
    arm: role === "k" ? part("arm") : undefined,
    infantry:
      role === "r"
        ? {
            guard: part("guard"),
            legs: [0, 1].map(() => ({
              thigh: part("thigh"),
              shin: part("shin"),
              boot: part("boot"),
            })),
          }
        : undefined,
  };
}

for (const color of ["w", "b"] as const)
  for (const file of ["c", "g"] as const) {
    test(
      color +
        " castles toward " +
        file +
        " with the rook on the inner path from either seat",
      () => {
        const engine = new NullEngine();
        try {
          const scene = new Scene(engine),
            fx = effects(scene);
          const game = new Match(
            "r3k2r/8/8/8/8/8/8/R3K2R " + color + " KQkq - 0 1",
          );
          const rank = color === "w" ? 1 : 8;
          const event = game.play({
            from: `e${rank}`,
            to: `${file}${rank}`,
            id: "castle",
            expectedPly: 0,
          });
          const move = event.rookMove!;
          const king = actor(scene, "k", color),
            rook = actor(scene, "r", color);
          const actors = new Map([
            [event.move.from, king],
            [move.from, rook],
          ]);
          const paths = [1, -1].map((sign) => {
            const camera = new FreeCamera(
              "seat",
              new Vector3(0, 8, sign * 7),
              scene,
            );
            const shot = direct(event, actors, camera, fx, "Epic");
            const path = [];
            for (let i = 0; i <= 100; i++) {
              shot.frame(i / 100);
              const k = king.root.position,
                r = rook.root.position;
              path.push([k.x, k.z, r.x, r.z]);
              expect(Vector3.Distance(k, r)).toBeGreaterThan(0.62);
              if (Math.abs(k.x - r.x) < 0.2) {
                expect((k.z - r.z) * (color === "w" ? 1 : -1)).toBeGreaterThan(
                  0.62,
                );
                expect(rook.base.isEnabled()).toBe(false);
                expect(rook.infantry!.guard.rotation.x).toBeGreaterThan(0.1);
              }
            }
            expect(rook.root.position.x).toBeCloseTo(coordinates(move.to).x);
            expect(king.root.position.z).toBeCloseTo(
              coordinates(event.move.to).z,
            );
            expect(rook.base.isEnabled()).toBe(true);
            shot.reset();
            rest(king);
            rest(rook);
            return path;
          });
          expect(paths[0]).toEqual(paths[1]);
        } finally {
          engine.dispose();
        }
      },
    );
  }

test("rook debris and guard clear on skip and subdued playback", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine),
      fx = effects(scene);
    const camera = new FreeCamera("seat", new Vector3(0, 8, 7), scene);
    const event = new Match("4k3/8/8/4p3/8/4R3/8/4K3 w - - 0 1").play({
      id: "impact",
      expectedPly: 0,
      from: "e3",
      to: "e5",
    });
    const sounds = cues(event, "Epic");
    expect(
      sounds.some(
        (c) =>
          c.sound === "rumble" &&
          c.time === sounds.find((c) => c.sound === "clash")!.time,
      ),
    ).toBe(true);
    const rook = actor(scene, "r", "w"),
      pawn = actor(scene, "p", "b");
    const chip = scene.getMeshByName("Slate fragment")!;
    for (const flashes of [true, false]) {
      const shot = direct(
        event,
        new Map([
          ["e3", rook],
          ["e5", pawn],
        ]),
        camera,
        fx,
        "Epic",
        { flashes },
      );
      shot.frame(0.55);
      expect(rook.infantry!.guard.position.z).toBeLessThan(0);
      expect(chip.isEnabled()).toBe(flashes);
      expect(chip.isPickable).toBe(false);
      shot.reset();
      rest(rook);
      expect(chip.isEnabled()).toBe(false);
      expect(rook.infantry!.guard.position.z).toBe(0);
      expect(rook.base.isEnabled()).toBe(true);
    }
  } finally {
    engine.dispose();
  }
});

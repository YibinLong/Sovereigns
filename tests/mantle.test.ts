import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/loaders/glTF/2.0";
import "@babylonjs/loaders/glTF/glTFFileLoader";
import { bend, mantleMotion } from "../src/direction/mantle";
import { makeMantle } from "../src/world/mantle";
import { timings } from "../src/direction/timing";

test("the collar stays pinned and the trailing centerline keeps its length", () => {
  const base = Float32Array.from({ length: 39 }, (_, i) => {
    const f = Math.floor(i / 3) / 12;
    return [0, 1 - f, 0.16 * f][i % 3];
  });
  const vertices = base.slice(),
    normals = base.slice();
  for (const mode of ["Epic", "Classic", "Blitz"] as const) {
    const pose = mantleMotion(mode, true, 5, timings[mode].capture, "q", 1.2);
    const sample = (t: number) =>
      bend(pose(t), 1, 1, base, base, vertices, normals);
    sample(0);
    expect(vertices).toEqual(base);
    sample(0.34);
    expect(vertices.slice(0, 3)).toEqual(base.slice(0, 3));
    expect(vertices.at(-1)).toBeGreaterThan(0.4);
    const inFlight = vertices.slice();
    for (let i = 3; i < vertices.length; i += 3) {
      const length = Math.hypot(
        ...vertices.slice(i, i + 3).map((v, j) => v - vertices[i + j - 3]),
      );
      expect(length).toBeCloseTo(Math.hypot(1, 0.16) / 12, 3);
    }
    sample(0.92);
    sample(0.34);
    expect(vertices).toEqual(inFlight);
    sample(1);
    expect(vertices).toEqual(base);
  }
});

test("moving one mantle preserves the shared court and reuses its private meshes", async () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    scene.useRightHandedSystem = true;
    await ImportMeshAsync(
      new Uint8Array(readFileSync("public/court.glb")),
      scene,
      { pluginExtension: ".glb" },
    );
    const shadows = new ShadowGenerator(
      128,
      new DirectionalLight("sun", Vector3.Down(), scene),
    );
    const pose = mantleMotion("Epic", true, 3, 3800, "q", 0.8);
    for (const color of "wb")
      for (const role of "prnbqk") {
        const template = scene.getTransformNodeByName(color + role + "Mantle")!;
        const root = template.instantiateHierarchy(null)!;
        const original = root.getChildMeshes();
        expect(original).toHaveLength(2);
        const before = original.map((m) =>
          m.getVerticesData("position")!.slice(),
        );
        const move = makeMantle(root, shadows);
        move(pose(0.36));
        const flowing = root.getChildMeshes().filter((m) => m.isEnabled());
        expect(flowing).toHaveLength(2);
        const count = scene.meshes.length;
        for (const [i, m] of flowing.entries()) {
          expect(m.getVerticesData("position")).not.toEqual(before[i]);
          expect(m.getVerticesData("normal")!.every(Number.isFinite)).toBe(
            true,
          );
          expect(original[i].getVerticesData("position")).toEqual(before[i]);
        }
        move();
        expect(original.every((m) => m.isEnabled())).toBe(true);
        expect(flowing.every((m) => !m.isEnabled())).toBe(true);
        move(pose(0.55));
        expect(scene.meshes.length).toBe(count);
      }
  } finally {
    engine.dispose();
  }
});

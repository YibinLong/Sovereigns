import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/loaders/glTF/2.0";
import "@babylonjs/loaders/glTF/glTFFileLoader";
import { makeRetinue } from "../src/world/retinue";
import { direct, type Actor } from "../src/direction/direct";
import { effects } from "../src/direction/effects";
import { Match } from "../src/core/match";

function actor(
  scene: Scene,
  role: string,
  x: number,
  z: number,
  color: "w" | "b",
): Actor {
  const root = new TransformNode(role, scene);
  root.position.set(x, 0, z);
  return {
    root,
    role,
    color,
    yaw: color === "w" ? 0 : Math.PI,
    height: 1.48,
    base: new TransformNode("base", scene),
    body: new TransformNode("body", scene),
  };
}

test("both courts have matching silhouettes with the royal standard above the crown", async () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    scene.useRightHandedSystem = true;
    await ImportMeshAsync(
      new Uint8Array(readFileSync("public/court.glb")),
      scene,
      { pluginExtension: ".glb" },
    );
    const top = (name: string) =>
      scene.getTransformNodeByName(name)!.getHierarchyBoundingVectors().max.y;
    for (const role of "pnbrqk") {
      expect(top("w" + role)).toBeGreaterThan(0.8);
      expect(top("w" + role)).toBeCloseTo(top("b" + role), 4);
    }
    expect(top("wk")).toBeGreaterThan(top("wq"));
    expect(top("wn")).toBeGreaterThan(top("wp"));
  } finally {
    engine.dispose();
  }
});

test("the exported court reuses royal guards after an interrupted battle", async () => {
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
      new DirectionalLight("sun", new Vector3(-1, -1, 0), scene),
    );
    const company = makeRetinue(scene, shadows);
    const king = actor(scene, "k", 0.5, 3.5, "w"),
      bishop = actor(scene, "b", 0.5, -2.5, "b");
    const before = new Set(scene.transformNodes);
    const torsos = () =>
      scene.transformNodes.filter(
        (n) => !before.has(n) && n.name.endsWith("Torso") && n.isEnabled(),
      );
    const fight = company.battle(king, bishop);
    fight(0.39);
    expect(torsos()).toHaveLength(6);
    const count = scene.meshes.length;
    const cast = shadows.getShadowMap()!.renderList!;
    expect(cast.length).toBeGreaterThan(0);
    expect(cast.every((mesh) => !mesh.isPickable)).toBe(true);
    fight(0.71);
    expect(torsos()).toHaveLength(4);
    company.clear();
    expect(torsos()).toHaveLength(0);
    expect(cast).toHaveLength(0);
    company.surrender(king, 0.33);
    expect(torsos()).toHaveLength(4);
    expect(new Set(torsos().map((n) => n.rotation.x)).size).toBeGreaterThan(1);
    company.surrender(king, 0.98);
    expect(torsos().every((n) => n.rotation.x < -0.3)).toBe(true);
    company.dress(new Map([["e1", king]]), true);
    expect(torsos().every((n) => n.rotation.x === 0)).toBe(true);
    expect(scene.meshes.length).toBe(count);
    company.clear();
    expect(king.base.isEnabled()).toBe(true);
  } finally {
    engine.dispose();
  }
});

test("the knight at f6 clears the queen close-up and returns on skip", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const camera = new FreeCamera("seat", new Vector3(0, 8, 6), scene);
    const match = new Match("4k3/5p2/5n2/7Q/8/8/8/4K3 w - - 0 1");
    const event = match.play({ from: "h5", to: "f7", id: "1", expectedPly: 0 });
    const knight = actor(scene, "n", 1.5, -1.5, "b");
    const actors = new Map([
      ["h5" as const, actor(scene, "q", 3.5, -0.5, "w")],
      ["f7" as const, actor(scene, "p", 1.5, -2.5, "b")],
      ["f6" as const, knight],
    ]);
    const fx = effects(scene);
    for (const [directed, height, obstructs] of [
      [true, 1.48, true],
      [false, 1.48, false],
      [true, 0.35, false],
    ] as const) {
      knight.height = height;
      const take = direct(event, actors, camera, fx, "Epic", { directed });
      take.frame(0.42);
      expect(knight.root.position.y < -1.5).toBe(obstructs);
      take.frame(1);
      expect(knight.root.position.y).toBe(0);
      take.frame(0.45);
      take.reset();
      expect(knight.root.position.y).toBe(0);
    }
  } finally {
    engine.dispose();
  }
});

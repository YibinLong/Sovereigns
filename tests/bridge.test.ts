import { test, expect } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { bridgeGeometry, makeBridge } from "../src/world/bridge";

test("the arcade stays beneath play with the cascades behind the piers", () => {
  const { positions, indices, uvs } = bridgeGeometry();
  const count = positions.length / 3;
  expect(count).toBeLessThan(65536);
  expect(uvs).toHaveLength(count * 2);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(indices.length % 3).toBe(0);
  expect(indices.every((i) => i >= 0 && i < count)).toBe(true);
  const bays = new Set<number>();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = positions.slice(3 * i, 3 * i + 3);
    if (y >= 0) throw Error("The bridge crosses the board plane");
    if (uvs[2 * i] === 3) {
      if (z >= 4.01) throw Error("Water crossed the inner arch");
      bays.add(Math.floor(x / 2.08));
    } else if (z < 4) throw Error("Masonry or cloth is inside the court");
  }
  expect(bays).toEqual(new Set([-2, -1, 0, 1]));
});

test("both players share one non-interactive arcade and it hides outside Throne", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const bridge = makeBridge(scene);
    const mesh = scene.meshes[0];
    expect(mesh.isEnabled()).toBe(false);
    bridge(true, false, 0);
    expect(mesh.isEnabled()).toBe(true);
    expect(mesh.isPickable).toBe(false);
    expect(mesh.rotation.y).toBe(0);
    bridge(true, true, 12);
    expect(mesh.rotation.y).toBe(Math.PI);
    expect(scene.meshes).toHaveLength(1);
    bridge(false, true, 0);
    expect(mesh.isEnabled()).toBe(false);
  } finally {
    engine.dispose();
  }
});

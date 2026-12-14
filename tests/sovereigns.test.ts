import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/2.0";
import "@babylonjs/loaders/glTF/glTFFileLoader";

// Exercise the same GLB importer as the browser. Losing vertex alpha on
// export would silently turn the fabric shader off on one or both gods.
test("the streamed horizon retains its pivots, materials and gesture weights", async () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    scene.useRightHandedSystem = true;
    const bytes = readFileSync("public/sovereigns.glb");
    const { meshes } = await ImportMeshAsync(new Uint8Array(bytes), scene, {
      pluginExtension: ".glb",
    });
    for (const name of [
      "DawnMask",
      "DawnCourt",
      "VeilMask",
      "VeilCourt",
      "Throne",
    ]) {
      const mesh = meshes.find((m) => m.name === name)!;
      expect(mesh.position.length()).toBeCloseTo(0);
      const count = mesh.getTotalVertices();
      expect(count).toBeGreaterThan(0);
      for (const kind of ["position", "normal", "color"]) {
        const data = mesh.getVerticesData(kind)!;
        expect(data.length).toBe(count * (kind === "color" ? 4 : 3));
        expect(data.every(Number.isFinite)).toBe(true);
      }
      const colors = mesh.getVerticesData("color")!;
      if (name === "Throne") {
        const weights = colors.filter((_, i) => i % 4 === 1);
        expect(weights.some((w) => w === 1)).toBe(true);
        expect(weights.some((w) => Math.abs(w - 0.75) < 0.001)).toBe(true);
      } else {
        const tags = colors.filter((_, i) => i % 4 === 3);
        const mask = new Set(tags.map((a) => Math.round(a * 4)));
        const special = name === "VeilMask" ? 1 : name === "DawnMask" ? 2 : 0;
        expect(mask).toEqual(new Set([0, 4, special]));
        // Interpolation across a material boundary could turn part of the
        // hood into sky. Every face must use one constant alpha tag.
        const indices = mesh.getIndices()!;
        expect(
          indices.every((v, i) => tags[v] === tags[indices[i - (i % 3)]]),
        ).toBe(true);
      }
    }
  } finally {
    engine.dispose();
  }
});

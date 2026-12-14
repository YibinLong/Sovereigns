import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { bend, type Drape } from "../direction/mantle";

// Resting fabric stays instanced. A moving champion borrows private vertex
// buffers on first use and retains them for later shots in the actor pool.
export function makeMantle(root: TransformNode, shadows: ShadowGenerator) {
  const originals = root
    .getChildMeshes()
    .filter((m): m is InstancedMesh => m instanceof InstancedMesh);
  if (!originals.length) throw new Error("Missing mantle geometry");
  const top = Math.max(
    ...originals.map((m) => m.getBoundingInfo().boundingBox.maximum.y),
  );
  const length =
    top -
    Math.min(
      ...originals.map((m) => m.getBoundingInfo().boundingBox.minimum.y),
    );
  function prepare() {
    return originals.map((original) => {
      const mesh = original.sourceMesh.clone("Flowing mantle", root, true)!;
      mesh.makeGeometryUnique();
      const base = new Float32Array(mesh.getVerticesData("position")!);
      const normals = new Float32Array(mesh.getVerticesData("normal")!);
      const positions = base.slice(),
        rotated = normals.slice();
      mesh.setVerticesData("position", positions, true);
      mesh.setVerticesData("normal", rotated, true);
      shadows.addShadowCaster(mesh, false);
      return { original, mesh, base, normals, positions, rotated };
    });
  }
  let pieces: ReturnType<typeof prepare> | undefined;
  return (pose?: Drape) => {
    if (!pose && !pieces) return;
    pieces ??= prepare();
    for (const {
      original,
      mesh,
      base,
      normals,
      positions,
      rotated,
    } of pieces) {
      original.setEnabled(!pose);
      mesh.setEnabled(!!pose);
      if (!pose) continue;
      mesh.metadata = original.metadata;
      bend(pose, top, length, base, normals, positions, rotated);
      mesh.updateVerticesData("position", positions, true);
      mesh.updateVerticesData("normal", rotated);
    }
  };
}

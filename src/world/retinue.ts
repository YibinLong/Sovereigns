import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Actor } from "../direction/direct";
import type { Square } from "chess.js";

// The close camera trades the tactical bases for human-scale companions.
// Guards never participate in picking or in the set of chess actors.
export function makeRetinue(scene: Scene, shadows: ShadowGenerator) {
  const groups = new Map<string, TransformNode[]>();
  for (const color of ["w", "b"])
    for (const kind of ["Escort", "Acolyte"]) {
      const name = color + kind;
      scene.getTransformNodeByName(name)!.setEnabled(false);
      groups.set(name, []);
    }
  function create(name: string) {
    const instance = scene
      .getTransformNodeByName(name)!
      .instantiateHierarchy(null, { doNotInstantiate: false })!;
    instance.rotationQuaternion = null;
    for (const mesh of instance.getChildMeshes()) {
      mesh.isPickable = false;
    }
    return instance;
  }
  const close: Actor[] = [];
  const sentries: TransformNode[] = [];
  function dress(actors: Map<Square, Actor>, mortal: boolean) {
    for (const guard of sentries) {
      guard.setEnabled(false);
      for (const mesh of guard.getChildMeshes())
        shadows.removeShadowCaster(mesh, false);
    }
    for (const unit of close) {
      unit.base.setEnabled(true);
      unit.body.position.y = 0;
      unit.body.rotation.x = 0;
    }
    close.length = 0;
    sentries.length = 0;
    if (!mortal) return;
    const used = new Map<string, number>();
    for (const unit of actors.values()) {
      close.push(unit);
      unit.base.setEnabled(false);
      unit.body.position.y = unit.role === "n" ? -0.08 : -0.081;
      const white = unit.color === "w";
      const name = unit.color + (unit.role === "b" ? "Acolyte" : "Escort");
      const group = groups.get(name)!;
      const royal = unit.role === "k" || unit.role === "q";
      for (const flank of [-1, 1])
        for (const offset of royal
          ? [-0.245, 0.242]
          : [unit.role === "p" ? -0.153 : 0.193]) {
          const index = used.get(name) ?? 0;
          used.set(name, index + 1);
          const guard = group[index] ?? (group[index] = create(name));
          guard.setEnabled(true);
          for (const mesh of guard.getChildMeshes())
            shadows.addShadowCaster(mesh, false);
          const { x, z } = unit.root.position;
          guard.position.set(
            x + flank * 0.35,
            0,
            z + (white ? 1 : -1) * offset,
          );
          guard.rotation.y = (white ? 0 : Math.PI) + flank * 0.12;
          sentries.push(guard);
        }
    }
  }
  function idle(time: number) {
    close.forEach((unit, i) => {
      const breath = Math.sin(time * 0.0018 + i * 2.39);
      unit.body.rotation.x = 0.006 * breath;
    });
    sentries.forEach((guard, i) => {
      guard.rotation.x = 0.017 * Math.sin(time * 0.0023 + i * 1.62);
      guard.rotation.z = 0.009 * Math.sin(time * 0.0016 + i * 2.41);
    });
  }
  return { dress, idle };
}

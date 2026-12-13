import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Actor } from "../direction/direct";
import { ease, impactFraction } from "../direction/timing";
import type { Square } from "chess.js";

function recruit(scene: Scene, name: string) {
  const root = scene
    .getTransformNodeByName(name)!
    .instantiateHierarchy(null, { doNotInstantiate: false })!;
  root.rotationQuaternion = null;
  const parts = root.getChildTransformNodes(true);
  for (const node of parts) node.rotationQuaternion = null;
  const find = (suffix: string) =>
    parts.find((node) => node.name.endsWith(suffix))!;
  const torso = find("Torso");
  const guard = parts.find((node) => node.name.endsWith("Guard"));
  if (guard) {
    guard.position.subtractInPlace(torso.position);
    guard.parent = torso;
  }
  const legs = ["Left", "Right"].map((side) => {
    const thigh = find(side + "Thigh"),
      shin = find(side + "Shin");
    shin.position.subtractInPlace(thigh.position);
    shin.parent = thigh;
    return { thigh, shin };
  });
  const meshes = root.getChildMeshes();
  for (const mesh of meshes) mesh.isPickable = false;

  // Lower one knee while the other leg steps forward. The body pivots at
  // the belt, leaving the shield attached throughout the bow.
  function pose(walk: number, kneel: number, lean: number) {
    const lift = 0.015 * Math.abs(walk);
    root.position.y = lift - 0.062 * kneel;
    torso.rotation.x = lean - 0.39 * kneel;
    if (guard) {
      guard.position.z = -0.076 - 0.052 * kneel;
      guard.position.y = 0.002 + 0.068 * kneel;
      guard.rotation.x = 0.42 * kneel;
    }
    legs.forEach(({ thigh, shin }, i) => {
      const swing = (i ? 1 : -1) * walk;
      thigh.rotation.x = swing * 0.53 + (i ? 0.13 : -1.25) * kneel;
      shin.rotation.x = Math.max(0, swing) * 0.47 + (i ? 1.42 : 1.99) * kneel;
    });
  }
  return { root, meshes, pose };
}

type Guard = ReturnType<typeof recruit>;

// Reuse a single pool between exploration, directed captures and surrender.
// These meshes never participate in picking or in the set of chess actors.
export function makeRetinue(
  scene: Scene,
  shadows: Pick<ShadowGenerator, "addShadowCaster" | "removeShadowCaster">,
) {
  const groups = new Map<string, Guard[]>();
  for (const color of ["w", "b"])
    for (const kind of ["Escort", "Acolyte"]) {
      const name = color + kind;
      scene.getTransformNodeByName(name)!.setEnabled(false);
      groups.set(name, []);
    }
  const close: Actor[] = [];
  const sentries: Guard[] = [];
  const used = new Map<string, number>();
  function clear() {
    for (const { root, meshes } of sentries) {
      root.setEnabled(false);
      for (const mesh of meshes) shadows.removeShadowCaster(mesh, false);
    }
    for (const unit of close) {
      unit.base.setEnabled(true);
      unit.body.position.y = 0;
      unit.body.rotation.x = 0;
    }
    close.length = 0;
    sentries.length = 0;
    used.clear();
  }
  function assign(unit: Actor) {
    const name = unit.color + (unit.role === "b" ? "Acolyte" : "Escort");
    const group = groups.get(name)!;
    const index = used.get(name) ?? 0;
    used.set(name, index + 1);
    const guard = group[index] ?? (group[index] = recruit(scene, name));
    guard.root.setEnabled(true);
    guard.root.rotation.setAll(0);
    guard.root.scaling.setAll(1);
    guard.pose(0, 0, 0);
    for (const mesh of guard.meshes) shadows.addShadowCaster(mesh, false);
    sentries.push(guard);
    return guard;
  }
  function dress(actors: Map<Square, Actor>, mortal: boolean) {
    clear();
    if (!mortal) return;
    for (const unit of actors.values()) {
      close.push(unit);
      unit.base.setEnabled(false);
      unit.body.position.y = unit.role === "n" ? -0.08 : -0.081;
      const white = unit.color === "w";
      const royal = unit.role === "k" || unit.role === "q";
      for (const flank of [-1, 1])
        for (const offset of royal
          ? [-0.245, 0.242]
          : [unit.role === "p" ? -0.153 : 0.193]) {
          const { root } = assign(unit);
          const { x, z } = unit.root.position;
          root.position.set(x + flank * 0.35, 0, z + (white ? 1 : -1) * offset);
          root.rotation.y = (white ? 0 : Math.PI) + flank * 0.12;
        }
    }
  }
  function idle(time: number) {
    close.forEach(
      (unit, i) =>
        (unit.body.rotation.x = 0.006 * Math.sin(time * 0.0018 + i * 2.39)),
    );
    sentries.forEach(({ root }, i) => {
      root.rotation.x = 0.017 * Math.sin(time * 0.0023 + i * 1.62);
      root.rotation.z = 0.009 * Math.sin(time * 0.0016 + i * 2.41);
    });
  }

  function battle(attacker: Actor, defender: Actor) {
    const a = attacker.root.position,
      b = defender.root.position;
    const yaw = Math.atan2(a.x - b.x, a.z - b.z);
    function ranks(leader: Actor, defending: boolean) {
      // A horse can leap intervening ranks. Foot soldiers cannot follow it.
      if (leader.role === "n") return [];
      const angle = yaw + (defending ? Math.PI : 0);
      const count = leader.role === "k" || leader.role === "q" ? 4 : 2;
      return Array.from({ length: count }, (_, i) => {
        const { root, pose } = assign(leader);
        const flank = i % 2 ? 1 : -1;
        const lane = flank * (leader.role === "r" ? 0.421 : 0.345);
        const delay = i * 0.013;
        root.setEnabled(false);
        return (t: number) => {
          const hit = impactFraction("Epic") + delay;
          const loss = defending ? ease((t - hit) / 0.2) : 0;
          const visibility =
            ease((t - 0.105 - delay) / 0.11) *
            (1 - ease((t - 0.73) / 0.125)) *
            (1 - ease((loss - 0.51) / 0.49));
          root.setEnabled(visibility > 0.001);
          if (!root.isEnabled()) return;
          const brace =
            ease((t - 0.23 - delay) / 0.175) * (1 - ease((t - hit) / 0.16));
          const recoil = Math.sin(loss * Math.PI);
          const move = defending
            ? 0
            : Math.sin(33 * t + i * 0.7) * ease(t / 0.24) * (1 - brace);
          const x = lane + flank * (0.1 * loss - 0.05 * brace);
          const z = (i < 2 ? 0.12 : -0.23) + 0.08 * brace - 0.23 * loss;
          const p = leader.root.position;
          root.position.x = p.x + x * Math.cos(angle) + z * Math.sin(angle);
          root.position.z = p.z - x * Math.sin(angle) + z * Math.cos(angle);
          root.rotation.set(
            0.88 * loss,
            angle + flank * (0.12 + 0.41 * loss),
            flank * 0.27 * recoil,
          );
          root.scaling.setAll(visibility);
          pose(move, 0, -0.27 * brace + 0.31 * recoil);
          root.position.y += 0.12 * recoil;
        };
      });
    }
    const formation = [...ranks(attacker, false), ...ranks(defender, true)];
    return (t: number) => {
      for (const animate of formation) animate(t);
    };
  }

  function surrender(king: Actor, t: number) {
    const sign = king.color === "w" ? 1 : -1;
    const { x, z } = king.root.position;
    if (!sentries.length) for (let i = 0; i < 4; i++) assign(king);
    sentries.forEach(({ root, pose }, i) => {
      const flank = i % 2 ? 1 : -1;
      const bow = ease((t - 0.18 - i * 0.07) / 0.31);
      root.position.x = x + flank * 0.356;
      root.position.z = z + sign * (i < 2 ? -0.34 : 0.218);
      root.rotation.y = king.yaw + flank * (0.16 + 0.21 * bow);
      pose(0, bow, 0);
    });
  }
  return { dress, idle, battle, surrender, clear };
}

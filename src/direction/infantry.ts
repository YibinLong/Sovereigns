import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Actor } from "./direct";
import { clamp, ease } from "./timing";

export type Infantry = {
  guard: TransformNode;
  legs: { thigh: TransformNode; shin: TransformNode; boot: TransformNode }[];
};

// Keep the supporting sole fixed in board space while its partner passes.
// The first and last steps start and finish with both feet beside the hips.
export function footstep(
  travel: number,
  length: number,
  leg: number,
  scale = 1,
) {
  const count = Math.max(2, Math.ceil(length / (0.14 * scale)));
  const step = length / count;
  const u = clamp(travel / length) * count;
  const index = Math.min(count - 1, Math.floor(u));
  const t = u - index;
  const swing = index % 2 === leg;
  const plant = (n: number) => (n <= 0 ? 0 : n >= count - 1 ? count : n + 0.5);
  const start = plant(index - 1);
  const end = plant(index + 1);
  const anchor = swing ? start + (end - start) * ease(t) : plant(index);
  return {
    forward: (anchor - u) * step,
    lift: swing ? scale * 0.039 * Math.sin(Math.PI * t) ** 2 : 0,
  };
}

// Both links are .12 tile long for pawns and .18 for rooks. Counter-rotate the
// ankle to keep the sole parallel to the floor at every keyframe.
export function solveLeg(forward: number, drop: number, reach = 0.24) {
  const bend = Math.acos(clamp(Math.hypot(forward, drop) / reach));
  const thigh = -Math.atan2(forward, drop) - bend;
  const shin = 2 * bend;
  return { thigh, shin, boot: -thigh - shin };
}

export function infantryPose(
  unit: Actor,
  travel: number,
  length: number,
  ground: number,
  brace: number,
  strike: number,
  fall: number,
  defend = false,
) {
  const rig = unit.infantry;
  if (!rig || !unit.torso) return;
  const heavy = unit.role === "r";
  const scale = heavy ? 1.5 : 1;
  // Compress the walk cycle on long files to avoid dozens of steps in one beat.
  if (heavy && length > 1.68) {
    travel *= 1.68 / length;
    length = 1.68;
  }
  const reach = 0.24 * scale;
  const settle = Math.max(brace, strike, fall);
  const stride = ease(travel / 0.14) * ease((length - travel) / 0.14);
  const steps = rig.legs.map((_, i) => {
    const { forward, lift } = footstep(travel, length, i, scale);
    return {
      forward: forward + (i ? -0.058 : 0.058) * scale * settle * (1 - stride),
      lift,
    };
  });
  const sway = steps[0].lift - steps[1].lift;
  const sink = 0.095 * ground;
  // Keep the longer reach possible without adding two squats during a charge.
  const crouch = Math.max(
    scale * 0.018 * stride,
    scale * (0.025 * settle + 0.015 * fall),
    ...steps.map(
      ({ forward, lift }) =>
        reach - Math.sqrt(reach ** 2 - forward ** 2) - lift,
    ),
  );
  unit.body.rotation.x = 0;
  unit.body.position.y = -sink - crouch;
  unit.body.position.x = sway * 0.29;
  unit.base.setEnabled(ground < 0.5);
  rig.guard.position.y = 0.181 + 0.043 * brace;
  if (heavy) {
    unit.torso.rotation.x =
      0.12 * brace - 0.41 * strike - 0.09 * stride + 0.54 * fall;
    unit.torso.rotation.y = 0.22 * brace - 0.15 * strike + sway;
    rig.guard.rotation.x = 0.24 * brace + 0.29 * strike - 0.54 * fall;
    rig.guard.rotation.y = 0.12 * brace;
    rig.guard.position.z = -0.036 * strike;
  } else {
    unit.torso.rotation.x =
      -0.13 * stride +
      (defend ? -0.27 : 0.12) * brace -
      0.36 * strike +
      0.63 * fall;
    unit.torso.rotation.y =
      sway * 2 + (defend ? -0.35 : 0.34) * brace - 0.46 * strike;
    rig.guard.rotation.x = 0.49 * brace - 0.28 * strike - 0.83 * fall;
    rig.guard.rotation.y = -0.32 * brace + 0.5 * fall;
  }
  rig.legs.forEach(({ thigh, shin, boot }, i) => {
    const { forward, lift } = steps[i];
    const pose = solveLeg(forward, reach - crouch - lift, reach);
    thigh.rotation.x = pose.thigh;
    shin.rotation.x = pose.shin;
    boot.rotation.x = pose.boot;
  });
}

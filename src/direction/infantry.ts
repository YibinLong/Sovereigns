import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Actor } from "./direct";
import { clamp, ease } from "./timing";

export type Infantry = {
  guard: TransformNode;
  legs: { thigh: TransformNode; shin: TransformNode; boot: TransformNode }[];
};

// Keep the supporting sole fixed in board space while its partner passes.
// The first and last steps start and finish with both feet beside the hips.
export function footstep(travel: number, length: number, leg: number) {
  const count = Math.max(2, Math.ceil(length / 0.14));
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
    lift: swing ? 0.039 * Math.sin(Math.PI * t) ** 2 : 0,
  };
}

// In the exported rig both links are .12 tile long. Counter-rotate the
// ankle to keep the sole parallel to the floor at every keyframe.
export function solveLeg(forward: number, drop: number) {
  const bend = Math.acos(clamp(Math.hypot(forward, drop) / 0.24));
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
  const settle = Math.max(brace, strike, fall);
  const stride = ease(travel / 0.14) * ease((length - travel) / 0.14);
  const steps = rig.legs.map((_, i) => {
    const { forward, lift } = footstep(travel, length, i);
    return {
      forward: forward + (i ? -0.058 : 0.058) * settle * (1 - stride),
      lift,
    };
  });
  const sway = steps[0].lift - steps[1].lift;
  const sink = 0.095 * ground;
  // Keep the longer reach possible without adding two squats during a charge.
  const crouch = Math.max(
    0.018 * stride,
    0.025 * settle + 0.015 * fall,
    ...steps.map(
      ({ forward, lift }) => 0.24 - Math.sqrt(0.24 ** 2 - forward ** 2) - lift,
    ),
  );
  unit.body.rotation.x = 0;
  unit.body.position.y = -sink - crouch;
  unit.body.position.x = sway * 0.29;
  unit.base.setEnabled(ground < 0.5);
  unit.torso.rotation.x =
    -0.13 * stride +
    (defend ? -0.27 : 0.12) * brace -
    0.36 * strike +
    0.63 * fall;
  unit.torso.rotation.y =
    sway * 2 + (defend ? -0.35 : 0.34) * brace - 0.46 * strike;
  rig.guard.rotation.x = 0.49 * brace - 0.28 * strike - 0.83 * fall;
  rig.guard.rotation.y = -0.32 * brace + 0.5 * fall;
  rig.guard.position.y = 0.181 + 0.043 * brace;
  rig.legs.forEach(({ thigh, shin, boot }, i) => {
    const { forward, lift } = steps[i];
    const pose = solveLeg(forward, 0.24 - crouch - lift);
    thigh.rotation.x = pose.thigh;
    shin.rotation.x = pose.shin;
    boot.rotation.x = pose.boot;
  });
}

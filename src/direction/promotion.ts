import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Actor } from "./direct";
import type { effects } from "./effects";
import { clamp, ease, revealAt } from "./timing";

export function blessing(t: number) {
  const distance = Math.abs(t - revealAt);
  return {
    revealed: t >= revealAt,
    strength: ease(t / 0.19) * (1 - ease((t - 0.71) / 0.29)),
    blaze: 1 - ease(distance / 0.165),
    lift: 0.16 * ease(t / 0.41) * (1 - ease((t - revealAt) / 0.385)),
  };
}

export function promote(
  unit: Actor,
  t: number,
  camera: FreeCamera,
  fx: ReturnType<typeof effects>,
  { directed, flashes }: { directed: boolean; flashes: boolean },
) {
  const { lift, blaze, strength, revealed } = blessing(t);
  const point = unit.root.position;
  const sign = unit.color === "w" ? 1 : -1;
  const { x, z } = point;
  unit.body.position.y = lift - (directed ? 0.081 : 0);
  unit.base.setEnabled(!directed);
  unit.body.rotation.x = revealed
    ? -0.18 * ease((t - 0.73) / 0.09) * (1 - ease((t - 0.82) / 0.17))
    : -0.27 * ease(t / 0.39);
  if (unit.arm)
    unit.arm.rotation.x = revealed
      ? 0.32 * (1 - ease((t - revealAt) / 0.44))
      : -0.68 * ease(t / 0.38);
  if (flashes) {
    fx.magic.show(point, unit.color, t, strength, blaze);
    fx.burst(point, clamp((t - revealAt) / 0.54), true);
  }
  if (!directed) return;
  // The camera stands beyond the last rank and looks home toward the patron.
  const advance = ease(t);
  camera.fov = 0.845;
  camera.position.set(
    x - 0.44 * sign,
    0.53 + 0.11 * advance,
    z - sign * (2.33 - 0.27 * advance),
  );
  camera.setTarget(new Vector3(x - 0.44 * sign, 0.666, z));
}

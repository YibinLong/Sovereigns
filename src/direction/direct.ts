import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Square } from "chess.js";
import { coordinates } from "../world/grid";
import type { Accepted } from "../core/match";
import { beat, ease, clamp, contactGap, timings, type Pace } from "./timing";
import type { effects } from "./effects";
import { infantryPose, type Infantry } from "./infantry";
import { mantleMotion, type Drape } from "./mantle";

export type Actor = {
  root: TransformNode;
  arm?: TransformNode;
  torso?: TransformNode;
  infantry?: Infantry;
  mount?: {
    neck: TransformNode;
    tail: TransformNode;
    legs: { upper: TransformNode; lower: TransformNode }[];
  };
  body: TransformNode;
  base: TransformNode;
  role: string;
  color: "w" | "b";
  yaw: number;
  height: number;
  mantle?: (pose?: Drape) => void;
};
export function rest(unit: Actor) {
  unit.mantle?.();
  unit.root.rotation.set(0, unit.yaw, 0);
  unit.root.scaling.setAll(1);
  unit.body.rotation.setAll(0);
  unit.torso?.rotation.setAll(0);
  unit.body.position.setAll(0);
  unit.base.setEnabled(true);
  if (unit.infantry) {
    unit.infantry.guard.rotation.setAll(0);
    unit.infantry.guard.position.y = 0.181;
    unit.infantry.guard.position.z = 0;
    for (const { thigh, shin, boot } of unit.infantry.legs) {
      for (const joint of [thigh, shin, boot]) joint.rotation.setAll(0);
    }
  }
  if (unit.mount) {
    unit.mount.neck.rotation.setAll(0);
    unit.mount.tail.rotation.setAll(0);
    for (const { upper, lower } of unit.mount.legs) {
      upper.rotation.setAll(0);
      lower.rotation.setAll(0);
    }
  }
  if (unit.arm) {
    unit.arm.rotation.setAll(0);
    unit.arm.position.z = 0;
  }
}
function center(square: Square) {
  const { x, z } = coordinates(square);
  return new Vector3(x, 0, z);
}
function shortest(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// One accepted ply owns the actors until its shot ends or is interrupted.
export function direct(
  event: Accepted,
  actors: Map<Square, Actor>,
  camera: FreeCamera,
  fx: ReturnType<typeof effects>,
  mode: Pace,
  { directed = mode === "Epic", flashes = true } = {},
) {
  const { move, capture, rookMove } = event;
  const unit = actors.get(move.from)!;
  const victim = capture && actors.get(capture.square);
  const rook = rookMove && actors.get(rookMove.from);
  const from = center(move.from),
    to = center(move.to);
  const impact = capture ? center(capture.square) : to;
  const intercept = capture && capture.square !== move.to;
  const delta = impact.subtract(from);
  const yaw = Math.atan2(-delta.x, -delta.z);
  const home = camera.position.clone(),
    target = camera.getTarget().clone();
  const sign = Math.sign(home.z);
  const distance = delta.length();
  const combat = !!capture;
  const duration = timings[mode][combat ? "capture" : "move"];
  const cloth = mantleMotion(
    mode,
    combat,
    distance,
    duration,
    unit.role,
    yaw - unit.yaw,
  );
  const crossing = rookMove
    ? coordinates(rookMove.to).x - coordinates(rookMove.from).x
    : 0;
  const escortCloth =
    rook &&
    mantleMotion(
      mode,
      false,
      Math.abs(crossing),
      duration,
      "r",
      Math.sign(crossing) * (unit.color === "w" ? -1 : 1) * 1.18,
    );
  const focusPoint = impact.add(new Vector3(0, 0.38, 0));
  const normal = delta.normalizeToNew();
  const side = normal.x < 0 ? -1 : 1;
  const close = focusPoint.add(
    new Vector3(
      -normal.z * side * sign * 3.25,
      2.25,
      normal.x * side * sign * 3.25,
    ),
  );
  const aim = focusPoint.subtract(normal.scale(0.34));
  const knight = unit.role === "n";
  const magic = unit.role === "q" || unit.role === "b";
  // The close camera looks across the line of travel. Only the portion of
  // the foreground below its sightline to the two champions can occlude them.
  const foreground: { actor: Actor; height: number }[] = [];
  if (directed && combat)
    for (const actor of actors.values()) {
      if (actor === unit || actor === victim) continue;
      const offset = actor.root.position.subtract(impact);
      const along = Vector3.Dot(offset, normal);
      const depth = (offset.z * normal.x - offset.x * normal.z) * side * sign;
      const height = actor.height + 0.04;
      if (
        along > -1.43 &&
        along < 0.55 &&
        depth > 0.25 &&
        (depth * close.y) / 3.25 < height
      )
        foreground.push({ actor, height: actor.root.position.y });
    }
  function clearSightline(focus: number) {
    const sink = ease((focus - 0.52) / 0.4);
    for (const { actor, height } of foreground)
      actor.root.position.y = height - (actor.height + 0.1) * sink;
  }
  return {
    duration,
    frame(t: number) {
      const { advance, strike, windUp, fall, flare, focus } = beat(
        t,
        mode,
        combat,
        distance,
      );
      const turning = ease(t / 0.19) * (1 - ease((t - 0.78) / 0.22));
      unit.mantle?.(t > 0 && t < 1 ? cloth(t) : undefined);
      if (rook && escortCloth)
        rook.mantle?.(t > 0 && t < 1 ? escortCloth(t) : undefined);
      const stride = Math.sin(Math.PI * advance);
      const fast = mode === "Blitz";
      const touch = combat ? (fast ? 0.35 : 0.45) : 0.87;
      const phase = clamp(t / touch);
      const leap = 4 * phase * (1 - phase);
      unit.root.position.copyFrom(Vector3.Lerp(from, to, advance));
      // En passant meets the opposing pawn on this rank before the
      // surviving captain crosses to the empty destination.
      if (intercept)
        unit.root.position.z =
          from.z +
          (to.z - from.z) * clamp((advance - (1 - contactGap)) / contactGap);
      unit.root.rotation.y = unit.yaw + shortest(yaw - unit.yaw) * turning;
      unit.body.position.y =
        (knight ? leap : stride) *
        (knight
          ? 0.96
          : magic
            ? 0.13
            : 0.046 * Math.abs(Math.sin(advance * distance * 8)));
      unit.body.rotation.x = knight
        ? 0.32 * Math.sin(2 * Math.PI * phase) - 0.024 * strike
        : 0.03 * stride + 0.17 * windUp - 0.28 * strike;
      if (knight) {
        // Pitch around the saddle, then absorb the landing through the knees.
        const pitch = unit.body.rotation.x;
        const land = Math.sin(Math.PI * clamp((t - touch) / 0.13));
        const step = combat
          ? ease((t - (fast ? 0.4 : 0.62)) / (fast ? 0.57 : 0.32))
          : 0;
        const lift = Math.sin(Math.PI * step);
        const swing = Math.sin(4 * Math.PI * step) * lift;
        const grounded = ease(t / 0.05) * (1 - ease((t - 0.94) / 0.06));
        unit.base.setEnabled(grounded < 0.5);
        unit.body.position.z = -0.448 * Math.sin(pitch);
        unit.body.position.y +=
          0.448 * (1 - Math.cos(pitch)) -
          0.085 * grounded * (1 - leap) -
          0.013 * land +
          0.026 * Math.abs(swing);
        if (unit.torso)
          unit.torso.rotation.x =
            -0.32 * leap - 0.6 * pitch - 0.14 * land - 0.12 * strike;
        if (unit.mount) {
          unit.mount.neck.rotation.x = 0.13 * leap - 0.29 * land + 0.09 * swing;
          unit.mount.tail.rotation.x = 0.78 * leap + 0.24 * land + 0.19 * lift;
        }
        unit.mount?.legs.forEach(({ upper, lower }, i) => {
          const fore = i < 2;
          const side = i % 2 ? 1 : -1;
          const diagonal = side * (fore ? 1 : -1);
          const reach = fore
            ? -0.92 + 0.58 * ease((phase - 0.43) / 0.4)
            : 0.76 - 1.27 * ease((phase - 0.45) / 0.45);
          const fold = fore ? 1.53 * (1 - ease((phase - 0.4) / 0.32)) : -0.64;
          upper.rotation.x =
            leap * (reach + side * 0.14) +
            diagonal * 0.52 * swing +
            (fore ? -0.42 : 0.23) * land;
          lower.rotation.x =
            leap * fold +
            (fore ? 1 : -1) *
              (0.78 * land +
                0.74 *
                  Math.max(0, diagonal * Math.cos(4 * Math.PI * step)) *
                  lift);
        });
      }
      const ground = ease(t / 0.09) * (1 - ease((t - 0.91) / 0.09));
      if (unit.infantry) {
        const approach = distance - contactGap;
        const closing = combat && advance * distance >= approach - 1e-6;
        const exit = intercept
          ? Math.hypot(contactGap, to.z - from.z)
          : contactGap;
        const length = combat ? (closing ? exit : approach) : distance;
        const travel = closing
          ? ((advance * distance - approach) * exit) / contactGap
          : advance * distance;
        if (intercept && closing) {
          const exitYaw = Math.atan2(-normal.x * contactGap, from.z - to.z);
          unit.root.rotation.y +=
            shortest(exitYaw - yaw) * ease(travel / 0.18) * turning;
        }
        infantryPose(unit, travel, length, ground, windUp, strike, 0);
        if (unit.role === "r")
          unit.root.position.addInPlace(normal.scale(0.16 * strike));
      }
      if (unit.arm) {
        unit.arm.position.z = -0.18 * strike;
        unit.arm.rotation.x = knight
          ? -0.45 * leap - 1.73 * strike
          : 0.64 * windUp - (magic ? 0.67 : 1.11) * strike;
      }
      if (victim) {
        const ward = victim.role === "b" || victim.role === "q";
        const glass = victim.role === "b" && !fast;
        const spell = magic || ward;
        const force = unit.role === "q" ? 1 : unit.role === "b" ? 0.5 : 0;
        if (spell) {
          const rise = ease((t - 0.055) / 0.27);
          const decay = 1 - ease(flare / 0.8);
          if (glass && knight) {
            // Give the horse room to land, recoil and gather for the final stride.
            const resistance =
              0.17 * rise * (1 - ease(flare / 0.65)) +
              0.075 * Math.sin(Math.PI * ease(flare / 0.37));
            unit.root.position.subtractInPlace(normal.scale(resistance));
          }
          if (flashes && glass)
            fx.ward.show(
              impact,
              normal,
              yaw + 0.5 * side * sign,
              victim.color,
              rise,
              flare,
              strike,
            );
          if (flashes && (!glass || magic))
            fx.magic.show(
              impact,
              magic ? unit.color : victim.color,
              t,
              rise * decay,
              strike * 0.31,
              ward ? 1 : 0.77,
            );
          unit.body.position.y += force * 0.17 * windUp;
          unit.body.rotation.y = force * (0.42 * windUp - 0.37 * strike);
          if (magic) unit.base.setEnabled(unit.body.position.y < 0.04);
        }
        victim.root.rotation.y =
          victim.yaw + shortest(yaw + Math.PI - victim.yaw) * turning;
        victim.root.rotation.x = (1.42 - force * 0.83) * fall;
        victim.root.rotation.z = force * 0.81 * fall;
        victim.root.position.copyFrom(impact.add(normal.scale(0.24 * fall)));
        const lift = force * (0.16 * windUp + 0.52 * Math.sin(Math.PI * fall));
        victim.root.position.y = lift - 0.23 * fall;
        victim.root.scaling.setAll(1 - ease((fall - 0.35) / 0.65));
        victim.base.setEnabled(fall === 0 && lift < 0.01);
        if (glass) {
          victim.base.setEnabled(t < 0.055);
          victim.body.position.y = -0.087 * ease((t - 0.055) / 0.14);
        }
        if (victim.infantry)
          infantryPose(
            victim,
            0,
            1,
            ground,
            Math.max(windUp, strike) * (1 - fall),
            0,
            fall,
            true,
          );
        if (victim.arm) {
          if (glass) {
            const brace = ease((t - 0.06) / 0.25) * (1 - fall);
            victim.arm.rotation.x = -0.29 * brace + 0.54 * fall;
            victim.arm.position.z = -0.095 * brace;
            victim.body.rotation.x = -0.09 * brace + 0.23 * fall;
          } else victim.arm.rotation.x = -0.52 * windUp;
        }
        if (flashes && !glass) {
          if (unit.role === "r" && !fast) fx.rubble(impact, normal, flare);
          else fx.burst(impact, flare);
        }
      }
      if (rook && rookMove) {
        // The sentinel crosses on the side facing the opposing army.
        const forward = unit.color === "w" ? -1 : 1;
        const screen = ease(t / 0.32) * (1 - ease((t - 0.72) / 0.28));
        const r = ease((t - 0.04) / 0.88);
        const start = center(rookMove.from),
          end = center(rookMove.to);
        const path = end.x - start.x;
        rook.root.position.copyFrom(Vector3.Lerp(start, end, r));
        rook.root.position.z += forward * 0.36 * screen;
        unit.root.position.z -= forward * 0.35 * screen;
        rook.root.rotation.y =
          rook.yaw + Math.sign(path) * forward * 1.18 * screen;
        infantryPose(
          rook,
          r * Math.abs(path),
          Math.abs(path),
          ground,
          screen,
          0,
          0,
        );
        unit.base.setEnabled(ground < 0.5);
        unit.body.position.y -= 0.081 * ground;
        if (unit.torso) unit.torso.rotation.x = -0.17 * screen;
        if (unit.arm) unit.arm.rotation.x = 0.26 * screen;
      }
      if (directed && combat) {
        clearSightline(focus);
        // Hold both combatants in frame while the mount clears the intervening rank.
        const follow = knight
          ? unit.root.position.subtract(impact).scale(0.46 * leap)
          : Vector3.Zero();
        if (knight) follow.y = 0.23 + 0.48 * leap;
        camera.position.copyFrom(
          Vector3.Lerp(
            home,
            close.add(follow).subtract(normal.scale(0.09)),
            focus,
          ),
        );
        camera.setTarget(Vector3.Lerp(target, aim.add(follow), focus));
      }
    },
    reset() {
      unit.mantle?.();
      rook?.mantle?.();
      clearSightline(0);
      fx.clear();
      camera.position.copyFrom(home);
      camera.setTarget(target);
    },
  };
}

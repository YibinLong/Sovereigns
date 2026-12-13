import "@babylonjs/core/Meshes/instancedMesh";
import type { Square } from "chess.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreatePolyhedron } from "@babylonjs/core/Meshes/Builders/polyhedronBuilder";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import type { Scene } from "@babylonjs/core/scene";
import type { Accepted } from "../core/match";
import { coordinates } from "../world/grid";
import { radiance } from "./radiance";
import { roseWard } from "./ward";

export function effects(scene: Scene) {
  const magic = radiance(scene);
  const ward = roseWard(scene);
  const gold = new StandardMaterial("Embers", scene);
  gold.disableLighting = true;
  gold.emissiveColor = new Color3(1, 0.77, 0.33);
  const wave = CreateTorus(
    "shock",
    { diameter: 1, thickness: 0.026, tessellation: 48 },
    scene,
  );
  wave.material = gold;
  const shard = CreateSphere("ember", { segments: 3, diameter: 0.036 }, scene);
  shard.material = gold;
  const sparks = Array.from({ length: 34 }, (_, i) =>
    i ? shard.createInstance("spark") : shard,
  );
  function burst(point: Vector3, t: number, promotion = false) {
    const visible = t > 0 && t < 1;
    wave.setEnabled(visible);
    wave.position.copyFrom(point);
    wave.position.y = 0.047;
    wave.scaling.set(1.85 * Math.sqrt(t), 1 - t, 1.85 * Math.sqrt(t));
    sparks.forEach((s, i) => {
      s.setEnabled(visible);
      if (!visible) return;
      const a = 2.39996 * i;
      const radius = (0.24 + (i % 9) * 0.084) * t;
      const height = promotion
        ? 1.95 * t
        : 0.45 + (1.3 + (i % 7) * 0.39) * t - 3.96 * t * t;
      s.position.set(
        point.x + Math.cos(a) * radius,
        Math.max(0.03, height),
        point.z + Math.sin(a) * radius,
      );
      s.scaling.set(1 - t, (1 - t) * ((i % 3) + 2), 1 - t);
      s.rotation.z = a;
    });
  }
  // One instanced pool, with a short second bounce as the pieces settle.
  const stone = CreatePolyhedron(
    "Slate fragment",
    { type: 1, size: 0.024 },
    scene,
  );
  const dust = new StandardMaterial("Broken stone", scene);
  const limestone = new Color3(0.63, 0.51, 0.38);
  const slate = new Color3(0.2, 0.24, 0.3);
  dust.specularColor = Color3.Black();
  stone.material = dust;
  const chips = Array.from({ length: 40 }, (_, i) =>
    i ? stone.createInstance("chip") : stone,
  );
  for (const chip of chips) chip.isPickable = false;
  function rubble(point: Vector3, normal: Vector3, t: number) {
    const visible = t > 0 && t < 1;
    dust.diffuseColor = (point.x + point.z) % 2 === 0 ? slate : limestone;
    chips.forEach((chip, i) => {
      chip.setEnabled(visible);
      if (!visible) return;
      const angle = i * 2.39996;
      const speed = 0.62 + (i % 7) * 0.115;
      const range = 0.09 + speed * t * (1 - 0.38 * t);
      const time = t / (0.39 + (i % 6) * 0.069);
      const hop = time < 1 ? time : Math.min(1, (time - 1) * 2.8);
      const height =
        hop * (1 - hop) * (time < 1 ? 0.65 + 0.14 * (i % 9) : 0.13);
      const size = (0.39 + 0.19 * (i % 6)) * Math.min(1, 4 * (1 - t));
      chip.position.set(
        point.x + normal.x * (0.42 * t - 0.2) + range * Math.cos(angle),
        height + 0.019 * size,
        point.z + normal.z * (0.42 * t - 0.2) + range * Math.sin(angle),
      );
      chip.scaling.set(size, size * 0.54, size * 1.38);
      chip.rotation.set(
        angle + t * 8,
        angle,
        Math.min(1, time) * Math.PI * ((i % 5) + 1),
      );
    });
  }
  function clear() {
    magic.clear();
    ward.clear();
    rubble(Vector3.Zero(), Vector3.Zero(), 0);
    burst(Vector3.Zero(), 0);
  }
  clear();
  // A bounded pool of fractures, one per captured square. Rebuild from move history.
  const fissures = new Map<Square, ReturnType<typeof CreateLineSystem>>();
  function scars(history: Accepted[]) {
    const damaged = new Set(
      history.flatMap((e) => (e.capture ? [e.capture.square] : [])),
    );
    for (const [key, crack] of fissures) crack.setEnabled(damaged.has(key));
    for (const square of damaged) {
      if (fissures.has(square)) continue;
      const { x, z } = coordinates(square);
      const lines = Array.from({ length: 7 }, (_, i) => {
        const a = i * 2.4 + x * 3 + z;
        return Array.from({ length: 7 }, (_, j) => {
          const r = j * (0.061 + 0.014 * Math.cos(i));
          const angle = a + 0.16 * Math.sin(i + j * 4);
          return new Vector3(
            x + r * Math.sin(angle),
            0.008,
            z + r * Math.cos(angle),
          );
        });
      });
      const mark = CreateLineSystem("fracture", { lines }, scene);
      mark.color = new Color3(0.13, 0.094, 0.078);
      mark.alpha = 0.68;
      mark.isPickable = false;
      fissures.set(square, mark);
    }
  }
  return { burst, clear, scars, magic, ward, rubble };
}

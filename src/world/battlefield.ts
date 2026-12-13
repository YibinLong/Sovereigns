import type { Color, Square } from "chess.js";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Match } from "../core/match";
import { coordinates } from "./grid";

type Scar = {
  square: Square;
  kind: "hooves" | "seal" | "fracture" | "scuff";
  depth: number;
  seed: number;
  angle: number;
  shield?: Color;
};

// Replay needs neither a second save file nor a server-side effects stream.
// A recapture deepens the mark on that tile and replaces its motif.
export function traces(game: Match) {
  const tiles = new Map<Square, Scar>();
  for (const { capture, move, role, ply } of game.history) {
    if (!capture) continue;
    const { square, piece } = capture;
    const p = coordinates(square),
      from = coordinates(move.from);
    tiles.set(square, {
      square,
      kind:
        role === "n"
          ? "hooves"
          : role === "q" || role === "b"
            ? "seal"
            : role === "r"
              ? "fracture"
              : "scuff",
      depth: Math.min(3, (tiles.get(square)?.depth ?? 0) + 1),
      seed: ply * 137 + square.charCodeAt(0) * 31 + Number(square[1]),
      angle: Math.atan2(p.x - from.x, from.z - p.z),
      shield:
        piece.type === "p" && !game.piece(square) ? piece.color : undefined,
    });
  }
  return [...tiles.values()];
}

const tile = 128;
function paint(ctx: CanvasRenderingContext2D, scar: Scar) {
  const { x, z } = coordinates(scar.square);
  let seed = scar.seed;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  ctx.save();
  ctx.translate((x + 4) * tile, (z + 4) * tile);
  // Leave the outer gold inlay clear of soot, even on dark squares.
  ctx.scale(0.94, 0.94);
  const heavy = scar.kind === "fracture";
  const magic = scar.kind === "seal";
  ctx.rotate(scar.angle);
  ctx.lineCap = "round";
  const haze = ctx.createRadialGradient(0, 0, 4, 0, 0, 59);
  haze.addColorStop(0, "rgba(21,13,15,.58)");
  haze.addColorStop(0.57, magic ? "rgba(47,19,21,.38)" : "rgba(35,24,21,.23)");
  haze.addColorStop(1, "rgba(29,16,10,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(-60, -60, 120, 120);
  // Pale chipped edges catch the sun on the lip of each dark incision.
  function groove(path: Path2D, width: number) {
    ctx.save();
    ctx.translate(0.55, 1.1);
    ctx.strokeStyle = "rgba(255,231,189,.36)";
    ctx.lineWidth = width + 0.6;
    ctx.stroke(path);
    ctx.restore();
    ctx.strokeStyle = "rgba(17,11,13,.78)";
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  const rays = (heavy ? 10 : magic ? 3 : 5) + scar.depth;
  for (let i = 0; i < rays; i++) {
    const a = ((i + random() * 0.63) * 2 * Math.PI) / rays;
    const extent = (heavy ? 59 : 51) * (0.61 + 0.39 * random());
    const path = new Path2D();
    path.moveTo(0, 0);
    for (let n = 1; n <= 7; n++) {
      const d = (n * extent) / 7;
      const b = a + (random() - 0.5) * 0.29;
      const u = d * Math.sin(b),
        v = d * Math.cos(b);
      path.lineTo(u, v);
      if (n === 5 && (heavy || i % 2 === 0)) {
        path.lineTo(u + 10 * Math.sin(b + 0.76), v + 10 * Math.cos(b + 0.76));
        path.moveTo(u, v);
      }
    }
    groove(path, (heavy ? 1.65 : 0.72) + 0.17 * scar.depth);
  }
  if (magic) {
    const ring = new Path2D();
    for (const r of [30, 47]) {
      ring.moveTo(r, 0);
      ring.arc(0, 0, r, 0, 2 * Math.PI);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const at = (r: number, t: number) =>
        [Math.cos(t) * r, Math.sin(t) * r] as const;
      ring.moveTo(...at(33, a));
      ring.lineTo(...at(39, a + 0.093));
      ring.lineTo(...at(44, a));
      ring.lineTo(...at(39, a - 0.093));
      ring.closePath();
    }
    groove(ring, 1.9);
  }
  if (scar.kind === "hooves") {
    for (const s of [-1, 1])
      for (const row of [-1, 1]) {
        const shoe = new Path2D();
        shoe.ellipse(
          19 * s,
          25 * row + 6 * s,
          8,
          10,
          0.08 * s,
          Math.PI / 2 + 0.68,
          Math.PI * 2.5 - 0.68,
        );
        groove(shoe, 4);
      }
  }
  for (let i = 0; i < (heavy ? 125 : 65); i++) {
    const a = random() * Math.PI * 2,
      r = Math.sqrt(random()) * 56;
    const size = (heavy ? 3 : 2) * random();
    ctx.fillStyle = i % 4 ? "rgba(24,17,15,.48)" : "rgba(255,232,200,.51)";
    ctx.fillRect(r * Math.cos(a), r * Math.sin(a), size, size * 0.74);
  }
  ctx.restore();
}

export function battlefield(
  scene: Scene,
  restore: (draw: (ctx: CanvasRenderingContext2D) => void) => void,
) {
  let painted = "[]";
  let previous = "[]";
  const shields: Record<Color, TransformNode[]> = { w: [], b: [] };
  function salvage(color: Color) {
    const source = scene.getTransformNodeByName(color + "EscortGuard")!;
    const root = source.instantiateHierarchy(null, {
      doNotInstantiate: false,
    })!;
    // A null clone parent retains the original disabled escort.
    root.parent = null;
    root.rotationQuaternion = null;
    for (const mesh of root.getChildMeshes()) mesh.isPickable = false;
    return root;
  }
  return (game: Match) => {
    const marks = traces(game);
    const key = JSON.stringify(marks);
    if (key === previous) return;
    previous = key;
    const pigment = JSON.stringify(marks, [
      "square",
      "kind",
      "depth",
      "seed",
      "angle",
    ]);
    if (painted !== pigment) {
      restore((ctx) => {
        for (const mark of marks) paint(ctx, mark);
      });
      painted = pigment;
    }
    for (const shield of [...shields.w, ...shields.b]) shield.setEnabled(false);
    const used = { w: 0, b: 0 };
    for (const { square, shield, angle, seed } of marks) {
      if (!shield) continue;
      const index = used[shield]++;
      const root = (shields[shield][index] ??= salvage(shield));
      const { x, z } = coordinates(square);
      const a = angle + seed * 0.63;
      root.setEnabled(true);
      root.position.set(
        x + 0.285 * Math.sin(a),
        0.019,
        z + 0.285 * Math.cos(a),
      );
      root.rotation.set(Math.PI / 2, a, 0);
    }
  };
}

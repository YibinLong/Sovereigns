import { beat, clamp, ease, type Pace } from "./timing";

// A damped chain of tangent angles runs from the pinned collar to the hem.
// Integrate at a fixed rate once per shot. Scrubbing, frame drops and a skip
// then sample the same path without carrying velocity into the next move.
const links = 12;
// Displacement followed by sine/cosine pairs for pitch and roll.
const stride = 7;
export type Drape = Float32Array;
export function mantleMotion(
  mode: Pace,
  combat: boolean,
  distance: number,
  duration: number,
  role: string,
  turn: number,
) {
  const steps = Math.max(60, Math.ceil(duration * 0.12));
  const dt = 1 / steps;
  const angle = new Float64Array(links + 1),
    velocity = angle.slice();
  const path: Drape[] = [];
  let previous = 0;
  for (let step = 0; step <= steps; step++) {
    const t = step * dt;
    const { advance, strike, windUp } = beat(t, mode, combat, distance);
    const speed = (advance - previous) / dt;
    previous = advance;
    const wake = Math.min(1, speed * Math.sqrt(distance) * 0.38);
    const gust =
      role === "n" ? 0.98 : role === "q" ? 0.88 : role === "r" ? 0.43 : 0.63;
    const force = gust * (wake + 0.42 * windUp + 0.63 * strike);
    const settle = 1 - ease((t - 0.79) / 0.21);
    const row = new Float32Array((links + 1) * stride);
    row[4] = row[6] = 1;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 1; i <= links; i++) {
      const f = i / links;
      const target = force * (0.16 + 0.94 * f) + 0.31 * angle[i - 1];
      // In normalized shot time, the lighter shoulder folds respond first.
      const k = 55 - 31 * f;
      velocity[i] +=
        dt * (k * k * (target - angle[i]) - 1.21 * k * velocity[i]);
      angle[i] = Math.max(0, angle[i] + dt * velocity[i]);
      const pitch = Math.min(1.12, angle[i]) * settle;
      const roll =
        pitch * 0.32 * (Math.sin(12 * t - 4 * f) + Math.sin(turn) * 0.64);
      const s = Math.sin(pitch),
        c = Math.cos(pitch);
      // Rotate the rest tangent (0,-1,.16) before accumulating each link.
      const drop = c - 0.16 * s;
      x += (drop * Math.sin(roll)) / links;
      y += (1 - drop * Math.cos(roll)) / links;
      z += (s + 0.16 * (c - 1)) / links;
      const at = i * stride;
      row[at] = x;
      row[at + 1] = y;
      row[at + 2] = z;
      row[at + 3] = s;
      row[at + 4] = c;
      row[at + 5] = Math.sin(roll);
      row[at + 6] = Math.cos(roll);
    }
    path.push(row);
  }
  const out = new Float32Array(path[0].length);
  return (t: number) => {
    const frame = clamp(t) * steps;
    const i = Math.min(steps - 1, Math.floor(frame)),
      w = frame - i;
    for (let j = 0; j < out.length; j++)
      out[j] = path[i][j] * (1 - w) + path[i + 1][j] * w;
    return out;
  };
}

// Use the same height field for pleats, border and insignia. All positions
// are in the original GLB frame, where the back of a champion faces +Z.
export function bend(
  drape: Drape,
  top: number,
  length: number,
  base: Float32Array,
  normals: Float32Array,
  positions: Float32Array,
  rotated: Float32Array,
) {
  for (let i = 0; i < base.length; i += 3) {
    const depth = clamp((top - base[i + 1]) / length) * links;
    const band = Math.min(links - 1, Math.floor(depth)),
      w = depth - band;
    const at = band * stride;
    const sample = (j: number) =>
      drape[at + j] * (1 - w) + drape[at + stride + j] * w;
    const s = sample(3),
      c = sample(4);
    positions[i] = base[i] + length * sample(0);
    positions[i + 1] = base[i + 1] + length * sample(1);
    positions[i + 2] = base[i + 2] + length * sample(2);
    const y = normals[i + 1] * c + normals[i + 2] * s;
    rotated[i] = normals[i] * sample(6) - y * sample(5);
    rotated[i + 1] = normals[i] * sample(5) + y * sample(6);
    rotated[i + 2] = normals[i + 2] * c - normals[i + 1] * s;
  }
}

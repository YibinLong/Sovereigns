type Tint = [number, number, number];
type Point = [number, number, number];
type Face = (
  a: Point,
  b: Point,
  c: Point,
  d: Point,
  color: Tint,
  kind: number,
) => void;

// The river and its two banks share a centerline. Depth increases away
// from the throne. The host shader turns the whole valley with the seat.
export function riverX(depth: number) {
  return (
    -Math.max(0, depth - 22) * 0.62 -
    2.18 * Math.exp(-((depth - 20.3) ** 2) / 9) -
    5.7 -
    0.13 * (depth - 9) +
    1.26 * Math.sin((depth - 10) * 0.59)
  );
}

export function buildValley(face: Face) {
  let seed = 437;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rock: Tint = [0.285, 0.252, 0.263],
    wall: Tint = [0.41, 0.362, 0.315],
    roof: Tint = [0.19, 0.135, 0.212],
    gilt: Tint = [0.72, 0.52, 0.31];
  const water = -1.52;
  // Material tags below -2 are reserved for the valley. Each face has
  // its own normal, including the cleaved facets of the basalt pillars.
  function pier(
    x: number,
    z: number,
    base: number,
    height: number,
    width: number,
    top: number,
    c: Tint,
    n = 4,
    kind = -4,
  ) {
    const ring = (i: number, r: number, y: number): Point => {
      const a = (2 * Math.PI * (i + 0.5)) / n;
      return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
    };
    const radius = width / (2 * Math.cos(Math.PI / n));
    for (let i = 0; i < n; i++) {
      const a = ring(i, radius * top, base + height),
        b = ring(i + 1, radius * top, base + height);
      face(ring(i, radius, base), ring(i + 1, radius, base), b, a, c, kind);
      if (i > 0 && i < n - 1)
        face(a, b, ring(0, radius * top, base + height), a, c, kind);
    }
  }
  function tower(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    spire: boolean,
  ) {
    pier(x, z, y - 0.18, h + 0.18, w, 0.94, wall);
    pier(x, z, y + h - 0.047, 0.048, w * 1.11, 1, gilt);
    pier(
      x,
      z,
      y + h,
      spire ? h * 0.64 : w * 0.48,
      w * 1.04,
      spire ? 0.045 : 0.48,
      roof,
    );
    if (spire) pier(x, z, y + h * 1.63, h * 0.21, w * 0.085, 0.12, gilt);
    const front = z + w * 0.51;
    for (let j = 0; j < 3; j++) {
      const s = y + h - 0.105 - j * 0.101;
      if (s < y) break;
      for (let i = -1; i <= 1; i++) {
        if (random() < 0.43) continue;
        const l = x + i * w * 0.26,
          r = l + Math.min(0.023, w * 0.14);
        face(
          [l, s, front],
          [r, s, front],
          [r, s + 0.041, front],
          [l, s + 0.041, front],
          [1, 0.71, 0.32],
          -5,
        );
      }
    }
  }
  // Connect banks with a row of vaulted spans. The soffit is visible
  // through each opening from the low exploration camera.
  function bridge(depth: number, level: number, count: number) {
    const center = riverX(depth),
      span = 5.6 / count,
      z = -depth;
    for (let k = 0; k <= count; k++) {
      const x = center + (k - count / 2) * span;
      pier(x, z, water - 0.13, level - water + 0.14, 0.235, 0.64, wall);
      pier(x, z, level, 0.104, 0.217, 0.68, gilt);
      if (k === count) break;
      const arch = (i: number, d: number): Point => {
        const a = (Math.PI * i) / 12;
        return [
          x + span * (0.5 - 0.5 * Math.cos(a)),
          level - 0.18 - span * 0.57 * (1 - Math.sin(a)),
          z + d,
        ];
      };
      for (let i = 0; i < 12; i++) {
        const a = arch(i, 0.09),
          b = arch(i + 1, 0.09),
          c = arch(i + 1, -0.09),
          d = arch(i, -0.09);
        face(a, b, [b[0], level, b[2]], [a[0], level, a[2]], wall, -4);
        face(a, b, c, d, roof, -4);
        face(c, d, [d[0], level, d[2]], [c[0], level, c[2]], wall, -4);
      }
      face(
        [x, level, z + 0.09],
        [x + span, level, z + 0.09],
        [x + span, level, z - 0.09],
        [x, level, z - 0.09],
        gilt,
        -4,
      );
    }
  }
  // Roll the far end out of sight behind the last ridge.
  const horizon = (d: number) => 0.23 * Math.max(0, d - 25) ** 2;
  const shore = (d: number, side: number): Point => [
    riverX(d) + side * 2.28,
    water - horizon(d),
    -d,
  ];
  for (let step = 0; step < 100; step++) {
    const d = 8 + step * 0.25;
    face(
      shore(d, -1),
      shore(d, 1),
      shore(d + 0.25, 1),
      shore(d + 0.25, -1),
      [0.47, 0.42, 0.39],
      -6,
    );
  }

  bridge(13.6, -0.21, 6);
  bridge(20.3, -0.65, 8);
  // A broken slope on either side of the channel rises in narrow shelves.
  for (const side of [-1, 1]) {
    let previous: Point[] = [];
    for (let i = 0; i <= 125; i++) {
      const d = 8 + i * 0.2;
      const row: Point[] = [];
      const width = 1.45 + 0.26 * Math.sin(d * 1.39) + 0.27 * random();
      const crossing = Math.min(Math.abs(d - 13.6), Math.abs(d - 20.3));
      const relief = Math.min(1, (d - 8) * 0.58, (33 - d) * 0.37);
      for (let j = 0; j <= 22; j++) {
        const offset = j * 0.32;
        const peak = Math.exp(-((offset - 4) ** 2) / 6);
        const ledge =
          0.12 * Math.sin(4.5 * offset + d) +
          0.12 * Math.sin(1.85 * d - offset) +
          random() * 0.24;
        const slope =
          peak * (0.27 + 0.25 * Math.cos(d * 0.77)) +
          0.16 * Math.cos(d * 0.89 + offset);
        const rise =
          Math.max(0, Math.min(1, (offset - 0.7) * 1.5)) *
          (0.19 + slope + ledge);
        const ramp =
          Math.exp(-crossing * crossing * 1.82) *
          Math.min(1, Math.max(0, offset - 1.23));
        const y =
          water -
          0.34 +
          relief *
            (0.38 +
              rise +
              ramp * 0.93 +
              (side === 1 ? 1.06 * Math.exp(-((d - 26) ** 2) / 5) * peak : 0));
        const x = riverX(d) + side * (width + offset - 0.65 + random() * 0.14);
        const gorge =
          side > 0
            ? Math.max(0, 13.6 - d) * Math.max(0, Math.min(1, x + 3.8))
            : 0;
        row.push([
          x,
          (j === 0 ? -3 : y) -
            horizon(d) -
            0.14 * Math.max(0, j - (side > 0 ? 12 : 15)) ** 2 -
            gorge * 0.88,
          -d + 0.14 * random(),
        ]);
        if (j && i)
          face(previous[j - 1], row[j - 1], row[j], previous[j], rock, -3);
      }
      previous = row;
    }
  }
  // Terraced outcrops with a high sanctuary above each settlement.
  function citadel(x: number, depth: number, y: number, r: number) {
    for (let i = 0; i < 125; i++) {
      const a = i * 2.39996;
      const t = Math.sqrt(i / 125);
      const px = x + r * t * Math.cos(a),
        pz = -depth + r * t * Math.sin(a);
      const level = y - t * 1.43 + 0.26 * random();
      const w = (0.22 + 0.18 * random()) * r;
      // Continue the cliffs below the bridges, even at ultrawide aspect ratios.
      pier(px, pz, -26, level + 26, w, 0.67 + random() * 0.26, rock, 5, -3);
      if (t < 0.83 && random() < 0.77) {
        const h = 0.095 + random() * 0.34 + (1 - t) * 0.17;
        tower(px, pz, level, w * 0.32, h, random() < 0.26);
      }
    }
    pier(x, -depth, y - 0.23, 0.4, 0.95, 0.91, wall, 8);
    tower(x, -depth, y + 0.17, 0.33, 0.68, true);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        tower(
          x + 0.34 * a,
          -depth + 0.34 * b,
          y + 0.14,
          0.135,
          0.33 + 0.33 * random(),
          true,
        );
  }

  citadel(-1.77, 16.3, 0.28, 2.64);
  citadel(-11.98, 13.1, -0.55, 2.88);
  citadel(-13.23, 19.15, -0.75, 1.63);
  citadel(13.8, 15.3, -0.87, 3.22);
  citadel(4.24, 12.2, -1.57, 1.95);
  // Sheets of water accelerate over the spillways. Independent
  // strips break up the lip and give the spray an irregular silhouette.
  function cascade(x: number, z: number, y: number, width: number) {
    pier(x, z - 0.31, -4, y + 4, width * 1.59, 0.92, rock, 6, -3);
    const strands = 23;
    for (let i = 0; i < strands; i++) {
      if (random() < 0.09) continue;
      const px = x + width * (i / strands - 0.5);
      const speed = 0.71 + 0.31 * random();
      const shade = 0.55 + 0.38 * random();
      const tint: Tint = [shade * 0.91, shade * 0.93, shade];
      const lane = (t: number, s: number): Point => [
        px + (s * width) / strands + 0.019 * Math.sin(t * 5 + i),
        y - 3.3 * t * t,
        z + speed * t,
      ];
      for (let step = 0; step < 10; step++) {
        const a = step / 10,
          b = a + 0.1;
        face(lane(a, 0), lane(a, 1), lane(b, 1), lane(b, 0), tint, -7);
      }
    }
  }
  cascade(-2.58, -13.44, -0.3, 0.53);
  cascade(-1.86, -13.59, -0.43, 0.26);
  cascade(-10.54, -11.5, -0.98, 0.42);
  cascade(11.84, -12.54, -1.27, 0.53);
}

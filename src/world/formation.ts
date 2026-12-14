import { buildValley } from "./valley";

type Tint = [number, number, number];
const gold: Tint = [0.85, 0.59, 0.29],
  stone: Tint = [0.36, 0.292, 0.255],
  shadow: Tint = [0.139, 0.139, 0.174];

export function buildHostGeometry() {
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  let seed = 1307;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function vertex(
    x: number,
    y: number,
    z: number,
    c: Tint,
    weight = 0,
    phase = 0,
    u = -1,
  ) {
    positions.push(x, y, z);
    colors.push(...c, weight);
    uvs.push(u, phase);
  }
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, c, c, d, a);
  }
  // Tapered round or square sections. The square section spans the full bounds.
  function shaft(
    x: number,
    z: number,
    y: number,
    h: number,
    w: number,
    d: number,
    color: Tint,
    top = 1,
    phase = 0,
    sway = 0,
    n = 4,
  ) {
    const start = positions.length / 3;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * 2 * Math.PI) / n;
      const dx = (0.5 * w * Math.cos(a)) / Math.cos(Math.PI / n),
        dz = (0.5 * d * Math.sin(a)) / Math.cos(Math.PI / n);
      vertex(x + dx, y, z + dz, color, h < 0.08 ? sway : 0, phase);
      vertex(x + dx * top, y + h, z + dz * top, color, sway, phase);
    }
    for (let i = 0; i < n; i++) {
      const a = start + i * 2,
        b = start + ((i + 1) % n) * 2;
      quad(a, b, b + 1, a + 1);
      if (i > 0 && i < n - 1) indices.push(start + 1, a + 1, b + 1);
    }
  }
  function standard(
    x: number,
    y: number,
    z: number,
    size: number,
    cloth: Tint,
  ) {
    const pole = positions.length / 3;
    shaft(x, z, y, 1.33 * size, 0.023, 0.023, gold);
    shaft(x, z, y + 1.32 * size, 0.127 * size, 0.081, 0.081, gold, 0.03);
    const start = positions.length / 3;
    // Negative alpha carries the same deck pivot on pole, finial and fabric.
    for (let k = pole; k < start; k++) colors[4 * k + 3] = y;
    for (let i = 0; i <= 24; i++)
      for (let j = 0; j <= 12; j++) {
        const u = i / 24,
          v = j / 12;
        const tail =
          Math.max(0, u - 0.63) *
          (0.93 * Math.sin(Math.PI * v) ** 2 +
            0.16 * Math.sin(4 * Math.PI * v) ** 2);
        vertex(
          x + size * 0.82 * (u - tail),
          y + size * (1.285 - 0.55 * v),
          z,
          cloth,
          y,
          v,
          u,
        );
        const k = start + 13 * i + j;
        if (i && j) quad(k - 14, k - 1, k, k - 13);
      }
  }
  // Arch spandrels on the long sides of the processional roads.
  function arch(x: number, z: number, y: number, span: number, depth: number) {
    const start = positions.length / 3;
    for (let i = 0; i <= 18; i++) {
      const a = (i * Math.PI) / 18;
      const px = x + Math.cos(a) * span * 0.46;
      const bottom = y - 1.62 + Math.sin(a) * 1.32;
      for (const s of [-1, 1]) {
        const pz = z + s * depth * 0.5;
        vertex(px, bottom, pz, shadow);
        vertex(px, bottom + 0.085, pz, gold);
        vertex(px, y, pz, stone);
      }
      if (!i) continue;
      const k = start + i * 6;
      for (const j of [0, 1, 3, 4])
        quad(k + j - 6, k + j - 5, k + j + 1, k + j);
      quad(k - 6, k - 3, k + 3, k);
    }
  }
  function road(x: number, y: number, z: number, width: number, depth: number) {
    shaft(x, z, y - 0.19, 0.19, width, depth, stone);
    shaft(x, z, y - 0.15, 0.029, width + 0.025, depth + 0.024, gold);
    // A low cornice separates the front row of boots from the arches.
    for (const side of [-1, 1]) {
      const edge = z + side * depth * 0.5;
      shaft(x, edge, y - 0.07, 0.113, width, 0.089, shadow);
      shaft(x, edge, y + 0.041, 0.017, width, 0.104, gold);
      for (let i = 0; i < Math.round(width / 0.18); i++) {
        shaft(
          x - width / 2 + i * 0.18,
          edge,
          y - 0.088,
          0.115,
          0.067,
          0.115,
          stone,
        );
      }
    }
    const count = Math.round(width / 1.9);
    const span = width / count;
    for (let i = 0; i <= count; i++) {
      const px = x - width / 2 + i * span;
      shaft(px, z, y - 6, 5.9, 0.24, depth, stone);
      shaft(px, z, y - 1.67, 0.15, 0.395, depth + 0.09, gold);
      shaft(px, z, y - 0.36, 0.21, 0.36, depth + 0.12, shadow);
      for (const side of [-1, 1]) {
        const edge = z + side * depth * 0.5;
        shaft(px, edge, y - 2.46, 2.52, 0.14, 0.19, stone, 0.79, 0, 0, 8);
        shaft(px, edge, y - 0.35, 0.092, 0.185, 0.215, gold);
        shaft(px, edge, y + 0.038, 0.183, 0.157, 0.169, gold, 0.03, 0, 0, 8);
      }
      if (i < count) arch(px + span / 2, z, y - 0.18, span, depth);
    }
  }
  for (const faction of [-1, 1]) {
    const dawn = faction > 0;
    const cloth: Tint = dawn ? [0.068, 0.156, 0.327] : [0.405, 0.045, 0.063];
    const metal: Tint = dawn ? [0.815, 0.723, 0.54] : [0.35, 0.337, 0.394];
    const trim: Tint = dawn ? gold : [0.77, 0.742, 0.697];
    function formation(
      x: number,
      y: number,
      z: number,
      files: number,
      ranks: number,
    ) {
      for (let i = 0; i < files; i++)
        for (let j = 0; j < ranks; j++) {
          const boots = positions.length / 3;
          const px = x + (i - (files - 1) / 2) * 0.166 + 0.023 * random();
          const pz = z + (j - (ranks - 1) / 2) * 0.185 + 0.024 * random();
          const phase = random() * 6.283;
          const h = 0.254 + random() * 0.039;
          // The first rank of each cohort presents its colors to the field.
          if (j === (dawn ? 0 : ranks - 1)) {
            shaft(
              px - 0.022,
              pz - faction * 0.05,
              y + 0.041,
              0.148,
              0.088,
              0.034,
              trim,
              1.19,
              phase,
              0.33,
            );
            shaft(
              px - 0.022,
              pz - faction * 0.056,
              y + 0.057,
              0.119,
              0.074,
              0.035,
              cloth,
              1.14,
              phase,
              0.33,
            );
          }
          shaft(px, pz, y, 0.123, 0.078, 0.066, shadow, 0.85);
          shaft(
            px,
            pz,
            y + 0.063,
            h - 0.123,
            0.122,
            0.078,
            cloth,
            0.76,
            phase,
            0.3,
          );
          shaft(
            px,
            pz,
            y + h - 0.116,
            0.067,
            0.133,
            0.095,
            metal,
            0.67,
            phase,
            0.4,
          );
          shaft(
            px,
            pz,
            y + h - 0.054,
            0.036,
            0.071,
            0.073,
            shadow,
            1,
            phase,
            0.44,
          );
          shaft(
            px,
            pz,
            y + h - 0.021,
            0.05,
            0.081,
            0.084,
            trim,
            0.32,
            phase,
            0.48,
          );
          if ((i + j) % 3 !== 0) {
            const height = h + 0.09 + random() * 0.149;
            shaft(
              px + 0.061,
              pz,
              y + 0.076,
              height,
              0.012,
              0.012,
              shadow,
              0.8,
              phase,
              1,
            );
            shaft(
              px + 0.061,
              pz,
              y + 0.076 + height,
              0.075,
              0.026,
              0.026,
              trim,
              0.01,
              phase,
              1,
            );
          }
          // Encode each soldier's height above the deck in unused negative U.
          // Boots stay planted during both the salute and the bow.
          for (let k = boots; k < positions.length / 3; k++)
            uvs[2 * k] = -0.1 - (positions[3 * k + 1] - y);
        }
    }
    for (const flank of [-1, 1]) {
      for (let tier = 0; tier < 2; tier++) {
        const x = flank * (7.54 + tier * 0.52);
        const y = -0.77 + tier * 0.16;
        const z = faction * (5.65 + tier * 1.56);
        road(x, y, z, 5.47, 1.57);
        for (let block = -1; block <= 1; block++) {
          const px = x + block * 1.82;
          formation(px, y, z, 9, 7);
          const bearer = tier === 0 ? block !== 0 : block === 0;
          if (bearer) standard(px - 0.24, y, z, tier ? 0.79 : 0.94, cloth);
        }
      }
      const x = flank * 6.49,
        z = faction * 2.51;
      road(x, -1.13, z, 1.69, 4.25);
      formation(x, -1.13, z, 8, 21);
      standard(x - 0.54, -1.13, faction * 1.24, 1.06, cloth);
    }
    for (let i = 0; i < 21; i++) {
      const x = faction * (6.33 + 0.24 * i + random() * 0.68);
      const z = faction * (13 + 2 * random());
      const y = 2.9 + 0.29 * Math.sin(i * 0.55) + random() * 0.45;
      const phase = 6.28 * random();
      const size = 0.09 + 0.085 * random();
      for (const wing of [-size, size]) {
        const k = positions.length / 3;
        vertex(x, y, z, shadow, 0, phase, -2);
        vertex(x + wing * 0.53, y + 0.039, z, shadow, 0.28, phase, -2);
        vertex(x + wing, y + 0.017, z - 0.062, shadow, 1, phase, -2);
        vertex(x + wing * 0.48, y + 0.009, z - 0.053, shadow, 0.28, phase, -2);
        vertex(x, y - 0.032, z - 0.048, shadow, 0, phase, -2);
        quad(k, k + 1, k + 3, k + 4);
        indices.push(k + 1, k + 2, k + 3);
      }
    }
  }

  buildValley((a, b, c, d, color, kind) => {
    const start = positions.length / 3;
    for (const point of [a, b, c]) vertex(...point, color, 0, 0, kind);
    if (d === a) indices.push(start, start + 1, start + 2);
    else {
      vertex(...d, color, 0, 0, kind);
      quad(start, start + 1, start + 2, start + 3);
    }
  });
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
  };
}

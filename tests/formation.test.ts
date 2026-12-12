import { expect, test } from "vitest";
import { buildHostGeometry } from "../src/world/formation";

test("the entire host fits one indexed draw with valid attributes and stays outside the board", () => {
  const { positions, colors, uvs, indices } = buildHostGeometry();
  const count = positions.length / 3;
  expect(colors.length).toBe(count * 4);
  expect(uvs.length).toBe(count * 2);
  expect(indices.length % 3).toBe(0);
  expect(indices.every((i) => i < count)).toBe(true);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(colors.every(Number.isFinite)).toBe(true);
  expect(uvs.every(Number.isFinite)).toBe(true);
  for (let i = 0; i < count; i++) {
    const x = Math.abs(positions[3 * i]),
      z = Math.abs(positions[3 * i + 2]);
    if (Math.max(x, z) < 4.3) throw Error("Host vertex inside terrace: " + i);
  }
});

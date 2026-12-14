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

test("standard pivots and planted boots survive the formation worker encoding", () => {
  const { positions, colors, uvs } = buildHostGeometry();
  const feet = [0, 0],
    poles = [0, 0],
    edges = [0, 0];
  for (let i = 0; i < positions.length / 3; i++) {
    const side = positions[3 * i + 2] > 0 ? 1 : 0;
    const u = uvs[2 * i],
      deck = colors[4 * i + 3],
      y = positions[3 * i + 1];
    if (Math.abs(u + 0.1) < 0.00001) feet[side]++;
    if (deck < 0) {
      if (y === deck) poles[side]++;
      if (u === 0) edges[side]++;
      if (y < deck || (u < 0 && u !== -1))
        throw Error("Invalid standard pivot");
    } else if (u >= 0) throw Error("Missing cloth pivot");
  }
  // Four corner vertices per foot section and pole, 13 per pinned seam.
  expect(feet).toEqual([1092 * 4, 1092 * 4]);
  expect(poles).toEqual([8 * 4, 8 * 4]);
  expect(edges).toEqual([8 * 13, 8 * 13]);
});

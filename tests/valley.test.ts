import { test, expect } from "vitest";
import { buildValley, riverX } from "../src/world/valley";

test("the river follows continuous banks under both crossings", () => {
  let left: number[] | undefined, right: number[] | undefined;
  const crossings = new Set<number>();
  buildValley((a, b, c, d, _, kind) => {
    if (kind === -6) {
      if (left) expect(a).toEqual(left);
      if (right) expect(b).toEqual(right);
      expect(a[0]).toBeLessThan(riverX(-a[2]));
      expect(b[0]).toBeGreaterThan(riverX(-a[2]));
      expect(c[2]).toBeLessThan(a[2]);
      left = d;
      right = c;
    }
    // Stone decks cross the channel above the waterline.
    if (
      kind === -4 &&
      b[0] - a[0] > 0.6 &&
      a[1] === b[1] &&
      a[2] === b[2] &&
      Math.abs(d[2] - a[2] + 0.18) < 1e-6
    ) {
      const depth = -(a[2] + d[2]) / 2;
      if (a[0] <= riverX(depth) && b[0] >= riverX(depth) && a[1] > -1.52)
        crossings.add(depth);
    }
  });
  expect(left?.[2]).toBe(-33);
  expect(crossings.size).toBe(2);
});

test("the valley stays behind the ranks and contains no collapsed faces", () => {
  let minimum = Infinity,
    nearest = -Infinity;
  const tags = new Set<number>();
  buildValley((a, b, c, d, _, kind) => {
    tags.add(kind);
    nearest = Math.max(nearest, a[2], b[2], c[2], d[2]);
    function triangle(u: number[], v: number[]) {
      const [x, y, z] = u.map((n, i) => n - a[i]);
      const [p, q, r] = v.map((n, i) => n - a[i]);
      minimum = Math.min(
        minimum,
        Math.hypot(y * r - z * q, z * p - x * r, x * q - y * p),
      );
    }
    triangle(b, c);
    if (d !== a) triangle(c, d);
  });
  expect(tags).toEqual(new Set([-3, -4, -5, -6, -7]));
  expect(minimum).toBeGreaterThan(1e-10);
  expect(nearest).toBeLessThan(-7.5);
});

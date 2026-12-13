import { test, expect } from "vitest";
import { Viewpoint } from "../src/world/perspective";

test("the ground camera faces the home army and stays between files and ranks", () => {
  const v = new Viewpoint();
  for (const flip of [true, false]) {
    v.set("mortal", flip);
    const { eye, target } = v.pose(1.6);
    expect(Math.sign(target.z - eye.z)).toBe(flip ? -1 : 1);
    for (const key of ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]) {
      for (let i = 0; i < 10; i++) v.walk(key);
      expect(Math.abs(v.z)).toBe(3);
      expect(Number.isInteger(v.x) && Number.isInteger(v.z)).toBe(true);
      expect(Math.abs(v.x)).toBeLessThanOrEqual(3);
    }
  }
  v.set("general", false);
  expect(v.walk("ArrowLeft")).toBe(false);
});
test("a constrained orbit cannot cross the pole or change sides", () => {
  const v = new Viewpoint();
  const home = v.pose(1.6);
  for (const flip of [true, false]) {
    v.set("general", flip);
    v.drag(99, 99);
    const { eye, target } = v.pose(1.6);
    expect(Math.sign(eye.z - target.z)).toBe(flip ? -1 : 1);
    expect(eye.y).toBeGreaterThan(12);
    v.drag(-99, -99);
    expect(v.pose(1.6).eye.y).toBeGreaterThan(8);
  }
  v.set("general", false);
  expect(v.pose(1.6)).toEqual(home);
});

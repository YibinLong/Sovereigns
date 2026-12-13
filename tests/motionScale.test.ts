import { expect, test } from "vitest";
import { MotionScale } from "../src/world/motionScale";

test("short shots, isolated drops and tab suspension leave the buffer alone", () => {
  const scale = new MotionScale();
  let now = 0;
  for (const gap of [16, 150, 16, 150, 16, 16, 2100, 90, 90]) {
    expect(scale.sample((now += gap), 2500, false)).toBe(1);
  }
  expect(scale.sample((now += 100), 2500, true)).toBe(1);
  for (let i = 0; i < 8; i++)
    expect(scale.sample((now += 50), 410, false)).toBe(1);
});

test("sustained pressure lowers resolution in stages and recovers with headroom", () => {
  const scale = new MotionScale();
  let now = 0;
  const frames = (gap: number, count: number) => {
    let factor = 1;
    for (let i = 0; i < count; i++)
      factor = scale.sample((now += gap), 4000, false);
    return factor;
  };
  expect(frames(30, 9)).toBe(1.25);
  expect(frames(30, 9)).toBe(1.25);
  expect(frames(30, 8)).toBe(1.6);
  expect(frames(16, 60)).toBe(1.6);
  expect(frames(16, 22)).toBe(1.25);
  expect(frames(16, 82)).toBe(1);
});

test("three consecutive stalls trigger the low setting directly", () => {
  const scale = new MotionScale();
  for (const t of [0, 80, 160]) expect(scale.sample(t, 3200, false)).toBe(1);
  expect(scale.sample(240, 3000, false)).toBe(1.6);
});

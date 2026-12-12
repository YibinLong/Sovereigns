import { SQUARES } from "chess.js";
import { expect, test } from "vitest";
import { coordinates, squareAt } from "../src/world/grid";
test("all square centers round trip and borders stay outside", () => {
  for (const square of SQUARES) {
    const { x, z } = coordinates(square);
    expect(squareAt(x, z)).toBe(square);
  }
  expect(squareAt(-3.5, 3.5)).toBe("a1");
  expect(squareAt(3.5, -3.5)).toBe("h8");
  expect(squareAt(4, 0)).toBeUndefined();
  expect(squareAt(0, -4.1)).toBeUndefined();
});

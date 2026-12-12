import { test, expect } from "vitest";
import { parseCommand, Table } from "../src/core/table";

function command(kind: string, version: number, move?: unknown) {
  return parseCommand(
    JSON.stringify({
      version,
      id: "c" + version,
      action: { kind, move, by: "b" },
    }),
  );
}
test("validate wire shape before applying only authorized moves", () => {
  const table = new Table();
  const move = { from: "e2", to: "e4", expectedPly: 0 };
  expect(() => command("agreement", 0)).toThrow();
  expect(() => command("move", 0, { ...move, to: "a9" })).toThrow();
  expect(() => command("move", -3, move)).toThrow();
  expect(() => parseCommand("x".repeat(1025))).toThrow();
  expect(() => table.apply("b", command("move", 0, move))).toThrow(/turn/);
  expect(() =>
    table.apply("w", command("move", 0, { ...move, to: "e6" })),
  ).toThrow(/Illegal/);
  table.apply("w", command("move", 0, move));
  expect(() => table.apply("w", command("move", 0, move))).toThrow(/changed/);
  expect(table.version).toBe(1);
  expect(table.game.ply).toBe(1);
  table.apply("w", command("resign", 1));
  expect(new Table(table.save()).game.result).toEqual({
    winner: "b",
    reason: "resignation",
  });
});
test("draw offer is versioned, survives wakeup and cannot be self accepted", () => {
  const table = new Table();
  table.apply("w", command("offer", 0));
  expect(() => table.apply("w", command("accept", 1))).toThrow();
  expect(() => table.apply("b", command("claim", 1))).toThrow();
  const restored = new Table(table.save());
  expect(restored.offer).toBe("w");
  restored.apply("b", command("decline", 1));
  expect(restored.offer).toBeUndefined();
  restored.apply("b", command("offer", 2));
  restored.apply(
    "w",
    command("move", 3, { from: "d2", to: "d4", expectedPly: 0 }),
  );
  expect(restored.offer).toBeUndefined();
  expect(restored.game.ply).toBe(1);
});

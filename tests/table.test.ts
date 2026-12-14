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

test("rematches require two players and preserve the command sequence across rounds", () => {
  let t = new Table();
  for (const kind of ["rematch", "playAgain", "withdraw", "declineRematch"])
    expect(() => t.apply("w", command(kind, 0))).toThrow();
  t.apply("w", command("resign", 0));
  expect(() => t.apply("b", command("playAgain", 1))).toThrow();
  t.apply("b", command("rematch", 1));
  t = new Table(t.save());
  expect(t.rematch).toBe("b");
  expect(() => t.apply("b", command("playAgain", 2))).toThrow();
  expect(() => t.apply("w", command("withdraw", 2))).toThrow();
  t.apply("b", command("withdraw", 2));
  expect(() => t.apply("w", command("playAgain", 2))).toThrow(/changed/);
  t.apply("w", command("rematch", 3));
  t.apply("b", command("declineRematch", 4));
  expect(t.game.result).toEqual({ reason: "resignation", winner: "b" });
  t.apply("w", command("rematch", 5));
  t.apply("b", command("playAgain", 6));
  t = new Table(t.save());
  expect(t.round).toBe(2);
  expect(t.game.result).toBeUndefined();
  expect(t.rematch).toBeUndefined();
  const move = { from: "d2", to: "d4", expectedPly: 0 };
  expect(() => t.apply("w", command("move", 0, move))).toThrow(/changed/);
  expect(() => t.apply("w", command("move", 7, move))).toThrow(/turn/);
  t.apply("b", command("move", 7, move));
  t.apply("b", command("resign", 8));
  expect(t.game.result).toEqual({ reason: "resignation", winner: "b" });
  t.apply("b", command("rematch", 9));
  expect(t.rematch).toBe("w");
  t.apply("w", command("playAgain", 10));
  expect(t.color("w")).toBe("w");
  expect(t.game.ply).toBe(0);
});

test("the room adjudicates resignation by seat, then permits a rematch after the draw", () => {
  const table = new Table({
    version: 9,
    record: {
      version: 1,
      initialFen: "7k/8/8/8/8/8/R7/K7 b - - 0 1",
      moves: [],
    },
  });
  table.apply("w", command("resign", 9));
  const restored = new Table(table.save());
  expect(restored.game.result).toEqual({ reason: "no-mating-material" });
  restored.apply("b", command("rematch", 10));
  restored.apply("w", command("playAgain", 11));
  expect(restored.game.result).toBeUndefined();
  expect(restored.round).toBe(2);
});

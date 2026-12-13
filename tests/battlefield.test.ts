import { test, expect } from "vitest";
import type { Square } from "chess.js";
import { Match } from "../src/core/match";
import { traces } from "../src/world/battlefield";

function move(game: Match, from: Square, to: Square) {
  return game.play({ id: String(game.ply), expectedPly: game.ply, from, to });
}

test("recaptures leave one mark and a shield only on unoccupied stone", () => {
  const g = new Match();
  move(g, "e2", "e4");
  move(g, "d7", "d5");
  expect(traces(g)).toEqual([]);
  move(g, "e4", "d5");
  expect(traces(g)[0]).toMatchObject({
    square: "d5",
    kind: "scuff",
    depth: 1,
    shield: undefined,
  });
  move(g, "d8", "d5");
  move(g, "b1", "c3");
  move(g, "d5", "d8");
  const marks = traces(g);
  expect(marks).toHaveLength(1);
  expect(marks[0]).toMatchObject({
    square: "d5",
    kind: "seal",
    depth: 2,
    shield: "w",
  });
  expect(traces(Match.restore(g.save()))).toEqual(marks);
  move(g, "c3", "d5");
  expect(traces(g)[0].shield).toBeUndefined();
});

test("en passant leaves the fallen pawn's shield on the bypassed square", () => {
  const g = new Match("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
  move(g, "e5", "d6");
  expect(traces(g)[0]).toMatchObject({
    square: "d5",
    shield: "b",
    kind: "scuff",
  });
});

test("the original attacking role survives promotion and replay", () => {
  const g = new Match("1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  g.play({ id: "a", expectedPly: 0, from: "a7", to: "b8", promotion: "q" });
  expect(traces(Match.restore(g.save()))[0].kind).toBe("scuff");
});

test("rook fractures and horse tracks are reproducible across command IDs", () => {
  for (const [from, kind] of [
    ["f3", "hooves"],
    ["e3", "fracture"],
  ] as const) {
    const g = new Match("4k3/8/8/4p3/8/4RN2/8/4K3 w - - 0 1");
    move(g, from, "e5");
    const record = g.save();
    expect(traces(g)[0].kind).toBe(kind);
    expect(
      traces(
        Match.restore({
          ...record,
          moves: record.moves.map((m) => ({ ...m, id: "other" })),
        }),
      ),
    ).toEqual(traces(g));
  }
});

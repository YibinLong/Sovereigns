import { expect, test } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Match } from "../src/core/match";
import { orderMarks } from "../src/world/orders";

test("promotion choices share markers and reselection clears stale targets", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const orders = orderMarks(scene);
    const position = new Match("r6k/1P6/8/8/8/8/8/4K3 w - - 0 1");
    const choices = position.legal("b7");
    expect(choices).toHaveLength(8);
    orders.show("b7", choices);
    expect(orders.destinations).toEqual(new Set(["a8", "b8"]));
    const visible = () => scene.meshes.filter((m) => m.isEnabled());
    expect(visible()).toHaveLength(3);
    expect(new Set(visible().map((m) => m.material)).size).toBe(3);
    expect(visible().every((m) => !m.isPickable)).toBe(true);
    orders.show(
      "b7",
      choices.filter((m) => m.captured),
    );
    expect(orders.destinations).toEqual(new Set(["a8"]));
    expect(visible()).toHaveLength(2);
    orders.show(undefined, []);
    expect(visible()).toHaveLength(0);
    expect(orders.destinations.size).toBe(0);
    orders.show("b7", choices);
    expect(scene.meshes).toHaveLength(3);
  } finally {
    engine.dispose();
  }
});

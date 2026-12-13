import { test, expect } from "vitest";
import { beat, pace } from "../src/direction/timing";
import { Match } from "../src/core/match";
import { direct, rest, type Actor } from "../src/direction/direct";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { effects } from "../src/direction/effects";
import { footstep, solveLeg } from "../src/direction/infantry";

test("infantry plant one boot and close their stance at each stop", () => {
  for (const length of [
    1,
    2,
    0.21,
    0.79,
    Math.SQRT2 - 0.79,
    Math.hypot(1, 0.79),
  ]) {
    for (const leg of [0, 1]) {
      let previous = footstep(0, length, leg);
      expect(previous.forward).toBe(0);
      for (let frame = 1; frame <= 128; frame++) {
        const travel = (length * frame) / 128;
        const current = footstep(travel, length, leg);
        if (!current.lift && !previous.lift)
          expect(current.forward - previous.forward).toBeCloseTo(
            -length / 128,
            8,
          );
        expect(
          Math.min(current.lift, footstep(travel, length, 1 - leg).lift),
        ).toBeCloseTo(0, 8);
        previous = current;
      }
      expect(previous.forward).toBeCloseTo(0);
      expect(previous.lift).toBeCloseTo(0);
    }
  }
});

test("the two leg links reach the ankle with a level boot", () => {
  for (const forward of [-0.12, 0, 0.12]) {
    const { thigh, shin, boot } = solveLeg(forward, 0.193);
    expect(-0.12 * (Math.sin(thigh) + Math.sin(thigh + shin))).toBeCloseTo(
      forward,
      7,
    );
    expect(0.12 * (Math.cos(thigh) + Math.cos(thigh + shin))).toBeCloseTo(
      0.193,
      7,
    );
    expect(thigh + shin + boot).toBeCloseTo(0);
  }
});

test("ordinary movement never performs a combat strike", () => {
  expect(beat(0.49, "Classic", false, 1).strike).toBe(0);
  expect(pace("toString")).toBe("Classic");
});
for (const role of ["p", "q", "b"]) {
  test(
    role === "p"
      ? "en passant strikes on the original rank"
      : "spell impact lifts the target of a " + role,
    () => {
      const engine = new NullEngine();
      try {
        const scene = new Scene(engine);
        const cam = new FreeCamera("general", new Vector3(0, 8, 5), scene);
        const actor = (role: string, color: "w" | "b"): Actor => ({
          root: new TransformNode("root", scene),
          body: new TransformNode("body", scene),
          base: new TransformNode("base", scene),
          torso: new TransformNode("torso", scene),
          infantry:
            role === "p"
              ? {
                  guard: new TransformNode("guard", scene),
                  legs: [0, 1].map(() => ({
                    thigh: new TransformNode("thigh", scene),
                    shin: new TransformNode("shin", scene),
                    boot: new TransformNode("boot", scene),
                  })),
                }
              : undefined,
          role,
          color,
          yaw: 0,
          height: 1,
        });
        const intercept = role === "p";
        const game = new Match(
          intercept
            ? "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2"
            : "4k3/8/3p4/4" + role.toUpperCase() + "3/8/8/8/4K3 w - - 0 2",
        );
        const event = game.play({
          from: "e5",
          to: "d6",
          id: "0",
          expectedPly: 0,
        });
        const unit = actor(role, "w"),
          victim = actor("p", "b");
        const shot = direct(
          event,
          new Map([
            ["e5", unit],
            [intercept ? "d5" : "d6", victim],
          ]),
          cam,
          effects(scene),
          "Epic",
        );
        shot.frame(0.49);
        expect(victim.infantry!.guard.rotation.x).toBeGreaterThan(0.4);
        if (intercept) {
          expect(unit.root.position.z).toBeCloseTo(-0.5);
          expect(unit.root.position.x).toBeCloseTo(0.29);
          expect(unit.base.isEnabled()).toBe(false);
          shot.frame(0.76);
          expect(unit.root.rotation.y).toBeLessThan(1);
          expect(unit.infantry!.legs[0].shin.rotation.x).toBeGreaterThan(0);
          rest(unit);
          rest(victim);
          expect(unit.infantry!.legs[0].shin.rotation.x).toBe(0);
          expect(victim.infantry!.guard.rotation.x).toBe(0);
          expect(unit.base.isEnabled()).toBe(true);
        } else {
          shot.frame(0.61);
          expect(victim.root.position.y).toBeGreaterThan(0);
          expect(victim.base.isEnabled()).toBe(false);
        }
        shot.frame(1);
        expect(unit.root.position.x).toBeCloseTo(-0.5);
        expect(unit.root.position.z).toBeCloseTo(-1.5);
      } finally {
        engine.dispose();
      }
    },
  );
}
test("camera and flash choices are independent of attack timing and motion", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const home = new Vector3(0, 8, 5);
    const cam = new FreeCamera("general", home.clone(), scene);
    const fx = effects(scene);
    const unit: Actor = {
      root: new TransformNode("root", scene),
      body: new TransformNode("body", scene),
      base: new TransformNode("base", scene),
      role: "q",
      color: "w",
      yaw: 0,
      height: 1,
    };
    const victim: Actor = {
      ...unit,
      root: new TransformNode("target", scene),
      base: new TransformNode("targetBase", scene),
      role: "p",
      color: "b",
    };
    const event = new Match("4k3/8/3p4/4Q3/8/8/8/4K3 w - - 0 2").play({
      from: "e5",
      to: "d6",
      id: "0",
      expectedPly: 0,
    });
    for (const directed of [true, false])
      for (const flashes of [true, false]) {
        const shot = direct(
          event,
          new Map([
            ["e5", unit],
            ["d6", victim],
          ]),
          cam,
          fx,
          "Epic",
          { directed, flashes },
        );
        shot.frame(0.61);
        expect(shot.duration).toBe(3800);
        expect(victim.root.position.y).toBeGreaterThan(0);
        expect(cam.position.equals(home)).toBe(!directed);
        for (const name of ["Radiance", "Script", "shock", "ember"])
          expect(scene.getMeshByName(name)?.isEnabled()).toBe(flashes);
        shot.reset();
      }
  } finally {
    engine.dispose();
  }
});
test("skipping a cavalry charge resets the camera, leg joints and base", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const home = new Vector3(0, 9, 6);
    const camera = new FreeCamera("general", home.clone(), scene);
    camera.setTarget(Vector3.Zero());
    const actor = (role: string): Actor => ({
      root: new TransformNode("root", scene),
      body: new TransformNode("body", scene),
      base: new TransformNode("base", scene),
      role,
      yaw: 0.99,
      height: 1.48,
      color: "w",
    });
    const rider = actor("n");
    const legs = Array.from(
      { length: 4 },
      (_, i) => new TransformNode("leg" + i, scene),
    );
    const neck = new TransformNode("neck", scene);
    const tail = new TransformNode("tail", scene);
    rider.torso = new TransformNode("seat", scene);
    rider.mount = {
      neck,
      tail,
      legs: legs.map((upper) => ({
        upper,
        lower: new TransformNode("lower", scene),
      })),
    };
    const joints = [
      neck,
      tail,
      rider.torso,
      ...rider.mount.legs.map((pair) => pair.lower),
    ];
    const game = new Match("4k3/8/8/4p3/8/5N2/8/4K3 w - - 0 1");
    const move = game.play({ id: "1", from: "f3", to: "e5", expectedPly: 0 });
    const shot = direct(
      move,
      new Map([
        ["f3", rider],
        ["e5", actor("p")],
      ]),
      camera,
      effects(scene),
      "Epic",
    );
    shot.frame(0.23);
    expect(rider.base.isEnabled()).toBe(false);
    expect(rider.body.position.y).toBeGreaterThan(0.9);
    expect(new Set(legs.map((leg) => leg.rotation.x)).size).toBe(4);
    expect(joints.every((joint) => Math.abs(joint.rotation.x) > 0.05)).toBe(
      true,
    );
    shot.frame(0.515);
    expect(neck.rotation.x).toBeLessThan(-0.2);
    expect(rider.mount.legs[0].lower.rotation.x).toBeGreaterThan(0.7);
    shot.frame(0.23);
    expect(camera.position.equals(home)).toBe(false);
    shot.reset();
    rest(rider);
    expect(camera.position.equals(home)).toBe(true);
    expect(rider.base.isEnabled()).toBe(true);
    expect(rider.root.rotation.y).toBe(0.99);
    expect(rider.body.position.y).toBe(0);
    expect(legs.every((leg) => leg.rotation.x === 0)).toBe(true);
    expect(joints.every((joint) => joint.rotation.x === 0)).toBe(true);
    expect(rider.body.position.z).toBe(0);
  } finally {
    engine.dispose();
  }
});
for (const mode of ["Epic", "Classic", "Blitz"] as const) {
  test(
    mode + " converges after a capture and keeps pace-specific framing",
    () => {
      for (const d of [1, Math.SQRT2, 7, 9.89]) {
        let prev = 0;
        for (let i = 0; i <= 100; i++) {
          const b = beat(i / 100, mode, true, d);
          expect(b.advance).toBeGreaterThanOrEqual(prev);
          prev = b.advance;
        }
        expect(prev).toBeCloseTo(1);
        expect(beat(0.5, mode, true, d).focus).toBe(mode === "Epic" ? 1 : 0);
      }
    },
  );
}
test("castling displaces both actors and clears the king path", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const cam = new FreeCamera("test", new Vector3(0, 8, 5), scene);
    const fixture = (): Actor => ({
      root: new TransformNode("root", scene),
      body: new TransformNode("body", scene),
      base: new TransformNode("base", scene),
      role: "k",
      yaw: 0,
      height: 1,
      color: "w",
    });
    const game = new Match("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const move = game.play({ id: "1", from: "e1", to: "g1", expectedPly: 0 });
    const king = fixture(),
      rook = fixture();
    const shot = direct(
      move,
      new Map([
        ["e1", king],
        ["h1", rook],
      ]),
      cam,
      effects(scene),
      "Classic",
    );
    shot.frame(0.55);
    // White's rook screens the king on the side facing rank two.
    expect(king.root.position.z - rook.root.position.z).toBeGreaterThan(0.7);
    shot.frame(1);
    expect(king.root.position.x).toBe(2.5);
    expect(rook.root.position.x).toBe(1.5);
  } finally {
    engine.dispose();
  }
});

import type { Perspective } from "../views";
import { direct, rest, type Actor } from "../direction/direct";
import {
  captureSignal,
  restSignal,
  verdictSignal,
  type Signal,
} from "../direction/reserves";
import { MotionScale } from "./motionScale";
import { royalState, royalPose, responseDuration } from "../direction/royal";
import { verdict } from "./verdict";
import { effects } from "../direction/effects";
import { ascensionMs, revealAt, type Pace } from "../direction/timing";
import { promote } from "../direction/promotion";
import { makeSovereigns } from "./sovereigns";
import { makeRetinue } from "./retinue";
import { weatherStone } from "./stone";
import { battlefield } from "./battlefield";
import { makeMantle } from "./mantle";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/core/Culling/ray";
import "./gltf";
import { SQUARES, type Square } from "chess.js";
import type { Match, MoveIntent } from "../core/match";
import type { Preferences } from "../preferences";
import { coordinates, squareAt } from "./grid";
import { notation } from "./notation";
import { Viewpoint, installNavigation } from "./perspective";

export async function createCourt(
  canvas: HTMLCanvasElement,
  preferences: Preferences,
  select: (s: Square) => void,
) {
  let active:
    | {
        shot: { duration: number; frame(t: number): void };
        resolution: MotionScale;
        start: number;
        settle: () => void;
      }
    | undefined;
  let gesture = 0;
  let closeUp = false;
  function skip() {
    if (active) canvas.dispatchEvent(new Event("interrupted"));
    finish();
  }
  function finish() {
    if (!active) return;
    const { settle } = active;
    active = undefined;
    setScale(1);
    gesture = 0;
    closeUp = false;
    settle();
    dirty = true;
    canvas.dispatchEvent(new Event("settled"));
  }
  const engine = new Engine(canvas, true, { alpha: true });
  function setScale(factor: number) {
    if (engine.getHardwareScalingLevel() !== factor)
      engine.setHardwareScalingLevel(factor);
  }
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0, 0, 0, 0);
  const camera = new FreeCamera("General", new Vector3(0, 10, 7), scene);
  camera.minZ = 0.1;
  let sovereigns: Awaited<ReturnType<typeof makeSovereigns>> | undefined;
  let loadingGods = false;
  let defeated: "w" | "b" | undefined;
  let signal = restSignal;
  function respond(next: Signal) {
    signal = next;
    sovereigns?.respond?.(...next);
  }
  let dirty = true;
  const viewpoint = new Viewpoint();
  function redraw() {
    dirty = true;
    skip();
    viewpoint.apply(camera, engine.getAspectRatio(camera));
  }
  const exploring = installNavigation(canvas, viewpoint, redraw);
  function view(mode: Perspective, flip: boolean) {
    viewpoint.set(mode, flip);
    // The break in the clouds stays to the seated player's left.
    const side = mode === "throne" && flip ? -1 : 1;
    sun.position.set(-8 * side, 12, -6 * side);
    sun.direction.set(0.72 * side, -1, 0.5 * side);
    canvas.dataset.view = mode;
    redraw();
    retinue.dress(actors, mode === "mortal");
    sovereigns?.view(mode, flip, defeated);
    if (mode !== "general") loadHorizon();
  }
  function loadHorizon() {
    if (!sovereigns && !loadingGods) {
      loadingGods = true;
      void makeSovereigns(scene, preferences)
        .then((loaded) => {
          sovereigns = loaded;
          loaded.view(viewpoint.mode, viewpoint.flip, defeated);
          loaded.respond?.(...signal);
          dirty = true;
        })
        .catch((error) => console.warn("Distant scenery unavailable", error))
        .finally(() => (loadingGods = false));
    }
  }
  const fill = new HemisphericLight("Sky", Vector3.Up(), scene);
  fill.diffuse = new Color3(0.81, 0.87, 1);
  fill.groundColor = new Color3(0.42, 0.34, 0.32);
  fill.intensity = 0.72;
  const sun = new DirectionalLight("Sun", Vector3.Down(), scene);
  sun.diffuse = new Color3(1, 0.77, 0.5);
  sun.intensity = 2.55;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 32;
  // Keep shadow texels anchored to the board as the surviving army shrinks.
  sun.shadowFrustumSize = 13;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.00025;
  shadows.normalBias = 0.006;
  const shadowMap = shadows.getShadowMap()!;
  // Throne gestures and distant cloth do not move any board shadow casters.
  shadowMap.refreshRate = 0;
  try {
    await ImportMeshAsync("/court.glb", scene);
  } catch (error) {
    engine.dispose();
    throw error;
  }
  window.addEventListener("resize", () => {
    engine.resize();
    redraw();
  });
  const repaintStone = weatherStone(scene);

  const terrace = scene.getNodeByName("Terrace")!;
  for (const m of terrace.getChildMeshes()) m.receiveShadows = true;
  const fx = effects(scene);
  const scars = battlefield(scene, repaintStone);
  const notationLayer = notation(scene);
  let lastMove: MoveIntent | undefined;
  scene.onAfterRenderObservable.add(() => notationLayer.place(viewpoint.flip));
  scene.onBeforeRenderObservable.add(() => {
    notationLayer.display(
      lastMove,
      viewpoint.mode === "general" &&
        !active &&
        !preferences.unmarked &&
        canvas.dataset.view !== "map",
    );
  });
  const ceremony = verdict(scene, camera);
  const army = new Map<string, Actor[]>();
  const heights = new Map<string, number>();
  const actors = new Map<Square, Actor>();
  const retinue = makeRetinue(scene, shadows);
  view("general", false);
  let shown: string | undefined;
  function spawn(key: string): Actor {
    const model = scene.getTransformNodeByName(key)!;
    const instance = model.instantiateHierarchy(null, {
      doNotInstantiate: false,
    })!;
    instance.rotationQuaternion = null;
    instance.rotation.y = key[0] === "w" ? 0 : Math.PI;

    for (const m of instance.getChildMeshes())
      shadows.addShadowCaster(m, false);
    const parts = instance.getChildTransformNodes(true);
    const find = (name: string) =>
      parts.find((part) => part.name.endsWith(name));
    const body = find("Body")!,
      base = find("Base")!,
      arm = find("Arm");
    if (!body || !base || (!arm && key[1] !== "r"))
      throw new Error("Invalid rig " + key + ": " + parts.map((n) => n.name));
    for (const part of parts) part.rotationQuaternion = null;
    const torso = find("Torso");
    if (torso) torso.parent = body;
    if (arm) {
      if (torso) arm.position.subtractInPlace(torso.position);
      arm.parent = torso ?? body;
    }
    function joint(name: string, parent: Actor["body"]) {
      const part = find(name);
      if (!part) throw new Error("Missing joint " + name);
      part.position.subtractInPlace(parent.position);
      part.parent = parent;
      return part;
    }
    const infantry =
      key[1] === "p" || key[1] === "r"
        ? {
            guard: joint("Guard", torso!),
            legs: ["Left", "Right"].map((side) => {
              // Attach the boot before converting the knee to hip-local space.
              const boot = joint(side + "Boot", find(side + "Shin")!);
              const thigh = joint(side + "Thigh", body);
              const shin = joint(side + "Shin", thigh);
              return { thigh, shin, boot };
            }),
          }
        : undefined;
    const mount =
      key[1] === "n"
        ? {
            neck: joint("Neck", body),
            tail: joint("Tail", body),
            legs: ["ForeL", "ForeR", "HindL", "HindR"].map((name) => {
              const upper = joint(name, body);
              return { upper, lower: joint(name + "Lower", upper) };
            }),
          }
        : undefined;
    return {
      root: instance,
      mantle: makeMantle(joint("Mantle", torso ?? body), shadows),
      body,
      arm,
      torso,
      mount,
      infantry,
      base,
      // Turn the mounts in profile so the rider never masks the horse.
      yaw: instance.rotation.y + (key[1] === "n" ? 0.99 : 0),
      height: heights.get(key)!,
      role: key[1],
      color: key[0] === "w" ? "w" : "b",
    };
  }
  for (const color of "wb")
    for (const role of "prnbqk") {
      const key = color + role;
      const template = scene.getTransformNodeByName(key)!;
      // Measure the complete rest pose once, before the rig is reparented.
      heights.set(key, template.getHierarchyBoundingVectors().max.y);
      template.setEnabled(false);
      army.set(key, []);
    }
  const highlight = new StandardMaterial("Gold", scene);
  highlight.disableLighting = true;
  highlight.emissiveColor = new Color3(1, 0.8, 0.23);
  const attack = new StandardMaterial("Capture", scene);
  attack.disableLighting = true;
  attack.emissiveColor = new Color3(1, 0.27, 0.1);
  const ring = CreateTorus(
    "order",
    { diameter: 0.82, thickness: 0.043, tessellation: 48 },
    scene,
  );
  ring.material = highlight;
  ring.setEnabled(false);
  const rings = [ring];
  let marksChanged = false;
  const destinations = new Set<Square>();
  function mark(
    selected: Square | undefined,
    targets: { to: Square; captured?: string }[],
  ) {
    // The rings don't cast shadows. A selection only needs a color pass.
    marksChanged = true;
    destinations.clear();
    for (const r of rings) r.setEnabled(false);
    if (!selected) return;
    const hints = new Map<Square, boolean>([[selected, false]]);
    for (const move of targets) {
      hints.set(move.to, !!move.captured);
      destinations.add(move.to);
    }
    Array.from(hints).forEach(([square, capture], i) => {
      const r = rings[i] ?? (rings[i] = ring.clone("destination"));
      r.setEnabled(true);
      const { x, z } = coordinates(square);
      r.position.set(x, 0.035, z);
      r.material = capture ? attack : highlight;
      r.scaling.setAll(capture ? 1.12 : i ? 0.91 : 1.1);
    });
  }
  function sync(game: Match, mode: Pace = "Instant", declaration = false) {
    skip();
    dirty = true;
    const last = game.history.at(-1);
    lastMove = last?.move;

    mark(undefined, []);
    const previous = shown;
    shown = game.fen;
    const snapshot = SQUARES.map((square) => ({
      square,
      piece: game.piece(square),
    }));
    const history = game.history;
    const royal = royalState(game);
    respond(restSignal);
    if (defeated) {
      defeated = undefined;
      sovereigns?.view(viewpoint.mode, viewpoint.flip);
    }
    ceremony.display();
    function settle() {
      actors.clear();
      scars(game);
      const used = new Map<string, number>();
      for (const { square, piece } of snapshot) {
        if (!piece) continue;
        const key = piece.color + piece.type;
        const group = army.get(key)!;
        const i = used.get(key) ?? 0;
        const unit = group[i] ?? (group[i] = spawn(key));
        rest(unit);
        actors.set(square, unit);
        unit.root.setEnabled(true);
        const { x, z } = coordinates(square);
        unit.root.position.set(x, 0, z);
        for (const mesh of unit.root.getChildMeshes())
          mesh.metadata = { square };
        used.set(key, i + 1);
      }
      for (const [key, units] of army)
        for (const spare of units.slice(used.get(key) ?? 0))
          spare.root.setEnabled(false);
      retinue.dress(actors, viewpoint.mode === "mortal");
    }
    const animate = mode !== "Instant" && !preferences.reduced;
    const directed = mode === "Epic" && !preferences.fixed;
    const flashes = !preferences.subdued;
    const move =
      last &&
      animate &&
      !declaration &&
      previous === (history.at(-2)?.fenAfter ?? game.save().initialFen)
        ? last
        : undefined;
    const response =
      (move || declaration) && animate ? responseDuration(royal, mode) : 0;
    const cinematic = response > 0 && directed && royal?.kind === "surrender";
    const ascend = move?.move.promotion ? ascensionMs[mode] : 0;
    if (cinematic || (ascend && directed)) loadHorizon();
    if (move) sovereigns?.acknowledge(move.ply, !!move.capture, move.check);
    const action = move
      ? direct(move, actors, camera, fx, mode, { directed, flashes })
      : undefined;
    const travel = action?.duration ?? 0;
    const formation =
      directed && move?.capture
        ? retinue.battle(
            actors.get(move.move.from)!,
            actors.get(move.capture.square)!,
          )
        : undefined;
    // Match has already passed the turn to the opponent. Snapshot the
    // ordering seat here so later network updates cannot change this pose.
    const nearOrder =
      move && mode !== "Blitz" && (game.turn === "w") === viewpoint.flip;
    const duration = travel + ascend + response;
    let arrived = false;
    let promoting = false;
    function arrive() {
      if (arrived) return;
      arrived = true;
      action?.reset();
      viewpoint.apply(camera, engine.getAspectRatio(camera));
      settle();
    }
    function finishPromotion() {
      arrive();
      if (!promoting) return;
      promoting = false;
      delete canvas.dataset.promotion;
      fx.clear();
      viewpoint.apply(camera, engine.getAspectRatio(camera));
      if (directed) sovereigns?.view(viewpoint.mode, viewpoint.flip);
      settle();
    }
    function finalPosition() {
      finishPromotion();
      respond(verdictSignal(royal, 1));
      if (canvas.dataset.ceremony) {
        ceremony.clear();
        delete canvas.dataset.ceremony;
        viewpoint.apply(camera, engine.getAspectRatio(camera));
        settle();
      }
      if (royal?.kind === "surrender") {
        defeated = royal.loser;
        sovereigns?.view(viewpoint.mode, viewpoint.flip, defeated);
      }
      if (royal) royalPose(royal, actors, 1);
      ceremony.display(royal);
    }
    if (duration) {
      const shot = {
        duration,
        frame(t: number) {
          const elapsed = t * duration;
          closeUp =
            directed &&
            (elapsed < travel
              ? !!move?.capture
              : elapsed < travel + ascend || cinematic);
          gesture =
            nearOrder && elapsed < travel
              ? Math.min(1, elapsed / Math.min(travel, 1250))
              : 0;
          if (action && elapsed < travel) {
            if (move?.capture)
              respond(captureSignal(move, mode, elapsed / travel));
            action.frame(elapsed / travel);
            formation?.(elapsed / travel);
            return;
          }
          if (ascend && move && action && elapsed < travel + ascend) {
            respond(restSignal);
            const phase = (elapsed - travel) / ascend;
            const { from, to } = move.move;
            if (!promoting) {
              promoting = true;
              action.frame(1);
              action.reset();
              retinue.clear();
              if (move.capture)
                actors.get(move.capture.square)?.root.setEnabled(false);
            }
            // Reconcile under the brightest part of the veil. This also
            // selects the right pooled model when several queens exist.
            if (phase >= revealAt) arrive();
            const unit = actors.get(arrived ? to : from)!;
            canvas.dataset.promotion = unit.role;
            if (directed) {
              for (const actor of actors.values()) {
                actor.base.setEnabled(false);
                actor.body.position.y = -0.081;
              }
              sovereigns?.bless(unit.color, unit.root.position.x, phase);
            }
            promote(unit, phase, camera, fx, { directed, flashes });
            return;
          }
          finishPromotion();
          if (!royal || !response) return;
          const progress = (elapsed - travel - ascend) / response;
          respond(verdictSignal(royal, progress));
          royalPose(royal, actors, progress);
          if (!cinematic) ceremony.display(royal, flashes ? progress : 1);
          if (cinematic && royal.kind === "surrender") {
            canvas.dataset.ceremony = "surrender";
            ceremony.tableau(royal, actors, progress, flashes);
            retinue.surrender(actors.get(royal.king)!, progress);
            sovereigns?.surrender(
              royal.loser,
              coordinates(royal.king).x,
              progress,
            );
          }
        },
      };
      active = {
        shot,
        start: performance.now(),
        settle: finalPosition,
        resolution: new MotionScale(),
      };
      canvas.dispatchEvent(new Event("presenting"));
    } else finalPosition();
  }
  canvas.addEventListener("click", (e) => {
    if (exploring()) return;
    const orientation = viewpoint.flip;
    skip();
    if (orientation !== viewpoint.flip) return;
    camera.getViewMatrix(true);
    const ray = scene.createPickingRay(
      e.offsetX,
      e.offsetY,
      Matrix.Identity(),
      camera,
    );
    const point = ray.origin.add(
      ray.direction.scale(-ray.origin.y / ray.direction.y),
    );
    // A foreground crest can cover an entire destination in the low view.
    // Orders on the board take priority over silhouettes in that view.
    const tile = squareAt(point.x, point.z);
    if (
      viewpoint.mode === "throne" &&
      tile &&
      (destinations.has(tile) || actors.has(tile))
    ) {
      select(tile);
      return;
    }
    // A skipped shot or instant move may have settled since the last render.
    if (dirty) {
      for (const { root } of actors.values()) {
        root.computeWorldMatrix(true);
        for (const child of root.getDescendants())
          child.computeWorldMatrix(true);
      }
    }
    const actor = scene.pickWithRay(
      ray,
      (mesh) => mesh.isEnabled() && !!mesh.metadata?.square,
    );
    const square = actor?.pickedMesh?.metadata?.square ?? tile;
    if (square) select(square);
  });
  dirty = true;
  scene.executeWhenReady(() => {
    dirty = true;
  });
  let horizonDrawn = false;
  engine.runRenderLoop(() => {
    if (canvas.dataset.view === "map") return;
    const now = performance.now();
    if (active) {
      const t = (now - active.start) / active.shot.duration;
      if (t >= 1) finish();
      else {
        const remaining = active.shot.duration * (1 - t);
        const factor = active.resolution.sample(
          now,
          remaining,
          document.hidden,
        );
        setScale(Math.min(factor, Math.max(1, canvas.clientHeight / 600)));
        active.shot.frame(t);
      }
      dirty = true;
    }
    const ambient = sovereigns?.tick(now);
    if (!ambient && !dirty && !marksChanged) return;
    marksChanged = false;
    sovereigns?.throne(
      viewpoint.mode === "throne" && !closeUp,
      viewpoint.flip,
      gesture,
    );
    if (viewpoint.mode === "mortal")
      retinue.idle(preferences.reduced ? 0 : now);
    if (dirty || viewpoint.mode === "mortal") shadowMap.resetRefreshCounter();
    scene.render();
    dirty = !scene.isReady();
    if (
      sovereigns &&
      viewpoint.mode !== "general" &&
      !dirty &&
      !canvas.dataset.horizon
    ) {
      // Compile readiness can first become true at the end of a frame.
      // Draw once with the compiled variants before signalling readiness.
      if (horizonDrawn) canvas.dataset.horizon = "ready";
      else {
        horizonDrawn = true;
        dirty = true;
      }
    }
  });
  async function ready() {
    // Compile material variants for the instantiated formation before accepting orders.
    scene.render();
    await scene.whenReadyAsync();
    shadowMap.resetRefreshCounter();
    scene.render();
  }
  return {
    sync,
    view,
    mark,
    skip,
    ready,
    invalidate() {
      dirty = true;
    },
  };
}

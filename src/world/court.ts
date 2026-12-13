import { direct, rest, type Actor } from "../direction/direct";
import { effects } from "../direction/effects";
import type { Pace } from "../direction/timing";
import { makeSovereigns } from "./sovereigns";
import { makeRetinue } from "./retinue";
import { weatherStone } from "./stone";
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
import "@babylonjs/loaders/glTF/2.0";
import "@babylonjs/loaders/glTF/glTFFileLoader";
import { SQUARES, type Square } from "chess.js";
import type { Match } from "../core/match";
import { coordinates, squareAt } from "./grid";
import { Viewpoint, installNavigation, type Perspective } from "./perspective";

export async function createCourt(
  canvas: HTMLCanvasElement,
  select: (s: Square) => void,
) {
  let active:
    | { shot: ReturnType<typeof direct>; start: number; settle: () => void }
    | undefined;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function skip() {
    if (active) canvas.dispatchEvent(new Event("interrupted"));
    finish();
  }
  function finish() {
    if (!active) return;
    const { shot, settle } = active;
    active = undefined;
    shot.reset();
    // Reconstruct the precise orbit pose after Babylon normalizes a shot target.
    viewpoint.apply(camera, engine.getAspectRatio(camera));
    settle();
    dirty = true;
    canvas.dispatchEvent(new Event("settled"));
  }
  reduced.addEventListener("change", skip);
  const engine = new Engine(canvas, true, { alpha: true });
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0, 0, 0, 0);
  const camera = new FreeCamera("General", new Vector3(0, 10, 7), scene);
  camera.minZ = 0.1;
  let sovereigns: Awaited<ReturnType<typeof makeSovereigns>> | undefined;
  let loadingGods = false;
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
    canvas.dataset.view = mode;
    redraw();
    retinue.dress(actors, mode === "mortal");
    sovereigns?.view(mode, flip);
    if (mode !== "general" && !sovereigns && !loadingGods) {
      loadingGods = true;
      void makeSovereigns(scene)
        .then((loaded) => {
          sovereigns = loaded;
          loaded.view(viewpoint.mode, viewpoint.flip);
          dirty = true;
        })
        .catch((error) => console.warn("Distant scenery unavailable", error))
        .finally(() => (loadingGods = false));
    }
  }
  window.addEventListener("resize", () => {
    engine.resize();
    redraw();
  });
  const fill = new HemisphericLight("Sky", Vector3.Up(), scene);
  fill.diffuse = new Color3(0.81, 0.87, 1);
  fill.groundColor = new Color3(0.42, 0.34, 0.32);
  fill.intensity = 0.72;
  const sun = new DirectionalLight("Sun", new Vector3(0.72, -1, 0.5), scene);
  sun.position.set(-8, 12, -6);
  sun.diffuse = new Color3(1, 0.77, 0.5);
  sun.intensity = 2.55;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 32;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.00025;
  shadows.normalBias = 0.006;
  await ImportMeshAsync("/court.glb", scene);
  weatherStone(scene);

  const terrace = scene.getNodeByName("Terrace")!;
  for (const m of terrace.getChildMeshes()) m.receiveShadows = true;
  const fx = effects(scene);
  const army = new Map<string, Actor[]>();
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
    if (arm) arm.parent = body;
    const legs =
      key[1] === "n"
        ? ["ForeL", "ForeR", "HindL", "HindR"].map((name) => {
            const leg = find(name);
            if (!leg) throw new Error("Missing horse joint " + name);
            leg.parent = body;
            return leg;
          })
        : undefined;
    return {
      root: instance,
      body,
      arm,
      legs,
      base,
      // Turn the mounts in profile so the rider never masks the horse.
      yaw: instance.rotation.y + (key[1] === "n" ? 0.99 : 0),
      role: key[1],
      color: key[0] === "w" ? "w" : "b",
    };
  }
  for (const color of "wb")
    for (const role of "prnbqk") {
      const key = color + role;
      scene.getTransformNodeByName(key)!.setEnabled(false);
      army.set(key, []);
    }
  const highlight = new StandardMaterial("Gold", scene);
  highlight.disableLighting = true;
  highlight.emissiveColor = new Color3(1, 0.8, 0.23);
  const ring = CreateTorus(
    "order",
    { diameter: 0.82, thickness: 0.043, tessellation: 48 },
    scene,
  );
  ring.material = highlight;
  ring.setEnabled(false);
  const rings = [ring];
  function mark(selected: Square | undefined, targets: Square[]) {
    dirty = true;
    for (const r of rings) r.setEnabled(false);
    if (!selected) return;
    [selected, ...new Set(targets)].forEach((square, i) => {
      const r = rings[i] ?? (rings[i] = ring.clone("destination"));
      r.setEnabled(true);
      const { x, z } = coordinates(square);
      r.position.set(x, 0.035, z);
      r.scaling.setAll(i ? 0.91 : 1.1);
    });
  }
  function sync(game: Match, mode: Pace = "Instant") {
    skip();
    const last = game.history.at(-1);

    mark(undefined, []);
    const previous = shown;
    shown = game.fen;
    const snapshot = SQUARES.map((square) => ({
      square,
      piece: game.piece(square),
    }));
    const history = game.history;
    function settle() {
      actors.clear();
      fx.scars(history);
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
    if (
      last &&
      mode !== "Instant" &&
      !reduced.matches &&
      previous === (history.at(-2)?.fenAfter ?? game.save().initialFen)
    ) {
      sovereigns?.acknowledge(last.ply, !!last.capture, last.check);
      const shot = direct(last, actors, camera, fx, mode);
      active = { shot, start: performance.now(), settle };
      canvas.dispatchEvent(new Event("presenting"));
    } else settle();
  }
  canvas.addEventListener("click", (e) => {
    if (exploring()) return;
    skip();
    camera.getViewMatrix(true);
    for (const { root } of actors.values()) {
      root.computeWorldMatrix(true);
      for (const child of root.getDescendants()) child.computeWorldMatrix(true);
    }
    const ray = scene.createPickingRay(
      e.offsetX,
      e.offsetY,
      Matrix.Identity(),
      camera,
    );
    const point = ray.origin.add(
      ray.direction.scale(-ray.origin.y / ray.direction.y),
    );
    const actor = scene.pickWithRay(
      ray,
      (mesh) => mesh.isEnabled() && !!mesh.metadata?.square,
    );
    const square =
      actor?.pickedMesh?.metadata?.square ?? squareAt(point.x, point.z);
    if (square) select(square);
  });
  dirty = true;
  scene.executeWhenReady(() => {
    dirty = true;
  });
  engine.runRenderLoop(() => {
    const now = performance.now();
    if (active) {
      const t = (now - active.start) / active.shot.duration;
      if (t >= 1) finish();
      else active.shot.frame(t);
      dirty = true;
    }
    const ambient = sovereigns?.tick(now);
    if (!ambient && !dirty) return;
    if (viewpoint.mode === "mortal") retinue.idle(reduced.matches ? 0 : now);
    scene.render();
    dirty = !scene.isReady();
  });
  async function ready() {
    // Compile material variants for the instantiated formation before accepting orders.
    scene.render();
    await scene.whenReadyAsync();
    scene.render();
  }
  return { sync, view, mark, skip, ready };
}

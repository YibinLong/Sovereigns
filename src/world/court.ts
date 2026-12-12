import { makeSovereigns } from "./sovereigns";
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

export async function createCourt(
  canvas: HTMLCanvasElement,
  select: (s: Square) => void,
) {
  const engine = new Engine(canvas, true, { alpha: true });
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0, 0, 0, 0);
  const camera = new FreeCamera("General", new Vector3(0, 10, 7), scene);
  camera.minZ = 0.1;
  let sovereigns: Awaited<ReturnType<typeof makeSovereigns>> | undefined;
  let loadingGods = false;
  let dirty = true;
  let low = false,
    reverse = false;
  function view(throne: boolean, flip: boolean) {
    dirty = true;
    low = throne;
    reverse = flip;
    sovereigns?.view(low, reverse);
    if (low && !sovereigns && !loadingGods) {
      loadingGods = true;
      void makeSovereigns(scene)
        .then((loaded) => {
          sovereigns = loaded;
          loaded.view(low, reverse);
          dirty = true;
        })
        .catch((error) => console.warn("Distant scenery unavailable", error))
        .finally(() => (loadingGods = false));
    }
    const aspect = engine.getAspectRatio(camera);
    camera.fov = 0.68;
    const zoom = Math.max(1, (low ? 1.6 : 1.12) / aspect);
    camera.position.set(
      0,
      (low ? 4.9 : 12.7) * zoom,
      (flip ? -1 : 1) * (low ? 12.5 : 9) * zoom,
    );
    camera.setTarget(
      new Vector3(0, low ? 1.2 : 0.48, (flip ? -1 : 1) * (low ? 0 : 0.64)),
    );
  }
  view(false, false);
  window.addEventListener("resize", () => {
    engine.resize();
    view(low, reverse);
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
  const army = new Map<string, ReturnType<typeof spawn>[]>();
  function spawn(key: string) {
    const model = scene.getTransformNodeByName(key)!;
    const instance = model.instantiateHierarchy(null, {
      doNotInstantiate: false,
    })!;
    instance.rotationQuaternion = null;
    instance.rotation.y = key[0] === "w" ? 0 : Math.PI;

    for (const m of instance.getChildMeshes())
      shadows.addShadowCaster(m, false);
    return instance;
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
  function sync(game: Match) {
    const last = game.history.at(-1);
    if (last) sovereigns?.acknowledge(last.ply, !!last.capture, last.check);
    mark(undefined, []);
    const used = new Map<string, number>();
    for (const square of SQUARES) {
      const piece = game.piece(square);
      if (!piece) continue;
      const key = piece.color + piece.type;
      const group = army.get(key)!;
      const i = used.get(key) ?? 0;
      const unit = group[i] ?? (group[i] = spawn(key));
      unit.setEnabled(true);
      const { x, z } = coordinates(square);
      unit.position.set(x, 0, z);
      for (const mesh of unit.getChildMeshes()) mesh.metadata = { square };
      used.set(key, i + 1);
    }
    for (const [key, units] of army)
      for (const spare of units.slice(used.get(key) ?? 0))
        spare.setEnabled(false);
  }
  canvas.addEventListener("click", (e) => {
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
    if (!sovereigns?.tick(performance.now()) && !dirty) return;
    scene.render();
    dirty = !scene.isReady();
  });
  return { sync, view, mark };
}

import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";

// A single projected stone map covers the whole terrace, including the bevels.
export function weatherStone(scene: Scene) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const tex = new DynamicTexture("Veined stone", canvas, scene, true);
  const pixels = new ImageData(size, size);
  let seed = 17;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const noise = Float32Array.from({ length: 65536 }, random);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  function field(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const a = (i + 256 * j) & 65535;
    return mix(
      mix(noise[a], noise[(a + 1) & 65535], x - i),
      mix(noise[(a + 256) & 65535], noise[(a + 257) & 65535], x - i),
      y - j,
    );
  }
  for (let v = 0; v < size; v++)
    for (let u = 0; u < size; u++) {
      const x = u / 128,
        y = v / 128;
      let n = 0;
      for (let scale = 1; scale <= 64; scale *= 2)
        n += (field(x * scale, y * scale) - 0.5) / Math.sqrt(scale);
      const grain = random() * 19;
      const vein = Math.exp(-34 * Math.abs(Math.sin(3 * x - 2 * y + 3 * n)));
      const value =
        202 + 48 * n - 52 * vein + grain + 28 * Math.cos(x * 0.81 - y * 0.27);
      const i = 4 * (v * size + u);
      pixels.data.set([value, value, value, 255], i);
    }
  ctx.putImageData(pixels, 0, 0);
  tex.update(false);
  for (const name of ["Limestone", "Slate"]) {
    const material = scene.getMaterialByName(name);
    if (material instanceof PBRMaterial) material.albedoTexture = tex;
  }
  // The champions share a small grain map. Their local UVs keep the
  // mottling attached to their armor while they turn or rise into a jump.
  const wear = new DynamicTexture("Burnished grain", 256, scene, true);
  wear.wrapU = wear.wrapV = Texture.WRAP_ADDRESSMODE;
  const surface = wear.getContext();
  const grain = new ImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const stain = field(x / 23, y / 23) * 42 + field(x / 5, y / 5) * 27;
      const scratch = Math.sin(
        y * 1.3 + x * 0.17 + field(x / 28, y / 12) * 0.43,
      );
      const color = 177 + stain + random() * 28 + (scratch > 0.98 ? 19 : 0);
      grain.data.set([color, color - 2, color - 4, 255], (y * 256 + x) * 4);
    }
  surface.putImageData(grain, 0, 0);
  wear.update(false);
  for (const name of [
    "Orichalcum",
    "Ivory",
    "Iron",
    "Silver",
    "Ultramarine",
    "Oxblood",
  ]) {
    const material = scene.getMaterialByName(name);
    if (material instanceof PBRMaterial) material.albedoTexture = wear;
  }
  // Reuse the original grain so a reset or replay leaves no residue.
  return (draw: (ctx: CanvasRenderingContext2D) => void) => {
    ctx.putImageData(pixels, 0, 0);
    draw(ctx);
    tex.update(false);
  };
}

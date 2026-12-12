import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { Scene } from "@babylonjs/core/scene";

// A single projected stone map covers the whole terrace, including the bevels.
export function weatherStone(scene: Scene) {
  const size = 1024;
  const tex = new DynamicTexture("Veined stone", size, scene, true);
  const ctx = tex.getContext();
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
}

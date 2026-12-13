import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { makeHosts, prepareHosts } from "./hosts";
import type { Perspective } from "./perspective";

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform mat4 world;
varying vec3 tint;
varying vec3 local;
varying vec3 norm;
void main(){
 tint=color.rgb;
 local=position;
 norm=mat3(world)*normal;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource = `
precision highp float;
varying vec3 tint;
varying vec3 local;
varying vec3 norm;
uniform float side;
uniform float clock;
void main(){
 vec3 n=normalize(norm);
 vec3 light=normalize(vec3(-.88*side,.46,.32*side));
 float key=max(0.,dot(n,light));
 float rim=pow(1.-abs(n.z),3.)*max(0.,-side*n.x);
 vec3 lit=tint*(vec3(.39,.42,.58)+vec3(1.15,.89,.61)*key);
 lit+=rim*vec3(.52,.35,.18);
 // Gold light catches the high folds and cool mist collects in the valleys.
 float wave=sin(local.x*14.+sin(local.y*5.)+local.z*7.);
 lit*=1.+.076*wave;
 float air=.08+.27*(1.-smoothstep(-5.,-.3,local.y));
 vec3 haze=mix(vec3(.96,.74,.58),vec3(.45,.48,.65),smoothstep(-4.,1.,local.y));
 vec3 result=mix(pow(max(lit,vec3(0.)),vec3(.4545)),haze,air);
 float wisps=.45*sin(local.x*1.52+local.y*6.-clock*.18)+.21*sin(local.x*4.+local.y*10.-clock*.36);
 float mist=.34*exp(-pow(abs(local.y+1.25+wisps*.33)*2.,2.));
 result=mix(result,vec3(.82,.74,.71),mist);
 float fade=smoothstep(-5.6,-1.3,local.y+.24*sin(local.x*2.8));
 gl_FragColor=vec4(result,fade);
}`;

export async function makeSovereigns(scene: Scene) {
  // Defer GPU resource creation until both parts of the horizon are ready.
  const [bytes, geometry] = await Promise.all([
    fetch("/sovereigns.glb").then(async (response) => {
      if (!response.ok) throw new Error("Horizon unavailable");
      return new Uint8Array(await response.arrayBuffer());
    }),
    prepareHosts().catch((error) => {
      console.warn("Reserves unavailable", error);
    }),
  ]);
  const { meshes } = await ImportMeshAsync(bytes, scene, {
    pluginExtension: ".glb",
  });
  const hosts = geometry && makeHosts(scene, geometry);
  const gods = ["Veil", "Dawn"].map((name, i) => {
    const sign = i ? -1 : 1;
    const mask = meshes.find((m) => m.name === name + "Mask")!;
    const court = meshes.find((m) => m.name === name + "Court")!;
    const cloth = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        needAlphaBlending: true,
        attributes: ["position", "normal", "color"],
        uniforms: ["world", "worldViewProjection", "side", "clock"],
      },
    );
    cloth.setFloat("side", sign);
    cloth.backFaceCulling = false;
    cloth.forceDepthWrite = true;

    for (const part of [mask, court]) {
      part.material = cloth;
      part.rotationQuaternion = null;
      part.isPickable = false;
    }
    return { mask, court, cloth };
  });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reaction = -Infinity;
  let weight = 0;
  let activeIndex = -1;
  let lastFrame = -Infinity;
  return {
    view(mode: Perspective, flip: boolean) {
      const low = mode !== "general",
        mortal = mode === "mortal";
      const reverse = mortal ? !flip : flip;
      hosts?.view(low, reverse);
      const next = low ? Number(reverse) : -1;
      if (next !== activeIndex) {
        reaction = -Infinity;
        for (const { mask } of gods) mask.rotation.x = 0;
      }
      activeIndex = next;
      gods.forEach(({ mask, court }, i) => {
        const sign = i ? -1 : 1;
        for (const part of [mask, court]) {
          part.position.set(
            mortal ? -0.75 : sign * 5.45,
            mortal ? 4.66 : 1.42,
            -22 * sign,
          );
          part.scaling.setAll(mortal ? 1.38 : 1);
          part.rotation.y = (i ? Math.PI : 0) - (mortal ? 0.064 : 0.16);
        }
        mask.setEnabled(i === activeIndex);
        court.setEnabled(i === activeIndex);
      });
    },
    acknowledge(ply: number, capture: boolean, check: boolean) {
      if (activeIndex < 0 || reduced.matches) return;
      const ordered = ply % 2 === activeIndex;
      if (!ordered && !capture && !check) return;
      weight = ordered ? 0.068 : check ? 0.13 : -0.052;
      reaction = performance.now();
    },
    tick(now: number) {
      if (activeIndex < 0 || document.hidden) return false;
      const ambient = !reduced.matches && now - lastFrame >= 1000 / 25;
      if (ambient) {
        lastFrame = now;
        hosts?.tick(now / 1000);
        gods[activeIndex].cloth.setFloat("clock", now / 1000);
      }
      if (reaction === -Infinity) return ambient;
      const phase = Math.min(1, (now - reaction) / 2100);
      const tilt = reduced.matches
        ? 0
        : weight * Math.sin(phase * Math.PI) ** 2;
      gods[activeIndex].mask.rotation.x = tilt;
      if (phase === 1) reaction = -Infinity;
      return true;
    },
  };
}

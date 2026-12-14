import { makeBridge } from "./bridge";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { makeHosts, prepareHosts } from "./hosts";
import { makeThrone } from "./throne";
import { sunbreak } from "./sunbreak";
import type { Perspective } from "../views";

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
varying float pigment;
void main(){
 tint=color.rgb;
 pigment=color.a;
 local=position;
 norm=mat3(world)*normal;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource = `
precision highp float;
varying vec3 tint;
varying vec3 local;
varying vec3 norm;
varying float pigment;
uniform float side;
uniform float clock;
uniform float eclipse;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p), u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
            mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
}
float weather(vec2 p){
 mat2 m=mat2(1.61,1.25,-1.25,1.61);
 return .52*noise(p)+.28*noise(m*p)+.14*noise(m*m*p)+.06*noise(m*m*m*p);
}
void main(){
 float cloth=1.-step(.125,pigment);
 vec3 n=normalize(norm);
 vec3 light=normalize(vec3(-.88*side,.46,.1*side));
 // Use model coordinates for the woven ridges so the fabric turns with
 // the mask. A displaced field of narrower folds catches grazing light.
 vec2 fabric=vec2(local.x+.32*local.z,local.y+.37*local.z);
 float warp=weather(fabric*2.1);
 float folds=weather(fabric*vec2(19.,4.)+warp*4.);
 n=normalize(n+cloth*side*vec3((folds-.5)*1.36,(warp-.5)*.65,0.));
 float key=max(0.,dot(n,light));
 float rim=pow(1.-abs(n.z),3.)*max(0.,-side*n.x);
 float high=smoothstep(.43,.82,folds)*smoothstep(.47,.81,warp);
 vec3 lit=tint*(vec3(.21,.24,.37)+vec3(1.22,.85,.54)*key);
 lit*=mix(1.,.45+.88*folds,cloth);
 lit+=rim*vec3(.57,.31,.115)*mix(.85,.13+warp*folds,cloth);
 lit+=cloth*high*vec3(.49,.258,.092)*(.24+key);
 float hood=(1.-smoothstep(.52,1.26,abs(local.x)))*smoothstep(.45,1.34,local.y)*(1.-smoothstep(1.4,1.72,local.y));
 lit*=1.-hood*.63;
 // Eyes, stars and tiny city windows retain a warm inner light.
 lit+=vec3(1.,.65,.22)*smoothstep(.76,.98,tint.r)*smoothstep(.63,.92,tint.g);
 // Gold light catches the high folds and cool mist collects in the valleys.
 float wave=sin(local.x*14.+sin(local.y*5.)+local.z*7.);
 lit*=1.+.076*wave;
 float air=.085+.25*(1.-smoothstep(-5.,-.3,local.y));
 vec3 haze=mix(vec3(.96,.74,.58),vec3(.45,.48,.65),smoothstep(-4.,1.,local.y));
 vec3 result=mix(pow(max(lit,vec3(0.)),vec3(.4545)),haze,air);
 // Pigment alpha tags entire surfaces. The lights drift independently
 // of the pleats, as though the veil opens onto the night sky.
 if(abs(pigment-.25)<.1){
   vec2 p=local.xy+vec2(clock*.026,-clock*.013);
   float cloud=weather(p*3.+warp*.43);
   float band=exp(-2.8*abs(local.y-.85*local.x+.46*sin(clock*.07)));
   vec2 cell=floor(p*7.);
   vec2 offset=vec2(hash(cell),hash(cell+8.));
   float star=length(fract(p*7.)-.2-.6*offset);
   float sparkle=(1.-smoothstep(.025,.19,star))*step(.71,hash(cell+21.));
   result=vec3(.047,.039,.105)+vec3(.26,.28,.55)*cloud*(.24+band)*(.56+key)
          +vec3(1.,.85,.58)*sparkle*(.74+.26*sin(clock+cell.x));
 }else if(abs(pigment-.5)<.1){
   vec2 disc=local.xy-vec2(0.,1.32);
   float edge=max(0.,1.74-length(disc));
   float corona=exp(-edge*8.)*(.68+.65*weather(disc*6.+clock*.064));
   result=vec3(.083,.053,.101)+vec3(1.1,.66,.21)*corona;
 }
 vec2 drift=vec2(local.x*.72-clock*.057,local.y*2.28);
 float wisps=weather(drift)*2.-1.;
 float mist=exp(-pow(abs(local.y+2.12+wisps*.83)*1.32,2.));
 float cirrus=exp(-pow(abs(local.y-1.69+wisps*.28)*4.4,2.));
 float vapor=(mist*.49+cirrus*.46)*smoothstep(-.5,.48,wisps);
 result=mix(result,vec3(.86,.79,.76),vapor);
 float fade=smoothstep(-5.8,-2.07,local.y+wisps*.88);
 // Feather the far ends of the train into the mountain haze.
 fade*=1.-smoothstep(6.9,9.65,abs(local.x)+.53*wisps);
 if(fade<.002)discard;
 // Erode the silhouette from the crown down. Cut through the entire
 // volume so the back of the mask never shows through its face.
 float edge=local.y+smoothstep(.49,1.,eclipse)*12.-6.3+.38*wisps+.14*wave;
 if(edge>0.)discard;
 result=mix(result,vec3(.112,.096,.172),eclipse*.75);
 result+=vec3(1.,.61,.17)*exp(edge*7.)*eclipse;
 gl_FragColor=vec4(result,fade);
}`;

export async function makeSovereigns(
  scene: Scene,
  preferences: { readonly reduced: boolean },
) {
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
  const daylight = sunbreak(scene);
  const bridge = makeBridge(scene);
  const hands = makeThrone(
    scene,
    meshes.find((m) => m.name === "Throne")!,
  );
  function throne(visible: boolean, flip: boolean, gesture: number) {
    hands(visible, flip, gesture);
    const time = preferences.reduced ? 0 : Math.max(0, lastFrame) / 1000;
    bridge(visible, flip, time);
    daylight(visible, flip, time);
  }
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
        uniforms: ["world", "worldViewProjection", "side", "clock", "eclipse"],
      },
    );
    cloth.setFloat("side", sign);
    cloth.backFaceCulling = false;
    // Resolve overlapping folds before blending the mountain silhouette.
    cloth.needDepthPrePass = true;
    cloth.forceDepthWrite = true;

    for (const part of [mask, court]) {
      part.material = cloth;
      part.rotationQuaternion = null;
      part.isPickable = false;
    }
    return { mask, court, cloth };
  });
  let reaction = -Infinity;
  let weight = 0;
  let activeIndex = -1;
  let lastFrame = -Infinity;
  let ending = false;
  let blessing = false;
  return {
    respond: hosts?.respond,
    view(mode: Perspective, flip: boolean, defeated?: "w" | "b") {
      ending = false;
      blessing = false;
      const low = mode !== "general",
        mortal = mode === "mortal";
      const reverse = mortal ? !flip : flip;
      throne(mode === "throne", flip, 0);
      hosts?.view(low, reverse);
      const next = low ? Number(reverse) : -1;
      if (next !== activeIndex) {
        reaction = -Infinity;
        for (const { mask } of gods) mask.rotation.x = 0;
      }
      activeIndex = next;
      gods.forEach(({ mask, court, cloth }, i) => {
        const bowed = defeated === (i ? "w" : "b");
        cloth.setFloat("eclipse", bowed ? 0.47 : 0);
        mask.rotation.x = bowed ? -0.22 : 0;
        if (bowed && i === activeIndex) reaction = -Infinity;
        const sign = i ? -1 : 1;
        for (const part of [mask, court]) {
          part.position.set(
            mortal ? -0.75 : sign * 6.9,
            (mortal ? 4.66 : 0.87) - (bowed ? 0.77 : 0),
            -22 * sign,
          );
          part.scaling.setAll(mortal ? 1.38 : 1.19);
          part.rotation.y = (i ? Math.PI : 0) - (mortal ? 0.064 : 0.16);
        }
        mask.setEnabled(i === activeIndex);
        court.setEnabled(i === activeIndex);
      });
    },
    throne,
    bless(color: "w" | "b", x: number, t: number) {
      if (!blessing) {
        this.view("mortal", color === "b");
        blessing = true;
        reaction = -Infinity;
      }
      const sign = color === "w" ? 1 : -1;
      const { mask, court } = gods[activeIndex];
      const nod = Math.sin(Math.PI * t) ** 2;
      for (const part of [mask, court]) {
        part.position.set(x - sign * 6.35, 5.18 - 0.36 * nod, sign * 22);
        part.rotation.y = (sign === 1 ? Math.PI : 0) - 0.31;
        part.scaling.setAll(1.43);
      }
      mask.rotation.x = -0.17 * nod;
    },
    surrender(loser: "w" | "b", x: number, t: number) {
      if (!ending) {
        this.view("mortal", loser === "b");
        ending = true;
        reaction = -Infinity;
      }
      const { mask, court, cloth } = gods[activeIndex];
      const sign = loser === "w" ? 1 : -1;
      const sink = Math.sin((Math.PI * t) / 2) ** 2;
      for (const part of [mask, court]) {
        part.position.set(x - sign * 0.74, 4.38 - 1.94 * sink, sign * 22);
        part.rotation.y = sign === 1 ? Math.PI : 0;
        part.scaling.setAll(1.36);
      }
      mask.rotation.x = -0.33 * sink;
      cloth.setFloat("eclipse", sink);
    },
    acknowledge(ply: number, capture: boolean, check: boolean) {
      if (activeIndex < 0 || preferences.reduced) return;
      const ordered = ply % 2 === activeIndex;
      if (!ordered && !capture && !check) return;
      weight = ordered ? 0.068 : check ? 0.13 : -0.052;
      reaction = performance.now();
    },
    tick(now: number) {
      if (activeIndex < 0 || document.hidden) return false;
      // Draw the resting frame once before idling. Both sides must reset,
      // including the hidden mask that a later board flip will reveal.
      const ambient = preferences.reduced
        ? lastFrame !== 0
        : now - lastFrame >= 1000 / 25;
      if (ambient) {
        lastFrame = preferences.reduced ? 0 : now;
        hosts?.tick(lastFrame / 1000);
        for (const god of gods) god.cloth.setFloat("clock", lastFrame / 1000);
      }
      if (reaction === -Infinity) return ambient;
      const phase = Math.min(1, (now - reaction) / 2100);
      const tilt = preferences.reduced
        ? 0
        : weight * Math.sin(phase * Math.PI) ** 2;
      gods[activeIndex].mask.rotation.x = tilt;
      if (phase === 1) reaction = -Infinity;
      return true;
    },
  };
}

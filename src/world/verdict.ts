import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { Square } from "chess.js";
import type { RoyalState } from "../direction/royal";
import type { Actor } from "../direction/direct";
import { ease } from "../direction/timing";
import { coordinates } from "./grid";

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 p;
void main(){
 p=position.xz;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource = `
precision highp float;
varying vec2 p;
uniform float attacker;
uniform float strength;
float line(float r,float at,float width){
 return 1.-smoothstep(width,width+.011,abs(r-at));
}
void main(){
 float r=length(p);
 float angle=atan(p.y,p.x);
 float ring=line(r,.396,.009)+line(r,.343,.004);
 float star=line(r,.4+.063*cos(angle*8.),.007);
 float corners=line(max(abs(p.x),abs(p.y)),.454,.011)*smoothstep(.505,.6,r);
 float edge=(1.-smoothstep(.44,.5,max(abs(p.x),abs(p.y))));
 float gold=clamp(star+ring+corners,0.,1.);
 vec3 seal=mix(vec3(.91,.063,.015),vec3(1.,.72,.22),gold);
 float opacity=gold+.82*edge;
 if(attacker>.5){
   opacity=corners+line(r,.374,.014)*step(.35,cos(angle*8.));
   seal=vec3(1.,.26,.05);
 }
 gl_FragColor=vec4(seal,min(1.,opacity)*strength);
}`;

export function verdict(scene: Scene, camera: FreeCamera) {
  function mark(index: number) {
    const ground = CreateGround("Royal seal", { width: 1, height: 1 }, scene);
    ground.isPickable = false;
    const material = new ShaderMaterial(
      "Seal",
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ["position"],
        uniforms: ["worldViewProjection", "attacker", "strength"],
        needAlphaBlending: true,
      },
    );
    material.setFloat("attacker", index ? 1 : 0);
    ground.material = material;
    ground.setEnabled(false);
    return { ground, material };
  }
  const marks = [mark(0)];
  function display(state?: RoyalState, t = 1) {
    const squares =
      state?.kind === "check"
        ? [state.king, ...state.threats]
        : state?.kind === "surrender"
          ? [state.king]
          : [];
    for (const m of marks) m.ground.setEnabled(false);
    squares.forEach((square, i) => {
      const { ground, material } = marks[i] ?? (marks[i] = mark(i));
      const { x, z } = coordinates(square);
      ground.position.set(x, 0.016, z);
      ground.setEnabled(true);
      material.setFloat("strength", 0.67 + 0.33 * Math.sin(Math.PI * t));
    });
  }
  const ember = CreateSphere(
    "Falling stars",
    { diameter: 0.017, segments: 3 },
    scene,
  );
  const light = new StandardMaterial("Starlight", scene);
  light.disableLighting = true;
  light.emissiveColor = new Color3(1, 0.75, 0.36);
  ember.material = light;
  const motes = Array.from({ length: 96 }, (_, i) =>
    i ? ember.createInstance("star") : ember,
  );
  const screened: Actor[] = [];
  function clear() {
    for (const mote of motes) mote.setEnabled(false);
    for (const unit of screened) unit.root.setEnabled(true);
    screened.length = 0;
  }
  clear();
  function tableau(
    state: Extract<RoyalState, { kind: "surrender" }>,
    actors: Map<Square, Actor>,
    t: number,
    flashes: boolean,
  ) {
    const { x, z } = coordinates(state.king);
    const sign = state.loser === "w" ? 1 : -1;
    // Look down the lane from in front of the losing king. Clear only the
    // foreground rank for the duration of this close-up.
    if (!screened.length) {
      for (const unit of actors.values()) {
        unit.base.setEnabled(false);
        unit.body.position.y = -0.081;
        const dz = (z - unit.root.position.z) * sign;
        if (dz > 0 && dz <= 2 && Math.abs(unit.root.position.x - x) < 1.1) {
          unit.root.setEnabled(false);
          screened.push(unit);
        }
      }
    }
    const approach = ease(t);
    camera.minZ = 0.042;
    camera.fov = 0.92;
    camera.position.set(
      x - sign * 0.48,
      0.64 - 0.23 * approach,
      z - sign * (2.18 - 0.19 * approach),
    );
    camera.setTarget(new Vector3(x - sign * 0.48, 0.645 - 0.12 * approach, z));
    if (!flashes) return;
    motes.forEach((m, i) => {
      const a = i * 2.39996 + 0.44 * t;
      const life = (t + i * 0.61803) % 1;
      const radius = 0.33 + 0.114 * Math.sin(i * 5.1) + 0.24 * life;
      m.setEnabled(true);
      m.position.set(
        x + radius * Math.sin(a),
        0.035 + life * life * 2.2,
        z + radius * Math.cos(a),
      );
      const size =
        Math.sin(Math.PI * life) * (0.52 + 0.46 * Math.cos(i)) * ease(t / 0.16);
      m.scaling.set(size, size * (1.3 + 2.6 * life), size);
    });
  }
  return { display, tableau, clear };
}

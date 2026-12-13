import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { Color } from "chess.js";

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 local;
void main(){
 local=position;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;

// Two concentric scripts travel in opposite directions. The same angular
// coordinates project onto the pavement and the curtain of light above it.
const fragmentSource = `
precision highp float;
varying vec3 local;
uniform float floorPass;
uniform float time;
uniform float strength;
uniform float side;
uniform float blaze;
float stroke(float d,float w){return 1.-smoothstep(w,w+max(fwidth(d),.002),abs(d));}
float script(float u,float v){
 float x=fract(u)-.5;
 float shape=abs(x)*.88+abs(v);
 float glyph=stroke(shape-.34,.025)+stroke(x,.025)*(1.-step(.46,abs(v)));
 return min(1.,glyph)+stroke(abs(v)-.52,.026);
}
void main(){
 float a=atan(local.z,local.x);
 float u=a/6.283185;
 float h=local.y+1.6;
 vec3 dye=mix(vec3(.62,.38,1.),vec3(1.,.54,.115),side);
 vec3 hot=mix(vec3(.82,.89,1.),vec3(1.,.966,.65),side);
 float marks,light;
 if(floorPass>.5){
   float r=length(local.xz);
   marks=script(u*24.-time*3.,(r-.402)*9.);
   marks+=stroke(r-.316,.004)+stroke(r-.475,.004);
   marks+=stroke(r-.27-.072*cos(a*8.+time*3.),.006);
   light=.52*exp(-abs(r-.355)*12.)+.48*blaze*(1.-smoothstep(.28,.49,r));
 }else{
   float wave=.052*sin(a*3.+time*8.);
   float rise=.145+time*.94+wave+.44*smoothstep(.33,.65,time);
   marks=script(u*18.+time*4.,(h-rise)*8.);
   marks+=stroke(h-rise-.113,.004)+stroke(h-rise+.102,.005);
   float filaments=pow(.5+.5*cos(a*32.+h*1.6+2.*sin(a*7.+time*7.)),12.);
   float rays=pow(.5+.5*cos(a*9.-time*3.-h*.61),2.);
   light=(.08+.38*filaments+.19*rays)*exp(-h*1.06)+.24*exp(-abs(h-rise)*9.);
   light+=blaze*(1.-smoothstep(1.23,2.7,h))*(.75+.24*rays);
   marks+=.3*filaments*blaze;
 }
 vec3 color=mix(dye,hot,min(1.,marks*.96+blaze*.75));
 gl_FragColor=vec4(color,strength*clamp(light+marks*.88,0.,1.));
}`;

export function radiance(scene: Scene) {
  const floor = CreateGround("Script", { width: 1, height: 1 }, scene);
  const veil = CreateCylinder(
    "Radiance",
    { diameter: 0.86, height: 3.2, tessellation: 64, cap: 0 },
    scene,
  );
  const layers = [floor, veil].map((mesh, i) => {
    const material = new ShaderMaterial(
      "Inscription",
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ["position"],
        uniforms: [
          "worldViewProjection",
          "time",
          "strength",
          "side",
          "floorPass",
          "blaze",
        ],
        needAlphaBlending: true,
      },
    );
    material.backFaceCulling = false;
    material.setFloat("floorPass", i ? 0 : 1);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, material };
  });
  function clear() {
    for (const { mesh } of layers) mesh.setEnabled(false);
  }
  function show(
    point: Vector3,
    color: Color,
    time: number,
    strength: number,
    blaze: number,
    height = 1,
  ) {
    floor.position.set(point.x, 0.024, point.z);
    veil.position.set(point.x, 1.6 * height, point.z);
    veil.scaling.y = height;
    for (const { mesh, material } of layers) {
      mesh.setEnabled(strength > 0.001);
      material.setFloat("side", color === "w" ? 1 : 0);
      material.setFloat("time", time);
      material.setFloat("strength", strength);
      material.setFloat("blaze", blaze);
    }
  }
  return { show, clear };
}

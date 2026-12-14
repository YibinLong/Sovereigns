import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";

import type { buildHostGeometry } from "./formation";
type Geometry = ReturnType<typeof buildHostGeometry>;

export function prepareHosts() {
  return new Promise<Geometry>((resolve, reject) => {
    const worker = new Worker(
      new URL("./formation.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = ({ data }: MessageEvent<Geometry>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("Could not prepare reserves"));
    };
  });
}
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform float clock;
uniform float side;
uniform vec4 response;
varying vec3 tint;
varying vec2 fabric;
varying vec3 point;
void main(){
 vec3 p=position;
 tint=color.rgb;
 fabric=uv;
 // The file of contact determines which flank hears the order first.
 // Evaluate delays before displacement so each standard rotates as one.
 float faction=sign(p.z);
 float delay=.031*abs(p.z)+.018*abs(5.*sign(p.x)-response.z);
 float phase=response.x-delay;
 float crest=smoothstep(0.,.21,phase);
 float pulse=crest*(1.-smoothstep(.24,.55,phase));
 float wavefront=mix(pulse,crest,response.w);
 float support=faction*response.y;
 float bow=wavefront*(support<0. ? 1. : support==0. ? .57 : 0.);
 float rally=wavefront*max(0.,support);
 if(color.a<0.){
   // Rigid pole and pinned edge share a horizontal pivot at deck level.
   float angle=(bow*.88-rally*.28)*faction;
   float h=p.y-color.a;
   p.y=color.a+h*cos(angle);
   p.z+=h*sin(angle);
   tint*=1.-.38*bow;
 }
 // Cloth is pinned at u=0. Gusts move across the ranks at a common speed.
 if(uv.x< -2.5){
   p.xz*=side;
 }else if(uv.x< -1.5){
   // Flocks glide on the updraft between bursts of wingbeats.
   float t=clock*.18+p.z*.13;
   float beat=sin(clock*6.7+uv.y)*smoothstep(.0,.56,sin(clock*.72+uv.y));
   p.x+=cos(t)*2.9;
   p.y+=.53*sin(t*1.67)+color.a*(.041+.094*beat);
   p.z+=sin(t)*1.82;
 }else if(uv.x>=0.){
   float phase=clock*3.3-uv.x*7.+p.z*.9+p.x*.51+uv.y*1.1;
   float wave=sin(phase)+.38*sin(phase*2.2+uv.y*2.);
   p.z+=.105*uv.x*wave*(1.-.81*bow);
   p.y+=uv.x*(.037*wave-.067+.032*sin(clock*1.7+p.x))*(1.-.8*bow);
   tint*=.94+.26*cos(phase);
 }else if(uv.x>-.99){
   float h=max(0.,-uv.x-.1);
   float knee=smoothstep(0.,.22,h);
   float upper=max(0.,h-.11);
   float angle=bow*.34;
   p.y+=knee*(rally*.045-bow*.087)+upper*(cos(angle)-1.);
   p.z-=faction*(upper*sin(angle)+knee*.021*rally);
   tint*=1.-.46*bow+.42*rally;
   if(color.a>0.){
     float sway=sin(clock*1.3+uv.y)+.43*sin(clock*2.+p.x*.97);
     p.x+=sway*color.a*.011*(1.-bow);
     p.y+=color.a*.005*cos(clock*1.6+uv.y)*(1.-bow);
     tint*=.53+.16*sin(uv.y*6.);
     tint+=vec3(.48,.31,.15)*pow(max(0.,cos(clock*.84+uv.y*3.)),48.)*color.a;
   }
 }
 point=p;
 gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource = `
precision highp float;
varying vec3 tint;
varying vec2 fabric;
varying vec3 point;
uniform float clock;
uniform float side;
float grain(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
vec3 valley(vec3 normal){
 vec3 p=point*vec3(side,1.,side);
 float key=max(0.,dot(normal,normalize(vec3(-.78*side,.51,.26*side))));
 float depth=-p.z;
 float sun=exp(-.063*pow(abs(p.x+5.7+.18*(depth-9.)),2.));
 float mist=.5+.5*sin(p.x*1.47+p.z*.73+clock*.12+sin(p.y*5.+p.z));
 float fog=.13+.47*smoothstep(12.,31.,depth)+.43*(1.-smoothstep(-2.15,.18,p.y+.5*mist));
 float spray=p.y+1.48+.21*mist+.06*sin(p.x*6.4+p.z*2.1-clock*.18);
 fog+=.29*exp(-spray*spray*5.)*(.36+mist);
 vec3 haze=mix(vec3(.53,.51,.57),vec3(1.,.71,.46),sun*.73+.16);
 haze*=.64+.36*smoothstep(-6.,-1.3,p.y+mist);
 float grit=grain(floor(p.xy*32.+p.zx*13.));
 vec3 c=tint*(vec3(.57,.61,.75)+vec3(1.16,.87,.58)*key);
 if(fabric.x< -6.5){
   float threads=grain(floor(vec2(p.x*83.,p.y*5.+clock*4.)));
   float foam=.11*sin(clock*6.+p.y*11.+p.x*43.)+.15*threads;
   c=tint*(.78+foam)+vec3(.23,.122,.032)*sun;
 }else if(fabric.x< -5.5){
   float ripple=grain(floor(p.xz*vec2(15.,63.)))*.41+
      .29*sin(p.z*77.+clock*1.9+sin(5.*p.x+p.z*17.+clock));
   float x=p.x+5.2+.225*(depth-8.)+.48*ripple;
   float light=exp(-x*x*1.72);
   c=mix(vec3(.38,.34,.37),vec3(1.,.84,.52),.22+sun*.44+ripple*.41);
   c+=vec3(.89,.76,.49)*light*(.69+ripple);
   float shadow=min(abs(depth-13.18),abs(depth-20.01));
   c*=.61+.39*smoothstep(.048,.26,shadow);
   fog*=.52+.46*smoothstep(22.,32.,depth);
 }else if(fabric.x< -4.5){
   c=tint*1.29;
 }else{
   float bands=.56+.09*sin(p.x*21.+p.z*8.)+.17*grit;
   c*=fabric.x> -3.5 ? bands : .81+.27*grit;
   c+=vec3(.21,.107,.038)*sun*(.36+key);
 }
 return mix(c,haze,min(.94,fog));
}
void main(){
 vec3 c=tint;
 vec3 normal=normalize(cross(dFdx(point),dFdy(point)));
 if(fabric.x< -2.5){
   gl_FragColor=vec4(valley(normal),1.);
   return;
 }
 if(fabric.x>=0.){
   vec2 q=(fabric-vec2(.346,.5))*vec2(1.47,1.);
   float r=length(q);
   float rays=cos(8.*atan(q.y,q.x));
   float crest=point.z>0.?r-.051*rays-.185:abs(r-.171)-.039;
   if(crest<0. || abs(fabric.y-.5)>.453 || fabric.x<.034) c=vec3(.78,.51,.21);
 }
 float light=max(0.,dot(normal,normalize(vec3(-.86*side,.55,.32*side))));
 c*=vec3(.64,.69,.84)+vec3(.69,.505,.25)*light;
 float veil=smoothstep(-.25,3.4,-point.y+.17*sin(point.x*3.+clock*.21));
 float distanceFog=.36*smoothstep(1.,11.,-side*point.z);
 float lane=point.x*side+5.35-.24*point.z*side;
 float sunlight=exp(-lane*lane*.4);
 c*=.67+.14*sin(point.x*1.7+point.z*.6+clock*.16);
 c+=vec3(.48,.26,.08)*sunlight*(.24+light);
 vec3 fog=mix(vec3(.41,.39,.46),vec3(.96,.72,.49),sunlight*.74+distanceFog);
 c=mix(c,fog,veil*.68+distanceFog*(1.-veil));
 gl_FragColor=vec4(c,1.);
}`;

// One indexed mesh for the entire host. The troops are too small at the
// tactical scale to warrant separate scene nodes, picking or shadow passes.
export function makeHosts(scene: Scene, geometry: Geometry) {
  const mesh = new Mesh("Processional roads", scene);
  const data = new VertexData();
  Object.assign(data, geometry);
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  const material = new ShaderMaterial(
    "Host",
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ["position", "color", "uv"],
      uniforms: ["worldViewProjection", "clock", "side", "response"],
    },
  );
  material.backFaceCulling = false;
  mesh.material = material;
  mesh.freezeWorldMatrix();
  const signal = Vector4.Zero();
  material.setVector4("response", signal);
  return {
    respond(progress: number, victor: number, file: number, hold: boolean) {
      signal.set(progress, victor, file, Number(hold));
    },
    view(low: boolean, reverse: boolean) {
      mesh.setEnabled(low);
      material.setFloat("side", reverse ? -1 : 1);
    },
    tick(time: number) {
      material.setFloat("clock", time);
    },
  };
}

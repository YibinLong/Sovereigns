import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Scene } from "@babylonjs/core/scene";

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 p;
void main(){
  p=position;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;

const noise = `
precision highp float;
varying vec3 p;
uniform float clock;
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float cloud(vec2 p){
  vec2 i=floor(p), u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
}
float bell(float x){return exp(-x*x);}
`;

// Project a fan of light through drifting gaps in the cloud. The rear
// curtain lies beyond the last rank so the army occludes the light.
const sky =
  noise +
  `
void main(){
  vec2 d=p.xy-vec2(-1.7,1.92);
  float travel=dot(d,vec2(.64,-.768));
  float width=dot(d,vec2(.768,.64));
  float ray=width/(.78+max(0.,travel)*.26);
  float wind=clock*.022+2.61;
  float gaps=cloud(vec2(8.*ray+wind,wind))*.6+
    cloud(vec2(30.*ray-wind,.4*wind))*.26+
    cloud(vec2(ray*104.,wind*.3))*.14;
  mat2 turn=mat2(1.63,1.3,-1.3,1.63);
  vec2 q=p.xy*vec2(1.7,3.1)-vec2(wind,0.);
  float air=cloud(q)*.42+cloud(turn*q)*.27+cloud(turn*turn*q)*.16+
            cloud(turn*turn*turn*q)*.10+cloud(q*23.)*.05;
  float vapor=air-.5;
  float rays=bell(ray*1.56)*(.24+gaps*gaps*.75)*(.91+vapor);
  rays*=smoothstep(-.24,.64,travel)*(1.-smoothstep(2.6,5.7,travel));
  float radius=length(d*vec2(.65,1.16));
  float glow=bell(radius)*.59;
  float breakLine=radius+vapor*1.85-.29;
  float sun=1.-smoothstep(-.17,.3,breakLine);
  float edge=1.-smoothstep(.72,1.,max(abs(p.x)/6.,abs(p.y)/4.));
  float bank=bell(radius*.65)*smoothstep(-.13,.14,vapor)*smoothstep(.14,.65,breakLine);
  vec3 light=mix(vec3(1.,.56,.165),vec3(1.,.95,.74),clamp(sun+.74*rays,0.,1.));
  light=mix(light,vec3(.154,.15,.21)+.16*air,bank*.95);
  gl_FragColor=vec4(light,edge*min(.98,sun+glow+rays+.3*bank));
}`;

// A broken reflection follows the wet stone. Gaps at slab edges and
// several scales of grain keep the highlight from reading as a move hint.
const floorLight =
  noise +
  `
void main(){
  vec2 q=p.xz;
  float grain=cloud(q*vec2(32.,87.));
  float wear=cloud(q*vec2(5.,16.))*.7+grain*.3;
  float x=q.x+3.12-.187*q.y+.18*(wear-.5);
  float pool=bell(x*.92)*bell((q.y+.71)*.23);
  float glint=bell(x*3.1)*smoothstep(.38,.84,wear);
  float seam=min(abs(fract(q.x)-.5),abs(fract(q.y)-.5));
  float a=(pool*(.075+.15*wear)+glint*.53)*smoothstep(.002,.022,.5-seam);
  vec3 light=mix(vec3(1.,.56,.12),vec3(1.,.94,.71),wear*wear+glint*.46);
  gl_FragColor=vec4(light,a);
}`;

export function sunbreak(scene: Scene) {
  const shaft = CreatePlane(
    "Break in the clouds",
    { width: 12, height: 8 },
    scene,
  );
  const reflection = CreateGround(
    "Sun on stone",
    { width: 8, height: 8 },
    scene,
  );
  function illuminate(mesh: typeof shaft, fragmentSource: string) {
    const material = new ShaderMaterial(
      mesh.name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ["position"],
        uniforms: ["worldViewProjection", "clock"],
        needAlphaBlending: true,
      },
    );
    material.backFaceCulling = false;
    mesh.material = material;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return material;
  }
  const sun = illuminate(shaft, sky);
  illuminate(reflection, floorLight);
  reflection.alphaIndex = -1;
  return (visible: boolean, flip: boolean, time: number) => {
    shaft.setEnabled(visible);
    reflection.setEnabled(visible);
    if (!visible) return;
    const side = flip ? -1 : 1;
    shaft.position.set(-4 * side, 2, -4.6 * side);
    reflection.position.y = 0.003;
    shaft.rotation.y = reflection.rotation.y = flip ? Math.PI : 0;
    sun.setFloat("clock", time);
  };
}

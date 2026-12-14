import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";

type Point = [number, number, number];
const stone = 0,
  gilt = 1,
  brocade = 2,
  cascade = 3;

// One camera-facing bay per pair of files. The arch centers and pier pitch
// match the terrace in build_scene.py. Model the outer courses on one bank
// and turn the whole facade around the board for the other seat.
export function bridgeGeometry() {
  const positions: number[] = [],
    indices: number[] = [],
    uvs: number[] = [];
  function face(
    a: Point,
    b: Point,
    c: Point,
    d: Point | null,
    material: number,
    shade = 1,
  ) {
    const first = positions.length / 3;
    positions.push(...a, ...b, ...c);
    if (d) positions.push(...d);
    for (let i = 0; i < (d ? 4 : 3); i++) uvs.push(material, shade);
    indices.push(first, first + 1, first + 2);
    if (d) indices.push(first, first + 2, first + 3);
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    m: number,
    t = 1,
  ) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      a = y + h / 2;
    const back = 4.27;
    face([l, b, z], [r, b, z], [r, a, z], [l, a, z], m, t);
    face([l, a, z], [r, a, z], [r, a, back], [l, a, back], m, t);
    for (const edge of [l, r])
      face([edge, b, z], [edge, a, z], [edge, a, back], [edge, b, back], m, t);
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.08;
    block(x, -1.53, 4.43, 0.45, 2.7, stone, 0.74);
    for (const sign of [-1, 1]) {
      block(x + sign * 0.197, -1.48, 4.482, 0.067, 2.56, stone, 1.26);
      block(x + sign * 0.193, -1.48, 4.505, 0.018, 2.56, gilt);
    }
    for (const [y, w, h, z, m] of [
      [-0.2, 0.49, 0.12, 4.48, stone],
      [-0.16, 0.54, 0.037, 4.52, gilt],
      [-0.29, 0.405, 0.052, 4.49, gilt],
      [-0.41, 0.39, 0.14, 4.48, stone],
      [-0.52, 0.48, 0.064, 4.54, gilt],
    ])
      block(x, y, z, w, h, m);
    if (Math.abs(i) < 2) {
      const size = i === 0 ? 1 : 0.81;
      const point = (u: number, v: number): Point => [
        x + u * 0.212 * size,
        -0.22 - v * size * (1.29 - 0.28 * Math.abs(u)),
        4.57 + 0.019 * Math.cos(u * 9 + v * 2) + 0.072 * v,
      ];
      for (let k = -10; k < 10; k++)
        for (let j = 0; j < 12; j++) {
          const u = k / 10,
            v = j / 12;
          face(
            point(u, v),
            point(u + 0.1, v),
            point(u + 0.1, v + 1 / 12),
            point(u, v + 1 / 12),
            brocade,
            size,
          );
        }
      block(x, -0.214, 4.62, 0.54, 0.033, gilt);
      for (const sign of [-1, 1]) {
        block(x + sign * 0.26, -0.214, 4.632, 0.035, 0.082, gilt);
      }
    }
    if (i === 2) break;
    const mid = x + 1.04;
    // Inset rosettes over the keystones.
    for (let k = 0; k < 16; k++) {
      const rosette = (j: number): Point => {
        const a = (j * Math.PI) / 8;
        const radius = j % 2 === 0 ? 0.075 : 0.039;
        return [
          mid + radius * Math.cos(a),
          -0.389 + radius * Math.sin(a),
          4.464,
        ];
      };
      face(
        rosette(k),
        rosette(k + 1),
        [mid, -0.389, 4.508],
        null,
        stone,
        k % 2 === 0 ? 0.51 : 0.94,
      );
    }
    // Recessed, curved curtain of water. It rolls past the lip beneath the deck.
    function falls(u: number, v: number): Point {
      return [
        mid + u * 0.99,
        -0.42 - 3.35 * v,
        3.48 +
          0.41 * Math.sqrt(v) +
          0.06 * Math.sin(u * 13 + mid) +
          0.02 * Math.cos(u * 37),
      ];
    }
    for (let j = 0; j < 10; j++)
      for (let k = -20; k < 20; k++) {
        const u = k / 20,
          v = j / 10;
        face(
          falls(u, v),
          falls(u + 0.05, v),
          falls(u + 0.05, v + 0.1),
          falls(u, v + 0.1),
          cascade,
        );
      }
    const arch = (a: number, r: number, z: number): Point => [
      mid + r * Math.cos(a),
      -1.28 + r * 0.965 * Math.sin(a),
      z,
    ];
    for (let k = 0; k < 21; k++) {
      const a = (k * Math.PI) / 21 + 0.003,
        b = ((k + 1) * Math.PI) / 21 - 0.003;
      const key = k === 10;
      const z = key ? 4.456 : 4.363 + 0.013 * Math.cos(k * 8);
      const inner = key ? 0.728 : 0.781;
      const tint = 0.96 + 0.18 * Math.cos(k * 5.7 + i);
      face(
        arch(a, inner, z),
        arch(b, inner, z),
        arch(b, 1.052, z),
        arch(a, 1.052, z),
        key ? gilt : stone,
        tint,
      );
      face(
        arch(a, inner, z),
        arch(b, inner, z),
        arch(b, inner, 4.01),
        arch(a, inner, 4.01),
        stone,
        0.52,
      );
      for (const r of [0.792, 0.873, 1.003]) {
        face(
          arch(a, r, z + 0.012),
          arch(b, r, z + 0.012),
          arch(b, r + 0.018, z + 0.012),
          arch(a, r + 0.018, z + 0.012),
          gilt,
          tint,
        );
      }
      const crown = Math.sin((a + b) * 0.5);
      if (crown > 0.25)
        face(
          arch(a, 1.045, 4.34),
          arch(b, 1.045, 4.34),
          [mid + 1.045 * Math.cos(b), -0.205, 4.34],
          [mid + 1.045 * Math.cos(a), -0.205, 4.34],
          stone,
          tint * 0.76,
        );
    }
    for (let k = 0; k < 12; k++) {
      const x0 = x + 0.31 + k * 0.122;
      block(x0, -0.167, 4.39, 0.093, 0.087, stone, 1.13);
      block(x0, -0.151, 4.412, 0.056, 0.057, gilt, 1.16);
    }
  }
  block(0, -0.102, 4.381, 8.56, 0.035, gilt);
  return { positions, indices, uvs };
}
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform float clock;
varying vec3 local;
varying vec2 surface;
varying vec3 point;
void main(){
 local=position;
 surface=uv;
 vec3 p=position;
 if(uv.x==2.){
   float weight=max(0.,-p.y-.22);
   p.z+=weight*.038*sin(2.7*clock+11.*p.x+6.*p.y);
   p.x+=weight*.032*sin(1.8*clock+3.*p.y+1.45*p.x);
 }
 point=p;
 gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource = `
precision highp float;
uniform float clock;
uniform float veil;
varying vec3 local;
varying vec3 point;
varying vec2 surface;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
            mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
}
void main(){
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 float sun=max(0.,dot(n,normalize(vec3(-.88,.67,.39))));
 vec2 p=local.xy;
 float age=.56*noise(p*8.)+.29*noise(p*34.)+.15*noise(p*95.);
 float grain=hash(floor(p*180.));
 float lane=exp(-.23*pow(abs(p.x+2.9),2.));
 vec3 light=vec3(1.,.72,.41);
 vec3 c;
 if(surface.x>2.5){
   float depth=max(.01,-p.y-.38);
   float flight=sqrt(depth)-clock*1.29;
   float x=p.x+.009*sin(p.y*6.+p.x*18.+clock*1.7);
   float ribbons=noise(vec2(9.*x,flight*2.));
   float flow=noise(vec2(43.*x,flight*10.));
   float threads=noise(vec2(96.*x,flight*23.));
   float foam=smoothstep(.21,.79,.36*ribbons+.4*flow+.24*threads);
   float shelf=noise(vec2(x*4.5,1.28))+.39*noise(vec2(x*21.,2.1))
              +.14*sin(x*16.+.47*ribbons);
   float spill=smoothstep(.48,.93,shelf+.22*(ribbons-.5));
   vec3 rock=vec3(.22,.208,.25)*(.27+age);
   vec3 water=mix(vec3(.21,.29,.41),vec3(.95,.96,1.)+lane*light*.52,foam);
   water*=.86+.16*sin(p.x*26.+flow*1.2)+.13*threads;
   vec2 drift=vec2(p.x*3.9-clock*.34,p.y*3.4+clock*.22);
   float mist=noise(drift)*.57+noise(drift*2.58+clock*.15)*.32+age*.27;
   c=mix(rock,water,spill)*(.46+.57*smoothstep(.2,1.15,depth));
   float plume=smoothstep(1.68,3.86,depth+mist*1.65);
   vec3 vapor=mix(vec3(.46,.52,.65),vec3(1.,.81,.65),lane*.68+.17);
   c=mix(c+lane*light*.11,vapor*(.83+.38*mist),plume*.84);
 }else{
   float gild=step(.5,surface.x);
   vec3 base=mix(vec3(.49,.413,.355),vec3(.98,.63,.25),gild);
   if(surface.x>1.5){
     vec2 q=vec2(p.x-2.08*floor(p.x/2.08+.5),p.y+.22)/surface.y;
     float edge=abs(q.x);
     vec2 sigil=q+vec2(0.,.36);
     float r=length(sigil);
     float rays=cos(8.*atan(sigil.y,sigil.x));
     float crest=mix(r-.032*rays-.084,abs(r-.081)-.019,veil);
     float thread=min(abs(edge-.18)-.009,abs(q.y+1.22-edge*1.32)-.014);
     gild=1.-smoothstep(-.003,.004,min(crest,thread));
     base=mix(mix(vec3(.063,.21,.45),vec3(.48,.065,.113),veil),vec3(1.,.72,.26),gild);
   }
   float patina=.44+.67*age+.18*grain;
   if(surface.x<1.5){
     float seam=smoothstep(.968,1.,abs(sin(p.x*11.1+local.z*8.)));
     patina*=.9-.26*seam;
   }
   c=base*surface.y*patina*(vec3(.47,.49,.62)+light*(.88*sun+.34*lane));
   c+=light*gild*(.05+.32*pow(sun,4.)+.1*lane);
   c+=vec3(.28,.27,.32)*smoothstep(1.,2.7,-p.y);
 }
 gl_FragColor=vec4(c,1.);
}`;

export function makeBridge(scene: Scene) {
  const mesh = new Mesh("Royal arcade", scene);
  const data = new VertexData();
  Object.assign(data, bridgeGeometry());
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  const material = new ShaderMaterial(
    "Water gate",
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ["position", "uv"],
      uniforms: ["worldViewProjection", "clock", "veil"],
    },
  );
  material.backFaceCulling = false;
  mesh.material = material;
  mesh.setEnabled(false);
  return (visible: boolean, flip: boolean, clock: number) => {
    mesh.setEnabled(visible);
    if (!visible) return;
    mesh.rotation.y = flip ? Math.PI : 0;
    material.setFloat("clock", clock);
    material.setFloat("veil", Number(flip));
  };
}

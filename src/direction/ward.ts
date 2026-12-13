import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { Color } from "chess.js";
import { ease } from "./timing";

// Duplicate the three corners at each seam so each pane can tumble about
// its own centroid. All 120 panes share one material and one draw call.
function tracery() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const point = (ring: number, i: number) => {
    const angle = ((i + ring * 0.37) * Math.PI) / 12;
    const r = [0, 0.31, 0.76, 1][ring];
    return [r * Math.cos(angle), r * Math.sin(angle)];
  };
  function pane(a: number[], b: number[], c: number[]) {
    const seed = (((indices.length / 3) * 73) % 121) / 121;
    for (const v of [a, b, c]) {
      indices.push(indices.length);
      positions.push(v[0], v[1], 0);
      colors.push(
        (a[0] + b[0] + c[0]) / 6 + 0.5,
        (a[1] + b[1] + c[1]) / 6 + 0.5,
        seed,
        1,
      );
    }
  }
  for (let i = 0; i < 24; i++)
    for (let r = 0; r < 3; r++) {
      const a = point(r, i),
        b = point(r + 1, i),
        c = point(r + 1, i + 1);
      pane(a, b, c);
      if (r) pane(a, c, point(r, i + 1));
    }
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  return data;
}

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform float fracture;
varying vec2 glass;
varying float seed;
varying float altitude;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 glass=position.xy;
 seed=color.b;
 vec2 center=color.rg*2.-1.;
 float t=fracture;
 vec3 p=vec3(glass-center,0.);
 p.xz=spin(t*(seed-.52)*23.)*p.xz;
 p.yz=spin(t*(seed+.12)*14.)*p.yz;
 p.xy+=center*(1.+t*(.44+seed*1.8));
 p.z+=t*(sin(seed*117.)*1.3-.58);
 p.y+=t*(1.4+.9*cos(93.*seed))-4.1*t*t;
 altitude=p.y;
 gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource = `
precision highp float;
uniform float dawn;
uniform float fracture;
uniform float bloom;
varying vec2 glass;
varying float seed;
varying float altitude;
float line(float x,float w){return 1.-smoothstep(w,w+max(.003,fwidth(x)),abs(x));}
void main(){
 float r=length(glass),a=atan(glass.y,glass.x);
 float petal=.31+.44*pow(.5+.5*cos(8.*a),.56);
 float rose=line(r-petal,.013)+line(r-.22-.061*cos(8.*a),.013);
 float rim=line(r-.965,.012)+line(r-.793,.012)+line(r-.114,.021);
 float rune=abs(fract(a*3.8197186)-.5)+abs((r-.88)*5.);
 float gilt=clamp(rose+rim+line(rune-.31,.04)+line(r-.07,.028),0.,1.);
 vec3 tint=mix(vec3(.29,.12,.68),vec3(.96,.31,.036),dawn);
 vec3 jewel=mix(vec3(.37,.79,1.),vec3(1.,.83,.23),dawn);
 vec3 pane=mix(tint,jewel,.19+.4*seed+.22*cos(8.*a));
 vec3 hot=mix(vec3(.84,.95,1.),vec3(1.,.96,.71),dawn);
 float gleam=exp(-abs(r-petal)*14.)+.42*exp(-abs(r-.87)*12.);
 float light=clamp(gilt+.36*gleam+bloom*.34+fracture*seed,0.,1.);
 float alpha=(.49+.19*seed+.46*light)*(1.-smoothstep(.51,.99,fracture));
 gl_FragColor=vec4(mix(pane,hot,light),alpha*smoothstep(-1.15,-1.,altitude));
}`;

export function roseWard(scene: Scene) {
  const mesh = new Mesh("Rose window", scene);
  tracery().applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.setEnabled(false);
  const material = new ShaderMaterial(
    "Votive glass",
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ["position", "color"],
      uniforms: ["worldViewProjection", "dawn", "fracture", "bloom"],
      needAlphaBlending: true,
    },
  );
  material.backFaceCulling = false;
  mesh.material = material;
  function clear() {
    mesh.setEnabled(false);
  }
  function show(
    point: Vector3,
    normal: Vector3,
    angle: number,
    color: Color,
    rise: number,
    fracture: number,
    strike: number,
  ) {
    if (rise <= 0.001 || fracture >= 1) return clear();
    mesh.setEnabled(true);
    mesh.position.set(
      point.x - normal.x * 0.345,
      0.13 + rise * 0.42,
      point.z - normal.z * 0.345,
    );
    mesh.rotation.set(-0.22, angle, 0.38 * (1 - rise));
    mesh.scaling.setAll(0.425 * rise);
    material.setFloat("dawn", color === "w" ? 1 : 0);
    material.setFloat("fracture", fracture);
    material.setFloat("bloom", strike * (1 - ease(fracture / 0.3)));
  }
  return { clear, show };
}

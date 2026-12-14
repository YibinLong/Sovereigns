import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { Square } from "chess.js";
import { coordinates } from "./grid";

// Carve each sign into a single square. The dark keyline survives pale stone,
// and the corner teeth distinguish captures without relying on red.
const fragmentSource = `precision highp float;
varying vec2 point;
uniform float orderKind;
void main(){
  vec2 d=abs(point);
  float r=length(d);
  float outer=max(d.x,d.y), inner=min(d.x,d.y);
  float aa=clamp(fwidth(r)*.55,.006,.032);
  vec3 ink=vec3(.10,.065,.055);
  vec3 metal=mix(vec3(.91,.59,.18),vec3(1.,.91,.61),.54+.46*cos(13.*point.x-6.*point.y));
  float shape;
  if(orderKind<.5){
    float gems=abs(outer-.419)+inner-.065;
    shape=min(abs(r-.425)-.022,gems);
  }else if(orderKind<1.5){
    float gem=d.x+d.y-.091;
    shape=min(abs(r-.215)-.018,gem);
  }else if(orderKind<2.5){
    float teeth=max(outer-.455,.68-d.x-d.y);
    shape=min(abs(r-.402)-.025,teeth);
    metal=mix(vec3(.86,.16,.08),vec3(1.,.84,.49),smoothstep(.36,.46,outer)*smoothstep(.275,.4,inner));
  }else{
    // A foreground champion often hides the center from the throne.
    float sides=max(abs(r-.398)-.024,inner-.226);
    float jewels=abs(outer-.397)+inner-.087;
    shape=min(min(sides,jewels),d.x+d.y-.107);
  }
  float core=1.-smoothstep(-aa,aa,shape);
  float edge=1.-smoothstep(.021-aa,.021+aa,shape);
  gl_FragColor=vec4(mix(ink,metal,core),edge);
}`;

export function orderMarks(scene: Scene) {
  const base = CreateGround("Order", { width: 1, height: 1 }, scene);
  base.isPickable = false;
  base.setEnabled(false);
  const materials = [0, 1, 2].map((kind) => {
    const material = new ShaderMaterial(
      "Order inlay",
      scene,
      {
        vertexSource: `precision highp float;
 attribute vec3 position;
 uniform mat4 worldViewProjection;
 varying vec2 point;
 void main(){point=position.xz; gl_Position=worldViewProjection*vec4(position,1.);}`,
        fragmentSource,
      },
      {
        attributes: ["position"],
        uniforms: ["worldViewProjection", "orderKind"],
        needAlphaBlending: true,
      },
    );
    material.setFloat("orderKind", kind);
    return material;
  });
  const marks: Mesh[] = [base];
  const destinations = new Set<Square>();
  function show(
    selected: Square | undefined,
    targets: { to: Square; captured?: string }[],
  ) {
    destinations.clear();
    for (const mark of marks) mark.setEnabled(false);
    if (!selected) return;
    const hints = new Map<Square, number>([[selected, 0]]);
    for (const move of targets) {
      hints.set(move.to, move.captured ? 2 : 1);
      destinations.add(move.to);
    }
    let i = 0;
    for (const [square, kind] of hints) {
      const mark = marks[i] ?? (marks[i] = base.clone("Destination"));
      const { x, z } = coordinates(square);
      mark.position.set(x, 0.036, z);
      mark.material = materials[kind];
      mark.setEnabled(true);
      i++;
    }
  }
  return {
    lowAngle(enabled: boolean) {
      materials[1].setFloat("orderKind", enabled ? 3 : 1);
    },
    show,
    destinations,
    ready: () => materials[0].forceCompilationAsync(base),
  };
}

import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { MoveIntent } from "../core/match";
import { coordinates } from "./grid";

// Project the rim from the same matrix used for this frame. The labels stay
// upright even when the player orbits almost a quarter turn.
export function notation(scene: Scene) {
  const rim = document.querySelector<HTMLElement>("#rim")!;
  const labels = Array.from("abcdefgh12345678", (char) => {
    const el = document.createElement("span");
    el.textContent = char;
    rim.append(el);
    return el;
  });
  const identity = Matrix.Identity();
  function place(flip: boolean) {
    const sign = flip ? -1 : 1;
    const viewport = scene.activeCamera!.viewport.toGlobal(
      innerWidth,
      innerHeight,
    );
    labels.forEach((el, i) => {
      const offset = (i % 8) - 3.5;
      const point =
        i < 8
          ? new Vector3(offset, 0, 4.15 * sign)
          : new Vector3(-4.17 * sign, 0, -offset);
      const p = Vector3.Project(
        point,
        identity,
        scene.getTransformMatrix(),
        viewport,
      );
      el.style.left = Math.round(p.x) + "px";
      el.style.top = Math.round(p.y) + "px";
    });
  }
  const marks = [0, 1].map((destination) => {
    const ground = CreateGround("Last move", { width: 1, height: 1 }, scene);
    ground.isPickable = false;
    const material = new ShaderMaterial(
      "Inlay",
      scene,
      {
        vertexSource: `precision highp float;
    attribute vec3 position;
    uniform mat4 worldViewProjection;
    varying vec2 p;
    void main(){p=position.xz; gl_Position=worldViewProjection*vec4(position,1.);}`,
        fragmentSource: `precision highp float;
    varying vec2 p;
    uniform float destination;
    void main(){
      vec2 d=abs(p);
      float edge=max(d.x,d.y);
      float corners=smoothstep(.235,.26,min(d.x,d.y));
      float trim=1.-smoothstep(.016,.034,abs(edge-.447));
      float stroke=trim*mix(corners,1.,destination);
      float tint=(1.-smoothstep(.45,.5,edge))*(.14+.13*destination);
      gl_FragColor=vec4(mix(vec3(.94,.52,.047),vec3(1.,.82,.4),stroke),tint+stroke*.77);
    }`,
      },
      {
        attributes: ["position"],
        uniforms: ["worldViewProjection", "destination"],
        needAlphaBlending: true,
      },
    );
    material.setFloat("destination", destination);
    ground.material = material;
    ground.setEnabled(false);
    return ground;
  });
  function display(move: MoveIntent | undefined, visible: boolean) {
    rim.hidden = !visible;
    marks.forEach((ground, i) => {
      ground.setEnabled(visible && !!move);
      if (move) {
        const { x, z } = coordinates(i ? move.to : move.from);
        ground.position.set(x, 0.011, z);
      }
    });
  }
  return {
    display,
    place(flip: boolean) {
      if (!rim.hidden) place(flip);
    },
  };
}

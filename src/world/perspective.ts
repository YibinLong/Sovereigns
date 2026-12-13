import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";

export const views = ["general", "throne", "mortal"] as const;
export type Perspective = (typeof views)[number];
const bound = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

// Keep exploration on intersections between squares so a piece never
// occupies the camera. Position and heading are relative to the army.
export class Viewpoint {
  mode: Perspective = "general";
  flip = false;
  x = 0;
  z = 1;
  yaw = 0;
  pitch = 0;
  set(mode: Perspective, flip: boolean) {
    this.mode = mode;
    this.flip = flip;
    this.x = this.yaw = this.pitch = 0;
    this.z = 1;
  }
  walk(key: string) {
    if (this.mode !== "mortal") return false;
    if (key === "ArrowLeft") this.x++;
    else if (key === "ArrowRight") this.x--;
    else if (key === "ArrowUp") this.z++;
    else if (key === "ArrowDown") this.z--;
    else return false;
    this.x = bound(this.x, -3, 3);
    this.z = bound(this.z, -3, 3);
    return true;
  }
  drag(dx: number, dy: number) {
    if (this.mode === "mortal") {
      this.yaw = bound(this.yaw + dx, -1.17, 1.17);
      this.pitch = bound(this.pitch + dy, -0.48, 0.6);
    } else if (this.mode === "general") {
      this.yaw = bound(this.yaw - dx, -1.2, 1.2);
      this.pitch = bound(this.pitch + dy, -0.22, 0.59);
    }
  }
  pose(aspect: number) {
    const sign = this.flip ? -1 : 1;
    if (this.mode === "mortal") {
      const eye = new Vector3(sign * this.x, 0.396, sign * this.z);
      const target = eye.add(
        new Vector3(
          sign * Math.sin(this.yaw),
          Math.tan(0.129 + this.pitch),
          sign * Math.cos(this.yaw),
        ),
      );
      return { eye, target, fov: 0.9 };
    }
    if (this.mode === "throne") {
      const zoom = Math.max(1, 1.6 / aspect);
      return {
        eye: new Vector3(0, 5.45 * zoom, sign * 13.65 * zoom),
        target: new Vector3(0, 1.2, 0),
        fov: 0.68,
      };
    }
    const theta = Math.atan2(12.7 - 0.48, 9 - 0.64) + this.pitch;
    const diagonal = Math.abs(Math.sin(2 * this.yaw));
    const distance =
      Math.hypot(12.7 - 0.48, 9 - 0.64) *
      Math.max(1, 1.12 / aspect) *
      (1 + 0.36 * diagonal + 0.2 * Math.max(0, this.pitch));
    const direction = new Vector3(
      sign * Math.sin(this.yaw),
      0,
      sign * Math.cos(this.yaw),
    );
    const target = direction.scale(0.64 * Math.max(0, 1 - this.pitch / 0.59));
    target.y = 0.48;
    const eye = target.add(direction.scale(distance * Math.cos(theta)));
    eye.y += distance * Math.sin(theta);
    return { eye, target, fov: 0.68 };
  }
  apply(camera: FreeCamera, aspect: number) {
    const { eye, target, fov } = this.pose(aspect);
    camera.position.copyFrom(eye);
    camera.fov = fov;
    camera.minZ = this.mode === "mortal" ? 0.035 : 0.1;
    camera.setTarget(target);
  }
}

// Wait for a deliberate drag. A normal click still belongs to board picking.
export function installNavigation(
  canvas: HTMLCanvasElement,
  view: Viewpoint,
  redraw: () => void,
) {
  let start: { id: number; x: number; y: number } | undefined;
  let dragged = false;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    dragged = false;
    if (view.mode === "throne") return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    dragged = true;
    start.x = e.clientX;
    start.y = e.clientY;
    const speed = 2 / canvas.clientHeight;
    view.drag(dx * speed, dy * speed);
    redraw();
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    if (e.pointerId === start?.id) start = undefined;
  });
  window.addEventListener("keydown", (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      document.querySelector("dialog[open]") ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (view.walk(e.key)) {
      e.preventDefault();
      redraw();
    }
  });
  return () => dragged || view.mode === "mortal";
}

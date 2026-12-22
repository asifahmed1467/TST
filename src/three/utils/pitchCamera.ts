// Camera presets for the pitch (pure maths, no React). Poses are fitted so the whole pitch is visible for any aspect.
import { PerspectiveCamera, Vector3 } from 'three';
import { PITCH_L, PITCH_W } from '../objects/Pitch';

export type CameraPreset = 'broadcast' | 'top-down' | 'behind-goal';
export interface Pose { pos: Vector3; target: Vector3; up: Vector3; fov: number }

export const newPose = (): Pose => ({ pos: new Vector3(), target: new Vector3(), up: new Vector3(0, 1, 0), fov: 40 });
export const copyPose = (a: Pose, b: Pose): Pose => { a.pos.copy(b.pos); a.target.copy(b.target); a.up.copy(b.up); a.fov = b.fov; return a; };
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const tmpCam = new PerspectiveCamera(40, 1, 0.1, 200);
const corners = [
  new Vector3(-PITCH_W / 2, 0, -PITCH_L / 2), new Vector3(PITCH_W / 2, 0, -PITCH_L / 2),
  new Vector3(-PITCH_W / 2, 0, PITCH_L / 2), new Vector3(PITCH_W / 2, 0, PITCH_L / 2),
];
const v = new Vector3();

/** Smallest distance along `dir` (from target) at which all pitch corners fit inside `margin` of NDC. */
export function fitDistance(dir: Vector3, target: Vector3, up: Vector3, fov: number, aspect: number, margin = 0.86): number {
  tmpCam.fov = fov; tmpCam.aspect = aspect; tmpCam.up.copy(up); tmpCam.updateProjectionMatrix();
  let lo = 2, hi = 70;
  for (let it = 0; it < 14; it++) {
    const mid = (lo + hi) / 2;
    tmpCam.position.copy(dir).multiplyScalar(mid).add(target);
    tmpCam.lookAt(target);
    tmpCam.updateMatrixWorld(true);
    let fits = true;
    for (const c of corners) {
      v.copy(c).project(tmpCam);
      if (Math.abs(v.x) > margin || Math.abs(v.y) > margin || v.z > 1) { fits = false; break; }
    }
    if (fits) hi = mid; else lo = mid;
  }
  return hi;
}

const UP = new Vector3(0, 1, 0);
const dirTmp = new Vector3();

/** Pose for a preset. `portrait` = the pitch long axis runs up the screen (mobile / tall canvases). */
export function computePose(preset: CameraPreset, aspect: number, portrait: boolean, out: Pose = newPose()): Pose {
  switch (preset) {
    case 'top-down': {
      out.target.set(0, 0, 0);
      out.up.set(portrait ? 0 : -1, 0, portrait ? -1 : 0); // portrait: attack up the screen; landscape: attack to the right
      out.fov = 36;
      dirTmp.set(0, 1, 0.0001).normalize();
      out.pos.copy(dirTmp).multiplyScalar(fitDistance(dirTmp, out.target, out.up, out.fov, aspect, 0.9)).add(out.target);
      return out;
    }
    case 'behind-goal': {
      out.up.copy(UP);
      out.fov = portrait ? 66 : 56;
      out.target.set(0, 0.25, -PITCH_L * (portrait ? 0.16 : 0.2));
      out.pos.set(0, portrait ? 1.7 : 1.25, PITCH_L / 2 + (portrait ? 3.3 : 2.5));
      return out;
    }
    case 'broadcast':
    default: {
      out.up.copy(UP);
      out.fov = portrait ? 38 : 30;
      if (portrait) {
        out.target.set(0, 0, -0.5);
        dirTmp.set(0, 0.74, 0.67).normalize();
      } else {
        out.target.set(0, 0, -0.2);
        dirTmp.set(0.8, 0.8, 0.22).normalize(); // side-on TV angle, a touch toward own goal
      }
      out.pos.copy(dirTmp).multiplyScalar(fitDistance(dirTmp, out.target, out.up, out.fov, aspect, portrait ? 0.9 : 0.84)).add(out.target);
      return out;
    }
  }
}

/** Orbit pose for the teaser: elevated, circling the pitch at `azimuth` (rad). */
export function orbitPose(azimuth: number, aspect: number, out: Pose = newPose(), elevation = 0.82): Pose {
  out.target.set(0, 0, 0);
  out.up.copy(UP);
  out.fov = 36;
  dirTmp.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).normalize();
  out.pos.copy(dirTmp).multiplyScalar(fitDistance(dirTmp, out.target, out.up, out.fov, aspect, 0.92)).add(out.target);
  return out;
}

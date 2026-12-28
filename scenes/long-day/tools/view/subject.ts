// What a viewer subject is (tools/view.ts): a thing the viewer can build from its name and
// parameters and film. Each area's subjects live in a module of their own (tools/view/drive.ts,
// models.ts, victorian.ts, whimsy.ts), every top-level name in it prefixed with the module's own
// letters, since the build flattens every module into one file (scripts/flatten.ts).
import * as THREE from "three@0.187.0";
import type { ShotSpec } from "./spec.ts";

// What a subject is built with: the scene's renderer and the stage (the subjects' parent), the
// shared materials (vertex-coloured: `solid` lit, with the streetlight glow tag lighting after
// dark; `glow` unlit, for lamps; `facade()` the cities' facade material, facade.ts, its atlas
// painted on the first frame), the facade atlas itself once painted (`atlas()`, null before the
// first frame), and the night uniform (0 by day, 1 at night).
export interface ViewCtx {
  sys: SceneSys; renderer: THREE.WebGLRenderer; scene: THREE.Scene; stage: THREE.Group;
  mats: { solid: THREE.Material; glow: THREE.Material; facade(): THREE.Material };
  atlas(): { colour: CanvasImageSource; mask: CanvasImageSource } | null;
  night: { value: number };
  assets: SceneInputs["assets"];
  season: string | null;   // "season/weather" for the drives' cities (make view SEASON=), else autumn and clear (tools/run/drive.ts worldDrive)
}
// A named view: the camera's eye and the point it looks at, both in the subject's root's own
// frame, and its field of view (the shot's fov= wins).
export interface View { eye: [number, number, number]; at: [number, number, number]; fov?: number }
// A subject as built for its shots (built once for each set of its parameters, the camera's and
// VS_SHARED's aside).
export interface Built {
  root: THREE.Object3D;                    // added to the stage; shown while its shot is
  focus: THREE.Vector3; size: number;      // what the camera frames: its middle and its radius
  ink?: boolean;                           // drawn through the sketch city's pass (src/sketch.ts), at the night its shot gives
  ground?: boolean;                        // whether it stands on the stage's ground (true unless false)
  sky?: number;                            // the clear colour by day
  fog?: [number, number];                  // fog by day, its near and far
  // Its pose `t` seconds into a shot (motion, a light changing).
  frame?(t: number, shot: ShotSpec): void;
  // Its named views, chosen by the shot's cam= (each fixed, or from the shot's parameters). An
  // unknown name stops the viewer with the list of names.
  views?: Record<string, View | ((p: Record<string, string>) => View)>;
  // Places the camera itself, for a camera that moves or depends on the world (a place on a drive,
  // a clip that follows its subject): false to leave it to the viewer.
  camera?(cam: THREE.PerspectiveCamera, shot: ShotSpec, t: number): boolean;
  // Renders what stands behind it by day (a city's backdrop) with the shot's camera, before the
  // stage is drawn over it.
  backdrop?(renderer: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera): void;
  // Draws the whole frame itself on the board's canvas (a texture atlas, say): false to render.
  draw?(ctx: CanvasRenderingContext2D, shot: ShotSpec, t: number): boolean;
}
// A subject: what it is (`about`, one line with its own keys), and how it is made from a shot's
// parameters. One that draws itself or sets its own camera is shown once when its shot names no
// camera, in place of the four default views: its area lists it in the SINGLE list beside its
// presets, which tools/view/spec.ts reads.
export interface Subject {
  about: string;
  make(ctx: ViewCtx, p: Record<string, string>): Built;
}
// A number parameter, or its default.
export function num(p: Record<string, string>, key: string, def: number): number {
  const v = p[key];
  return v === undefined || v === "" ? def : Number(v);
}

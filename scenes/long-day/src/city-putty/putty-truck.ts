// Kneadham's own trucks: pressed out of clay with a thumb (scripts/boardbench/clay/models/truck-thumb.ts), in place of the
// truck's painted outside. The truck keeps its frame, the insides of its box and cab, its back doors and its places (truck.ts
// Truck.clayBody), so the crew loads and drives it as any other.
import * as THREE from "three@0.187.0";
import { clayModel } from "../clay.ts";
import type { BatchModel } from "../geom.ts";
import { SHIP_LOGO } from "../ship.ts";
import { SPECS, TRAILER } from "../truckspec.ts";
import type { TruckModel } from "../truckspec.ts";

const CLAY_TRUCKS: Record<TruckModel, string> = { box16: "thumb16", box26: "thumb26", reefer: "thumbReefer", flatbed: "thumbFlat", tractor: "thumbTractor" };
const CLAY_DOORS: Record<TruckModel, string> = { box16: "thumb16.door", box26: "thumb26.door", reefer: "thumb26.door", flatbed: "thumb26.door", tractor: "thumbTractor.door" };
// Where the Ryder logo goes on each side: its middle and its width. (On the flatbed it is on a plaque at the deck's edge.)
const CLAY_LOGOS: Partial<Record<TruckModel | "trailer", [x: number, y: number, w: number]>> = {
  box16: [0.75, 2.1, 3.3], box26: [1.35, 2.58, 5.4], reefer: [1.35, 2.58, 5.4], flatbed: [2.4, 0.88, 2.1], trailer: [-5.4, 2.75, 7.4],
};

// The materials that the parts are drawn in. (A truck baked for a stall or for the traffic has its lamps in the paint.)
export interface ClayCoats { paint: THREE.Material; logo: THREE.Material | null; head: THREE.Material; tail: THREE.Material; sigL: THREE.Material; sigR: THREE.Material }
// `near` is the street side of the box, apart for the camera's cutaway, and `trailer` and `trailerNear` are a trailer's.
export interface ClayTruck { body: THREE.Mesh[]; near: THREE.Mesh[]; door: THREE.Mesh[]; trailer: THREE.Mesh[]; trailerNear: THREE.Mesh[]; ramp: THREE.Mesh | null; gate: [THREE.Mesh, THREE.Mesh] | null }

type ClayPick = (x: number, y: number, z: number, lamp: keyof ClayCoats | null) => boolean;
// The triangles of a model that `pick` takes by their middles, in the truck's frame. A glowing one is a lamp, known by its
// colour: red is a tail lamp, orange a turn signal on its side and any other a headlamp.
function clayPart(M: BatchModel, pick: ClayPick): THREE.BufferGeometry | null {
  const take: number[] = [];
  for (let t = 0; t < M.count; t += 3) {
    const at = (k: number) => (M.pos[t * 3 + k] + M.pos[t * 3 + 3 + k] + M.pos[t * 3 + 6 + k]) / 3, z = at(2), r = M.col![t * 3], g = M.col![t * 3 + 1];
    const lamp = M.aux![t * 3 + 2] > -2 ? null : g < 0.1 * r ? "tail" : g < 0.45 * r ? (z < 0 ? "sigL" : "sigR") : "head";
    if (pick(at(0), at(1), z, lamp)) take.push(t, t + 1, t + 2);
  }
  if (!take.length) return null;
  const G = new THREE.BufferGeometry();
  for (const [n, a] of [["position", M.pos], ["normal", M.nrm], ["color", M.col!]] as const) {
    const out = new Float32Array(take.length * 3);
    take.forEach((i, k) => { for (let j = 0; j < 3; j++) out[k * 3 + j] = a[i * 3 + j]; });
    G.setAttribute(n, new THREE.BufferAttribute(out, 3));
  }
  return G;
}
// How far out a model's side is at (x, y), on the side `s` of its middle.
function claySide(M: BatchModel, x: number, y: number, s: number): number {
  const P = M.pos; let out = 0;
  for (let i = 0; i < M.count * 3; i += 9) {
    const ax = P[i] - x, ay = P[i + 1] - y, bx = P[i + 3] - x, by = P[i + 4] - y, cx = P[i + 6] - x, cy = P[i + 7] - y;
    const a = bx * cy - by * cx, b = cx * ay - cy * ax, c = ax * by - ay * bx, sum = a + b + c;
    if (sum !== 0 && a * sum >= 0 && b * sum >= 0 && c * sum >= 0) out = Math.max(out, (s * (a * P[i + 2] + b * P[i + 5] + c * P[i + 8])) / sum);
  }
  return out;
}
const CLAY_LAMPS = ["head", "tail", "sigL", "sigR"] as const;

// `level` is 0 for the near models and 1 for the far ones.
export function buildClayTruck(model: TruckModel, coats: ClayCoats, level = 0): ClayTruck {
  const load = (name: string) => clayModel(name, level, Math.PI / 2), spec = SPECS[model];
  const part = (M: BatchModel, pick: ClayPick, m: THREE.Material) => { const g = clayPart(M, pick); return g ? [new THREE.Mesh(g, m)] : []; };
  const dress = (name: string, box: { x0: number; x1: number; floor: number; top: number; hw: number } | null, logo?: [number, number, number]) => {
    const M = load(name), street = (x: number, y: number, z: number) => !!box && z < -(box.hw - 0.1) && x < box.x1 && y > box.floor - 0.2 && y < box.top - 0.12;
    const body = part(M, (x, y, z, l) => !l && !street(x, y, z), coats.paint), near = part(M, (x, y, z, l) => !l && street(x, y, z), coats.paint);
    for (const k of CLAY_LAMPS) body.push(...part(M, (_x, _y, _z, l) => l === k, coats[k]));
    if (logo && coats.logo) {
      const [X, Y, w] = logo, h = w * SHIP_LOGO.shape, [u0, v0, u1, v1] = SHIP_LOGO.uv;
      for (const s of [1, -1]) {   // (just off the furthest out that the side comes behind it)
        let out = 0;
        for (let u = -2; u <= 2; u++) for (let v = -1; v <= 1; v++) out = Math.max(out, claySide(M, X + u * w * 0.24, Y + v * h * 0.48, s));
        const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.getAttribute("uv") as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
        if (s < 0) g.rotateY(Math.PI);
        g.translate(X, Y, s * (out + 0.012)); (s < 0 && box ? near : body).push(new THREE.Mesh(g, coats.logo));
      }
    }
    return { body, near };
  };
  const all = (name: string) => new THREE.Mesh(clayPart(load(name), () => true)!, coats.paint), c = spec.cargo;
  const own = dress(CLAY_TRUCKS[model], c?.kind === "box" ? c : null, CLAY_LOGOS[model]);
  const T = spec.fifthWheel !== undefined ? dress("thumbTrailer", { x0: TRAILER.rear, x1: TRAILER.front, floor: TRAILER.floor, top: TRAILER.top, hw: TRAILER.hw }, CLAY_LOGOS.trailer) : null;
  return {
    ...own, door: [all(CLAY_DOORS[model])], trailer: T?.body ?? [], trailerNear: T?.near ?? [],
    ramp: spec.loader === "ramp" ? all(c!.floor > 1 ? "thumb.ramp36" : "thumb.ramp3") : null, gate: spec.loader === "liftgate" ? [all("thumb.gate"), all("thumb.gate")] : null,
  };
}
// The wheel, of radius 1 as a truck's is. One, as wide as a pair, stands for each pair.
const clayWheels: (THREE.BufferGeometry | undefined)[] = [];
export function clayWheel(level = 0): THREE.BufferGeometry { return clayWheels[level] ??= clayPart(clayModel("thumb.wheel", level, Math.PI / 2), () => true)!.scale(2, 2, 2); }

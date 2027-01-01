// The camera in the streets of the surreal town (docs/long-day-cities.md, "Its camera"): which of its impossible buildings the road's follow leans to, and where a kerb
// stop is filmed from so that they show over and beside the truck. The director (director.ts) does the filming.
import * as THREE from "three@0.187.0";
import type { CityPlan } from "../cityplan.ts";
import { OCCLUSION } from "../occlusion.ts";
import type { OccluderBox } from "../occlusion.ts";
import type { Path, Pose } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { Building } from "../streetbuild.ts";

// The impossible buildings, and which part of each is the impossible one, as shares of its height.
export const SURREAL_SIGHTS: Record<string, [number, number]> = {
  skygap: [0.1, 0.95], skydoor: [0, 0.35], noonwindows: [0.35, 0.8], combhouse: [0.2, 1], shavingbrush: [0.6, 1], cloudglass: [0.55, 1], appleshop: [0, 0.45], drawerhouse: [0.3, 0.9], raisedroof: [0.55, 1],
  curtainhouse: [0.1, 0.9], cubesmoke: [0.65, 1], enginehouse: [0.3, 0.75], stairhall: [0.45, 1],
  gravityhall: [0.1, 0.8], upsideoffice: [0.2, 1], turnedoffice: [0.25, 0.9], stairoffice: [0.1, 0.9], gapoffice: [0.25, 0.8], cubefront: [0.1, 0.9], cornerstander: [0.05, 0.8], airingtower: [0.1, 0.9], turningtower: [0.2, 0.9],
  roadgateway: [0.3, 1], nestedarch: [0.05, 0.7], liftoffice: [0.1, 0.9], mirrormill: [0.1, 0.8],
  clothstore: [0.1, 1], limpworks: [0.3, 1], meltinghouse: [0, 0.8], timekeeper: [0.4, 1], loafbakery: [0.1, 1], cheststore: [0.1, 1], wornhouse: [0.1, 0.9], proppedfront: [0.1, 1], egggasholder: [0.2, 1], brickhouse: [0.1, 1],
};
// One of them where it stands: the middle of its front, the way its front runs, half its width and its depth.
export interface SurrealSight { type: string; x: number; z: number; ux: number; uz: number; half: number; deep: number }
const scSights = new WeakMap<CityPlan, SurrealSight[]>();
export function surrealSights(plan: CityPlan): SurrealSight[] {
  let out = scSights.get(plan);
  if (!out) {
    scSights.set(plan, out = []);
    for (const rs of plan.contents?.blocks.values() ?? []) for (const r of rs) if (r.k === "bldg" && SURREAL_SIGHTS[r.type as string]) {
      const B = r as unknown as Building, [ox, oz] = r.at!, a = frontPt(B.side, B.a0, B.n0), b = frontPt(B.side, B.a1, B.n0), w = B.a1 - B.a0;
      out.push({ type: B.type, x: ox + (a[0] + b[0]) / 2, z: oz + (a[1] + b[1]) / 2, ux: (b[0] - a[0]) / w, uz: (b[1] - a[1]) / w, half: w / 2, deep: B.d });
    }
  }
  return out;
}

// ---- the follow's lean ------------------------------------------------------------------------
// The follow leans to one side of the street to hold an impossible building in the frame, from SC_FROM m before the camera is level with it until SC_TO m before. It comes over in
// SC_SWING m of road at the longest, and never leans across the street for one that leaves it less than SC_CROSS m to do so. Where there is one on each side, the one on the left wins by
// SC_LEFT, since the street is between it and the truck.
const SC_FROM = 34, SC_TO = 7, SC_SWING = 46, SC_CROSS = 34, SC_LEFT = 1.15, SC_CHANGE = 0.45, SC_STEP = 3;
interface ScLean { from: number; to: number; side: number }
const scLeans = new WeakMap<Path, ScLean[]>();
function leansOf(path: Path, plan: CityPlan): ScLean[] {
  let out = scLeans.get(path);
  if (out) return out;
  const near: { s: number; side: number; v: number }[] = [], p: Pose = { x: 0, z: 0, h: 0, k: 0 }, at: [number, number, number][] = [];
  for (let s = 0; s <= path.length; s += SC_STEP) { path.peek(s, p); at.push([p.x, p.z, p.h]); }
  for (const g of surrealSights(plan)) for (let i = 0; i < at.length; i++) {
    const [x, z, h] = at[i], dx = g.x - x, dz = g.z - z;
    if (Math.abs(dx) + Math.abs(dz) > 60) { i += 6; continue; }
    const c = Math.cos(h), n = Math.sin(h), along = dx * c - dz * n, off = dx * n + dz * c;
    // (Level with it, in its own street, and in it since before the camera turns to it.)
    if (Math.abs(along) > SC_STEP / 2 || Math.abs(off) < 6 || Math.abs(off) > 24 || Math.abs(g.ux * c - g.uz * n) < 0.95 || Math.cos(h - at[Math.max(0, i - 7)][2]) < 0.95) continue;
    near.push({ s: i * SC_STEP, side: Math.sign(off), v: off < 0 ? SC_LEFT : 1 });
  }
  near.sort((a, b) => a.s - b.s);
  // (The run of them worth the most, less SC_CHANGE for each time it leans across the street.)
  const best: { v: number; from: number }[] = [];
  let last = -1;
  near.forEach((g, i) => {
    let v = 0, from = -1;
    for (let k = 0; k < i; k++) { const same = near[k].side === g.side; if (!same && g.s - near[k].s < SC_FROM - SC_TO + SC_CROSS) continue; const w = best[k].v - (same ? 0 : SC_CHANGE); if (w > v) { v = w; from = k; } }
    best.push({ v: v + g.v, from });
    if (last < 0 || best[i].v > best[last].v) last = i;
  });
  out = [];
  for (let i = last; i >= 0; i = best[i].from) out.unshift({ from: near[i].s - SC_FROM, to: near[i].s - SC_TO, side: near[i].side });
  scLeans.set(path, out);
  return out;
}
const scEase = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * t * (t * (t * 6 - 15) + 10); };
// How far the follow leans when its camera is `s` m along the path: from -1, to the left, to 1. It hangs on the place alone, so the camera holds still when the truck does.
export function surrealLean(path: Path, plan: CityPlan, s: number): number {
  let was: ScLean = { from: -1e9, to: -1e9, side: 0 };
  for (const L of leansOf(path, plan)) {
    if (s < L.from) return was.side + (L.side - was.side) * scEase(1 - (L.from - s) / Math.min(SC_SWING, Math.max(1, L.from - was.to)));
    if (s <= L.to || L.to > was.to) was = L;
  }
  return was.side * (1 - scEase((s - was.to) / SC_SWING));
}

// ---- a kerb stop ------------------------------------------------------------------------------
// A kerb stop has one camera, across the street and behind the truck's middle, locked off from before the truck draws up until it has gone. Of the places in SC_ALONG (m along the truck from its
// middle), SC_ACROSS (m across the street from it) and SC_UP (m up), and of where across the frame the truck may stand (SC_TRUCK_AT), it takes the one worth the most. The impossible buildings it shows
// count by how much of each is in sight and how tall each is in the frame, from nothing at SC_TALL[0] of the frame's half height to all at SC_TALL[1]. The truck hiding the crew's way behind it
// (SC_HID), anything standing within SC_FORE_M m of the lens (SC_FORE), and a place far off or high up count against it. Where no impossible building can be seen, it is still the stop's one camera.
export interface StopView { pos: THREE.Vector3; look: THREE.Vector3; sx: number; sy: number; fov: number }
const SC_ALONG = [-5, -8, -11, -14, -17], SC_ACROSS = [-10.5, -11.5], SC_UP = [4.4, 6, 7.5], SC_TRUCK_AT = [0, -0.18, 0.18, -0.34, 0.34], SC_STOP_FOV = 44, SC_LOW = -0.4, SC_NEAR = 62, SC_CLEAR = 0.9;
const SC_TALL = [0.2, 0.6], SC_HID = 2, SC_FORE = 0.8, SC_FORE_M = 10;
export function surrealStopView(plan: CityPlan, at: Pose, ext: { rear: number; front: number; center: number }, aspect: number): StopView | null {
  const near = surrealSights(plan).filter((g) => Math.hypot(g.x - at.x, g.z - at.z) < SC_NEAR);
  const c = Math.cos(at.h), n = Math.sin(at.h), y0 = plan.decks.at(at.x, at.z), pt = (x: number, y: number, z: number) => new THREE.Vector3(at.x + c * x + n * z, y0 + y, at.z - n * x + c * z);
  const marks = near.map((g) => {
    let top = 0;
    const ix = -g.uz, iz = g.ux, inward = OCCLUSION.heightAt(g.x + ix * 3, g.z + iz * 3) > OCCLUSION.heightAt(g.x - ix * 3, g.z - iz * 3) ? 1 : -1;
    for (let a = 0.5 - g.half; a < g.half; a++) for (let d = 1; d < g.deep; d += 1.5) top = Math.max(top, OCCLUSION.heightAt(g.x + g.ux * a + ix * inward * d, g.z + g.uz * a + iz * inward * d));
    const [u0, u1] = SURREAL_SIGHTS[g.type];
    return [-0.7, 0, 0.7].flatMap((a) => [u0, (u0 + u1) / 2, u1].map((u) => new THREE.Vector3(g.x + g.ux * g.half * a - ix * inward * 1.6, Math.max(0.4, top * u), g.z + g.uz * g.half * a - iz * inward * 1.6)));
  });
  const box: OccluderBox[] = [{ x: at.x, z: at.z, h: at.h, ax0: ext.rear, ax1: ext.front, hw: 1.3, top: y0 + 3.8 }];
  const look = pt(ext.center, 1.5, 0), truck = [pt(ext.rear - 2.5, 0.3, 0), pt(ext.front, 0.3, -1.2), pt(ext.rear, 3.8, 0)], work = [pt(ext.rear - 1.5, 1.2, 0), pt(ext.rear - 2.5, 1.2, 2.6)];
  const tv = Math.tan(SC_STOP_FOV * Math.PI / 360), th = tv * aspect;
  let best: StopView | null = null, most = -Infinity;
  for (const a of SC_ALONG) for (const z of SC_ACROSS) for (const up of SC_UP) {
    const pos = pt(ext.center + a, up, z);
    if (OCCLUSION.clearance(pos, SC_CLEAR) < SC_CLEAR) continue;
    const clear = new Map<THREE.Vector3, boolean>(), hid = work.reduce((m, p) => m + OCCLUSION.blocked(pos, p, box), 0);
    // (Each mark's line of sight is looked along once, and only if the mark is in the frame.)
    const seen = (p: THREE.Vector3) => { let v = clear.get(p); if (v === undefined) clear.set(p, v = OCCLUSION.blocked(pos, p, box, 2) < 0.06); return v; };
    for (const sx of SC_TRUCK_AT) {
      const dx = look.x - pos.x, dz = look.z - pos.z, yaw = Math.atan2(-dx, -dz) + Math.atan(sx * th), pitch = Math.atan2(look.y - pos.y, Math.hypot(dx, dz)) - Math.atan(SC_LOW * tv);
      const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
      const on = (p: THREE.Vector3): [number, number] => { const x = p.x - pos.x, y = p.y - pos.y, z = p.z - pos.z, f = -sy * x - cy * z, deep = f * cp + y * sp; return deep < 0.5 ? [9, 9] : [(cy * x - sy * z) / deep / th, (y * cp - f * sp) / deep / tv]; };
      if (truck.some((p) => { const [x, y] = on(p); return Math.abs(x) > 0.97 || y < -0.96; })) continue;
      let shown = 0;
      for (const ps of marks) {
        const at2 = ps.map(on), ys = at2.map((q) => q[1]), tall = THREE.MathUtils.clamp((Math.max(...ys) - Math.min(...ys) - SC_TALL[0]) / (SC_TALL[1] - SC_TALL[0]), 0, 1);
        if (tall > 0) shown += tall * THREE.MathUtils.clamp((ps.filter((p, k) => Math.abs(at2[k][0]) < 0.96 && Math.abs(at2[k][1]) < 0.96 && seen(p)).length - 2) / 4, 0, 1);
      }
      let sum = shown - SC_HID * hid - 0.15 * Math.abs(sx) - 0.012 * Math.abs(a) - 0.03 * (up - SC_UP[0]);
      if (sum <= most) continue;
      for (let u = -0.9; u < 1; u += 0.3) for (const w of [-0.5, 0.1, 0.7]) {
        const rx = u * th, ry = w * tv, f = cp - ry * sp, L = SC_FORE_M / Math.hypot(rx, ry, 1);
        if (OCCLUSION.blocked(pos, new THREE.Vector3(pos.x + (cy * rx - sy * f) * L, pos.y + (sp + ry * cp) * L, pos.z - (sy * rx + cy * f) * L), [], 0) > 0) sum -= SC_FORE / 21;
      }
      if (sum > most) { most = sum; best = { pos, look, sx, sy: SC_LOW, fov: SC_STOP_FOV }; }
    }
  }
  return best;
}

// The freeway's geometry (freeway.ts describes the freeway and draws it): its dimensions, the
// on-ramp's line and height, which cities have one and whether the truck takes it, and the Frame
// every piece of it is placed from. The journey and the country road drive it from here.
import * as THREE from "three@0.187.0";
import { hash2 } from "./rng.ts";
import { BLOCK, STREET } from "./grid.ts";
import { CITY_HI, CITY_LO, gateEndSlot } from "./citylimits.ts";
import { cityByKey } from "./visits.ts";
import type { CityPlan } from "./cityplan.ts";
import type { Gate } from "./citylimits.ts";
import type { CountryRoad } from "./country.ts";

export const FW_TOP = 9.6;             // the deck's top (clear of the streetlights' arms under it)
export const FW_LOW = FW_TOP - 2.2;    // its underside
export const FW_BELOW = FW_LOW - 2.5;  // a truck lower than this is below the deck, and its camera keeps below it too
export const FW_HALF = 7.4;            // half the deck's width
export const FW_COLS = 8.2;            // a bent's columns, either side of the deck's centre line
export const FW_SHIFT = 16;            // out on the entry side the deck runs this far to the highway's right
export const FW_SHIFT_LEN = 130;              // and swings over to the street line within this of the gate end
// Out of town each way it runs straight for FW_BEND (on the entry side, past the on-ramp), then
// curves away from the line (radius FW_BEND_R, a quarter turn) and runs straight on for FW_LEG,
// out of sight.
export const FW_BEND = 780, FW_BEND_FAR = 350, FW_BEND_R = 600, FW_LEG = 900;
export const FW_TIP = FW_BEND + FW_BEND_R * Math.PI / 2 + FW_LEG;   // its far end, from the gate end
export const FW_TIP_FAR = FW_BEND_FAR + FW_BEND_R * Math.PI / 2 + FW_LEG;   // and on the far side, from the city's far edge
export const FW_BENT_STEP = 30;
// The on-ramp: an exit lane off the highway to the right (DIV), across under the freeway at
// ground level between its columns, up along its far side (UP), and into its right-hand lane
// over a taper (MERGE): the truck's lane all the way (onRampN, onRampY).
export const RAMP_DIV0 = 720, RAMP_DIV1 = 560, RAMP_UP0 = 560, RAMP_UP1 = 330, RAMP_MERGE1 = 250;
export const RAMP_N = 28, RAMP_HALF = 2.6, ROAD_EDGE = 4.1;
export const FW_LANE_N = 5.4;           // the freeway's right-hand lane coming in (its outer one)
// Off the freeway into town (interchange.ts): from its right-hand lane FW_OFF_A along the street
// from the FW_OFF_K-th node in from the gate; FW_OFF_D past the gate end along the line.
export const FW_OFF_K = 2, FW_OFF_A = -50, FW_OFF_D = (BLOCK - STREET / 2) + FW_OFF_K * BLOCK + FW_OFF_A;
export const FW_OFF_V = 10;             // the truck's speed as it starts off the freeway (it slows on the ramp)
export const fwEase = (u: number) => { const t = THREE.MathUtils.clamp(u, 0, 1); return t * t * (3 - 2 * t); };
const fwSmooth = (u: number) => { const x = THREE.MathUtils.clamp(u, 0, 1); return x * x * x * (10 + x * (6 * x - 15)); };
const fwM = (d: number) => (d <= 0 ? 0 : FW_SHIFT * fwEase(d / FW_SHIFT_LEN));

// A catalogue city's freeway (its file's): the gate slot whose line it runs out along, or null; and
// whether the truck takes it into the city.
export function freewayGate(citySeed: number): Gate | null { return cityByKey(citySeed)?.freeway?.gate ?? null; }
export function freewayMerge(citySeed: number) { return !!cityByKey(citySeed)?.freeway?.merge; }

// The truck's lane (n) at d on the way in by the on-ramp, from the highway's lane `base`.
export function onRampN(d: number, base: number) {
  if (d >= RAMP_DIV0) return base;
  if (d > RAMP_DIV1) return base + (RAMP_N - base) * fwSmooth((RAMP_DIV0 - d) / (RAMP_DIV0 - RAMP_DIV1));
  if (d > RAMP_UP1) return RAMP_N;
  const lane = fwM(d) + FW_LANE_N;
  if (d > RAMP_MERGE1) return RAMP_N + (lane - RAMP_N) * fwSmooth((RAMP_UP1 - d) / (RAMP_UP1 - RAMP_MERGE1));
  return lane;
}
// Its height there (the ramp's surface, then the freeway's).
export function onRampY(d: number) {
  if (d >= RAMP_UP0) return 0;
  if (d > RAMP_UP1) return FW_TOP * fwEase((RAMP_UP0 - d) / (RAMP_UP0 - RAMP_UP1));
  return FW_TOP;
}
// The on-ramp's edges at d: leaving the highway, its left clipped to the highway's edge (a gore
// opening from it); over the merge, its left clipped to the freeway's right edge and its right
// closing in on it (a taper).
export function rampEdges(d: number): [number, number] {
  const c = onRampN(d, ONRAMP_FROM), fwEdge = fwM(d) + FW_HALF;
  if (d > RAMP_UP0) return [Math.max(c - RAMP_HALF, ROAD_EDGE), c + RAMP_HALF];
  if (d > RAMP_UP1) return [c - RAMP_HALF, c + RAMP_HALF];
  const right = RAMP_N + RAMP_HALF + (fwEdge - (RAMP_N + RAMP_HALF)) * fwSmooth((RAMP_UP1 - d) / (RAMP_UP1 - RAMP_MERGE1));
  // (Past the gore's nose the ramp's lane is the freeway's: its surface runs on to the freeway's
  // asphalt, over the strip of deck along its edge.)
  return [Math.max(c - RAMP_HALF, d < ONRAMP_NOSE ? fwEdge - 0.4 : fwEdge), Math.max(right, fwEdge)];
}
export const FW_ENTRANCE_SIGN = 800;   // the entrance sign, on the highway before the on-ramp leaves it
export const ONRAMP_SIGN = FW_ENTRANCE_SIGN;
export const ONRAMP_FROM = 1.85;   // (the highway's lane: country.ts LANE)
// The gore's nose: where the on-ramp's left edge meets the freeway's right edge (to the metre).
// The two barriers run together to it and end there; from it to the end of the taper the lanes
// are one roadway, marked by a dashed line along the freeway's edge.
export const ONRAMP_NOSE = (() => {
  let d = RAMP_UP1;
  while (d > RAMP_MERGE1 && onRampN(d, ONRAMP_FROM) - RAMP_HALF > FW_SHIFT + FW_HALF) d -= 0.5;
  return Math.round(d / 10) * 10;
})();

// An organic town's freeway curve (tools/freewaygen.ts freewayCurveOf lays it out, the city file
// holds it): straight in from its gate past the interchange (FW_STRAIGHT blocks), then on through
// town along a smooth curve to leave square to an edge. Its points, their running lengths, its
// length, its end and the way out there, and its kind (`s`: over to the far side; `bend`: out
// through the side to its right).
export const FW_STRAIGHT = 7;
export interface FwCurve { pts: [number, number][]; cum: number[]; len: number; ex: number; ez: number; dx: number; dz: number; kind: "s" | "bend" }

export class Frame {
  readonly ox: number; readonly oz: number; readonly rx: number; readonly rz: number;
  merge = false;   // the truck takes the freeway here (freewayMerge)
  // What its signs say: its route number, the city's exit number and name (and whether it has an
  // exit: its off-ramp, interchange.ts), and the compass ways in (towards the city) and out.
  route = 0; exitNo = 0; name = ""; hasExit = false; wayIn = ""; wayOut = "";
  label(citySeed: number, name: string) {
    this.route = 10 + Math.floor(hash2(citySeed, 0x1e7, 0, 0x7a5) * 80);
    this.exitNo = 2 + Math.floor(hash2(citySeed, 0xe17, 0, 0x7a6) * 38);
    this.name = name.toUpperCase(); this.hasExit = freewayMerge(citySeed);
    const ix = -this.ox, iz = -this.oz;   // the way in
    this.wayIn = Math.abs(ix) > Math.abs(iz) ? (ix > 0 ? "EAST" : "WEST") : (iz < 0 ? "NORTH" : "SOUTH");
    this.wayOut = { EAST: "WEST", WEST: "EAST", NORTH: "SOUTH", SOUTH: "NORTH" }[this.wayIn]!;
    return this;
  }
  farSide = 1;     // which way the far side's end bends (+1: towards +n)
  // (x, z): the gate end; h: the heading of a truck coming in there. near/far: where the city's
  // own streets begin and end along the line (d).
  // An organic town's curve (freewayCurveOf): from d = bend0 (where the straight from the gate
  // ends) on through town to the far edge (far), then the far side runs on straight from there the
  // way it left (its own line: fx + fox * d, across fr), and bends off as a straight one's does.
  curve: FwCurve | null = null; bend0 = -1e9;
  straight = false;   // (a town street's: level, with no bend anywhere along it: freeway.ts buildFreewayStreet)
  fx: number; fz: number; fox: number; foz: number; frx: number; frz: number;
  constructor(readonly x: number, readonly z: number, h: number, readonly near = -60, readonly far = -1e9) {
    this.ox = -Math.cos(h); this.oz = Math.sin(h); this.rx = Math.sin(h); this.rz = Math.cos(h);
    this.fx = x; this.fz = z; this.fox = this.ox; this.foz = this.oz; this.frx = this.rx; this.frz = this.rz;
  }
  static ofCity(plan: CityPlan, g: Gate): Frame { return Frame.ofCitySeed(plan.seed, plan.name, plan.freewayMerge, g, plan.outline.sea !== null, plan.fwCurve); }
  // (The same from the city's seed and name alone: a country road out of the city needs it.)
  // `seaward`: the city is on the sea (outline.ts), always on the left of the way in, so the far
  // side's end bends right (+n), away from it, as the entry side's does.
  static ofCitySeed(seed: number, name: string, merge: boolean, g: Gate, seaward = false, curve: FwCurve | null = null): Frame {
    const e = gateEndSlot(g), f = new Frame(e.x, e.z, e.h + Math.PI);
    // The city's streets along the line, as distances out of the gate end.
    const lo = CITY_LO * BLOCK, hi = (CITY_HI + 1) * BLOCK, along = g.dir === 0 || g.dir === 2;
    const d = (u: number) => along ? (u - e.x) * f.ox : (u - e.z) * f.oz;
    // (Curving: the straight to its start, then the curve to the edge it leaves by.)
    const b0 = -(BLOCK - STREET / 2 + FW_STRAIGHT * BLOCK);
    const out = new Frame(e.x, e.z, e.h + Math.PI, Math.max(d(lo), d(hi)), curve ? b0 - curve.len : Math.min(d(lo), d(hi)));
    if (curve) {
      out.curve = curve; out.bend0 = b0;
      out.fox = -curve.dx; out.foz = -curve.dz; out.frx = out.foz; out.frz = -out.fox;
      out.fx = curve.ex - out.fox * out.far; out.fz = curve.ez - out.foz * out.far;
    }
    out.merge = merge;
    out.farSide = seaward || hash2(seed, 0xfa5, 0, 0x7a4) < 0.5 ? 1 : -1;
    return out.label(seed, name);
  }
  static ofRoad(road: CountryRoad, dx = 0, dz = 0): Frame {
    const q = road.center(road.gateS, { x: 0, z: 0, h: 0, k: 0 });
    const out = new Frame(q.x + dx, q.z + dz, q.h);
    out.merge = !!road.inp.toFreewayMerge;
    const i = road.inp;
    return out.label(i.toKey, i.toName);
  }
  // The deck's centre line out of town, as x, z pairs every `step` metres: the entry side, and for
  // a city's frame the far side too (a road's frame knows only its own side).
  centreLine(step = 8): number[] {
    const out: number[] = [];
    for (let d = 0; d <= FW_TIP; d += step) out.push(this.px(d, this.m(d)), this.pz(d, this.m(d)));
    if (this.far > -1e8) for (let d = this.far; d >= this.far - FW_TIP_FAR; d -= step) out.push(this.px(d, 0), this.pz(d, 0));
    return out;
  }
  // The deck's centre line (n) and its top at d.
  m(d: number) { return fwM(d); }
  y(_d: number) { return FW_TOP; }
  // The point n across at d, and the way across there (the bends turn it).
  private pt = { x: 0, z: 0, ax: 0, az: 0 };
  private at(d: number) {
    const p = this.pt, R = FW_BEND_R, q = Math.PI / 2 * R;
    if (d > FW_BEND) {
      // Entry side: bending away from the highway (towards the side it runs on) from its line at
      // n = FW_SHIFT.
      const sg = Math.sign(FW_SHIFT), u = d - FW_BEND, kx = this.x + this.ox * FW_BEND + this.rx * (FW_SHIFT + sg * R), kz = this.z + this.oz * FW_BEND + this.rz * (FW_SHIFT + sg * R);
      if (u <= q) { const c = Math.cos(u / R), s = Math.sin(u / R); p.ax = this.rx * c - sg * this.ox * s; p.az = this.rz * c - sg * this.oz * s; p.x = kx - sg * p.ax * R; p.z = kz - sg * p.az * R; }
      else { p.ax = -sg * this.ox; p.az = -sg * this.oz; p.x = kx + this.ox * R + sg * this.rx * (u - q); p.z = kz + this.oz * R + sg * this.rz * (u - q); }
      p.x -= p.ax * FW_SHIFT; p.z -= p.az * FW_SHIFT;   // (n is measured from where the line's n = 0 would be)
      return p;
    }
    const fb = this.far - FW_BEND_FAR;
    if (d < fb) {
      // Far side: bending towards farSide * n from its line.
      const ox = this.fox, oz = this.foz, rx = this.frx, rz = this.frz;
      const v = fb - d, sg = this.farSide, kx = this.fx + ox * fb + rx * sg * R, kz = this.fz + oz * fb + rz * sg * R;
      if (v <= q) { const c = Math.cos(v / R), s = Math.sin(v / R); p.ax = rx * c + ox * sg * s; p.az = rz * c + oz * sg * s; p.x = kx - p.ax * sg * R; p.z = kz - p.az * sg * R; }
      else { p.ax = ox * sg; p.az = oz * sg; p.x = kx - ox * R + rx * sg * (v - q); p.z = kz - oz * R + rz * sg * (v - q); }
      // (at v = q: kx - ox*R*... the leg goes on along +sg*r)
      return p;
    }
    if (d <= this.far) { p.ax = this.frx; p.az = this.frz; p.x = this.fx + this.fox * d; p.z = this.fz + this.foz * d; return p; }
    const C = this.curve;
    if (C && d < this.bend0) {
      // Through town along the curve: u from its start; the way across, square to it.
      const u = Math.min(C.len, this.bend0 - d);
      let lo = 0, hi = C.cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C.cum[m] <= u) lo = m; else hi = m; }
      const f = (u - C.cum[lo]) / (C.cum[hi] - C.cum[lo] || 1), [ax, az] = C.pts[lo], [bx, bz] = C.pts[hi], l = Math.hypot(bx - ax, bz - az) || 1;
      const ox = -(bx - ax) / l, oz = -(bz - az) / l;   // (outward: back along it)
      p.x = ax + (bx - ax) * f; p.z = az + (bz - az) * f; p.ax = oz; p.az = -ox;
      return p;
    }
    p.ax = this.rx; p.az = this.rz; p.x = this.x + this.ox * d; p.z = this.z + this.oz * d;
    return p;
  }
  px(d: number, n: number) { const p = this.at(d); return p.x + p.ax * n; }
  pz(d: number, n: number) { const p = this.at(d); return p.z + p.az * n; }
  // Where (x, z) is along the line (straight: d and n; for the town, the on-ramp and the highway).
  dAt(x: number, z: number) { return (x - this.x) * this.ox + (z - this.z) * this.oz; }
  nAt(x: number, z: number) { return (x - this.x) * this.rx + (z - this.z) * this.rz; }
  // The freeway's d nearest (x, z) and how far across from its centre line (x, z) is.
  locate(x: number, z: number): { d: number; off: number } {
    if (this.curve) return this.locateCurved(x, z);
    let d = THREE.MathUtils.clamp(this.dAt(x, z), this.far - FW_TIP_FAR, FW_TIP);
    // (Out on the bends: search along it.)
    if (d > FW_BEND - 1 || d < this.far - FW_BEND_FAR + 1) {
      let best = d, bd = Infinity;
      const lo = d > 0 ? FW_BEND : this.far - FW_TIP_FAR, hi = d > 0 ? FW_TIP : this.far - FW_BEND_FAR;
      for (let u = lo; u <= hi; u += 20) { const dx = this.px(u, this.m(u)) - x, dz = this.pz(u, this.m(u)) - z, e = dx * dx + dz * dz; if (e < bd) { bd = e; best = u; } }
      for (let st = 10; st > 0.5; st /= 2) for (const u of [best - st, best + st]) { if (u < lo || u > hi) continue; const dx = this.px(u, this.m(u)) - x, dz = this.pz(u, this.m(u)) - z, e = dx * dx + dz * dz; if (e < bd) { bd = e; best = u; } }
      d = best;
    }
    const p = this.at(d);
    return { d, off: (x - p.x) * p.ax + (z - p.z) * p.az - this.m(d) };
  }
  // (Curving: the nearest of the straight in, the curve and the far side, each as near as it gets.)
  private cells: Map<number, number[]> | null = null;
  private locateCurved(x: number, z: number): { d: number; off: number } {
    const C = this.curve!, CELL = 40;
    if (!this.cells) {
      this.cells = new Map();
      for (let i = 0; i < C.pts.length; i++) { const k = Math.floor(C.pts[i][0] / CELL) * 100003 + Math.floor(C.pts[i][1] / CELL); let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(i); }
    }
    const dist = (d: number) => { const p = this.at(d); return Math.hypot(x - p.x, z - p.z); };
    const refine = (d: number, lo: number, hi: number) => {
      let best = THREE.MathUtils.clamp(d, lo, hi), bd = dist(best);
      for (let st = 16; st > 0.25; st /= 2) for (const u of [best - st, best + st]) { if (u < lo || u > hi) continue; const e = dist(u); if (e < bd) { bd = e; best = u; } }
      return best;
    };
    const cands: number[] = [];
    // (The straight in, and on out: as a straight frame's, from bend0 on.)
    { const d0 = THREE.MathUtils.clamp(this.dAt(x, z), this.bend0, FW_TIP); cands.push(d0 > FW_BEND - 1 ? refine(d0, FW_BEND, FW_TIP) : d0); }
    // (The curve: its sample nearest, round the point's cell.)
    { let bi = -1, bd = Infinity; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of this.cells.get((cx + i) * 100003 + cz + j) ?? []) { const e = Math.hypot(C.pts[k][0] - x, C.pts[k][1] - z); if (e < bd) { bd = e; bi = k; } }
      if (bi >= 0) cands.push(refine(this.bend0 - C.cum[bi], this.far, this.bend0)); }
    // (The far side: along its own line, then round its bend.)
    { const d0 = THREE.MathUtils.clamp(this.far + (x - this.fx - this.fox * this.far) * this.fox + (z - this.fz - this.foz * this.far) * this.foz, this.far - FW_TIP_FAR, this.far);
      cands.push(d0 < this.far - FW_BEND_FAR + 1 ? refine(d0, this.far - FW_TIP_FAR, this.far - FW_BEND_FAR) : d0); }
    let d = cands[0];
    for (const c of cands) if (dist(c) < dist(d)) d = c;
    const p = this.at(d);
    return { d, off: (x - p.x) * p.ax + (z - p.z) * p.az - this.m(d) };
  }
  // The underside of the deck over (x, z), if (x, z) is under it (the camera keeps below it).
  under(x: number, z: number): number | null {
    const L = this.locate(x, z);
    if (Math.abs(L.off) > FW_HALF + 0.5 || L.d > FW_TIP || L.d < this.far - FW_TIP_FAR) return null;
    return FW_LOW;
  }
  // Is (x, z) where the freeway or its on-ramp stands (scenery keeps out)?
  corridor(x: number, z: number) {
    const d0 = this.dAt(x, z), n0 = this.nAt(x, z);
    // (Quick: the bends go off to one side only.)
    if ((d0 > 0 && n0 * Math.sign(FW_SHIFT) < -8) || (!this.curve && d0 < this.far && n0 * this.farSide < -12)) return false;
    // The on-ramp (its lane, out to its edges and a little more).
    if (d0 > RAMP_MERGE1 - 20 && d0 < RAMP_DIV0 + 20) { const c = onRampN(THREE.MathUtils.clamp(d0, RAMP_MERGE1, RAMP_DIV0), ONRAMP_FROM); if (Math.abs(n0 - c) < RAMP_HALF + 3) return true; }
    const L = this.locate(x, z);
    return L.d <= FW_TIP + 10 && L.d >= this.far - FW_TIP_FAR - 10 && Math.abs(L.off) < FW_COLS + 2;
  }
}


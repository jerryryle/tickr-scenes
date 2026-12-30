import type { V2, V3 } from "../tool/field";
import { bounds } from "../tool/field";
import { Model } from "../tool/model";
import { at, lathe, loft, rect, turnX, turnZ, type Shape, type Skin } from "../tool/shapes";
import { badge, ngon, patch } from "./goods";
import type { Mover } from "./movers";
import { C } from "./palette";
import { body, ends, side } from "./traffic";

// A lorry from a fresh pack of modelling clay. Six ribbed bars, still straight from the pack, lie over a cream slab with their
// ends showing, and the cab is one plain block. It drives along +z, as the rest of the traffic does (traffic.ts).

/** The bars in the order that they lie in the pack. */
const PACK = [C.tomato, C.orange, C.mustard, C.grass, C.sky, C.violet];
const flat = { lumps: 0 }, near = { lumps: 0, only: "near" } as const, far = { lumps: 0, only: "far" } as const;
const oblong = (w: number, h: number): V2[] => [[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]];

/** A line of points with `ribs` ridges pressed out of it, each `rise` high, on the side that is on the right going along it. */
function ribbed(line: V2[], ribs: number, rise: number): V2[] {
  const legs = line.slice(1).map((q, i) => Math.hypot(q[0] - line[i][0], q[1] - line[i][1])), long = legs.reduce((a, b) => a + b), out: V2[] = [];
  for (let k = 0; k <= ribs * 2; k++) {
    let d = (k / (ribs * 2)) * long, i = 0; while (i < legs.length - 1 && d > legs[i]) d -= legs[i++];
    const [p, q] = [line[i], line[i + 1]], u = [(q[0] - p[0]) / legs[i], (q[1] - p[1]) / legs[i]], up = k % 2 ? rise : k % (ribs * 2) ? rise * 0.25 : 0;
    out.push([p[0] + u[0] * d + u[1] * up, p[1] + u[1] * d - u[0] * up]);
  }
  return out;
}
/** What is carried along z from z0 to z1 over a section, which is a line in x and y seen from +z and goes anticlockwise. With `foot`, its ends are closed down to that height. */
function run(fine: V2[], few: V2[], z0: number, z1: number, foot?: number): Shape {
  const skin = (f: boolean): Skin => {
    const line = f ? few : fine, sec: V2[] = foot === undefined ? line : [[line[0][0], foot], ...line, [line[line.length - 1][0], foot]], n = sec.length, idx: number[] = [];
    for (let i = f && foot !== undefined ? 1 : 0; i < n - (f && foot !== undefined ? 2 : 1); i++) idx.push(i, i + 1, n + i, i + 1, n + i + 1, n + i);
    // (The ends have corners of their own, so that they shade flat.)
    if (foot !== undefined) for (let i = 1; i < n - 1; i++) idx.push(n * 3 - 1, n * 2 + i, n * 2 + i - 1, n * 4 - 1, n * 3 + i - 1, n * 3 + i);
    return { pos: [z0, z1, z0, z1].flatMap((z) => sec.flatMap(([x, y]) => [x, y, z])), idx };
  };
  return { skin, f: () => Infinity, b: bounds(skin(false).pos) };
}
/** A bar pressed on a flat side at `p`, long along `up` and w wide: `ribs` ridges near, and a plain strip far off. Its ends show only if it is `closed`. */
function bar(p: V3, out: V3, up: V3, w: number, long: number, ribs: number, closed = false, thick = 0.004, rise = 0.007): Shape {
  const s: V3 = [up[1] * out[2] - up[2] * out[1], up[2] * out[0] - up[0] * out[2], up[0] * out[1] - up[1] * out[0]];   // (its right hand as it is seen)
  const put = (u: number, h: number, l: number): V3 => p.map((q, k) => q + s[k] * u + out[k] * h + up[k] * l) as V3;
  const skin = (f: boolean): Skin => {
    const line = f ? [[w / 2, 0.003], [-w / 2, 0.003]] as V2[] : [[w / 2, 0], ...ribbed([[w / 2, thick], [-w / 2, thick]], ribs, rise), [-w / 2, 0]] as V2[], n = line.length, idx: number[] = [];
    for (let i = 0; i < n - 1; i++) idx.push(i, n + i, i + 1, i + 1, n + i, n + i + 1);
    const pos = [-long / 2, long / 2].flatMap((l) => line.flatMap(([u, h]) => put(u, h, l)));
    // (An end is a row of uprights, one under each point of the ribs.)
    if (closed && !f) for (const [k, l] of [[0, -long / 2], [1, long / 2]]) {
      const o = pos.length / 3; for (const [u, h] of line.slice(1, -1)) pos.push(...put(u, 0, l), ...put(u, h, l));
      for (let i = 0; i < n - 3; i++) { const q = o + i * 2, t = k ? [q, q + 3, q + 1, q, q + 2, q + 3] : [q, q + 1, q + 3, q, q + 3, q + 2]; idx.push(...t); }
    }
    return { pos, idx };
  };
  return { skin, f: () => Infinity, b: bounds(skin(false).pos) };
}
/** A tyre with a strip of clay pressed across each hub, which is seen to turn. */
function wheel(r: number, w: number): Model {
  const m = new Model("vehicle", [130, 34], 455, 0.3, null), h = w / 2, e = 0.025;
  m.add(turnZ(lathe([[r - e, -h], [r, -h + e], [r, h - e], [r - e, h]], { n: [9, 9], bottom: false, top: false }), Math.PI / 2), C.ink, near);
  m.add(turnZ(lathe([[r, -h], [r, h]], { n: [6, 6], bottom: false, top: false }), Math.PI / 2), C.ink, far);
  for (const s of [-1, 1]) {
    const on = (d: number): V3 => [s * (h + d), 0, 0], out: V3 = [s, 0, 0];
    m.add(patch(on(0), out, ngon(9, r - e, r - e, 0.75)), C.ink, near).add(patch(on(0), out, ngon(6, r, r, 0)), C.ink, far);
    m.add(patch(on(0.004), out, ngon(8, r * 0.64), ngon(5, r * 0.68)), C.cream, flat).add(patch(on(0.009), out, oblong(r * 1.14, r * 0.42)), C.tomato, flat);
  }
  return m;
}

export function lorryBars(): Mover {
  const m = body(454, 0.66, 0.96), W = 0.221, FOOT = 0.225, SILL = 0.385, EAVE = 0.56, BACK = -0.785, FRONT = 0.345, mid = (BACK + FRONT) / 2;
  m.budget = [1160, 180];
  // The slab of cream, whose sides stay smooth for the panel.
  m.add(at(loft(rect(W * 2, FRONT - BACK - 0.002, 0.002, { bend: [0, 0] }), [[0, FOOT], [0, EAVE + 0.01]], { bottom: false, top: false }), 0, 0, mid + 0.001), C.cream, flat);
  // Along each side the pack is opened once: two bars stand ahead of the panel, two lie under it and two stand behind.
  const w = 0.085, z0 = BACK + w * 2, z1 = FRONT - w * 2;
  for (const s of [-1, 1]) {
    const out: V3 = [s, 0, 0], post = (z: number, c: number, wide = w) => m.add(bar([s * W, (FOOT + EAVE) / 2 + 0.005, z], out, [0, 1, 0], wide, EAVE - FOOT + 0.01, 3), c, flat);
    post(FRONT - w / 2 + 0.002, PACK[0], w + 0.004); post(FRONT - w * 1.5, PACK[1]); post(BACK + w * 1.5, PACK[4]); post(BACK + w / 2, PACK[5]);
    const h = (SILL - FOOT) / 2;
    [PACK[3], PACK[2]].forEach((c, i) => m.add(bar([s * W, FOOT + h * (i + 0.5), (z0 + z1) / 2], out, [0, 0, 1], h, z1 - z0, 3), c, flat));
    // One bar runs along under the box, behind the cab and behind the wheel.
    m.add(bar([s * (W - 0.02), 0.168, 0.055], out, [0, 0, 1], 0.11, 0.58, 3, true), C.teal, flat).add(bar([s * (W - 0.02), 0.168, -0.695], out, [0, 0, 1], 0.11, 0.17, 3, true), C.teal, flat);
    m.add(patch([s * 0.209, 0.39, BACK], [0, 0, -1], oblong(0.03, 0.34)), PACK[5], flat);
    // Two leaves of a door close the back.
    m.add(badge([s * 0.105, 0.39, BACK], [0, 0, -1], oblong(0.2, 0.3), 0.01, 0.005), C.butter, near).add(badge([s * 0.03, 0.37, BACK - 0.01], [0, 0, -1], oblong(0.022, 0.06), 0.01, 0.005), C.tomato, near);
  }
  // The roof is the pack itself, laid over an arch. No two bars were cut quite alike.
  const arch: V2[] = [[0.231, 0.604], [0.163, 0.634], [0.083, 0.648], [0, 0.652], [-0.083, 0.648], [-0.163, 0.634], [-0.231, 0.604]], cut = [0.004, 0.02, 0, 0.026, 0.01, 0.018];
  PACK.forEach((c, i) => {
    const line: V2[] = [...(i === 0 ? [[0.231, 0.548] as V2] : []), arch[i], arch[i + 1], ...(i === 5 ? [[-0.231, 0.548] as V2] : [])];
    const s = run(ribbed(line, i % 5 ? 3 : 5, 0.008), line, BACK - 0.012 + cut[5 - i] * 0.5, FRONT + 0.012 + cut[i], 0.548), few = run(line, line, BACK - 0.01, FRONT + 0.02, 0.548);
    m.add({ ...s, skin: (f) => (f ? few : s).skin(f) }, c, flat);
    // The front wall is the same six, stood up behind the cab.
    m.add(bar([0.18675 - i * 0.0747, 0.395, FRONT], [0, 0, 1], [0, 1, 0], 0.0747, 0.34, 3), c, flat);
  });
  // The cab is a brick with a shorter brick in front of it.
  m.add(side([[0.368, 0.1], [0.785, 0.1], [0.78, 0.298], [0.65, 0.318], [0.612, 0.512], [0.368, 0.516]], 0.44, 0.03, 0.035), C.teal, { lumps: 0.3 });
  m.add(at(turnX(badge([0, 0, 0], [0, 0, 1], oblong(0.33, 0.12), 0.01, 0.03), -0.19), 0, 0.413, 0.628), C.pane, near);
  m.add(at(turnX(patch([0, 0, 0.014], [0, 0, 1], oblong(0.31, 0.12)), -0.19), 0, 0.413, 0.628), C.pane, far);
  for (const s of [-1, 1]) {
    m.add(badge([s * 0.219, 0.405, 0.5], [s, 0, 0], oblong(0.145, 0.11), 0.01, 0.02), C.pane, near).add(patch([s * 0.226, 0.405, 0.5], [s, 0, 0], oblong(0.14, 0.105)), C.pane, far);
    m.add(badge([s * 0.22, 0.31, 0.45], [s, 0, 0], oblong(0.04, 0.016), 0.01, 0.01), C.mustard, near);
  }
  m.add(bar([0, 0.212, 0.782], [0, 0, 1], [0, 1, 0], 0.15, 0.08, 4, true), C.cream, flat);
  m.add(at(loft(rect(0.41, 1.18, 0.002, { bend: [0, 0] }), [[0, 0.114], [0, FOOT + 0.01]]), 0, 0, -0.19), C.ink, near).add(patch([0, 0.17, BACK + 0.005], [0, 0, -1], oblong(0.408, 0.114)), C.ink, far);
  for (const s of [-1, 1]) m.add(patch([s * 0.2005, 0.17, -0.2175], [s, 0, 0], oblong(1.125, 0.114)), C.ink, far);
  ends(m, 0.145, 0.195, BACK - 0.005, 0.782, C.mustard, 0.18);
  const at4: [number, number, number, number] = [0.18, 0.115, 0.575, -0.42], [x, r, front, rear] = at4;
  m.parts = { wheelFL: [x, r, front], wheelFR: [-x, r, front], wheelRL: [x, r, rear], wheelRR: [-x, r, rear] };
  return { body: m, parts: { wheelFL: () => wheel(r, 0.095) }, share: { wheelFR: "wheelFL", wheelRL: "wheelFL", wheelRR: "wheelFL" } };
}

/** It has no building of its own. (try.sh and sculpt.ts ask each truck file for this.) */

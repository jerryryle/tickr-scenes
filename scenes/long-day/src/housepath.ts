// A house's path, from its front door to the back of the pavement: a strip of paving that follows the
// ground, level across, with steps where the ground is steep. The city's contents list each as a
// housePath recipe (contents.ts): its line, from the door, in metres.
import type { Batch } from "./geom.ts";
import { BATCH } from "./geom.ts";
import { CURB_H } from "./grid.ts";
import { C } from "./palette.ts";
import { shade } from "./colour.ts";
import type { CityPlan } from "./cityplan.ts";

export const PATH_HALF = 0.6;
const PATH_TOP = CURB_H + 0.02;                // the paving's top over the ground's datum
const PATH_STEP = 0.5;                         // how far apart the ground under it is read
const STEP_GRADE = 0.18, STEP_RISE = 0.25;     // steeper than this it is steps, each about this high
const SIDE_MIN = 0.1;                          // a side standing less than this over the grass is not drawn
const PATH_SAG = 0.08;                         // how far a straight piece may stand over the ground between its ends

// `ground` gives the ground's datum at a point of the line's own frame; what is drawn stands at
// absolute heights.
export function drawHousePath(g: Batch, pts: [number, number][], ground: (x: number, z: number) => number) {
  if (BATCH.dry || pts.length < 2) return;
  // The stations along the line: its left and right edges (mitred at a corner) and its height, that
  // of the highest ground across it.
  interface Station { l: [number, number]; r: [number, number]; y: number; s: number; corner: boolean }
  const st: Station[] = [], dir = (i: number): [number, number] => { const a = pts[i], b = pts[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  let s = 0;
  const add = (x: number, z: number, nx: number, nz: number, corner: boolean) => {
    let y = -Infinity;
    for (const t of [-1, -0.5, 0, 0.5, 1]) y = Math.max(y, ground(x + nx * t, z + nz * t));
    st.push({ l: [x + nx, z + nz], r: [x - nx, z - nz], y: y + PATH_TOP, s, corner });
  };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], d0 = dir(Math.max(0, i - 1)), d1 = dir(Math.min(pts.length - 2, i)), mx = d0[0] + d1[0], mz = d0[1] + d1[1], m = Math.hypot(mx, mz) || 1, half = Math.min(PATH_HALF * 1.4, PATH_HALF * 2 / m);
    add(a[0], a[1], mz / m * half, -mx / m * half, true);
    if (i === pts.length - 1) break;
    const b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / PATH_STEP));
    for (let j = 1; j < n; j++) { s += len / n; add(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, d1[1] * PATH_HALF, -d1[0] * PATH_HALF, false); }
    s += len / n;
  }
  // On a pavement that climbs, the path's last piece runs down or up to it as a ramp and lies on its
  // slope at the end. (`tilt`: how far the end's left and right edges stand off its height.)
  const last = st[st.length - 1], yl = ground(last.l[0], last.l[1]) + PATH_TOP, yr = ground(last.r[0], last.r[1]) + PATH_TOP, tilt: [number, number] = Math.abs(yl - yr) > 0.01 ? [yl - last.y, yr - last.y] : [0, 0];
  if (tilt[0] !== tilt[1]) st[st.length - 2].corner = true;
  const side = (p: [number, number], q: [number, number], yp: number, yq: number, out: number) => {
    const gp = ground(p[0], p[1]) + CURB_H, gq = ground(q[0], q[1]) + CURB_H;
    if (yp - gp < SIDE_MIN && yq - gq < SIDE_MIN) return;
    const f: [number, number, number] = [(q[1] - p[1]) * out, 0, -(q[0] - p[0]) * out], lo = Math.min(gp, gq, yp, yq) - 0.15, c = shade(C.path, 0.8);
    g.tri(p[0], lo, p[1], q[0], lo, q[1], q[0], yq, q[1], c, f); g.tri(p[0], lo, p[1], q[0], yq, q[1], p[0], yp, p[1], c, f);
  };
  const piece = (al: [number, number], ar: [number, number], bl: [number, number], br: [number, number], ya: number, yb: number, [tl, tr] = [0, 0]) => {
    g.tri(al[0], ya, al[1], bl[0], yb + tl, bl[1], br[0], yb + tr, br[1], C.path); g.tri(al[0], ya, al[1], br[0], yb + tr, br[1], ar[0], ya, ar[1], C.path);
    side(al, bl, ya, yb + tl, 1); side(ar, br, ya, yb + tr, -1);
  };
  const riser = (l: [number, number], r: [number, number], y0: number, y1: number, fx: number, fz: number) => {
    const c = shade(C.path, 0.7), f: [number, number, number] = [fx, 0, fz];
    g.tri(l[0], y0, l[1], r[0], y0, r[1], r[0], y1, r[1], c, f); g.tri(l[0], y0, l[1], r[0], y1, r[1], l[0], y1, l[1], c, f);
  };
  // Straight pieces, each as long as the ground under it stays within PATH_SAG of its line.
  for (let i = 0; i < st.length - 1;) {
    let j = i + 1;
    while (j + 1 < st.length && !st[j].corner) {
      const A = st[i], B = st[j + 1];
      if (st.slice(i + 1, j + 1).some((m) => { const y = A.y + (B.y - A.y) * (m.s - A.s) / (B.s - A.s); return m.y > y + 0.01 || m.y < y - PATH_SAG; })) break;
      j++;
    }
    const A = st[i], B = st[j], ramp = B === last && tilt[0] !== tilt[1], rise = B.y - A.y, n = !ramp && Math.abs(rise) > STEP_GRADE * (B.s - A.s) ? Math.max(1, Math.round(Math.abs(rise) / STEP_RISE)) : 0;
    const mix = (p: [number, number], q: [number, number], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    if (!n) piece(A.l, A.r, B.l, B.r, A.y, B.y, ramp ? tilt : undefined);
    // (Each tread stands at the height of its upper end, its riser at its lower one.)
    else for (let k = 0; k < n; k++) {
      const l0 = mix(A.l, B.l, k / n), r0 = mix(A.r, B.r, k / n), l1 = mix(A.l, B.l, (k + 1) / n), r1 = mix(A.r, B.r, (k + 1) / n), up = rise > 0, y = A.y + rise * (up ? k + 1 : k) / n, low = y - Math.abs(rise) / n;
      piece(l0, r0, l1, r1, y, y);
      const dx = B.l[0] - A.l[0] + B.r[0] - A.r[0], dz = B.l[1] - A.l[1] + B.r[1] - A.r[1];
      if (up) riser(l0, r0, low, y, -dx, -dz); else riser(l1, r1, low, y, dx, dz);
    }
    i = j;
  }
}

// Where the town's house paths meet its pavements (world x and z), for the guard rails.
const PATH_ENDS = new WeakMap<CityPlan, [number, number][]>();
export function pathEnds(plan: CityPlan): [number, number][] {
  let out = PATH_ENDS.get(plan);
  if (!out) {
    out = [];
    if (plan.contents) for (const rows of plan.contents.blocks.values()) for (const r of rows) if (r.k === "housePath") { const p = (r.pts as [number, number][]).at(-1)!, at = r.at!; out.push([at[0] + p[0], at[1] + p[1]]); }
    PATH_ENDS.set(plan, out);
  }
  return out;
}
export function pathSegDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

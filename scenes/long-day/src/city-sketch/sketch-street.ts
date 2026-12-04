// The sketch city's streets (README.md, "Source"): its road and pavements,
// their kerbs and markings, its streetlights, signals, stop signs and street furniture, all drawn
// for line. The road and pavements are paper fills (SK_STREET, laid over city.ts C while the city
// is built), and everything on them is ink: kerb lines, paving joints, a pencilled centre line,
// crossings of outlined stripes. A signal's lamps keep their colours and their lamp material, and
// the pass lets their light through (sketch.ts), so a junction's red, amber and green show in the
// pencil town.
import type { Batch } from "../geom.ts";
import { skGlow, skHash, type InkBatch } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";

const SKP = SK_PAPER, SKK = SK_INK;
export const SK_STREET = {
  asphalt: SKP, sidewalk: SKP, curb: SKP, white: SKK, yellow: SKK, pavers: SKP, plaza: SKP, grass: SKP, parkGrass: SKP, concrete: SKP,
  path: SKP, water: SKP, roof: SKP, roofLight: SKP, metal: SKP, pole: SKK, lampHead: SKP, trunk: SKK, dark: SKK,
};

// A point in a street's frame: `u` along it, `v` across it, at height y (citystreets.ts buildStreet's axes).
export type SkAt = (u: number, y: number, v: number) => [number, number, number];
// A line along the street from u0 to u1 at (y, v), in pieces so it wanders as a hand's does.
function skAlong(k: InkBatch, at: SkAt, u0: number, u1: number, y: number, v: number, step = 5) {
  const n = Math.max(1, Math.round((u1 - u0) / step));
  for (let i = 0; i < n; i++) { const a = at(u0 + (u1 - u0) * i / n, y, v), b = at(u0 + (u1 - u0) * (i + 1) / n, y, v); k.seg(a[0], a[1], a[2], b[0], b[1], b[2]); }
}
function skSegAt(k: InkBatch, at: SkAt, u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, over = 0) {
  const a = at(u0, y0, v0), b = at(u1, y1, v1); k.seg(a[0], a[1], a[2], b[0], b[1], b[2], over);
}

// What buildStreet tells the street's lines: the street's width and kerbs' line, its pavement's
// height, where its stops are, and its driveways (none, or [from, to] along) on each side.
export interface SkStreetLines {
  a0: number; a1: number; width: number; kerb: number; curbH: number; stopBack: number;
  oneway: boolean; ring: boolean; fwdLo: number; fwdHi: number; backLo: number; backHi: number;
  drives: ([number, number] | null)[];
}
// A street's lines: its kerbs (top edge and gutter) with gaps at driveways, joints across its
// pavements here and there, a dashed centre line (or a one-way street's lane line), its stop lines,
// and a crossing of outlined stripes at either end.
export function skStreetLines(k: InkBatch, at: SkAt, o: SkStreetLines) {
  const { a0, a1, width: W, kerb: K, curbH: H } = o, cl = W / 2, M = 0.015;
  for (const [i, v, gut] of [[0, K, K + 0.04], [1, W - K, W - K - 0.04]] as const) {
    const d = o.drives[i], parts: [number, number][] = d ? [[a0, d[0]], [d[1], a1]] : [[a0, a1]];
    for (const [p0, p1] of parts) if (p1 - p0 > 0.3) { skAlong(k, at, p0, p1, H + 0.005, v, 4); skAlong(k, at, p0, p1, M, gut, 6); }
    if (d) for (const p of d) skSegAt(k, at, p, M, v, p, H + 0.005, v);
    // (Joints across the pavement, now and then, as a pen suggests flags.)
    const vin = i ? W : 0;
    for (let p = a0 + 1.2; p < a1 - 1; p += 1.6) {
      if (d && p > d[0] - 0.3 && p < d[1] + 0.3) continue;
      if (skHash(p * 1.7, v) < 0.55) continue;
      skSegAt(k, at, p, H + 0.006, v + (i ? 0.1 : -0.1), p, H + 0.006, vin + (i ? -0.4 : 0.4));
    }
  }
  if (o.ring) return;
  // The centre line, dashed; a one-way street's lane line instead.
  for (let p = a0 + 6; p + 3 <= a1 - 6; p += 7) skSegAt(k, at, p, M, cl, p + 3, M, cl);
  // Stop lines, then a crossing at either end: each stripe's outline.
  skSegAt(k, at, a1 - (o.stopBack - 0.2), M, o.fwdLo + 0.2, a1 - (o.stopBack - 0.2), M, o.fwdHi - 0.2, 0.05);
  if (!o.oneway) skSegAt(k, at, a0 + (o.stopBack - 0.2), M, o.backLo + 0.2, a0 + (o.stopBack - 0.2), M, o.backHi - 0.2, 0.05);
  for (const c0 of [a0 + 0.3, a1 - 3.3]) for (let ac = K + 0.6; ac < W - K - 0.4; ac += 1.0) {
    const u0 = c0 + 0.1, u1 = c0 + 2.7, v0 = ac - 0.25, v1 = ac + 0.25;
    skSegAt(k, at, u0, M, v0, u1, M, v0, 0.04); skSegAt(k, at, u0, M, v1, u1, M, v1, 0.04);
    skSegAt(k, at, u0, M, v0, u0, M, v1); skSegAt(k, at, u1, M, v0, u1, M, v1);
  }
}
// An avenue's median strip along the street from m0 to m1 at v (its kerbs, tufts of grass along it).
export function skMedian(k: InkBatch, at: SkAt, m0: number, m1: number, v: number, H: number) {
  for (const dv of [-0.3, 0.3]) { skAlong(k, at, m0, m1, H, v + dv, 4); skAlong(k, at, m0, m1, 0.01, v + dv * 1.1, 6); }
  for (const u of [m0, m1]) skSegAt(k, at, u, H, v - 0.3, u, H, v + 0.3);
  for (let p = m0 + 1; p < m1 - 0.5; p += 1.3 + skHash(p, v) * 0.8) { const b = at(p, H, v); k.seg(b[0], b[1], b[2], b[0] - 0.1, b[1] + 0.3, b[2]); k.seg(b[0], b[1], b[2], b[0] + 0.12, b[1] + 0.25, b[2]); }
}

// ---- lights and signs ----------------------------------------------------------------------------
// A streetlight standing at (px, pz) on ground y0, its lantern out over the road at (hx, hz): a paper
// post drawn in two lines, a curved arm, a lantern with a cap; where its light comes from.
export function skLamp(s: Batch, k: InkBatch, px: number, pz: number, hx: number, hz: number, y0: number): [number, number, number] {
  const H = 4.6, top = y0 + H;
  s.cyl(px, y0 + H / 2, pz, 0.08, H, SKP, 6);
  const dx = hx - px, dz = hz - pz, L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.07, nz = dx / L * 0.07;
  k.seg(px - nx, y0, pz - nz, px - nx, top, pz - nz, 0.05); k.seg(px + nx, y0, pz + nz, px + nx, top, pz + nz, 0.05);
  k.seg(px - 0.16, y0 + 0.35, pz, px + 0.16, y0 + 0.35, pz);   // (its foot's collar)
  const arm: number[][] = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; arm.push([px + dx * t, top + 0.35 * Math.sin(t * Math.PI * 0.8), pz + dz * t]); }
  k.poly(arm);
  const ly = top - 0.15;
  // (Its lantern is paper by day and lit after dark: sketch.ts skGlow.)
  skGlow(s, 0.02, false); s.box(hx, ly - 0.2, hz, 0.34, 0.4, 0.34, 0xffd27a); s.aux.set(0, 0, -1);
  s.cone(hx, ly + 0.08, hz, 0.3, 0.18, SKK, 4, 0, Math.PI / 4);
  k.box(hx - 0.17, ly - 0.4, hz - 0.17, hx + 0.17, ly, hz + 0.17, 0.03);
  return [hx, ly - 0.25, hz];
}
// A signal standing at (px, pz) facing the traffic along (-fx, -fz), its mast arm reaching back over
// the lanes along (ax, az) to `reach`: a paper pole and arm drawn in ink, a head over each lane, its
// three lamps (tagged by `tag`, as signals.ts tags every lamp) in their own colours in `lamps`.
export function skSignal(s: Batch, lamps: Batch, k: InkBatch, px: number, pz: number, fx: number, fz: number, ax: number, az: number, toCentre: number,
  colors: readonly number[], tag: (j: 0 | 1 | 2) => void) {
  const armY = 6.2, reach = toCentre + 0.4, h = Math.atan2(-fz, fx);
  s.cyl(px, armY / 2, pz, 0.15, armY, SKP, 8);
  k.seg(px - az * 0.15, 0, pz + ax * 0.15, px - az * 0.15, armY, pz + ax * 0.15, 0.05); k.seg(px + az * 0.15, 0, pz - ax * 0.15, px + az * 0.15, armY, pz - ax * 0.15, 0.05);
  const ex = px + ax * reach, ez = pz + az * reach;
  s.box(px + ax * reach / 2, armY, pz + az * reach / 2, reach, 0.16, 0.16, SKP, Math.atan2(-az, ax));
  k.seg(px, armY + 0.08, pz, ex, armY + 0.08, ez, 0.1); k.seg(px, armY - 0.08, pz, ex, armY - 0.08, ez, 0.1);
  k.seg(px, armY - 1.2, pz, px + ax * 1.6, armY - 0.08, pz + az * 1.6);   // (its brace)
  for (const lane of [1.5, 4.5]) {
    const hx = px + ax * (toCentre - lane), hz = pz + az * (toCentre - lane), y0 = armY - 1.4, y1 = armY - 0.1;
    s.box(hx, (y0 + y1) / 2, hz, 0.36, y1 - y0, 0.44, SKP, h);
    const c = [[-0.18, -0.22], [0.18, -0.22], [0.18, 0.22], [-0.18, 0.22]].map(([a, b]) => [hx + fx * a + ax * b, hz + fz * a + az * b]);
    for (const y of [y0, y1]) k.poly(c.map(([x, z]) => [x, y, z]), true, 0.02);
    for (const [x, z] of c) k.seg(x, y0, z, x, y1, z);
    for (const j of [0, 1, 2] as const) {
      const ly = y1 - 0.26 - j * 0.38, lx = hx - fx * 0.22, lz = hz - fz * 0.22;
      tag(j); lamps.box(lx, ly, lz, 0.16, 0.3, 0.3, colors[j], h);
      // (Its visor: an arc over the lamp.)
      const v: number[][] = [];
      for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; v.push([lx - fx * 0.05 + ax * Math.cos(a) * 0.17, ly + Math.sin(a) * 0.17, lz - fz * 0.05 + az * Math.cos(a) * 0.17]); }
      k.poly(v);
    }
  }
}
// The letters of STOP as strokes in a unit cell each (u across, v up).
const SK_STOP: number[][][][] = [
  [[[0.9, 0.9], [0.1, 0.9], [0.1, 0.5], [0.9, 0.5], [0.9, 0.1], [0.1, 0.1]]],
  [[[0.1, 0.9], [0.9, 0.9]], [[0.5, 0.9], [0.5, 0.1]]],
  [[[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9], [0.1, 0.1]]],
  [[[0.1, 0.1], [0.1, 0.9], [0.9, 0.9], [0.9, 0.5], [0.1, 0.5]]],
];
// A stop sign on its post at (px, pz), facing out along (ux, uz) (the traffic's right is (rx, rz)):
// a paper octagon ringed twice in ink, STOP lettered in strokes, the post drawn in two lines.
export function skStopSign(s: Batch, k: InkBatch, px: number, pz: number, ux: number, uz: number, rx: number, rz: number) {
  const y0 = 2.15, R = 0.375 / Math.cos(Math.PI / 8);
  s.cyl(px, (y0 + 0.2) / 2, pz, 0.04, y0 + 0.2, SKP, 5);
  k.seg(px - rx * 0.04, 0, pz - rz * 0.04, px - rx * 0.04, y0 - R, pz - rz * 0.04); k.seg(px + rx * 0.04, 0, pz + rz * 0.04, px + rx * 0.04, y0 - R, pz + rz * 0.04);
  const qx = px + ux * 0.06, qz = pz + uz * 0.06, oct = (r: number, d: number) => {
    const pts: number[][] = [];
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; pts.push([qx + ux * d + rx * r * Math.cos(a), y0 + r * Math.sin(a), qz + uz * d + rz * r * Math.cos(a)]); }
    return pts;
  };
  const face = oct(R, 0);
  for (let i = 1; i + 1 < 8; i++) s.tri(face[0][0], face[0][1], face[0][2], face[i][0], face[i][1], face[i][2], face[i + 1][0], face[i + 1][1], face[i + 1][2], SKP, [ux, 0, uz]);
  for (let i = 1; i + 1 < 8; i++) s.tri(face[0][0], face[0][1], face[0][2], face[i + 1][0], face[i + 1][1], face[i + 1][2], face[i][0], face[i][1], face[i][2], SKP, [-ux, 0, -uz]);
  k.poly(oct(R, 0.01), true, 0.02); k.poly(oct(R * 0.86, 0.01), true);
  // (STOP reads left to right for the traffic facing it, whose right is (-rx, -rz).)
  const cw = 0.11, ch = 0.16;
  SK_STOP.forEach((strokes, i) => {
    const l0 = -0.25 + i * 0.135;
    for (const st of strokes) k.poly(st.map(([u, v]) => { const l = l0 + u * cw; return [qx + ux * 0.012 - rx * l, y0 - ch / 2 + v * ch, qz + uz * 0.012 - rz * l]; }));
  });
}

// ---- street furniture ----------------------------------------------------------------------------
// Each piece stands at (x, z) on the kerb's line, in from it towards (ix, iz), on ground y0, as the
// Victorian city's do (victorian-build.ts VIC_FURNITURE): paper drawn in ink `k` (sketch-build.ts SK_FURNITURE gives
// the chunk's).
// A vertical paper cylinder drawn as its two sides and its rings.
function skDrum(s: Batch, k: InkBatch, x: number, z: number, y0: number, r: number, h: number, ix: number, iz: number, rings: number[]) {
  const tx = -iz, tz = ix;
  s.cyl(x, y0 + h / 2, z, r, h, SKP, 10);
  k.seg(x - tx * r, y0, z - tz * r, x - tx * r, y0 + h, z - tz * r); k.seg(x + tx * r, y0, z + tz * r, x + tx * r, y0 + h, z + tz * r);
  for (const y of rings) { const pts: number[][] = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([x + Math.cos(a) * r, y0 + y, z + Math.sin(a) * r]); } k.poly(pts); }
}
// A paper box centred at (x, y, z), `w` along (tx, tz), `d` along (ix, iz), `h` tall, its edges inked.
function skCrate(s: Batch, k: InkBatch, x: number, y: number, z: number, w: number, d: number, h: number, ix: number, iz: number) {
  const tx = -iz, tz = ix;
  s.box(x, y + h / 2, z, Math.abs(tx) * w + Math.abs(ix) * d, h, Math.abs(tz) * w + Math.abs(iz) * d, SKP);
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + tx * a * w / 2 + ix * b * d / 2, z + tz * a * w / 2 + iz * b * d / 2]);
  for (const yy of [y, y + h]) k.poly(c.map(([px, pz]) => [px, yy, pz]), true, 0.02);
  for (const [px, pz] of c) k.seg(px, y, pz, px, y + h, pz);
}
export function skHydrant(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const cx = x + ix * 0.7, cz = z + iz * 0.7;
  skDrum(s, k, cx, cz, y0, 0.13, 0.7, ix, iz, [0.6]);
  const pts: number[][] = [];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([cx - iz * Math.cos(a) * 0.15, y0 + 0.7 + Math.sin(a) * 0.15, cz + ix * Math.cos(a) * 0.15]); }
  k.poly(pts);
  k.seg(cx + iz * 0.21, y0 + 0.45, cz - ix * 0.21, cx - iz * 0.21, y0 + 0.45, cz + ix * 0.21);
}
export function skBin(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  skDrum(s, k, x + ix * 0.7, z + iz * 0.7, y0, 0.28, 0.9, ix, iz, [0.88, 0.6]);
  const cx = x + ix * 0.7, cz = z + iz * 0.7;
  for (const a of [-0.6, 0, 0.6]) k.seg(cx - iz * a * 0.28 - ix * 0.28, y0 + 0.1, cz + ix * a * 0.28 - iz * 0.28, cx - iz * a * 0.28 - ix * 0.28, y0 + 0.55, cz + ix * a * 0.28 - iz * 0.28);
}
export function skStreetBench(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const tx = -iz, tz = ix, cx = x + ix * 0.8, cz = z + iz * 0.8;
  skCrate(s, k, cx, y0 + 0.42, cz, 1.8, 0.45, 0.06, ix, iz);
  const bx = cx + ix * 0.23, bz = cz + iz * 0.23;
  s.box(bx, y0 + 0.75, bz, Math.abs(tx) * 1.8 + Math.abs(ix) * 0.05, 0.4, Math.abs(tz) * 1.8 + Math.abs(iz) * 0.05, SKP);
  for (const y of [0.56, 0.95]) k.seg(bx - tx * 0.9, y0 + y, bz - tz * 0.9, bx + tx * 0.9, y0 + y, bz + tz * 0.9, 0.04);
  for (const a of [-0.75, 0.75]) { k.seg(cx + tx * a - ix * 0.2, y0, cz + tz * a - iz * 0.2, cx + tx * a, y0 + 0.42, cz + tz * a); k.seg(cx + tx * a + ix * 0.2, y0, cz + tz * a + iz * 0.2, bx + tx * a, y0 + 0.95, bz + tz * a); }
}
export function skMailbox(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const cx = x + ix * 0.7, cz = z + iz * 0.7;
  skCrate(s, k, cx, y0, cz, 0.5, 0.45, 0.85, ix, iz);
  const pts: number[][] = [];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([cx - iz * Math.cos(a) * 0.25 - ix * 0.23, y0 + 0.85 + Math.sin(a) * 0.25, cz + ix * Math.cos(a) * 0.25 - iz * 0.23]); }
  k.poly(pts); s.cyl(cx, y0 + 0.85, cz, 0.25, 0.45, SKP, 8, Math.abs(ix) > 0.5 ? Math.PI / 2 : 0, Math.abs(ix) > 0.5 ? 0 : Math.PI / 2);
  k.seg(cx - iz * 0.15 - ix * 0.24, y0 + 0.7, cz + ix * 0.15 - iz * 0.24, cx + iz * 0.15 - ix * 0.24, y0 + 0.7, cz - ix * 0.15 - iz * 0.24);
}
export function skNews(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const tx = -iz, tz = ix;
  for (const a of [-0.4, 0.3]) {
    const cx = x + ix * 0.7 + tx * a, cz = z + iz * 0.7 + tz * a;
    skCrate(s, k, cx, y0, cz, 0.45, 0.4, 1.0, ix, iz);
    const fx = cx - ix * 0.21, fz = cz - iz * 0.21;
    k.seg(fx - tx * 0.18, y0 + 0.75, fz - tz * 0.18, fx + tx * 0.18, y0 + 0.75, fz + tz * 0.18);
    k.seg(fx - tx * 0.18, y0 + 0.5, fz - tz * 0.18, fx + tx * 0.18, y0 + 0.5, fz + tz * 0.18);
  }
}
export function skMeter(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const cx = x + ix * 0.45, cz = z + iz * 0.45;
  s.cyl(cx, y0 + 0.6, cz, 0.04, 1.2, SKP, 5);
  k.seg(cx, y0, cz, cx, y0 + 1.15, cz);
  const pts: number[][] = [];
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; pts.push([cx - iz * Math.cos(a) * 0.1, y0 + 1.3 + Math.sin(a) * 0.14, cz + ix * Math.cos(a) * 0.1]); }
  k.poly(pts); s.ico(cx, y0 + 1.3, cz, 0.11, SKP, 1.3);
}
export function skShelter(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const tx = -iz, tz = ix, back = 1.75, front = 0.35;
  const P = (a: number, b: number, y: number): [number, number, number] => [x + tx * a + ix * b, y0 + y, z + tz * a + iz * b];
  const roof = [P(-1.9, front - 0.1, 2.6), P(1.9, front - 0.1, 2.6), P(1.9, back + 0.1, 2.6), P(-1.9, back + 0.1, 2.6)];
  s.box((roof[0][0] + roof[2][0]) / 2, y0 + 2.6, (roof[0][2] + roof[2][2]) / 2, Math.abs(tx) * 3.8 + Math.abs(ix) * 1.6, 0.1, Math.abs(tz) * 3.8 + Math.abs(iz) * 1.6, SKP);
  k.poly(roof, true, 0.06);
  for (const a of [-1.75, 1.75]) for (const b of [front, back]) { const p = P(a, b, 0), q = P(a, b, 2.6); k.seg(p[0], p[1], p[2], q[0], q[1], q[2]); }
  // (Its glass back: framed, a glint across it.)
  const g0 = P(-1.75, back, 0.2), g1 = P(1.75, back, 0.2), g2 = P(1.75, back, 2.4), g3 = P(-1.75, back, 2.4);
  k.poly([g0, g1, g2, g3], true);
  const a = P(-1.2, back, 1.9), b = P(-0.6, back, 1.3); k.seg(a[0], a[1], a[2], b[0], b[1], b[2]);
  skCrate(s, k, x + ix * (back - 0.3), y0 + 0.42, z + iz * (back - 0.3), 2.8, 0.4, 0.06, ix, iz);
}
export function skRack(s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) {
  const tx = -iz, tz = ix, cx = x + ix * 0.7, cz = z + iz * 0.7;
  for (const a of [-0.6, 0, 0.6]) {
    const pts: number[][] = [];
    for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; pts.push([cx + tx * a + ix * Math.cos(t) * 0.3, y0 + Math.sin(t) * 0.8, cz + tz * a + iz * Math.cos(t) * 0.3]); }
    k.poly(pts);
    s.box(cx + tx * a, y0 + 0.4, cz + tz * a, 0.04, 0.02, 0.04, SKP);
  }
}
// A manhole cover in the road at (x, z): an inked ring and its cross bars.
export function skManhole(k: InkBatch, x: number, z: number) {
  const pts: number[][] = [];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([x + Math.cos(a) * 0.38, 0.016, z + Math.sin(a) * 0.38]); }
  k.poly(pts); k.seg(x - 0.26, 0.016, z, x + 0.26, 0.016, z); k.seg(x, 0.016, z - 0.26, x, 0.016, z + 0.26);
}

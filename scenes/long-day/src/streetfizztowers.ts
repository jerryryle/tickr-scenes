// Fizzlebury's towers: the Stacking Feud's, the sneezed one, the dreamed palace, and the heaps and perches of the Long Way Round.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: streetfizz.ts)
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import { WH } from "./city-whimsy/whimsy-palette.ts";
import { whCurve, whTaper, whTube } from "./city-whimsy/whimsy-buildings-town.ts";
import type { WhP3 } from "./city-whimsy/whimsy-buildings-town.ts";
import { fizDoor, fizGlow, fizLine, fizLot, fizPlain, fizTrunk, fizWin, fizWinOn } from "./streetfizz.ts";
import type { FizLot } from "./streetfizz.ts";

const FZT_WOOD = 0x8a5a3a, FZT_BRASS = 0xe0a83a;
type FztProfile = readonly (readonly [number, number])[];
const fztClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fztMix = (a: number, b: number, t: number) => a + (b - a) * t;
const fztEase = (t: number) => t * t * (3 - 2 * t);
// The turns (about x, then z) that lay an upright shape along the way (dx, dy, dz).
const fztAim = (dx: number, dy: number, dz: number): [number, number] => { const l = Math.hypot(dx, dy, dz) || 1; return [Math.atan2(dz, dy), Math.asin(fztClamp(-dx / l, -1, 1))]; };
// The shop of a tower that stands at one: a small room beside the door, from the front line back to `depth`, with one
// big window under a striped awning. Its middle is at x.
function fztShop(L: FizLot, x: number, hw: number, depth: number, wall = L.c1) {
  if (!L.b.shop) return;
  const { s } = L, h = 3.95, n = 5, top = 3.85, foot = 3.27, z1 = -0.95;
  s.boxOpen(3, x, h / 2, 0.12 + depth / 2, 2 * hw, h, depth, wall);
  fizWin(s, [x, 1.65, 0.12], [0, 0, -1], Math.min(1.25, hw * 0.98), WH.cream, "arch");
  for (let i = 0; i < n; i++) {
    const a = x + (i / n * 2 - 1) * (hw + 0.1), b = x + ((i + 1) / n * 2 - 1) * (hw + 0.1), c = i % 2 ? WH.cream : L.pop;
    s.tri(a, top, 0.1, b, top, 0.1, b, foot, z1, c, [0, 1, -0.6]); s.tri(a, top, 0.1, b, foot, z1, a, foot, z1, c, [0, 1, -0.6]);
  }
  const a = x - hw - 0.1, b = x + hw + 0.1; s.tri(a, top - 0.03, 0.1, b, top - 0.03, 0.1, b, foot - 0.03, z1, L.pop, [0, -1, 0.6]); s.tri(a, top - 0.03, 0.1, b, foot - 0.03, z1, a, foot - 0.03, z1, L.pop, [0, -1, 0.6]);
}
// A crutch as tall as a house: one shaft, two bows that part from it, a handle between them and a padded top.
function fztCrutch(s: Batch, foot: WhP3, top: WhP3, r: number) {
  const w = r * 4.2, at = (t: number, o: number): WhP3 => [fztMix(foot[0], top[0], t) + o, fztMix(foot[1], top[1], t), fztMix(foot[2], top[2], t)];
  fizLine(s, [at(0, 0), at(0.5, 0)], FZT_WOOD, r * 1.2);
  for (const e of [-1, 1]) fizLine(s, [at(0.44, e * r * 0.3), at(0.62, e * w * 0.9), at(0.98, e * w)], FZT_WOOD, r * 0.85);
  const p = at(1, 0); s.box(p[0], p[1], p[2], w * 2.9, r * 2.6, r * 3.4, WH.red);
  const f = s.mark(); fizLine(s, [at(0.76, -w), at(0.76, w)], WH.red, r * 0.8); s.fineFrom(f);
}

// ---- wobblestack: odd rooms on a chair --------------------------------------------------------
// A box with its corners cut off and its sides swollen, w by h by d, its foot's middle at (x, y, z), tilted by `tilt` to one side.
function fztCrate(s: Batch, x: number, y: number, z: number, w: number, h: number, d: number, tilt: number, c: number) {
  const q = 0.32, C = Math.cos(tilt), K = Math.sin(tilt);
  const ring = (v: number, k: number): WhP3[] => [[-1, -1 + q], [-1 + q, -1], [1 - q, -1], [1, -1 + q], [1, 1 - q], [1 - q, 1], [-1 + q, 1], [-1, 1 - q]].map(([a, b]): WhP3 => { const X = a * w / 2 * k, Y = v * h; return [x + X * C - Y * K, y + X * K + Y * C, z + b * d / 2 * k]; });
  const R = [ring(0, 0.9), ring(0.5, 1.05), ring(1, 0.92)], mid: WhP3 = [x - h / 2 * K, y + h / 2 * C, z];
  const face = (a: WhP3, b: WhP3, e: WhP3) => s.tri(...a, ...b, ...e, c, [(a[0] + b[0] + e[0]) / 3 - mid[0], (a[1] + b[1] + e[1]) / 3 - mid[1], (a[2] + b[2] + e[2]) / 3 - mid[2]]);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; face(R[j][i], R[j][k], R[j + 1][k]); face(R[j][i], R[j + 1][k], R[j + 1][i]); }
  for (const r of [R[0], R[2]]) for (let i = 1; i < 7; i++) face(r[0], r[i], r[i + 1]);
}
// The turned rooms' profiles, and each kind's height for a half width of 1.
const FZT_TURNED: Record<string, FztProfile> = { drum: [[0, 0], [1, 0], [1, 1], [0, 1]], bell: [[0, 0.02], [1, 0], [0.8, 0.3], [0.62, 0.86], [0, 1]], cushion: [[0, 0], [0.84, 0.1], [1, 0.48], [0.82, 0.88], [0, 1]] };
const FZT_ROOMS = ["cushion", "crate", "boot", "drum", "bell"];
const FZT_ROOM_H: Record<string, number> = { cushion: 1.05, crate: 1.35, boot: 1.65, drum: 1.15, bell: 1.45, drop: 1.9 };
// The top room's middle line and its half width.
const FZT_DROP: readonly (readonly [number, number, number])[] = [[0, -0.02, 0.78], [0, 0.3, 1], [0.12, 0.62, 0.74], [0.46, 0.9, 0.36], [0.95, 0.94, 0]];
function fztWobblestack(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M } = L, cw = fztClamp(L.w * 0.27, 2.2, 3.1), cd = fztClamp(L.d * 0.27, 1.9, 2.5), yaw = m * (0.22 + 0.12 * M(1)), C = Math.cos(yaw), K = Math.sin(yaw), zc = cw * Math.abs(K) + cd * C + 0.45, Y = 4;
    const at = (x: number, y: number, z: number): WhP3 => [x * C + z * K, y, zc + z * C - x * K];
    // The chair: its seat, its legs that splay a little, and its back's two posts and two rails.
    const n = fztClamp(L.floors - 1, 3, 5), k0 = Math.floor(M(2) * 2), R0 = cw * 0.86, backH = R0 * FZT_ROOM_H[FZT_ROOMS[k0]] + 1.7;
    s.box(0, Y - 0.24, zc, 2 * cw + 0.5, 0.48, 2 * cd + 0.4, FZT_WOOD, yaw);
    for (const e of [-1, 1]) {
      whTaper(s, at(e * cw * 1.04, 0, -cd), at(e * cw * 0.92, Y - 0.3, -cd * 0.92), 0.22, 0.36, FZT_WOOD, 5);
      whTube(s, [at(e * cw * 1.04, 0, cd), at(e * cw * 0.94, Y, cd * 0.95), at(e * cw * 1.06, Y + backH, cd * 1.12)], () => 0.28, () => FZT_WOOD, 5);
      const f = s.mark(); fizLine(s, [at(e * cw, 1.5, -cd * 0.97), at(e * cw, 1.5, cd * 0.97)], FZT_WOOD, 0.14); s.fineFrom(f);
    }
    for (const [h, t] of [[0.97, 0.95], [0.66, 0.4]]) { const p = at(0, Y + backH * h, cd * (0.95 + 0.17 * h)); s.box(p[0], p[1], p[2], 2.12 * cw + (h > 0.9 ? 0.7 : 0), t, 0.3, FZT_WOOD, yaw); }
    // The trunk that goes up into the seat, with the door in it.
    fizTrunk(s, [[L.door, 0, 2.1], [L.door * 0.8, 2.1, 2.2], [0, Y - 0.2, zc]], (i) => [1.25, 0.95, 1.35][i], () => L.c2, 7);
    fizDoor(L, 1.7, L.c2);
    fztShop(L, -m * (cw + 0.25), 1.2, 1.2);
    // The rooms. The last is a bent teardrop, so the building's top is that room's own.
    let y = Y, x = 0, side: number = m;
    const step = M(3) < 0.5 ? 1 : 4, z = zc - 0.25;
    for (let k = 0; k < n; k++) {
      const kind = k === n - 1 ? "drop" : FZT_ROOMS[(k0 + k * step) % 5], r = k === 0 ? R0 : R0 * (0.72 + 0.3 * M(10 + k)), h = r * FZT_ROOM_H[kind], c = k % 2 ? L.c2 : L.c1, fr = k % 2 ? L.c1 : L.c2, tilt = side * (0.05 + 0.07 * M(20 + k));
      if (k) x = fztClamp(x + side * (0.45 + 0.6 * M(30 + k)), -1.3, 1.3);
      if (kind === "crate") { fztCrate(s, x, y, z, 1.85 * r, h, 1.6 * r, tilt, c); fizWin(s, [x - Math.sin(tilt) * h / 2, y + h * 0.5, z - 0.85 * r], [0, 0, -1], 0.8, fr, "slab", tilt); }
      else if (kind === "boot") {
        const e = side, P: WhP3[] = [[x + e * r * 1.2, y + r * 0.4, z], [x + e * r * 0.95, y + r * 0.45, z], [x - e * r * 0.2, y + r * 0.6, z], [x - e * r * 0.42, y + r, z], [x - e * r * 0.36, y + h, z]];
        fizTrunk(s, P, (i) => r * [0, 0.44, 0.6, 0.54, 0.62][i], () => c, 8);
        const f = s.mark(); s.cyl(x - e * r * 0.36, y + h * 0.95, z, r * 0.68, 0.36, fr, 8); s.fineFrom(f); fizWinOn(s, x - e * r * 0.3, y + r * 0.95, z, r * 0.58, 0, 0.62, fr);
        x -= e * r * 0.36;
      } else if (kind === "drop") {
        fizTrunk(s, FZT_DROP.map(([a, v]): WhP3 => [x + side * a * r, y + v * h, z]), (i) => FZT_DROP[i][2] * r, () => c, 9);
        fizWinOn(s, x, y + h * 0.3, z, r, 0, 0.75, fr);
      } else {
        s.lathe("fzt" + kind, FZT_TURNED[kind], x, y, z, r, h, c, 10, 0, 0, tilt);
        fizWinOn(s, x - Math.sin(tilt) * h / 2, y + h * (kind === "bell" ? 0.4 : 0.5), z, r * (kind === "bell" ? 0.8 : 1), 0, kind === "cushion" ? 0.65 : 0.75, fr, kind === "bell" ? "arch" : "round", tilt, kind === "bell" ? 0.32 : 0);
      }
      x -= Math.sin(tilt) * h; y += h * Math.cos(tilt) * (kind === "bell" ? 0.9 : 1) - 0.08; side = -side;
    }
  });
}

// ---- quarreltower: a stalk of storeys ---------------------------------------------------------
function fztQuarreltower(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M, floors: n } = L, H = n * 3.2, side = L.w / 2 + 0.45, rt = fztClamp(L.w * 0.2, 2, 2.7), rf = rt * (0.56 + 0.1 * M(1)), z0 = rf + 1, xf = Math.abs(L.door), xt = -(side - rt - 0.25) * (0.75 + 0.25 * M(2)), A = fztClamp(H * 0.045, 0.3, 1.3) * (0.6 + 0.6 * M(3)) * (M(4) < 0.5 ? 1 : -1);
    const rr = (t: number) => fztMix(rf, rt, t), X = (t: number) => m * fztClamp(fztMix(xf, xt, fztEase(t)) + A * Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI), -side + rr(t), side - rr(t)), Z = (t: number) => z0 + fztEase(t) * (rt - rf + 0.4 * M(5)), at = (t: number): WhP3 => [X(t), t * H, Z(t)];
    // The two colours go by turns. The storeys of a low tower also bulge between waists.
    // (Its last three points round the top off, in the next storey's colour.)
    const q = n < 7 ? 2 : 1, N = q * n, dome = [0.92, 0.55, 0], [tx, ty, tz] = at(1);
    fizTrunk(s, [...whCurve(N, at), ...[0.5, 0.92, 1.1].map((v): WhP3 => [tx - m * v * v * rt * 0.3, ty + v * rt, tz])], (i) => (i > N ? rt * dome[i - N - 1] : rr(i / N) * (q === 1 ? 1 : i % 2 ? 1.05 : 0.9)), (i) => (Math.floor(Math.min(i, N) / q) % 2 ? L.c2 : L.c1), 9);
    for (let k = 1; k < n - 1; k += n > 6 ? 3 : 2) { const t = (k + 0.5) / n; fizWinOn(s, X(t), t * H, Z(t), rr(t) * 1.04, m * (0.35 - 0.5 * M(10 + k)), 0.75, k % 2 ? L.c1 : L.c2); }
    // The spyglass looks out of the top storey over the other side of the lot: three tubes, each wider than the last, with a ring at each joint.
    const t = (n - 0.42) / n, p = at(t), dx = m * (side - 0.4) - p[0], l = Math.abs(dx), up = l * (0.16 + 0.2 * M(6)), q0 = rr(t) / l * 0.7, g = (v: number): WhP3 => { const u = fztMix(q0, 1, v); return [p[0] + dx * u, p[1] + 0.1 + up * u, p[2] - 0.5 - u * 1.6]; };
    whTaper(s, g(0), g(0.42), 0.42, 0.5, FZT_BRASS, 7); whTaper(s, g(0.36), g(0.74), 0.6, 0.7, FZT_BRASS, 7); whTaper(s, g(0.68), g(0.96), 0.82, 1, FZT_BRASS, 7);
    const [ax, az] = fztAim(dx, up, -1.6), ring = (v: number, r: number) => s.cyl(...g(v), r, 0.24, L.pop, 8, ax, az);
    ring(0.97, 1.12); const f = s.mark(); ring(0.37, 0.74); ring(0.69, 0.96); s.fineFrom(f);
    // The crutch props the side that hangs over.
    const tc = 0.5 + 0.14 * M(7), cx = X(tc) - m * rr(tc) * 0.93, cy = tc * H - 0.3, cz = Z(tc) - 0.4;
    fztCrutch(s, [-m * (L.w / 2 - 0.7), 0, cz], [fztClamp(cx, -L.w / 2 + 0.6, L.w / 2 - 0.6), cy, cz], fztClamp(cy * 0.016, 0.17, 0.27));
    fizDoor(L, z0 - rf * 0.5, L.c2);
    fztShop(L, L.door - m * 2.5, 1.35, z0);
  });
}

// ---- noddingpair: two towers and one window ---------------------------------------------------
function fztNoddingpair(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M } = L, H = L.floors * 3.2, rh = fztClamp(L.w * 0.17, 1.9, 2.6), rf = rh * (0.6 + 0.08 * M(1)), X = Math.abs(L.door), Hc = H - rh * 1.75, z0 = rh + 0.5, bow = Math.min(L.w / 2 + 0.4 - rf - X, 0.4 + M(2)), N = 8;
    // Each rises past the window and comes down to it, so that it nods, and its head ends in a round nose.
    const at = (e: number, t: number): WhP3 => { const u = 1 - t, a = u * u * u, B = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [e * (a * X + B * (X + bow * 2) + c * X * (0.8 + 0.2 * M(3)) - d * 0.1), B * Hc * 0.92 + c * (Hc * 1.04 + 2.05 * rh) + d * Hc, z0]; };
    const rad = (t: number) => (t < 0.5 ? fztMix(rf, rf * 0.86, t * 2) : fztMix(rf * 0.86, rh, fztEase(Math.min(1, (t - 0.5) / 0.32))));
    for (const e of [m, -m]) {
      const c = e === m ? L.c1 : L.c2, [nx, ny] = at(e, 1);
      fizTrunk(s, [...whCurve(N, (t) => at(e, t)), [nx - e * rh * 0.3, ny - rh * 0.1, z0]], (i) => (i > N ? 0 : i === N ? rh * 0.82 : rad(i / N)), (i) => (i === 4 ? WH.cream : c), 9);
      for (const t of L.floors > 7 ? [0.16, 0.36] : [0.3]) { const p = at(e, t); if (p[1] > 4.4) fizWinOn(s, p[0], p[1], p[2], rad(t), 0, 0.75, WH.cream); }
    }
    // The one window, on both sides of the wall between them. Somebody is always in, so it is lit by day too.
    for (const f of [-1, 1]) {
      const at = (i: number, q: number, o: number): WhP3 => [Math.cos((i + 0.5) * Math.PI / 5) * rh * q, Hc + Math.sin((i + 0.5) * Math.PI / 5) * rh * q, z0 + f * (rh * 1.1 + o)];
      for (let i = 1; i < 9; i++) s.tri(...at(0, 0.84, 0), ...at(i, 0.84, 0), ...at(i + 1, 0.84, 0), L.pop, [0, 0, f]);
      fizGlow(s); for (let i = 1; i < 9; i++) s.tri(...at(0, 0.64, 0.04), ...at(i, 0.64, 0.04), ...at(i + 1, 0.64, 0.04), WH.lamp, [0, 0, f], true); fizPlain(s);
    }
    fizDoor(L, z0 - rf * 0.5, L.c1);
    fztShop(L, L.door - m * 2.4, 1.15, z0);
  });
}

// ---- sneezetower: floors blown sideways -------------------------------------------------------
const FZT_FLOOR: FztProfile = [[0, 0], [0.97, 0.03], [1, 0.95], [0, 1]];
function fztSneezetower(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M, floors: n } = L, r = fztClamp(L.w * 0.2, 1.9, 2.5), h = 3.1, x0 = Math.abs(L.door), far = L.w / 2 + 1.9, z = r + 0.9, pw = 1.9 + 0.7 * M(1);
    // (The top floor stops short of the lot's reach by as much as its tip trails.)
    const D = x0 + far - r * 2.1 - 0.3, X = (t: number) => x0 - D * Math.pow(t, pw);
    let y = 0, x = X(0);
    for (let k = 0; k < n; k++) {
      const q = r * (1 - 0.03 * k + (k === n - 1 ? 0.12 : 0)), c = k % 2 ? L.c2 : L.c1, nx = X((k + 1) / n), dx = nx - x, dy = Math.sqrt(Math.max(2, h * h - dx * dx * 0.5));
      // (A floor leans less than the line does, so each sticks out past the one below.)
      const tilt = m * Math.atan2(-dx, dy) * 0.75, sx = m * (x - (k ? 0.12 : 0)), C = Math.cos(tilt), K = Math.sin(tilt);
      if (k < n - 1) s.lathe("fztfloor", FZT_FLOOR, sx, y, z, q, h, c, 10, 0, 0, tilt);
      else {
        // The top floor is drawn out down the wind to a long tip.
        const end = Math.min(2.2 * q, far - 0.1 - Math.abs(sx - K * h * 1.15)), tip = [[0, 0, 0.9], [0.45, 0, 1.04], [0.95, 0.12, 0.8], [1.18, 0.55, 0.42], [1.2, 1, 0]];
        fizTrunk(s, tip.map(([v, e]): WhP3 => [sx - K * h * v - m * e * end, y + C * h * v, z]), (i) => tip[i][2] * q, () => c, 10);
      }
      if (k) {
        const mx = sx - K * h / 2, my = y + C * h / 2, w = 1.8;
        fizWin(s, [mx, my, z - q * (k === n - 1 ? 1.09 : 1.01)], [0, 0, -1], 0.78, k % 2 ? L.c1 : L.c2, "slab", tilt);
        // A shutter stands straight out from the lee side.
        if (k < n - 1 && Math.abs(mx - m * (q * 0.94 + w)) < far) s.box(mx - m * (q * 0.94 + w / 2 - 0.1), my + 0.2, z - q * 0.35, w, 1.1, 0.12, L.pop);
      }
      x = nx; y += dy * 0.98;
    }
    fizDoor(L, z - r * 0.5, L.c2);
    fztShop(L, L.door - m * 2.5, 1.35, z);
  });
}

// ---- domepalace: too many domes ---------------------------------------------------------------
// The largest dome's middle line and its half width: a fat onion, wider than its tower, that has slumped a little to one side.
const FZT_PUDDING: readonly (readonly [number, number, number])[] = [[0, -0.24, 0.95], [0.02, 0.32, 1.24], [0.08, 0.86, 1.34], [0.26, 1.36, 1.04], [0.44, 1.64, 0.5], [0.5, 1.72, 0]];
function fztDomepalace(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M } = L, H = L.floors * 3.2, side = L.w / 2 + 0.45, rf = 1.85, zc = rf + 0.95, yTop = H * 0.66, rb = fztClamp(L.w * 0.21, 2, 2.9), bx = 0.35 * m * Math.sin(4);
    fizTrunk(s, whCurve(3, (t): WhP3 => [0.35 * m * Math.sin(t * 4), yTop * t, zc]), (i) => [rf, rf * 0.72, rb * 0.92, rb][i], (i) => (i === 2 ? L.c2 : L.c1), 7);
    fizWinOn(s, bx, yTop * 0.84, zc, rb * 0.89, 0, 1, WH.cream, "arch");
    const k = Math.min(rb, (H - yTop) / 1.9);
    fizTrunk(s, FZT_PUDDING.map(([x, y]): WhP3 => [bx + m * x * k, yTop + y * k, zc]), (i) => FZT_PUDDING[i][2] * rb, (i) => (i % 2 ? L.c2 : L.c1), 7);
    // The small ones stand on stems either side, by turns, and one stands out over the door.
    const span = (H * 0.8 - 3.6) / 2, R = fztClamp(Math.min(span / 3.9, (side - 1.36 * rb) / 2.9), 0.65, 1.5);
    const one = (x: number, y: number, z: number, r: number) => {
      const from = Math.max(2.6, y - r * 2.2);
      whTube(s, [[x * 0.12, from, zc + (z - zc) * 0.2], [x * 0.75, from + r * 0.8, fztMix(zc, z, 0.8)], [x, y, z]], () => 0.42, () => L.c1, 3);
      fizTrunk(s, [[x, y - r * 0.5, z], [x, y, z], [x, y + r * 1.2, z], [x, y + r * 1.65, z], [x, y + r * 2.2, z], [x, y + r * 2.65, z], [x, y + r * 2.9, z]], (j) => r * [0, 0.92, 0.92, 1.24, 1.1, 0.42, 0][j], (j) => (j < 2 ? L.c2 : L.c1), 5);
      fizWinOn(s, x, y + r * 0.62, z, r * 0.92, 0, r * 0.5, WH.cream, "arch");
    };
    for (let i = 0; i < 4; i++) {
      const e = i % 2 ? -m : m, j = i >> 1, r = R * (0.84 + 0.3 * M(10 + i)) * (j ? 0.9 : 1), y = 4.2 + (j + (i % 2) * 0.42) * span * 0.92;
      one(e * (side - r * 1.25 - 0.3 * M(20 + i)), y, zc + (j % 2 ? 1 : -0.6), r);
    }
    const f = s.mark(); one(m * 0.3, 4.9, 0.6, 0.85); s.fineFrom(f);
    fizDoor(L, zc - rf * 0.5, L.c2);
    fztShop(L, -m * 2.5, 1.35, zc);
  });
}

// ---- archheap: arches on arches ---------------------------------------------------------------
interface FztArch { xa: number; xb: number; ya: number; yb: number; top: number; skew: number; th: number; z0: number; z1: number }
// An arch's middle line: up one leg, over, and down the other. Its crown's outside is at `top`.
function fztArchLine(A: FztArch): [number, number][] {
  const cx = (A.xa + A.xb) / 2 + A.skew, w = (A.xb - A.xa) / 2, peak = A.top - A.th / 2, spring = peak - Math.min(w, (A.top - Math.max(A.ya, A.yb)) * 0.6), P: [number, number][] = [[A.xa, A.ya]];
  for (const [c, u] of [[-1, 0], [-0.55, 0.88], [0.45, 1], [1, 0]]) P.push([cx + c * w * 1.02 - A.skew * 0.5 * (1 - u), spring + u * (peak - spring)]);
  P.push([A.xb, A.yb]); return P;
}
// The arch itself. When `room` is a colour, somebody's room fills it, its two walls a little inside the arch's own.
function fztArch(s: Batch, A: FztArch, c: number, room = -1) {
  const P = fztArchLine(A), n = P.length, N = P.map((_, i): [number, number] => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const at = (i: number, o: number, z: number): WhP3 => [P[i][0] + N[i][0] * o * A.th / 2, P[i][1] + N[i][1] * o * A.th / 2, z];
  const quad = (a: WhP3, b: WhP3, d: WhP3, e: WhP3, f: WhP3) => { s.tri(...a, ...b, ...d, c, f); s.tri(...a, ...d, ...e, c, f); };
  for (let i = 0; i + 1 < n; i++) {
    const o: WhP3 = [N[i][0] + N[i + 1][0], N[i][1] + N[i + 1][1], 0], q: WhP3 = [-o[0], -o[1], 0];
    for (const [z, f] of [[A.z0, -1], [A.z1, 1]]) quad(at(i, 1, z), at(i + 1, 1, z), at(i + 1, -1, z), at(i, -1, z), [0, 0, f]);
    quad(at(i, 1, A.z0), at(i + 1, 1, A.z0), at(i + 1, 1, A.z1), at(i, 1, A.z1), o);
    if (room < 0) quad(at(i, -1, A.z0), at(i + 1, -1, A.z0), at(i + 1, -1, A.z1), at(i, -1, A.z1), q);
  }
  if (room >= 0) for (const [z, f] of [[A.z0 + 0.06, -1], [A.z1 - 0.06, 1]]) for (let i = 1; i + 1 < n; i++) s.tri(...at(0, 0, z), ...at(i, 0, z), ...at(i + 1, 0, z), room, [0, 0, f]);
}
function fztArchheap(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M } = L, H = L.floors * 3.2, half = Math.min(L.w / 2, 6.6) - 0.4, dz = 2.4, zc = 0.75 + dz / 2;
    // The feet of each row stand on the crowns of the row below.
    let feet: [number, number][] = [0, 1, 2, 3].map((i): [number, number] => [-half + i * 2 * half / 3, 0]), y = 0;
    for (let k = 0; k < 5; k++) {
      const top = y + H * [0.27, 0.23, 0.2, 0.17, 0.13][k], d = dz / 2 * (1 - 0.1 * k), crowns: [number, number][] = [], sk = (k % 2 ? 1 : -1) * m * (k ? 0.35 + 0.5 * M(k) : 0.12);
      for (let i = 0; i + 1 < feet.length; i++) {
        const A: FztArch = { xa: feet[i][0], xb: feet[i + 1][0], ya: feet[i][1], yb: feet[i + 1][1], top: top + (M(10 + 5 * k + i) - 0.5) * 0.5, skew: sk, th: 0.72 * (1 - 0.05 * k), z0: zc - d, z1: zc + d };
        const live = (k === 0 && i === 1) || (k === 1 && i === (M(3) < 0.5 ? 0 : 1)) || (k === 2 && M(4) < 0.5), cx = (A.xa + A.xb) / 2 + A.skew;
        fztArch(s, A, k % 2 ? L.c2 : L.c1, live ? (k % 2 ? L.c1 : L.c2) : -1);
        if (live && k) fizWin(s, [cx - A.skew * 0.3, (A.ya + A.top) / 2 - 0.1, A.z0 + 0.06], [0, 0, -1], 0.8, WH.cream);
        crowns.push([cx, A.top - 0.3]);
      }
      y = top;
      if (crowns.length > 1) feet = crowns; else { const w = (feet[1][0] - feet[0][0]) * 0.27, [cx, cy] = crowns[0]; feet = [[cx - w, cy - 0.35], [cx + w, cy - 0.35]]; }
    }
    // The balcony, and the chair.
    const x = (feet[0][0] + feet[1][0]) / 2, R = 1.8, q = 0.75, rim = (a: number, h: number): WhP3 => [x + Math.cos(a) * R * 0.94, y + h, zc + Math.sin(a) * R * 0.94];
    s.cyl(x, y + 0.1, zc, R, 0.3, WH.cream, 7);
    s.box(x, y + 1.55, zc, 2 * q + 0.1, 0.26, 2 * q, L.pop); s.boxR(x + m * (q + 0.05), y + 2.65, zc, 0.26, 2.2, 2 * q, L.pop, 0, 0, -m * 0.12);
    const leg = (i: number, j: number) => whTube(s, [[x + i * q * 0.95, y + 0.2, zc + j * q * 0.8], [x + i * q * 0.85, y + 1.5, zc + j * q * 0.8]], () => 0.14, () => L.pop, 3);
    leg(-1, -1); leg(1, -1); const f = s.mark(); leg(-1, 1); leg(1, 1); fizLine(s, whCurve(6, (t) => rim(t * 2 * Math.PI, 0.8)), L.roof, 0.06); for (let i = 0; i < 6; i++) fizLine(s, [rim(i * Math.PI / 3, 0.2), rim(i * Math.PI / 3, 0.8)], L.roof, 0.05);
    s.fineFrom(f);
    fizDoor(L, 1.3, L.c2);
    fztShop(L, -m * half * 2 / 3, Math.min(1.35, half / 3 - 0.35), 1.6);
  });
}

// ---- perchflats: round flats on poles ---------------------------------------------------------
const FZT_FLAT: FztProfile = [[0, 0], [0.98, 0.3], [0.86, 1]];
// The flats' two tops: a round one, and one that runs up to a point.
const FZT_LIDS: readonly FztProfile[] = [[[0.86, 0], [0.72, 0.6], [0, 1]], [[0.86, 0], [0.4, 0.5], [0, 1]]];
function fztLadder(s: Batch, a: WhP3, b: WhP3, c: number) {
  const n = Math.max(3, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 0.9)), w = 0.4, at = (t: number, e: number): WhP3 => [fztMix(a[0], b[0], t), fztMix(a[1], b[1], t), fztMix(a[2], b[2], t) + e];
  for (const e of [-w, w]) whTube(s, [at(0, e), at(1, e)], () => 0.09, () => c, 3);
  for (let i = 1; i < n; i++) whTube(s, [at(i / n, -w), at(i / n, w)], () => 0.07, () => c, 3);
}
function fztPerchflats(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { m, M } = L, H = L.floors * 3.2 + 1, n = fztClamp(Math.floor((H - 7) / 3.3) + 1 - (M(1) < 0.4 ? 1 : 0), 4, 6), rl = 2.4, zc = rl + 0.9, side = L.w / 2 + 0.35, hf = 2.6;
    const F = Array.from({ length: n }, (_, i) => {
      const r = 1.4 + 0.35 * M(10 + i), e = i % 2 ? -m : m, last = i === n - 1;
      return { r, x: last ? e * 0.7 : e * Math.min(side - r, 2.6 + 1.6 * M(20 + i)), y: fztMix(4.4, H - hf - 1.2, i / (n - 1)) + (last || !i ? 0 : (M(30 + i) - 0.5) * 0.6), z: zc + (i % 4 < 2 ? -0.6 : 1) };
    });
    s.lathe("fztcushion", FZT_TURNED.cushion, 0, -0.35, zc, rl, 3.7, L.c1, 8);
    F.forEach((f, i) => {
      const a = i / n * Math.PI * 2 + 0.4, fx = Math.cos(a) * 0.9, fz = zc + Math.sin(a) * 0.9;
      whTube(s, whCurve(2, (t): WhP3 => [fztMix(fx, f.x, Math.pow(t, 1.5)), fztMix(2.6, f.y + 0.1, t), fztMix(fz, f.z, t)]), () => 0.2, () => FZT_WOOD, 3);
      s.lathe("fztflat", FZT_FLAT, f.x, f.y, f.z, f.r, hf, i % 2 ? L.c1 : L.c2, 8);
      s.lathe("fztlid" + i % 2, FZT_LIDS[i % 2], f.x, f.y + hf, f.z, f.r, i % 2 ? 1.7 : 1.25, L.roof, 8);
      fizWinOn(s, f.x, f.y + hf * 0.52, f.z, f.r * 0.95, 0, 0.7, WH.cream);
    });
    const k = s.mark();
    for (let i = 0; i + 1 < n; i++) {
      const p = F[i], q = F[i + 1], e = Math.sign(q.x - p.x), a: WhP3 = [p.x + e * p.r * 0.8, p.y + 0.3, p.z], z: WhP3 = [q.x - e * q.r * 0.6, q.y + 0.15, q.z];
      if (i % 2 === 0) fztLadder(s, a, z, L.pop);
      else s.boxR((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2, Math.hypot(z[0] - a[0], z[1] - a[1]), 0.14, 0.8, FZT_WOOD, 0, 0, Math.atan2((z[1] - a[1]) * e, Math.abs(z[0] - a[0])));
    }
    // The washing.
    const p = F[n - 3], q = F[n - 2], e = Math.sign(q.x - p.x), on = (t: number): WhP3 => [fztMix(p.x + e * p.r * 0.9, q.x - e * q.r * 0.9, t), fztMix(p.y + hf * 0.9, q.y + 0.5, t) - Math.sin(t * Math.PI) * 0.35, fztMix(p.z, q.z, t) - 1];
    whTube(s, whCurve(3, on), () => 0.05, () => WH.ink, 3);
    for (let i = 0; i < 4; i++) { const a = on((i + 0.18) / 4), c = on((i + 0.86) / 4), h = i % 2 ? 0.8 : 1.15, col = [WH.cream, L.pop, L.c1, L.c2][i]; for (const f of [-1, 1]) { s.tri(...a, ...c, c[0], c[1] - h, c[2], col, [0, 0, f]); s.tri(...a, c[0], c[1] - h, c[2], a[0], a[1] - h, a[2], col, [0, 0, f]); } }
    s.fineFrom(k);
    fizDoor(L, 1.9, L.c2);
    fztShop(L, -m * 2.6, 1.3, zc);
  });
}

// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZTOWER_DOORS: Record<string, number> = { quarreltower: 0.2, noddingpair: 0.31, sneezetower: 0.22 };
export const FIZZTOWER_TYPES: Record<string, BuildingType> = {
  wobblestack: { draw: fztWobblestack, years: [1830, 1899], width: [8, 15], depth: [7, 15], floors: [4, 7], mats: ["wood"] },
  quarreltower: { draw: fztQuarreltower, years: [1867, 1899], width: [9, 15], depth: [7, 15], floors: [4, 12], mats: ["stucco"] },
  noddingpair: { draw: fztNoddingpair, years: [1867, 1899], width: [10, 20], depth: [7, 15], floors: [3, 12], mats: ["stucco"] },
  sneezetower: { draw: fztSneezetower, years: [1900, 1926], width: [9, 15], depth: [7, 15], floors: [4, 8], mats: ["wood"] },
  domepalace: { draw: fztDomepalace, years: [1927, 1958], width: [9, 15], depth: [7, 15], floors: [4, 10], mats: ["stucco"] },
  archheap: { draw: fztArchheap, years: [1959, 2023], width: [9, 15], depth: [7, 15], floors: [5, 7], mats: ["stucco"] },
  perchflats: { draw: fztPerchflats, years: [1959, 2023], width: [9, 15], depth: [7, 15], floors: [4, 9], mats: ["metal"] },
};

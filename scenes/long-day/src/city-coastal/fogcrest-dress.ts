// Fogcrest's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// fogcrest-look.ts, its backdrop, its landmarks and its carousel. Every top-level name starts with "fog",
// "FOG" or "Fog", since the build joins all modules in one scope.
import type { BackdropKit, CityDress } from "../citydress.ts";
import type { CityMark } from "../citymovers.ts";
import type { Recipe, Trim } from "../contents.ts";
import { overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays, type DockLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { FOG_AT, FOG_BOARDS, FOG_SIGNS } from "./fogcrest-look.ts";
import { shade } from "../colour.ts";
import { cityString } from "../citystrings.ts";

type FogRnd = () => number;
const FOG_R = 0xd8402a, FOG_C = 0xfaf0d8, FOG_G = 0xf2b52c, FOG_L = 0xffe9b8, FOG_I = 0x2b2f45, FOG_A = 0xffc56a;
const FOG_GLASS = [0x1fb8b0, 0xffc23a, 0xe8405a, 0x8a6af0, 0x3fa0f0];   // stained glass, which shines in its own colours after dark
const FOG_FISH = [0xff6a4a, 0xffc23a, 0x2fc0b4, 0xa884ff, 0xff86b0, 0x58b0ff];
const FOG_BLOOM = [0x5a7cf0, 0xa06ae8, 0xf07ab0, 0x58b8e8];
// Which of the three paintings a wall or a door has, by a number of its own from 0 to 1. (451 leaves no two alike in one view.)
const fogPick = (v: number) => Math.floor(v * 451) % 3;
const fogPanel = (f: number) => panelTile("coastal-fogcrest", "lit", f);

// What `fn` draws shines after dark: in its own colour (facade.ts, aux.z -6), or as a warm lamp (-2).
function fogGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }

// A small lamp's globe, or leaves under a flower: eight triangles, where an ico has twenty.
function fogOrb(s: Batch, x: number, y: number, z: number, r: number, c: number) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const k of [-1, 1]) s.tri(x + a * r, y, z, x, y + b * r, z, x, y, z + k * r, c, [a, b, k], true);
}

const fogLight = (s: Batch, x: number, y: number, z: number, r: number) => fogGlow(s, () => fogOrb(s, x, y, z, r, FOG_L), -2);
// A thin bar's two faces, at a slant so that it shows from above and from the side.
function fogBar(s: Batch, x: number, y: number, z: number, u: number, v: number) {
  for (const k of [-1, 1]) { const n = [z - v, 0, u - x].map((q) => q * k) as [number, number, number]; s.tri(x, y, z, u, y, v, u, y + 0.15, v, FOG_R, n); s.tri(x, y, z, u, y + 0.15, v, x, y + 0.15, z, FOG_R, n); }
}

// ---- shapes on a front ------------------------------------------------------------------------------
// A front is drawn with its wall on z = 0 facing local -z, x from 0 to its length, and then turned to the
// side of the piece it belongs to (contents.ts Trim.front).
function fogSide(s: Batch, t: Trim, f: number, fn: (L: number) => void) {
  const n0 = s.mark(), w = t.x1 - t.x0, d = t.z1 - t.z0;
  fn(f % 2 ? d : w);
  s.transformFrom(n0, f === 0 ? { ox: t.x1, oz: t.z1, rot: Math.PI } : f === 1 ? { ox: t.x1, oz: t.z0, rot: -Math.PI / 2 } : f === 3 ? { ox: t.x0, oz: t.z1, rot: Math.PI / 2 } : { ox: t.x0, oz: t.z0, rot: 0 });
}
const FOG_OUT = [0, 0, -1] as const;
function fogFan(s: Batch, p: readonly (readonly [number, number])[], z: number, c: number, lit = false) {
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 1; i + 1 < p.length; i++) s.tri(p[0][0], p[0][1], z, p[i][0], p[i][1], z, p[i + 1][0], p[i + 1][1], z, c, FOG_OUT, lit);
  if (lit) s.aux.set(0, 0, -1);
}
const fogRect = (s: Batch, x0: number, y0: number, x1: number, y1: number, z: number, c: number, lit = false) => fogFan(s, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z, c, lit);
// One of the painted pictures (src_world/art), which shines after dark.
const fogPic = (s: Batch, x0: number, x1: number, y0: number, y1: number, z: number, f: number) => s.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], 0xffffff, fogPanel(f));
// The town's sign, a rising sun: rays in gold and cream over half a disc, lit after dark.
function fogSun(s: Batch, x: number, y: number, r: number, z: number, n = 7, a = FOG_G, b: number = FOG_R, flat = 1) {
  const P = (i: number, k: number): [number, number] => { const t = Math.PI * i / n; return [x + Math.cos(t) * r * k, y + Math.sin(t) * r * k * flat]; };
  for (let i = 0; i < n; i++) fogFan(s, [[x, y], P(i, 1), P(i + 1, 1)], z, i % 2 ? b : a, true);
  fogFan(s, [P(0, 0.36), P(n / 4, 0.36), P(n / 2, 0.36), P(n * 3 / 4, 0.36), P(n, 0.36)], z - 0.03, FOG_C, true);
}
// A thin parapet's front at z0 and its back at z1: its ends and its foot are out of sight.
function fogSlab(s: Batch, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, c: number) {
  fogRect(s, x0, y0, x1, y1, z0, c);
  s.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, -1);
}
// The two boards up a gable's slopes, its foot w wide about m.
function fogRake(s: Batch, m: number, w: number, y: number, h: number, z: number) { for (const k of [-1, 1]) fogFan(s, [[m + k * (w / 2 + 0.12), y - 0.1], [m, y + h + 0.16], [m, y + h - 0.16], [m + k * (w / 2 - 0.16), y - 0.1]], z, FOG_C); }
// A steep gable over x0 to x1, its foot at y: boards in cream, a spike, and perhaps a sun in its face. It stands
// `out` in front of the wall and runs back `deep` into the roof.
function fogGable(s: Batch, x0: number, x1: number, y: number, h: number, out: number, deep: number, roof: number, face: number, sun: boolean) {
  const m = (x0 + x1) / 2, w = x1 - x0;
  s.prism(m, y + h / 2, (deep - out) / 2, deep + out, h, w, roof, Math.PI / 2);
  fogFan(s, [[x0 + 0.1, y], [x1 - 0.1, y], [m, y + h - 0.1]], -out - 0.02, face);
  if (sun) fogSun(s, m, y + 0.12, Math.min(w * 0.3, h * 0.5), -out - 0.05, 5, FOG_G, shade(face, 0.6));
  fogRake(s, m, w, y, h, -out - 0.16);
  fogFan(s, [[m - 0.16, y + h + 0.05], [m + 0.16, y + h + 0.05], [m, y + h + 1.15]], -out - 0.17, FOG_G);
}
// A bay window from y0 to y1, its middle at x, w wide and `out` deep, with cheeks at a slant.
function fogBay(s: Batch, x: number, w: number, out: number, y0: number, y1: number, floorH: number, wall: number, rnd: FogRnd) {
  const h = w / 2, k = Math.min(0.7, out * 0.8), p: [number, number][] = [[-h, 0], [-h + k, -out], [h - k, -out], [h, 0]], n = Math.max(1, Math.round((y1 - y0) / floorH)), c = FOG_GLASS[Math.floor(rnd() * 5)];
  for (let i = 0; i < 3; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], f = [bz - az, 0, -(bx - ax)] as const, L = Math.hypot(bx - ax, bz - az), at = (t: number, o: number) => [x + ax + (bx - ax) * t + f[0] / L * o, az + (bz - az) * t + f[2] / L * o];
    const face = (t0: number, t1: number, a: number, b: number, o: number, col: number, lit = false) => { const [px, pz] = at(t0, o), [qx, qz] = at(t1, o); if (lit) s.aux.set(0, 0, -6); s.tri(px, a, pz, qx, a, qz, qx, b, qz, col, f, lit); s.tri(px, a, pz, qx, b, qz, px, b, pz, col, f, lit); if (lit) s.aux.set(0, 0, -1); };
    face(0, 1, y0, y1, 0, FOG_C);
    for (let j = 0; j < n; j++) {
      const a = y0 + (y1 - y0) * j / n, e = 0.14 / L, on = rnd() < 0.72;
      if (i === 1) face(e, 1 - e, a + 0.1, a + 0.72, 0.02, wall);
      face(e, 1 - e, a + 0.86, a + floorH * 0.66, 0.02, on ? FOG_A : 0x2c3c50, on);
      face(e, 1 - e, a + floorH * 0.68, a + floorH - 0.2, 0.02, c, true);
    }
  }
}

// ---- trim on the stock buildings --------------------------------------------------------------------
const FOG_HATS = [0x2a5a5c, 0x7a3040, 0x3c4660, 0x5a3a66];
// Where facadeBox paints a house's front door along its front, and how many windows wide the front is.
function fogDoor(L: number) { const n = Math.max(1, Math.round(L / 3.4)), c = Math.floor(n / 2); return { n, x: L - L * (c + 0.5) / n, col: n - 1 - c }; }
// A house: a bay window up its front under a steep gable.
function fogHouse(s: Batch, t: Trim, wall: number, rnd: FogRnd) {
  const top = t.top, i = Math.floor(rnd() * 4), hat = FOG_HATS[i], sun = i < 2;
  fogSide(s, t, t.front, (L) => {
    const D = fogDoor(L), cw = L / D.n, out = t.front === 2 && t.z0 < 1.3 ? 0.55 : 0.95, H = Math.round((top - CURB_H) / 3.1);
    fogRect(s, 0, top - 0.42, L, top, -0.03, FOG_C);
    if (D.n > 1) {
      const i = D.col > (D.n - 1) / 2 ? 0 : D.n - 1, x = cw * (i + 0.5), w = Math.min(3.1, cw - 0.25);
      fogBay(s, x, w, out, CURB_H + 0.3, top - 0.1, (top - 0.4 - CURB_H) / H, wall, rnd);
      fogGable(s, x - w / 2 - 0.2, x + w / 2 + 0.2, top - 0.1, w * 0.85, out, 2.3, hat, wall, sun);
    } else fogGable(s, 0.3, L - 0.3, top - 0.1, L * 0.5, 0.2, 2, hat, wall, sun);
  });
}
// A row house has a bay and a gable to the street already (districts.ts): it gains boards, and one in three a sun.
function fogRow(s: Batch, r: Recipe, t: Trim, rnd: FogRnd) {
  const wall = r.wall as number, top = t.top;
  fogSide(s, t, t.front, (L) => {
    const h = L * 0.54, z = -0.26;
    fogFan(s, [[0, top], [L, top], [L / 2, top + h]], z, shade(wall, 1.1));
    if (rnd() < 0.34) fogSun(s, L / 2, top + 0.45, L * 0.25, z - 0.03, 7, FOG_G, shade(wall, 0.55));
    fogRect(s, 0, top - 0.05, L, top + 0.3, z - 0.02, FOG_C);
    fogRake(s, L / 2, L, top, h, z - 0.1);
  });
}
// A picture in a window in stained glass, about 2 m across with its foot at y: a sun, a fish, a boat, a
// moon over waves, a whale or the red bridge.
// (Each picture is its pieces, and a piece its colour's letter and its corners, two letters each in steps of 5 cm.)
const FOG_ART = ["", "gDaqjaba9q1 Gca1j11 Cubxbxeue", "R2880w0C8 ClaAals gjajo6a", "Gijqhubs3A6Ceymqo g00c069 Tc0o0i9 C8ibfeibl", "TD4Ccuikh88a2u0 Ta64h0c Cqjwqqnkq Cwazazdwd", "Ra0c0cpap Rs0u0upsp R06E6E909 G09bobl39 GE9totlB9 Gcokasoke"], FOG_ABC = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGH";
function fogGlassArt(s: Batch, x: number, y: number, k: number, g: number) {
  if (!k) { fogSun(s, x, y, 0.95, -0.14, 5, FOG_G, g); return; }
  FOG_ART[k].split(" ").forEach((q, i) => fogFan(s, q.slice(1).match(/../g)!.map((c) => [x + FOG_ABC.indexOf(c[0]) / 20 - 1, y + FOG_ABC.indexOf(c[1]) / 20 - 0.1] as const), -0.14 - i * 0.015, ({ R: 0xff4a30, G: FOG_G, C: FOG_C, T: 0x1fb8b0 } as Record<string, number>)[q[0]] ?? g, true));
}
// A shop: a false front over the roof, with a rising sun on one in four, a painted name board, and one
// window with a picture in stained glass.
function fogShop(s: Batch, t: Trim, f: number, wall: number, rnd: FogRnd, ground = 4.2) {
  const top = t.top, k = Math.floor(rnd() * 4), c = [0x1f6f70, 0x9c2438, FOG_I, 0x5a3a86][Math.floor(rnd() * 4)], sun = rnd() < 0.25, art = Math.floor(rnd() * 6);
  fogSide(s, t, f, (L) => {
    if (L < 4) return;
    const m = L / 2, w = Math.min(L * 0.3, 3.2);
    fogSlab(s, 0.02, top, L - 0.02, top + 1.1, -0.2, 0.06, wall); fogSlab(s, 0, top + 1.1, L, top + 1.3, -0.3, 0.14, FOG_C); s.quad([0, top + 1.3, 0.14], [L, top + 1.3, 0.14], [L, top + 1.3, -0.3], [0, top + 1.3, -0.3], FOG_C, -1);
    if (sun) {
      fogSlab(s, m - w, top + 1.28, m + w, top + 1.92, -0.2, 0.06, wall); s.prism(m, top + 1.9 + w * 0.3, -0.07, w * 2 + 0.3, w * 0.6, 0.3, FOG_C);
      fogSun(s, m, top + 0.16, w * 0.94, -0.33, 7, FOG_G, c);
    }
    const b = Math.min(L - 0.6, 6.4) / 2, y = CURB_H + ground - 0.02;
    fogRect(s, 0.03, y - 0.06, L - 0.03, y + 0.86, -0.23, c);
    s.wall(m + b, -0.27, m - b, -0.27, y, y + 0.8, 0xffffff, fogPanel(3), 0, 1, k * 0.25 + 0.01, 0.23);
    // (An end window, clear of the door, which is the middle one.)
    const q = Math.max(1, Math.round(L / 3.4)), i = k % 2 && q > 2 ? q - 1 : 0, x = L * (i + 0.5) / q;
    fogGlassArt(s, x, CURB_H + 1.7, art, FOG_GLASS[k]);
  });
}
// One of the paintings in a cream frame, as large as fits between lo and hi and L m of wall.
function fogMural(s: Batch, L: number, lo: number, hi: number, k: number) {
  const h = Math.min(hi - lo, 4.4, (L - 1.6) / 1.68), w = h * 0.84;
  if (h < 1.6) return;
  fogRect(s, L / 2 - w - 0.12, lo - 0.12, L / 2 + w + 0.12, lo + h + 0.12, -0.05, FOG_C);
  fogPic(s, L / 2 - w, L / 2 + w, lo, lo + h, -0.08, k);
}
// Works and warehouses: a cream cornice, and on two in five one large painting, on a side wall.
function fogEaves(s: Batch, t: Trim) { for (let f = 0; f < 4; f++) fogSide(s, t, f, (L) => fogRect(s, 0.04, t.top - 0.5, L - 0.04, t.top - 0.1, -0.085, FOG_C)); }
function fogWorks(s: Batch, t: Trim, rnd: FogRnd) {
  fogEaves(s, t);
  if (rnd() < 0.4) fogSide(s, t, (t.front + (rnd() < 0.5 ? 1 : 3)) % 4, (L) => fogMural(s, L, CURB_H + 1.6, t.top - 0.8, fogPick(rnd())));
}
// A dock: the cornice, and on about half of the docks a painting on one door that no truck uses, beside one that a truck does. (docksite.ts
// leaves some of the others part open, by this same hash.)
function fogDock(r: Recipe, _g: Batch, s: Batch, _rnd: FogRnd, t: Trim) {
  const L = r.L as DockLayout, P = DOCK_PLATFORM, H = P + dockDoorH(L), w = dockDoorW(L), f = t.front, used = dockUsedBays(L);
  fogEaves(s, t);
  fogSide(s, t, f, (W) => {
    const h = Math.min(H - P - 0.3, w * 2 / 1.68 - 0.1), q = h * 0.84, y = (H + P - h) / 2, by = (i: number) => Math.min(...used.map((u) => Math.abs(u - i)));
    const i = L.bays.findIndex((_b, i) => by(i) === 1);
    if (i < 0 || L.look * 27 % 1 >= 0.5) return;
    const b = L.bays[i], x = f === 2 || f === 1 ? b - L.a0 : W - (b - L.a0);
    fogPic(s, x - q, x + q, y, y + h, -0.125, fogPick(L.look));
  });
}
// A tower: a shop's front round its foot, and a mansard with lit dormers.
function fogTower(s: Batch, t: Trim, rnd: FogRnd) {
  const c = FOG_HATS[Math.floor(rnd() * 4)], y = t.top, h = 3.4, i = 1.7;
  fogShop(s, { ...t, top: CURB_H + 5 + 0.6 }, t.front, 0x7a3040, rnd, 4.3);
  for (let f = 0; f < 4; f++) fogSide(s, t, f, (L) => {
    s.quad([L, y, 0], [0, y, 0], [i, y + h, i], [L - i, y + h, i], c, -1);
    for (let k = 0, m = Math.round(L / 5); k < m; k++) { const x = L * (k + 0.5) / m; fogFan(s, [[x - 0.8, y + 0.2], [x + 0.8, y + 0.2], [x + 0.8, y + 1.6], [x, y + 2.4], [x - 0.8, y + 1.6]], -0.04, FOG_C); fogRect(s, x - 0.55, y + 0.4, x + 0.55, y + 1.6, -0.07, FOG_A, true); }
  });
}
// A park's pavilion is a little glasshouse.
function fogPavilion(s: Batch, t: Trim) {
  const y = t.high + 0.02, w = t.x1 - t.x0 + 0.8, d = t.z1 - t.z0 + 0.8, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
  s.box(x, y - 0.22, z, w, 0.45, d, FOG_C); s.cone(x, y + 2.8, z, 0.3, 1.4, FOG_G, 5);
  for (let i = 0; i < 8; i++) { const P = (k: number) => [x + Math.sign(Math.round(Math.cos(k * 0.785) * 2)) * w / 2, y, z + Math.sign(Math.round(Math.sin(k * 0.785) * 2)) * d / 2] as const; fogGlow(s, () => s.tri(...P(i), ...P(i + 1), x, y + 2.4, z, i % 2 ? 0x9fe0d0 : 0xd6f4e4, [Math.cos(i * 0.785 + 0.4), 1, Math.sin(i * 0.785 + 0.4)], true)); }
}
function fogLot(r: Recipe, _g: Batch, s: Batch, rnd: FogRnd, t: Trim) {
  const wall = r.wall as number, use = r.use;
  if (use === "house") fogHouse(s, t, wall, rnd);
  else if (use === "pavilion") fogPavilion(s, t);
  else if (use !== "shop" && use !== "tower") fogWorks(s, t, rnd);
  else use === "shop" ? fogShop(s, t, t.front, wall, rnd) : fogTower(s, t, rnd);
}

// ---- the streetlight ---------------------------------------------------------------------------------
// A post in the bridge's red, with a lantern over the road.
function fogLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  s.tubeSeg(x, 4.1, z, 0.1, 7.9, FOG_R, 4); s.tubeSeg(x, CURB_H + 0.55, z, 0.24, 1.1, FOG_R, 4);
  fogBar(s, x, 7.8, z, hx, hz); fogLight(s, hx, 7.42, hz, 0.5);
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// A wall that a sign lies on: u m to the right as one faces it, a height, and d m out from it.
type FogP = readonly [number, number, number];
type FogWall = (u: number, y: number, d: number) => FogP;
// A flat face of a convex outline in [u, y], d m out, which shines in its colour after dark if `lit`.
function fogFlat(s: Batch, P: FogWall, q: readonly (readonly [number, number])[], d: number, c: number, lit = true) {
  const o = P(0, 0, 0), t = P(0, 0, 1), n = [t[0] - o[0], 0, t[2] - o[2]] as const, w = q.map(([u, y]) => P(u, y, d));
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, n, lit);
  if (lit) s.aux.set(0, 0, -1);
}
// A flat bar from one point to another, t m wide.
function fogStick(s: Batch, P: FogWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, lit = true) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  fogFlat(s, P, [[u0 + b, y0 - a], [u1 + b, y1 - a], [u1 - b, y1 + a], [u0 - b, y0 + a]], d, c, lit);
}
// The emblems. Each is at most five flat pieces on a tile 1 by 1, which begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners in turn.
const fogTile = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const FOG_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a whale, spouting
  [[0, 0.12, 0.16, 0.6, 0.16, 0.82, 0.46, 0.03, 0.56], [0, 0.72, 0.36, 0.86, 0.68, 0.13], [0, 0.7, 0.84, 0.99, 0.64, 0.13], [1, 0.26, 0.6, 0.26, 0.9, 0.07], [1, 0.1, 0.92, 0.42, 0.92, 0.07]],
  // an anchor
  [[0, 0.5, 0.08, 0.5, 0.84, 0.12], [0, 0.52, 0.06, 0.08, 0.4, 0.13], [0, 0.48, 0.06, 0.92, 0.4, 0.13], [1, 0.24, 0.68, 0.76, 0.68, 0.1], [1, 0.5, 0.78, 0.64, 0.89, 0.5, 1, 0.36, 0.89]],
  // a lamp
  [[1, 0.32, 0.22, 0.68, 0.22, 0.76, 0.64, 0.24, 0.64], [0, 0.14, 0.64, 0.86, 0.64, 0.6, 0.86, 0.4, 0.86], fogTile(0, 0.22, 0.06, 0.78, 0.2), [0, 0.5, 0.18, 0.5, 0.66, 0.07], [0, 0.38, 0.95, 0.62, 0.95, 0.08]],
  // two oars, crossed
  [[0, 0.1, 0.04, 0.74, 0.76, 0.08], [1, 0.62, 0.64, 0.92, 0.98, 0.2], [0, 0.9, 0.04, 0.26, 0.76, 0.08], [1, 0.38, 0.64, 0.08, 0.98, 0.2]],
  // a ship's wheel
  [[0, 0.5, 0.04, 0.96, 0.5, 0.5, 0.96, 0.04, 0.5], fogTile(0, 0.17, 0.17, 0.83, 0.83), [2, 0.5, 0.2, 0.8, 0.5, 0.5, 0.8, 0.2, 0.5], [1, 0.5, 0, 0.5, 1, 0.09], [1, 0, 0.5, 1, 0.5, 0.09]],
  // a scallop shell
  [[0, 0.5, 0.12, 0.5, 0.97, 0.18, 0.84, 0.02, 0.48], [0, 0.5, 0.12, 0.98, 0.48, 0.82, 0.84, 0.5, 0.97], [2, 0.47, 0.22, 0.28, 0.76, 0.06], [2, 0.53, 0.22, 0.72, 0.76, 0.06], fogTile(1, 0.32, 0.03, 0.68, 0.17)],
  // a cup, steaming
  [[0, 0.2, 0.18, 0.62, 0.18, 0.74, 0.64, 0.08, 0.64], [0, 0.68, 0.56, 0.95, 0.5, 0.09], [0, 0.94, 0.53, 0.62, 0.28, 0.09], fogTile(1, 0.04, 0.05, 0.8, 0.15), [1, 0.34, 0.72, 0.5, 0.98, 0.09]],
  // a buckled shoe
  [[0, 0.06, 0.16, 0.5, 0.16, 0.54, 0.6, 0.04, 0.78], [0, 0.48, 0.16, 0.97, 0.16, 0.94, 0.36, 0.5, 0.6], fogTile(1, 0.04, 0.05, 0.97, 0.15), fogTile(1, 0.4, 0.42, 0.64, 0.7)],
  // a key
  [[0, 0.5, 0.48, 0.8, 0.74, 0.5, 1, 0.2, 0.74], [2, 0.5, 0.62, 0.63, 0.74, 0.5, 0.86, 0.37, 0.74], [0, 0.5, 0.54, 0.5, 0.02, 0.12], fogTile(1, 0.54, 0.04, 0.82, 0.15), fogTile(1, 0.54, 0.23, 0.76, 0.34)],
  // an open book
  [[0, 0.03, 0.26, 0.48, 0.14, 0.48, 0.76, 0.03, 0.88], [0, 0.52, 0.14, 0.97, 0.26, 0.97, 0.88, 0.52, 0.76], [2, 0.12, 0.6, 0.4, 0.53, 0.07], [2, 0.6, 0.53, 0.88, 0.6, 0.07], [1, 0.5, 0.05, 0.5, 0.8, 0.08]],
  // a crab
  [[0, 0.3, 0.26, 0.7, 0.26, 0.86, 0.56, 0.14, 0.56], [1, 0.24, 0.5, 0.05, 0.86, 0.2], [1, 0.76, 0.5, 0.95, 0.86, 0.2], [0, 0.04, 0.1, 0.36, 0.4, 0.09], [0, 0.96, 0.1, 0.64, 0.4, 0.09]],
  // a star, as on a compass
  [[1, 0.5, 0.42, 0.84, 0.16, 0.58, 0.5, 0.84, 0.84], [1, 0.5, 0.58, 0.16, 0.84, 0.42, 0.5, 0.16, 0.16], [0, 0.5, 0, 0.63, 0.5, 0.5, 1, 0.37, 0.5], [0, 0, 0.5, 0.5, 0.37, 1, 0.5, 0.5, 0.63]],
];
const fogBoardOf = (v: number) => FOG_BOARDS[Math.floor(v / FOG_SIGNS) % FOG_BOARDS.length];
// What a board of colour c is painted with: the main paint, the second one and the board's own.
const fogPaints = (c: number) => c === FOG_C ? [FOG_I, FOG_R, c] : c === FOG_G ? [FOG_I, 0x9c2438, c] : [FOG_C, FOG_G, c];
// Emblem k on a wall, h m square about (u, y).
function fogEmblem(s: Batch, P: FogWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  FOG_EMBLEMS[k].forEach((e, n) => {
    const X = (i: number) => u + (e[i] - 0.5) * h, Y = (i: number) => y + (e[i] - 0.5) * h, o = d + 0.006 * n;
    if (e.length > 6) fogFlat(s, P, [[X(1), Y(2)], [X(3), Y(4)], [X(5), Y(6)], [X(7), Y(8)]], o, paints[e[0]]);
    else fogStick(s, P, X(1), Y(2), X(3), Y(4), e[5] * h, o, paints[e[0]]);
  });
}
// The pieces of a fogFront, each on the wall from a to e (u from the front's left) and from y0 to y1, o m out.
type FogHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// The outlines of the wall signs: at places from end to end (-1 to 1) the foot and the top, by the board's height. Then come the
// emblem's place and height, its size, and where the bars for words begin and end.
const FOG_PLANKS: readonly { at: readonly (readonly [number, number, number])[]; x: number; y: number; k: number; bars: readonly (readonly [number, number])[] }[] = [
  // a boat's side
  { at: [[-1, 0.5, 1], [-0.62, 0.05, 0.86], [0, 0, 0.82], [0.62, 0.05, 0.86], [1, 0.5, 1]], x: 0, y: 0.41, k: 0.64, bars: [[-0.72, -0.25], [0.25, 0.72]] },
  // a gable between two wings
  { at: [[-1, 0.2, 0.66], [-0.34, 0.04, 0.7], [0, 0, 1], [0.34, 0.04, 0.7], [1, 0.2, 0.66]], x: 0, y: 0.42, k: 0.66, bars: [[-0.86, -0.27], [0.27, 0.86]] },
  // a whale
  { at: [[-1, 0.26, 0.74], [-0.7, 0, 1], [0.24, 0.06, 0.92], [0.76, 0.4, 0.68], [1, 0.06, 1]], x: -0.55, y: 0.5, k: 0.68, bars: [[-0.28, 0.44]] },
];
// A sign on a wall: a thick board cut to one of the outlines, with a painted edge, an emblem and raised bars for its words.
const fogPlank: FogHung = (s, w, a, e, y0, y1, o, v) => {
  const P: FogWall = (u, y, d) => [w / 2 - u - 0.0071, y, -o - d], h = y1 - y0, m = (a + e) / 2, r = (e - a) / 2, c = fogBoardOf(v), paints = fogPaints(c), rim = c === FOG_C ? FOG_R : c === FOG_G ? FOG_I : FOG_G, k = FOG_PLANKS[Math.floor(v * 7 / 5) % 3], g = 0.055;
  const X = (i: number, t: number) => m + k.at[i][0] * (r - t), Y = (i: number, j: 1 | 2) => y0 + k.at[i][j] * h;
  for (let i = 0; i < 4; i++) {
    fogFlat(s, P, [[X(i, 0), Y(i, 1)], [X(i + 1, 0), Y(i + 1, 1)], [X(i + 1, 0), Y(i + 1, 2)], [X(i, 0), Y(i, 2)]], 0.0723, rim, false);
    fogFlat(s, P, [[X(i, g), Y(i, 1) + g], [X(i + 1, g), Y(i + 1, 1) + g], [X(i + 1, g), Y(i + 1, 2) - g], [X(i, g), Y(i, 2) - g]], 0.0887, c);
  }
  const fine = s.mark();
  for (const j of [1, 2] as const) for (let i = 0; i < 4; i++) { const A = [X(i, 0), Y(i, j)] as const, B = [X(i + 1, 0), Y(i + 1, j)] as const, N = [0, j * 2 - 3, 0] as const; s.tri(...P(...A, 0), ...P(...B, 0), ...P(...A, 0.0723), rim, N); s.tri(...P(...B, 0), ...P(...B, 0.0723), ...P(...A, 0.0723), rim, N); }
  for (const i of [0, 4]) { const A = [X(i, 0), Y(i, 1)] as const, B = [X(i, 0), Y(i, 2)] as const, N = [2 - i, 0, 0] as const; s.tri(...P(...A, 0), ...P(...B, 0), ...P(...A, 0.0723), rim, N); s.tri(...P(...B, 0), ...P(...B, 0.0723), ...P(...A, 0.0723), rim, N); }
  fogEmblem(s, P, m + k.x * r, y0 + k.y * h, k.k * h, 0.1041, v % FOG_SIGNS, paints);
  for (const [p, q] of k.bars) {
    const n = m + (p + q) / 2 * r, l = (q - p) / 2 * r, y = y0 + k.y * h;
    fogStick(s, P, n - l, y + 0.09 * h, n + l, y + 0.09 * h, h * 0.17, 0.1041, paints[0]); fogStick(s, P, n - l * 0.62, y - 0.14 * h, n + l * 0.62, y - 0.14 * h, h * 0.09, 0.1041, paints[1]);
  }
  s.fineFrom(fine);
};
// A sign that hangs from an iron arm over the pavement, its emblem on both sides: a fish, a shield or a ship's wheel, cut from board.
const FOG_CUTS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number; out: number }[] = [
  { at: [[0.62, 0.55], [0.36, 0.2], [-0.02, 0.14], [-0.34, 0.45], [-0.34, 0.65], [-0.02, 0.96], [0.36, 0.9]], y: 0.55, k: 0.54, out: 0.64 },
  { at: [[0, 0], [0.36, 0.22], [0.47, 0.56], [0.47, 0.99], [-0.47, 0.99], [-0.47, 0.56], [-0.36, 0.22]], y: 0.47, k: 0.56, out: 0.49 },
  { at: Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4) * 0.42, 0.5 + Math.sin((i + 0.5) * Math.PI / 4) * 0.42] as const), y: 0.5, k: 0.54, out: 0.51 },
];
const fogHanger: FogHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = fogBoardOf(v), paints = fogPaints(c), edge = paints[1], n = Math.floor(v * 7 / 5) % 3, K = FOG_CUTS[n], t = n === 2 ? 0.012 : 0.035, zm = -o - 0.14 - h * (n ? K.out : 0.56);
  // (A side's own u runs to the right as one faces it; an outline's runs out from the wall, on either side.)
  const side = (k: number): FogWall => (u, y, d) => [x + k * (t + d), y, zm + k * u], cut = (k: number, q: readonly (readonly [number, number])[]) => q.map(([p, y]) => [-k * p, y0 + y * h] as const);
  for (const k of [-1, 1]) fogFlat(s, side(k), cut(k, K.at), n === 2 ? 0.011 : 0, c);
  if (n === 2) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const b = i * Math.PI / 4, p = Math.cos(b) * h * 0.51, q = Math.sin(b) * h * 0.51; fogStick(s, side(k), -p, y0 + h / 2 - q, p, y0 + h / 2 + q, h * 0.09, 0, edge); }
  const fine = s.mark(), rib = (q: readonly (readonly [number, number])[]) => { for (let i = 0; i + 1 < q.length; i++) { const [p, f] = q[i], [g, e] = q[i + 1]; const A = [y0 + f * h, zm - p * h] as const, B = [y0 + e * h, zm - g * h] as const, N = [0, (f + e) / 2 - 0.55, -(p + g) / 2] as const; s.tri(x + t, ...A, x - t, ...A, x + t, ...B, edge, N); s.tri(x - t, ...A, x - t, ...B, x + t, ...B, edge, N); } };
  if (n === 0) {
    const A = [-0.34, 0.45], B = [-0.62, 0.2], C = [-0.53, 0.55], D = [-0.62, 0.9], E = [-0.34, 0.65];
    for (const k of [-1, 1]) for (const q of [[A, B, C], [A, C, E], [E, C, D]]) fogFlat(s, side(k), cut(k, q as [number, number][]), 0, edge);
    rib([...K.at.slice(4), ...K.at.slice(0, 4)]);
  } else if (n === 1) { rib([...K.at, K.at[0]].filter((_, i) => i !== 4)); for (const k of [-1, 1]) fogStick(s, side(k), -0.47 * h, y0 + 0.88 * h, 0.47 * h, y0 + 0.88 * h, 0.13 * h, 0.009, edge); }
  for (const k of [-1, 1]) fogEmblem(s, side(k), n ? 0 : -k * 0.13 * h, y0 + K.y * h, h * K.k, 0.022, v % FOG_SIGNS, paints);
  // The arm along the board's top, and the stay over it.
  const y = y1 + 0.02, z1 = zm - h * 0.4;
  for (const k of [-1, 1]) { const Q: FogWall = (u, q, d) => [x + k * (0.043 + d), q, k * u]; fogStick(s, Q, -k * o, y, k * z1, y, 0.05, 0, FOG_I, false); fogStick(s, Q, -k * (o + 0.005), y + 0.28, k * (z1 + h * 0.3), y + 0.01, 0.04, 0.003, FOG_I, false); }
  s.fineFrom(fine);
};
// A body of six sides about (x, z): its rings from the foot up, each with its height, its radius and the colour of the band above.
function fogTurned(s: Batch, x: number, z: number, R: readonly (readonly [number, number, number])[], lit = false) {
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 6; j++) {
    const [y, r, c] = R[i], [Y, q] = R[i + 1], A = (k: number, g: number, e: number) => [x + Math.cos(k * Math.PI / 3) * g, e, z + Math.sin(k * Math.PI / 3) * g] as const, b = (j + 0.5) * Math.PI / 3, n = [Math.cos(b) * (Y - y), r - q, Math.sin(b) * (Y - y)] as const;
    if (r) s.tri(...A(j, r, y), ...A(j + 1, r, y), ...A(j, q, Y), c, n, lit);
    if (q) s.tri(...A(j + 1, r, y), ...A(j + 1, q, Y), ...A(j, q, Y), c, n, lit);
  }
  if (lit) s.aux.set(0, 0, -1);
}
// A ship's lantern by a door: a bellied glass between a brass foot and a red hood, on an iron arm.
const fogDoorLamp: FogHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a + 0.0113, z = -o - 0.23, fine = s.mark();
  s.boxFaces(39, x, y0 + 0.09, -o - 0.015, 0.14, 0.46, 0.05, FOG_I); s.boxFaces(7, x, y0 + 0.31, (z - o) / 2, 0.045, 0.045, -z - o, FOG_I);
  fogTurned(s, x, z, [[y0 - 0.17, 0.145, FOG_A], [y0 + 0.13, 0.1, FOG_A]], true);
  fogTurned(s, x, z, [[y0 - 0.05, 0.147, FOG_I], [y0 - 0.015, 0.142, FOG_I]]); fogTurned(s, x, z, [[y0 - 0.24, 0.13, FOG_G], [y0 - 0.16, 0.175, FOG_G]]); fogTurned(s, x, z, [[y0 + 0.1, 0.18, FOG_R], [y0 + 0.31, 0, FOG_R]]);
  s.fineFrom(fine);
};
const FOG_HUNG: readonly (FogHung | null)[] = [null, fogPlank, fogHanger, fogDoorLamp];   // (by a piece's kind)

// ---- paper fish, hydrangeas and what stands about -----------------------------------------------------
// A paper whale or fish with its nose at +x and its middle at the origin, l m long, lit from inside.
function fogFish(s: Batch, x: number, y: number, z: number, l: number, yaw: number, c: number) {
  const n0 = s.mark(), r = l * 0.24, R = [[0, r], [r * 0.6, 0], [0, -r], [-r * 0.6, 0]];
  fogGlow(s, () => {
    for (let i = 0; i < 4; i++) { const [ay, az] = R[i], [by, bz] = R[(i + 1) % 4], f = [0, ay + by, az + bz] as const; s.tri(0.05 * l, ay, az, 0.05 * l, by, bz, l / 2, 0, 0, i % 3 ? shade(c, 1.25) : c, [1, f[1], f[2]], true); s.tri(0.05 * l, ay, az, 0.05 * l, by, bz, -l * 0.36, 0, 0, c, f, true); }
    for (const k of [-1, 1]) s.tri(-l * 0.3, 0, 0, -l / 2, r, 0, -l / 2, -r, 0, FOG_C, [0, 0, k], true);
  });
  s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}
function fogHydrangea(s: Batch, x: number, z: number, r: number, c: number, y = CURB_H) { fogOrb(s, x, y + r * 0.35, z, r * 1.25, 0x2f7a48); s.ico(x, y + r * 0.95, z, r * 0.92, c, 0.72, x * 5 + 1); }
const fogBeds = (s: Batch, rx: number, rz: number, n: number) => { for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n + 0.2; fogHydrangea(s, Math.cos(a) * rx, Math.sin(a) * rz, 0.9, FOG_BLOOM[i % 4]); } };
const FOG_DRAWS: CityDress["draws"] = {
  // The bridge's red girders and railings along both sides of its street (the towers and the cables are a landmark).
  fogBridge(_r, _g, s) {
    for (const k of [-1, 1]) {
      for (let z = -21; z < 21; z += 7) { s.span(k * 9.45 - 0.08, -1.2, z, k * 9.45 + 0.08, 0.1, z + 6.9, FOG_R); s.box(k * 9.5, 1.75, z + 3.5, 0.2, 0.18, 7, FOG_R); }
      for (let z = -21; z <= 21; z += 3) { s.box(k * 9.5, 0.95, z, 0.2, 1.7, 0.2, FOG_R); if (z % 2) fogLight(s, k * 9.5, 2, z, 0.24); }
      for (const z of [-11.5, 11.5]) pavementObstacle(k * 10.4, z, 1.1);
    }
  },
  // Beds round the glasshouse, and the plinth that it stands on.
  fogHall(_r, _g, s) {
    s.span(-7.6, CURB_H - 0.1, -14.8, 7.6, CURB_H + 0.06, 14.8, 0xe8dcc8); pavementObstacle(0, 0, 8); for (const z of [-10, 10]) pavementObstacle(0, z, 6);
    fogBeds(s, 9.6, 16.6, 16);
  },
  fogRound(_r, _g, s) { s.cyl(0, CURB_H + 0.2, 0, 6.4, 0.4, 0xe8dcc8, 14); pavementObstacle(0, 0, 6.6); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3; fogLight(s, Math.cos(a) * 6, CURB_H + 0.7, Math.sin(a) * 6, 0.34); } },
  fogFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); FOG_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  fogShoal(r, _g, s) {
    const h = r.half as number, y = CURB_H + 8.6, n = Math.max(3, Math.floor((h * 2 - 2.4) / 2.5)), c = r.c as number;
    for (const z of [-h, h]) { pavementObstacle(0, z, 0.16); s.tubeSeg(0, CURB_H + 4.5, z, 0.09, 9, FOG_R, 5); }
    cityString(s, 0, y, -h, 0, y, h, { hang: "bulb", colors: [FOG_L], every: 2.5, sag: 0.6, wire: 0x7a2a20 });
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, z = (u - 0.5) * (h * 2 - 2); fogFish(s, (i % 2 - 0.5) * 0.5, y - 0.6 * 4 * u * (1 - u) - 0.85, z, i % 3 === 1 ? 2.4 : 1.7, Math.PI / 2 * (i % 2 ? 1 : -1) + 0.5, FOG_FISH[(i + c) % 6]); }
    overhead(-0.9, 0.4 - h, 0.9, h - 0.4, true);
  },
  fogTub(r, _g, s) { pavementObstacle(0, 0, 0.6); s.tubeSeg(0, CURB_H + 0.3, 0, 0.6, 0.6, FOG_R, 6); fogHydrangea(s, 0.1, 0, 0.62, r.c as number, CURB_H + 0.5); },
};
// A whale with its nose at +x, l m long: a lathe for its body, its belly paler, flukes and fins. `tag`
// is its glow (facade.ts).
const FOG_BODY = [[0, 0], [0.16, 0.06], [0.3, 0.2], [0.62, 0.42], [0.96, 0.66], [1, 0.8], [0.72, 0.94], [0, 1]] as const;
function fogWhale(s: Batch, l: number, c: number, belly: number, tag: number, x: number, y: number, z: number, yaw = 0, seg = 8) {
  const n0 = s.mark(), r = l * 0.17;
  fogGlow(s, () => {
    s.pod("fogWhale", FOG_BODY, -l / 2, 0, 0, l, r, r * 0.9, c, seg); s.pod("fogWhale", FOG_BODY, -l * 0.3, -r * 0.2, 0, l * 0.79, r * 0.86, r * 0.82, belly, seg);
    for (const k of [-1, 1]) {
      for (const f of [-1, 1]) { s.tri(-l * 0.43, 0.02 * l, 0, -l * 0.6, l * 0.1, k * l * 0.17, -l * 0.5, l * 0.05, 0, c, [0, f, 0], true); s.tri(l * 0.16, -r * 0.5, k * r * 0.8, -l * 0.08, -r * 1.1, k * r * 2.1, -l * 0.02, -r * 0.6, k * r * 0.8, c, [0, f, 0], true); }
    }
  }, tag);
  for (const k of [-1, 1]) s.box(l * 0.33, r * 0.22, k * r * 0.72, l * 0.035, l * 0.035, 0.1, FOG_I);
  s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}

// ---- landmarks ---------------------------------------------------------------------------------------
// The red bridge's towers and cables, about the middle of its deck with the road along z. The road, its
// pavements and their parapets are the street's own, 9.2 m to either side.
const FOG_LEG = 10.4, FOG_TZ = 11.5, FOG_TOWER = 24;
const fogCable = (z: number) => { const a = Math.abs(z); return a < FOG_TZ ? 6 + 17 * (a / FOG_TZ) ** 2 : 23 - 21.4 * (1 - ((20.6 - a) / (20.6 - FOG_TZ)) ** 1.4); };
function fogTowers(b: Batch, c: number, w: number) {
  for (const z of [-FOG_TZ, FOG_TZ]) {
    for (const x of [-FOG_LEG, FOG_LEG]) for (const [a, e, q] of [[-2, 9, 1.5], [9, 17, 1.25], [17, FOG_TOWER, 1]]) b.box(x, (a + e) / 2, z, q + w, e - a, q * 1.4 + w, c);
    for (const [y, h] of [[8.6, 1.4], [16.4, 1.3], [22.6, 1.5]]) b.box(0, y, z, FOG_LEG * 2, h + w, 0.9 + w, c);
  }
}
function fogSpan(b: Batch) {
  fogTowers(b, FOG_R, 0);
  for (const x of [-FOG_LEG, FOG_LEG]) {
    for (let i = 0; i < 18; i++) { const z0 = -20.6 + 41.2 * i / 18, z1 = -20.6 + 41.2 * (i + 1) / 18, y0 = fogCable(z0), y1 = fogCable(z1); b.boxR(x, (y0 + y1) / 2, (z0 + z1) / 2, 0.36, 0.36, Math.hypot(z1 - z0, y1 - y0) + 0.2, FOG_R, -Math.atan2(y1 - y0, z1 - z0), 0, 0); }
    for (let z = -18; z <= 18; z += 3) { const y = fogCable(z); if (Math.abs(Math.abs(z) - FOG_TZ) > 1 && y > 2.5) b.box(x, (y + 1) / 2, z, 0.16, y - 1, 0.16, FOG_R); }
    for (const z of [-FOG_TZ, FOG_TZ]) b.cone(x, FOG_TOWER + 1, z, 0.9, 2, FOG_G, 4, 0, Math.PI / 4);
  }
}
// The glasshouse: a dome on a drum, between two bowed halls that run along z.
function fogGlasshouse(b: Batch, lit: boolean) {
  const w = lit ? 0.06 : 0, A = lit ? 0x5fd8b8 : 0x8fd8d0, B = lit ? 0x9cf0cc : 0xd8f4ee;
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) b.cyl(0, 1.6, k * (8.4 + i * 2.4), 5.2 + w - i * 0.1, 2.4, i % 2 ? B : A, 12, 0, Math.PI / 2);
  b.cyl(0, 4.5, 0, 6.6 + w, 9, A, 12);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const R = [7, 6, 3.9, 1.2], y = [9, 13, 16.2, 17.8], P = (a: number, n: number) => [Math.cos(a * Math.PI / 6) * (R[n] + w), y[n], Math.sin(a * Math.PI / 6) * (R[n] + w)] as const, p = P(i, j), q = P(i + 1, j + 1), o = P(i + 0.5, 0), c = (i + j) % 2 ? B : A; b.tri(...p, ...P(i + 1, j), ...q, c, o); b.tri(...p, ...q, ...P(i, j + 1), c, o); }
  b.cyl(0, 19, 0, 1.2 + w, 2.6, B, 8);
  if (!lit) { b.cyl(0, 9, 0, 7.25, 0.5, FOG_C, 12); b.cone(0, 21.2, 0, 1.6, 2, FOG_R, 8); b.cone(0, 22.8, 0, 0.2, 1.8, FOG_G, 4); }
}

// ---- what moves ---------------------------------------------------------------------------------------
// A round of whales on poles under a striped roof.
function fogCarousel(b: Batch) {
  const P = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r];
  b.cyl(0, 0.75, 0, 5.2, 0.3, FOG_C, 12); b.cyl(0, 3, 0, 1.1, 4.6, FOG_G, 8);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, [x, z] = P(a, 5.9), [u, v] = P(a + Math.PI / 8, 5.9), c = i % 2 ? FOG_C : FOG_R; b.aux.set(0, 0, -6); b.tri(x, 5.4, z, u, 5.4, v, 0, 8.4, 0, c, [x + u, 8, z + v], true); b.aux.set(0, 0, -1); }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, [x, z] = P(a, 3.9); b.tubeSeg(x, 3.1, z, 0.08, 4.6, FOG_G, 4); fogWhale(b, 2.9, FOG_FISH[i], FOG_C, -6, x, 2.3 + (i % 2) * 0.6, z, -a - Math.PI / 2, 6); }
  b.tubeSeg(0, 5.05, 0, 5.8, 0.7, FOG_G, 16); b.cone(0, 8.8, 0, 0.3, 1.4, FOG_G, 5);
}
// The skyline: dark hills, a bank of mist all round their feet, and the bridge's big sister out of it. After
// dark the mist has the town's light on it, and windows show along the hills.
function fogSky(b: Batch, B: BackdropKit) {
  B.fog();
  B.ridge(50, 125, 0x4f6f8a, B.R + 160, 60);
  for (let i = 0; i < 54; i++) { const a = i / 54 * Math.PI * 2, [x, z] = B.at(a, B.R - 20 - (i % 3) * 25); b.ico(x, 4, z, 62 + B.rnd() * 26, B.haze(i % 2 ? 0xf4f8fb : 0xdfe8ef, 0.12), 0.42, i); B.glow.ico(x * 0.97, 2, z * 0.97, 62, i % 2 ? 0x2a3566 : 0x3a2c5c, 0.42, i); }
  for (let i = 0; i < 160; i++) { const [x, z] = B.at(i * 2.4, B.R - 5); B.glow.box(x, 34 + (i * 17 % 46), z, 2.6, 2.6, 2.6, 0xffc870); }
  const n = 44, w = 0.75, red = B.haze(FOG_R, 0.12);
  for (const a0 of [-1.5, 1.7]) {
    for (let i = 0; i < n; i++) { const u = i / n - 0.5, a = a0 + u * w, e = Math.PI / 2 - a, [x, z] = B.at(a, B.R - 10), v = u / 0.22, y = Math.abs(v) < 1 ? 62 + 84 * v * v : 146 - 92 * (Math.abs(v) - 1) / 1.27, l = B.R * w / n * 1.12; B.glow.box(x, y + 4, z, 3.4, 3.4, 4, 0xffd890, -a); b.box(x, 48, z, l, 6, 8, red, e); b.box(x, y, z, l, 4, 3, red, e); if (i % 2) b.box(x, (48 + y) / 2, z, 1.4, y - 48, 1.4, red, -a); }
    for (const k of [-1, 1]) { const a = a0 + k * 0.22 * w, [x, z] = B.at(a, B.R - 12); B.glow.box(x, 156, z, 9, 7, 9, 0xff3a24, -a); B.glow.box(x, 80, z, 8.4, 130, 22, 0x8a2416, -a); for (const q of [-8, 8]) b.box(x - Math.sin(a) * q, 76, z + Math.cos(a) * q, 7, 152, 7, red, -a); for (const y of [86, 116, 146]) b.box(x, y, z, 6, 6, 18, red, -a); }
  }
}

export const FOG_DRESS: CityDress = {
  draws: FOG_DRAWS,
  trim: {
    lotBuilding: fogLot, rowHouse: (r, _g, s, rnd, t) => fogRow(s, r, t, rnd),
    house: (r, _g, s, rnd, t) => fogHouse(s, t, r.wall as number, rnd), closeHouse: (r, _g, s, rnd, t) => fogHouse(s, t, r.wall as number, rnd),
    court: (r, _g, s, rnd, t) => fogCourt(s, r, t, rnd), shop: (r, _g, s, rnd, t) => { if (t.front >= 0) fogShop(s, t, t.front, r.wall as number, rnd); },
    warehouse: (_r, _g, s, rnd, t) => fogWorks(s, t, rnd),
    dock: fogDock,
  },
  lamp: fogLamp,
  backdrop: fogSky,
  markReach: 650,
  marks: (): CityMark[] => [
    { name: "red bridge", at: FOG_AT.bridge, draw: fogSpan, lights(b) {
      fogTowers(b, 0xb83424, 0.08);
      for (const x of [-FOG_LEG, FOG_LEG]) { for (let z = -19.5; z <= 19.5; z += 1.5) b.box(x, fogCable(z) + 0.4, z, 0.34, 0.34, 0.34, 0xffe0a0); for (const z of [-FOG_TZ, FOG_TZ]) b.box(x, FOG_TOWER + 0.6, z, 1.3, 0.9, 1.3, 0xff3a2a); }
    } },
    { name: "glasshouse", at: FOG_AT.hall, draw: (b) => fogGlasshouse(b, false), lights: (b) => fogGlasshouse(b, true) },
  ],
  movers: () => [{ reach: 200, draw: fogCarousel, pose(t, _i, p) { p.x = FOG_AT.round[0]; p.z = FOG_AT.round[1]; p.yaw = t * 0.45; p.y = 0.2; } }],
};
// An apartment court: two bays from the first floor up, each under a gable.
function fogCourt(s: Batch, r: Recipe, t: Trim, rnd: FogRnd) {
  const wall = r.wall as number, top = t.top, h = (top - 0.4 - CURB_H) / (r.floors as number);
  fogSide(s, t, t.front, (L) => {
    const n = fogDoor(L).n, cw = L / n;
    for (const i of [0, n - 1]) { const x = cw * (i + 0.5); fogBay(s, x, 2.9, 0.85, CURB_H + h + 0.1, top - 0.1, h, wall, rnd); fogGable(s, x - 1.65, x + 1.65, top - 0.1, 2.7, 0.85, 2.2, FOG_HATS[i % 4], wall, false); }
    s.span(0, top - 0.3, -0.3, L, top + 0.9, -0.02, FOG_C);
  });
}

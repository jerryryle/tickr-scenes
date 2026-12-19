// Fogcrest's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// fogcrest-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "fog",
// "FOG" or "Fog", since the build joins all modules in one scope.
import type { BackdropKit, CityDress } from "../citydress.ts";
import { MoverPath, type CityMark, type MoverPose } from "../citymovers.ts";
import { CITY_TRIM, type Recipe, type Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { FACADE, panelTile } from "../facadetiles.ts";
import { DOCK_DEPTH, DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays, type DockLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import { GARAGE_H } from "../route.ts";
import { FOG_AT, FOG_FULL } from "./fogcrest-look.ts";
import { shade } from "../colour.ts";
import { cityString } from "../citystrings.ts";
import { hash2 } from "../rng.ts";

type FogRnd = () => number;
const FOG_R = 0xd8402a, FOG_C = 0xfaf0d8, FOG_G = 0xf2b52c, FOG_L = 0xffe9b8, FOG_I = 0x2b2f45, FOG_A = 0xffc56a;
const FOG_GLASS = [0x1fb8b0, 0xffc23a, 0xe8405a, 0x8a6af0, 0x3fa0f0];   // stained glass, which shines in its own colours after dark
const FOG_FISH = [0xff6a4a, 0xffc23a, 0x2fc0b4, 0xa884ff, 0xff86b0, 0x58b0ff];
const FOG_BLOOM = [0x5a7cf0, 0xa06ae8, 0xf07ab0, 0x58b8e8];
const fogPanel = (f: number) => panelTile("coastal-fogcrest", "lit", f);

// What `fn` draws shines after dark: in its own colour (facade.ts, aux.z -6), or as a warm lamp (-2).
function fogGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }

// What `fn` draws is too small to see from a far chunk (geom.ts fineFrom).
function fogFine(s: Batch, fn: () => void) { const n0 = s.mark(); fn(); s.fineFrom(n0); }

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
function fogFront(s: Batch, t: Trim, f: number, fn: (L: number) => void) {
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
  fogFine(s, () => fogFan(s, [P(0, 0.36), P(n / 4, 0.36), P(n / 2, 0.36), P(n * 3 / 4, 0.36), P(n, 0.36)], z - 0.03, FOG_C, true));
}
// A thin parapet's front at z0 and its back at z1: its ends and its foot are out of sight.
function fogSlab(s: Batch, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, c: number) {
  fogRect(s, x0, y0, x1, y1, z0, c);
  s.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, -1);
}
// The two boards up a gable's slopes, its foot w wide about m.
function fogRake(s: Batch, m: number, w: number, y: number, h: number, z: number) { for (const k of [-1, 1]) fogFan(s, [[m + k * (w / 2 + 0.12), y - 0.1], [m, y + h + 0.16], [m, y + h - 0.16], [m + k * (w / 2 - 0.16), y - 0.1]], z, FOG_C); }
// A steep gable over x0 to x1, its foot at y: boards in cream, a sun in its face and a spike. It stands
// `out` in front of the wall and runs back `deep` into the roof.
function fogGable(s: Batch, x0: number, x1: number, y: number, h: number, out: number, deep: number, roof: number, face: number) {
  const m = (x0 + x1) / 2, w = x1 - x0;
  s.prism(m, y + h / 2, (deep - out) / 2, deep + out, h, w, roof, Math.PI / 2);
  fogFan(s, [[x0 + 0.1, y], [x1 - 0.1, y], [m, y + h - 0.1]], -out - 0.02, face);
  fogSun(s, m, y + 0.12, Math.min(w * 0.3, h * 0.5), -out - 0.05, 5, FOG_G, shade(face, 0.6));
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
// With part of its chunk's allowance gone each piece takes less, so that every one has some.
const fogLean = () => CITY_TRIM.used > 900;
const FOG_HATS = [0x2a5a5c, 0x7a3040, 0x3c4660, 0x5a3a66];
// Where facadeBox paints a house's front door along its front, and how many windows wide the front is.
function fogDoor(L: number) { const n = Math.max(1, Math.round(L / 3.4)), c = Math.floor(n / 2); return { n, x: L - L * (c + 0.5) / n, col: n - 1 - c }; }
// A hood over a door, with a lantern beside it.
function fogHood(s: Batch, x: number) {
  const n0 = s.mark();
  fogLight(s, x + 1.28, CURB_H + 1.95, -0.2, 0.2);
  const y = CURB_H + 2.75; s.prism(x, y + 0.35, -0.4, 1.0, 0.7, 2.1, FOG_R, Math.PI / 2); fogFan(s, [[x - 0.9, y + 0.02], [x + 0.9, y + 0.02], [x, y + 0.6]], -0.92, FOG_G, true); s.fineFrom(n0);
}
// A window of the ground floor: stained glass over clear, shutters in a colour, and a box of hydrangeas.
function fogSill(s: Batch, x: number, w: number, z: number, i: number, lit: boolean, shut = true) {
  const y = CURB_H + 0.95, c = FOG_GLASS[i % 5], q = FOG_BLOOM[i % 4];
  fogRect(s, x - w - 0.1, y - 0.1, x + w + 0.1, y + 1.65, z, FOG_C); fogRect(s, x - w, y, x + w, y + 0.95, z - 0.02, lit ? FOG_A : 0x3c5068, lit);
  const n0 = s.mark();
  for (let k = 0; k < 3; k++) fogRect(s, x - w + k * w * 2 / 3 + 0.02, y + 1.02, x - w + (k + 1) * w * 2 / 3 - 0.02, y + 1.55, z - 0.02, FOG_GLASS[(i + k) % 5], true);
  if (shut) for (const k of [-1, 1]) fogRect(s, x + k * (w + 0.32) - 0.2, y - 0.05, x + k * (w + 0.32) + 0.2, y + 1.6, z - 0.01, c);
  fogRect(s, x - w - 0.15, y - 0.47, x + w + 0.15, y - 0.17, z - 0.33, FOG_R);
  for (let k = 0; k < 3; k++) { const m = x + (k - 1) * w * 0.7; fogFan(s, [[m - 0.36, y - 0.16], [m + 0.36, y - 0.16], [m + 0.2, y + 0.16], [m - 0.2, y + 0.16]], z - 0.35 - k * 0.02, k % 2 ? shade(q, 1.25) : q); }
  s.fineFrom(n0);
}
// A house: a bay of stained glass up its front under a gable with a sun in it, and a hood over its door.
function fogHouse(s: Batch, t: Trim, wall: number, rnd: FogRnd) {
  const top = t.top, hat = FOG_HATS[Math.floor(rnd() * 4)], lean = fogLean();
  fogFront(s, t, t.front, (L) => {
    const D = fogDoor(L), cw = L / D.n, out = t.front === 2 && t.z0 < 1.3 ? 0.55 : 0.95, H = Math.round((top - CURB_H) / 3.1);
    fogRect(s, 0, top - 0.42, L, top, -0.03, FOG_C);
    if (D.n > 1) {
      const i = D.col > (D.n - 1) / 2 ? 0 : D.n - 1, x = cw * (i + 0.5), w = Math.min(3.1, cw - 0.25);
      fogBay(s, x, w, out, CURB_H + 0.3, top - 0.1, (top - 0.4 - CURB_H) / H, wall, rnd);
      fogGable(s, x - w / 2 - 0.2, x + w / 2 + 0.2, top - 0.1, w * 0.85, out, 2.4, hat, wall);
    } else fogGable(s, 0.3, L - 0.3, top - 0.1, L * 0.5, 0.2, 2, hat, wall);
    if (D.n > 2) for (let i = 0; i < D.n; i++) if (i !== D.col) fogSill(s, cw * (i + 0.5), Math.min(0.62, cw / 2 - 0.6), -0.05, i + Math.floor(top * 7), rnd() < 0.7, cw > 2.6);
    if (!lean) fogHood(s, D.x);
  });
}
// A row house has a bay and a gable to the street already (districts.ts): it gains a sun, boards and a spike.
function fogRow(s: Batch, r: Recipe, t: Trim, rnd: FogRnd) {
  const wall = r.wall as number, top = t.top;
  fogFront(s, t, t.front, (L) => {
    const h = L * 0.54, z = -0.26;
    fogFan(s, [[0, top], [L, top], [L / 2, top + h]], z, shade(wall, 1.1));
    fogSun(s, L / 2, top + 0.45, L * 0.25, z - 0.03, fogLean() ? 5 : 7, FOG_G, shade(wall, 0.55));
    fogRect(s, 0, top - 0.05, L, top + 0.3, z - 0.02, FOG_C);
    fogRake(s, L / 2, L, top, h, z - 0.1);
    if (fogLean()) return;
    fogHood(s, fogDoor(L).x);
    // (With two columns of windows its bay is the one that is not the door's, 0.7 m proud.)
    const D = fogDoor(L), cw = L / D.n;
    if (D.n === 2) fogSill(s, cw * (1.5 - D.col), Math.min(1, cw / 2 - 0.45), -0.73, Math.floor(rnd() * 20), rnd() < 0.7, false);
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
// A shop: a false front stepped up over the roof with a sun in it, a painted name board, and over its
// windows a row of stained glass, at the height that a truck at the kerb looks at.
function fogShop(s: Batch, t: Trim, f: number, wall: number, rnd: FogRnd, ground = 4.2) {
  const top = t.top, lean = fogLean(), k = Math.floor(rnd() * 4), c = [0x1f6f70, 0x9c2438, FOG_I, 0x5a3a86][Math.floor(rnd() * 4)];
  fogFront(s, t, f, (L) => {
    if (L < 4) return;
    const m = L / 2, w = Math.min(L * 0.3, 3.2);
    fogSlab(s, 0.02, top, L - 0.02, top + 1.1, -0.2, 0.06, wall); fogSlab(s, 0, top + 1.1, L, top + 1.3, -0.3, 0.14, FOG_C); s.quad([0, top + 1.3, 0.14], [L, top + 1.3, 0.14], [L, top + 1.3, -0.3], [0, top + 1.3, -0.3], FOG_C, -1);
    fogSlab(s, m - w, top + 1.28, m + w, top + 1.92, -0.2, 0.06, wall); s.prism(m, top + 1.9 + w * 0.3, -0.07, w * 2 + 0.3, w * 0.6, 0.3, FOG_C);
    fogSun(s, m, top + 0.16, w * 0.94, -0.33, lean ? 5 : 7, FOG_G, c);
    // The name board over the stained glass.
    const b = Math.min(L - 0.6, 6.4) / 2, y = CURB_H + ground - 0.02, n = Math.max(4, Math.round(L / (lean ? 1.9 : 1.4)));
    fogRect(s, 0.03, y - 0.06, L - 0.03, y + 0.86, -0.2, c);
    s.wall(m + b, -0.27, m - b, -0.27, y, y + 0.8, 0xffffff, fogPanel(3), 0, 1, (k * 11 + 0.6) / 76, 9.8 / 76);
    fogRect(s, 0.05, y - 1.02, L - 0.05, y - 0.06, -0.13, FOG_C);
    for (let i = 0; i < n; i++) { const a = 0.14 + (L - 0.28) * i / n, e = a + (L - 0.28) / n - 0.1; fogRect(s, a, y - 0.94, e, y - 0.14, -0.16, FOG_GLASS[(i * 2 + k) % 5], true); }
    // Between the windows red columns, and in each window a sun or a fish in stained glass.
    const q = Math.max(1, Math.round(L / 3.4)), door = Math.round(q / 2), art = Math.floor(rnd() * 6);
    for (let i = 0; i < q; i++) {
      const a = L * i / q, x = a + L / q / 2, g = FOG_GLASS[(i + k) % 5];
      if (i !== q - door || q === 1) fogRect(s, Math.max(0.05, a - 0.16), CURB_H + 0.05, a + 0.16, y - 1.02, -0.12, FOG_R);
      fogFine(s, () => fogGlassArt(s, x, CURB_H + 1.7, (i * 5 + art) % 6, g));
    }
    if (!lean) fogFine(s, () => { for (const x of [0.5, L - 0.5]) fogLight(s, x, y - 0.18, -0.45, 0.34); });
  });
}
// The long picture of the serpent, four times as wide as it is high, about x = m.
function fogFrieze(s: Batch, m: number, w: number, y: number, z: number) {
  const h = w / 4; fogRect(s, m - w / 2 - 0.12, y - 0.12, m + w / 2 + 0.12, y + h + 0.12, z, FOG_C);
  s.wall(m + w / 2, z - 0.03, m - w / 2, z - 0.03, y, y + h, 0xffffff, fogPanel(3), 0, 1, 44.6 / 76, 30.8 / 76);
}
// A wall of paint: a picture or two w m wide between lo and hi, in a cream frame.
function fogMural(s: Batch, x0: number, x1: number, lo: number, hi: number, z: number, k: number) {
  const h = hi - lo, n = Math.max(1, Math.min(4, Math.round((x1 - x0) / (h * 1.9)))), w = Math.min((x1 - x0) / n - 0.3, h * 2);
  if (h < 1.2 || w < 2) return;
  for (let i = 0; i < n; i++) {
    const m = x0 + (x1 - x0) * (i + 0.5) / n, a = m - w / 2, b = m + w / 2, f = (k + i) % 3;
    fogRect(s, a - 0.12, lo - 0.12, b + 0.12, hi + 0.12, z, FOG_C);
    fogPic(s, a, b, lo, hi, z - 0.03, f);
  }
}
// A long blank hall: a cream cornice, a line of suns along the roof's edge, and paintings on its walls.
function fogHallSide(s: Batch, t: Trim, f: number, rnd: FogRnd, lo: number, suns = true, door = false) {
  const k = Math.floor(rnd() * 3), top = t.top;
  fogFront(s, t, f, (L) => {
    if (L < 5) return;
    fogRect(s, 0.04, top - 0.5, L - 0.04, top - 0.1, -0.085, FOG_C);
    if (suns) for (let i = 0, n = Math.max(1, Math.min(5, Math.round(L / 8))); i < n; i++) fogSunBack(s, L * (i + 0.5) / n, top + 0.02, Math.min(2.6, L / n * 0.4));
    const n = Math.max(1, Math.round(L / 3.4)), d = L * Math.round(n / 2) / n, hi = Math.min(top - 0.8, lo + 3.4);
    if (!door) fogMural(s, 0.6, L - 0.6, lo, hi, -0.05, k); else if (n > 1) { fogMural(s, 0.4, d - 1.2, lo, hi, -0.05, k); fogMural(s, d + 1.2, L - 0.4, lo, hi, -0.05, k + 1); }
  });
}
// A sun that stands up over a roof's edge, with a back.
function fogSunBack(s: Batch, x: number, y: number, r: number) {
  fogSun(s, x, y, r, -0.12, 7, FOG_G, FOG_R);
  for (let i = 0; i < 4; i++) { const a = Math.PI * i / 4, b = Math.PI * (i + 1) / 4; s.tri(x, y, 0.02, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.02, x + Math.cos(b) * r, y + Math.sin(b) * r, 0.02, 0x9c2438, [0, 0, 1]); }
}
function fogDock(r: Recipe, _g: Batch, s: Batch, rnd: FogRnd, t: Trim) {
  const L = r.L as DockLayout, P = DOCK_PLATFORM, H = P + dockDoorH(L), w = dockDoorW(L), f = t.front, S = dockSign(L, DC.fac as any);
  for (const q of [1, 2, 3]) fogHallSide(s, t, (f + q) % 4, rnd, CURB_H + 1.0, q !== 2);
  // Over every door a fan of stained glass, and between the doors cream pilasters with a globe on each.
  fogFront(s, t, f, (W) => {
    const at = (a: number) => (f === 2 || f === 1 ? a - L.a0 : W - (a - L.a0)), bw = L.bays.length > 1 ? L.bays[1] - L.bays[0] : 4;
    fogRect(s, 0.04, t.top - 0.5, W - 0.04, t.top - 0.1, -0.085, FOG_C);
    // A painting on every door that no truck uses, so that both beside the truck's own have one. (docksite.ts
    // leaves some of the others part open, by this same hash.)
    const used = dockUsedBays(L), v = Math.floor(L.look * 97), h = Math.min(H - P - 0.3, w * 2 / 1.68 - 0.1), q = h * 0.84, y = (H + P - h) / 2;
    L.bays.forEach((b, i) => {
      const x = at(b), by = Math.min(...used.map((u) => Math.abs(u - i)));
      if (by && (by < 2 || hash2(Math.floor(L.look * 1e6), i, 0x77, 0) >= 0.18)) fogPic(s, x - q, x + q, y, y + h, -0.125, (v + i) % 3);
      if (x < 1 || x > W - 1) return;
      fogSun(s, x, H + 0.98, Math.min(w, 1.5), -0.14, 7, FOG_GLASS[i % 5], FOG_G, 0.72);
      if (i) { const p = (x + at(L.bays[i - 1])) / 2; fogRect(s, p - 0.17, P + 0.02, p + 0.17, H + 0.9, -0.12, FOG_C); if (i % 2) fogLight(s, p, H + 0.6, -0.4, 0.32); }
    });
    if (L.deep) { const x = at(S.a); for (const [a, b] of [[0.5, x - 5.4], [x + 5.4, W - 0.5]]) if (b - a > 3) fogMural(s, a, b, H + 2.35, t.top - 0.7, -0.1, v % 3); }
    // (The platform's face, where the trucks back up.)
    fogFine(s, () => { for (let i = 0, n = Math.round(W / 2); i < n; i++) if (Math.abs(((i + 0.5) * W / n + L.a0 - L.bays[0]) % bw) > 0.1) fogRect(s, i * W / n + 0.06, 0.12, (i + 1) * W / n - 0.06, 0.55, -DOCK_DEPTH - 0.02, i % 2 ? FOG_R : FOG_C); });
    for (let i = 0, n = Math.max(1, Math.round(W / 11)); i < n; i++) fogSunBack(s, W * (i + 0.5) / n, t.top + 0.02, 2.2);
  });
}
// A tower: a shop's front round its foot, and a mansard with lit dormers.
function fogTower(s: Batch, t: Trim, rnd: FogRnd) {
  const c = FOG_HATS[Math.floor(rnd() * 4)], y = t.top, h = 3.4, i = 1.7;
  fogShop(s, { ...t, top: CURB_H + 5 + 0.6 }, t.front, 0x7a3040, rnd, 4.3);
  for (let f = 0; f < 4; f++) fogFront(s, t, f, (L) => {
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
  else if (use !== "shop" && use !== "tower") for (const f of [2, 1, 3]) fogHallSide(s, t, f, rnd, CURB_H + 1.1, f === 2, f === 2);
  else if (!FOG_FULL.includes(r.at![0])) use === "shop" ? fogShop(s, t, t.front, wall, rnd) : fogTower(s, t, rnd);
}

// ---- the streetlight ---------------------------------------------------------------------------------
// A post in the bridge's red with a curled arm, a globe over the road and two at its neck.
function fogLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const l = Math.hypot(hx - x, hz - z) || 1, u = (hx - x) / l * 0.9, v = (hz - z) / l * 0.9;
  s.tubeSeg(x, 4.1, z, 0.1, 7.9, FOG_R, 4); s.tubeSeg(x, CURB_H + 0.55, z, 0.24, 1.1, FOG_R, 4);
  fogBar(s, x, 7.8, z, hx, hz); fogBar(s, x - v, 5.15, z + u, x + v, z - u);
  fogLight(s, hx, 7.42, hz, 0.5); for (const k of [-1, 1]) fogLight(s, x - v * k, 5.55, z + u * k, 0.36);
}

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
  fogMast(r, _g, s) { const R = r.r as number; pavementObstacle(0, 0, R); fogBeds(s, R + 0.6, R + 0.6, 9); },

  // On a garage's roof (a recipe, since a garage's chunk is often too full for trim) the stair tower has a picture on each side of its door and a sun over it.
  fogGarage(r, _g, s) {
    const side = r.side as number, top = GARAGE_H + 3.62, t: Trim = { ...frontRect(side, 29.5, 35.5, 40.2, 41.97), top, high: top, front: FACE_OF[side] };
    fogFront(s, t, t.front, (L) => {
      for (const k of [-1, 1]) { const m = L / 2 + k * 1.82, y = GARAGE_H + 1; fogRect(s, m - 1.12, y - 0.1, m + 1.12, y + 1.4, -0.04, FOG_C); fogPic(s, m - 1.02, m + 1.02, y, y + 1.3, -0.07, k + 1); }
      fogSunBack(s, L / 2, top, 2.4);
    });
  },
  fogSide(r, _g, s, rnd) {
    const h = r.w as number / 2, top = r.top as number, t: Trim = { x0: -h, x1: h, z0: 0, z1: 1, top, high: top, front: 2 };
    if (r.use === "shop") { fogShop(s, t, 2, 0x7a3040, rnd); return; }
    // (A house's side has a picture at the height of a truck, and the sun in its gable.)
    fogFront(s, t, 2, (L) => { const k = Math.floor(rnd() * 5); if (k > 2 && L > 6.4) fogFrieze(s, L / 2, Math.min(L - 0.8, 10), CURB_H + 1, -0.05); else fogMural(s, 0.5, L - 0.5, CURB_H + 1, Math.min(top - 0.6, CURB_H + 3.6), -0.05, k % 3); if (r.part) return; fogRect(s, 0, top - 0.3, L, top, -0.04, FOG_C); fogSun(s, L / 2, top + 0.2, L * 0.23, -0.1, 7, FOG_G, 0x9c2438); });
  },
  fogShoal(r, _g, s) {
    const h = r.half as number, y = CURB_H + 8.6, n = Math.max(3, Math.floor((h * 2 - 2.4) / 2.5)), c = r.c as number;
    for (const z of [-h, h]) { pavementObstacle(0, z, 0.16); s.tubeSeg(0, CURB_H + 4.5, z, 0.09, 9, FOG_R, 5); }
    cityString(s, 0, y, -h, 0, y, h, { hang: "bulb", colors: [FOG_L], every: 2.5, sag: 0.6, wire: 0x7a2a20 });
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, z = (u - 0.5) * (h * 2 - 2); fogFish(s, (i % 2 - 0.5) * 0.5, y - 0.6 * 4 * u * (1 - u) - 0.85, z, i % 3 === 1 ? 2.4 : 1.7, Math.PI / 2 * (i % 2 ? 1 : -1) + 0.5, FOG_FISH[(i + c) % 6]); }
    overhead(-0.9, 0.4 - h, 0.9, h - 0.4, true);
  },
  fogPortal(r, _g, s) {
    const h = r.half as number, y = CURB_H;
    for (const z of [-h, h]) { pavementObstacle(0, z, 0.3); s.box(0, y + 5.2, z, 0.44, 10.4, 0.44, FOG_R); fogLight(s, 0, y + 10.7, z, 0.4); }
    for (const [a, d] of [[6.7, 0.6], [9.4, 0.5]]) s.box(0, y + a, 0, 0.36, d, h * 2, FOG_R);
    for (const k of [-1, 1]) for (const q of [-1, 1]) s.boxR(0, y + 8.05, k * h / 2, 0.14, 0.18, Math.hypot(h, 2.1), FOG_R, q * Math.atan2(2.1, h), 0, 0);
    for (const k of [-1, 1]) { const m = s.mark(); fogSun(s, 0, y + 9.7, 1.7, -0.2, 9, FOG_G, FOG_R); s.transformFrom(m, { ox: 0, oz: 0, rot: k * Math.PI / 2 }); }
    overhead(-0.4, 0.4 - h, 0.4, h - 0.4, true);
  },
  fogTub(r, _g, s) {
    pavementObstacle(0, 0, 0.6);
    const n0 = s.mark(); s.tubeSeg(0, CURB_H + 0.3, 0, 0.6, 0.6, FOG_R, 6); fogHydrangea(s, 0.1, 0, 0.62, r.c as number, CURB_H + 0.5);
    s.tubeSeg(0, CURB_H + 1.4, 0.2, 0.06, 2.2, FOG_R, 3); fogLight(s, 0, CURB_H + 2.65, 0.2, 0.32); s.fineFrom(n0);
  },
  // A picture set in the pavement, its foot to the road.
  fogWalk(r, _g, s) { const w = 1.9, h = 1.13, y = CURB_H + 0.05, n0 = s.mark(); s.span(-w - 0.1, CURB_H - 0.1, -h - 0.1, w + 0.1, y - 0.012, h + 0.1, FOG_G); s.quad([w, y, -h], [-w, y, -h], [-w, y, h], [w, y, h], 0xffffff, fogPanel(r.f as number)); s.fineFrom(n0); },
  fogGarden(r, _g, s, rnd) {
    const n = r.n as number, c = r.c as number, m = Math.max(1, Math.round(n / 1.9)), n0 = s.mark();
    for (const y of [0.3, 0.8]) s.box(0, CURB_H + y, -0.6, n, 0.08, 0.08, FOG_R); for (let i = 0; i <= m; i += 2) s.box((i / m - 0.5) * (n - 0.1), CURB_H + 0.5, -0.6, 0.12, 1.0, 0.12, FOG_R);
    for (let i = 0; i < m; i++) fogHydrangea(s, ((i + 0.5) / m - 0.5) * n, 0.1 + rnd() * 0.15, 0.6 + rnd() * 0.22, FOG_BLOOM[(c + (i % 2)) % 4]);
    for (const k of [-1, 1]) fogLight(s, k * (n / 2 - 0.05), CURB_H + 1.2, -0.6, 0.25);
    s.fineFrom(n0);
  },
  fogTopiary(r, _g, s) {
    const y = CURB_H; s.cyl(0, y + 0.2, 0, 2.9, 0.4, FOG_R, 8); fogFine(s, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; fogOrb(s, Math.cos(a) * 2.3, y + 0.5, Math.sin(a) * 2.3, 0.6, FOG_BLOOM[((r.c as number) + i % 2) % 4]); } });
    fogWhale(s, 5.4, 0x2f8a4c, 0x7ac070, -6, 0, y + 2.4, 0, 0, 6);
  },
  fogRoof(r, _g, s) {
    const y = r.y as number, k = r.what as number;
    if (k === 0) { // a gold whale on a red frame, its two faces the same
      for (const x of [-1.4, 1.4]) s.box(x, y + 0.8, 0, 0.16, 1.6, 0.16, FOG_R); s.box(0, y + 1.5, 0, 3.6, 0.16, 0.3, FOG_R); fogWhale(s, 4.8, FOG_G, FOG_C, -6, 0, y + 2.7, 0, 0, 6);
    } else if (k === 1) { // a cupola of stained glass
      s.box(0, y + 0.4, 0, 2.5, 0.8, 2.5, FOG_C); fogGlow(s, () => { for (let i = 0; i < 4; i++) s.box([0.55, -0.55, -0.55, 0.55][i], y + 1.7, [0.55, 0.55, -0.55, -0.55][i], 1.08, 1.8, 1.08, FOG_GLASS[i]); });
      s.cone(0, y + 3.7, 0, 1.95, 2.2, FOG_HATS[0], 8); s.cone(0, y + 5.2, 0, 0.15, 1.1, FOG_G, 4);
    } else fogOctopus(s, y, k === 2 ? 0xe8506a : 0x8a5ae0);
  },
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
function fogOctopus(s: Batch, y: number, c: number) {
  fogGlow(s, () => {
    s.ico(0, y + 1.9, 0, 1.45, c, 1.15); s.cyl(0, y + 0.7, 0, 1.2, 1.2, c, 7);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.2, u = Math.cos(a), v = Math.sin(a); s.boxR(u * 1.6, y + 0.45, v * 1.6, 1.5, 0.42, 0.46, c, 0, -a, -0.3); s.boxR(u * 2.45, y + 0.75, v * 2.45, 1.0, 0.3, 0.34, shade(c, 1.2), 0, -a, 0.9); fogOrb(s, u * 2.6, y + 1.2, v * 2.6, 0.3, FOG_G); }
  });
  for (const f of [0, Math.PI]) for (const k of [-1, 1]) { const x = k * 0.55, z = Math.cos(f) * 1.28; s.ico(x, y + 2.2, z, 0.34, 0xffffff); s.box(x, y + 2.2, z + Math.cos(f) * 0.3, 0.2, 0.3, 0.12, FOG_I); }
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
// The river's serpent, which swims in a ring about the origin with its head up and its humps out of the water.
function fogSerpent(b: Batch) {
  const R = 11, at = (a: number) => [Math.cos(a) * R, Math.sin(a) * R];
  fogGlow(b, () => {
    for (let i = 0; i < 40; i++) {
      const a = 0.45 + i * 0.11, [x, z] = at(a), r = 1.35 - i * 0.02, y = Math.abs(Math.sin(i * 0.4)) * 2.6 - 0.9;
      b.ico(x, y, z, r, i % 2 ? 0x1fb08a : 0x2fc4b0, 1, i); if (i % 2) b.cone(x, y + r, z, 0.45, 1, FOG_G, 4);
    }
    // (Its neck and head, which look the way it swims.)
    const [x, z] = at(0.25); b.tubeSeg(x, 1.6, z, 0.75, 5.2, 0x2fc4b0, 7); b.ico(x + 0.35, 4.6, z - 1.0, 1.35, 0x2fc4b0, 0.85); b.box(x + 0.5, 4.2, z - 2.5, 1.3, 0.8, 1.8, 0x1fb08a);
    for (const k of [-1, 1]) b.ico(x + 0.4 + k * 0.9, 5.2, z - 1.6, 0.36, 0xfff6d0);
  });
}
// The whales' way over the town, above its straight avenues, and over the bridge with room to spare.
export const fogWay = new MoverPath([[-51, -531], [-51, 609], [69, 609], [69, -531]], true);
function fogSwim(t: number, i: number, p: MoverPose) {
  const s = t * 5 + i * fogWay.length / 7, a = { ...p }, b = { ...p };
  fogWay.at(s - 9, a); fogWay.at(s + 9, b);
  p.x = (a.x + b.x) / 2; p.z = (a.z + b.z) / 2; p.yaw = Math.atan2(a.z - b.z, b.x - a.x);
  p.y = 20.5 + Math.sin(t * 0.5 + i * 2) * 1.1 + (p.x < 0 ? 13 * Math.exp(-(((p.z - 339) / 34) ** 2)) : 0); p.pitch = Math.cos(t * 0.5 + i * 2) * 0.1;
}
// (What shines adds its light once for each face that is seen through, so one face stands in for a box in twice its light.)
const fogTwice = (c: number) => shade(c, 1.37);
function fogPane(b: Batch, x: number, y: number, z: number, w: number, h: number, c: number) {
  const L = Math.hypot(x, z), u = -z / L * w / 2, v = x / L * w / 2;
  b.quad([x - u, y - h / 2, z - v], [x + u, y - h / 2, z + v], [x + u, y + h / 2, z + v], [x - u, y + h / 2, z - v], fogTwice(c), -1);
}
// The skyline: dark hills, a bank of mist all round their feet, and the bridge's big sister out of it. After
// dark the mist has the town's light on it, and windows show along the hills.
function fogSky(b: Batch, B: BackdropKit) {
  const n0 = b.mark(); B.fog();
  B.ridge(50, 125, 0x4f6f8a, B.R + 160, 60);
  for (let i = 0; i < 54; i++) { const a = i / 54 * Math.PI * 2, [x, z] = B.at(a, B.R - 20 - (i % 3) * 25); b.ico(x, 4, z, 62 + B.rnd() * 26, B.haze(i % 2 ? 0xf4f8fb : 0xdfe8ef, 0.12), 0.42, i); B.glow.ico(x * 0.97, 2, z * 0.97, 62, fogTwice(i % 2 ? 0x2a3566 : 0x3a2c5c), 0.42, i); }
  for (let i = 0; i < 160; i++) { const [x, z] = B.at(i * 2.4, B.R - 5); fogPane(B.glow, x, 34 + (i * 17 % 46), z, 2.6, 2.6, 0xffc870); }
  const n = 44, w = 0.75, red = B.haze(FOG_R, 0.12);
  for (const a0 of [-1.5, 1.7]) {
    for (let i = 0; i < n; i++) { const u = i / n - 0.5, a = a0 + u * w, e = Math.PI / 2 - a, [x, z] = B.at(a, B.R - 10), v = u / 0.22, y = Math.abs(v) < 1 ? 62 + 84 * v * v : 146 - 92 * (Math.abs(v) - 1) / 1.27, l = B.R * w / n * 1.12; fogPane(B.glow, x, y + 4, z, 3.7, 3.4, 0xffd890); b.box(x, 48, z, l, 6, 8, red, e); b.box(x, y, z, l, 4, 3, red, e); if (i % 2) b.box(x, (48 + y) / 2, z, 1.4, y - 48, 1.4, red, -a); }
    for (const k of [-1, 1]) { const a = a0 + k * 0.22 * w, [x, z] = B.at(a, B.R - 12); fogPane(B.glow, x, 156, z, 9, 7, 0xff3a24); fogPane(B.glow, x, 80, z, 22, 130, 0x8a2416); for (const q of [-8, 8]) b.box(x - Math.sin(a) * q, 76, z + Math.cos(a) * q, 7, 152, 7, red, -a); for (const y of [86, 116, 146]) b.box(x, y, z, 6, 6, 18, red, -a); }
  }
  b.dropAway(n0); B.glow.dropAway(0, 20);
}

const fogGiant = (b: Batch, k: number) => {
  fogOctopus(b, 0, 0xe8506a);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1.36 - (i % 3) * 0.3; b.ico(Math.cos(a) * r, 2.0 + (i % 3) * 0.62, Math.sin(a) * r, 0.24, i % 2 ? 0xffb45a : 0xffa0b0); }
  b.scaleFrom(0, k, 0, 0, 0);
};
export const FOG_DRESS: CityDress = {
  draws: FOG_DRAWS,
  trim: {
    lotBuilding: fogLot, rowHouse: (r, _g, s, rnd, t) => fogRow(s, r, t, rnd),
    house: (r, _g, s, rnd, t) => fogHouse(s, t, r.wall as number, rnd), closeHouse: (r, _g, s, rnd, t) => fogHouse(s, t, r.wall as number, rnd),
    court: (r, _g, s, rnd, t) => fogCourt(s, r, t, rnd), shop: (r, _g, s, rnd, t) => { if (t.front >= 0) fogShop(s, t, t.front, r.wall as number, rnd); },
    warehouse(_r, _g, s, rnd, t) { for (let f = 0; f < 4; f++) fogHallSide(s, t, f, rnd, CURB_H + (f === t.front ? 5.2 : 1.6)); },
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
    { name: "octopus", at: FOG_AT.octopus, draw: (b) => fogGiant(b, 4.2), lights: (b) => fogGiant(b, 4.23) },
  ],
  movers: () => [
    { n: 7, reach: 260, draw(b) { fogWhale(b, 9, 0xff6a4a, FOG_C, -6, 0, 0, 0, 0, 10); }, pose: fogSwim },
    { n: 1, reach: 200, draw: fogCarousel, pose(t, _i, p) { p.x = FOG_AT.round[0]; p.z = FOG_AT.round[1]; p.yaw = t * 0.45; p.y = 0.2; } },
    { n: 2, reach: 220, draw: fogSerpent, pose(t, i, p) { p.x = i ? 39 : -21; p.z = 339; p.y = -1.3 + Math.sin(t * 0.7 + i) * 0.25; p.yaw = t * 0.16 + i * 2; } },
  ],
  smoke: () => [{ x: FOG_AT.hall[0], y: 23, z: FOG_AT.hall[1], size: 0.9, c: 0xf4f6f8, kind: "steam" }],
};
// An apartment court: two bays from the first floor up, and under them a strip of stained glass over each
// window, higher than a door, since the block's doors stand anywhere along the wall.
function fogCourt(s: Batch, r: Recipe, t: Trim, rnd: FogRnd) {
  const wall = r.wall as number, top = t.top, h = (top - 0.4 - CURB_H) / (r.floors as number);
  fogFront(s, t, t.front, (L) => {
    const D = fogDoor(L), n = D.n, cw = L / n;
    for (const i of fogLean() ? [0] : [0, n - 1]) { const x = cw * (i + 0.5); fogBay(s, x, 2.9, 0.85, CURB_H + h + 0.1, top - 0.1, h, wall, rnd); fogGable(s, x - 1.65, x + 1.65, top - 0.1, 2.7, 0.85, 2.2, FOG_HATS[i % 4], wall); }
    for (let i = 0; i < n; i++) if (i !== D.col) {
      const x = cw * (i + 0.5);
      fogRect(s, x - 1.05, CURB_H + 2.12, x + 1.05, CURB_H + 2.78, -0.05, FOG_C);
      for (let k = 0; k < 4; k++) fogRect(s, x - 0.97 + k * 0.49, CURB_H + 2.2, x - 0.5 + k * 0.49, CURB_H + 2.7, -0.07, FOG_GLASS[(i + k) % 5], true);
    }
    s.span(0, top - 0.3, -0.3, L, top + 0.9, -0.02, FOG_C); fogSunBack(s, L / 2, top + 0.92, 2.2); fogHood(s, D.x);
  });
}

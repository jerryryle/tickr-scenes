// Fogcrest's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// fogcrest-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "fog",
// "FOG" or "Fog", since the build joins all modules in one scope.
import type { BackdropKit, CityDress } from "../citydress.ts";
import { MoverPath } from "../citymovers.ts";
import type { CityMark, MoverPose } from "../citymovers.ts";
import { CITY_TRIM } from "../contents.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { FACADE, panelTile } from "../facadetiles.ts";
import { DOCK_DEPTH, DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { FOG_AT, FOG_FULL } from "./fogcrest-look.ts";
import { shade } from "../colour.ts";
import { cityString } from "../citystrings.ts";
import { hash2 } from "../rng.ts";

type FogRnd = () => number;
const FOG = { red: 0xd8402a, cream: 0xfaf0d8, gold: 0xf2b52c, ink: 0x2b2f45, amber: 0xffc56a, globe: 0xffe9b8, mist: 0xe6edf2 };
const FOG_GLASS = [0x1fb8b0, 0xffc23a, 0xe8405a, 0x8a6af0, 0x3fa0f0];   // stained glass, which shines in its own colours after dark
const FOG_FISH = [0xff6a4a, 0xffc23a, 0x2fc0b4, 0xa884ff, 0xff86b0, 0x58b0ff];
const FOG_BLOOM = [0x5a7cf0, 0xa06ae8, 0xf07ab0, 0x58b8e8];
const fogPanel = (f: number) => panelTile("coastal-fogcrest", "lit", f);

// What `fn` draws shines after dark: in its own colour (facade.ts, aux.z -6), or as a warm lamp (-2).
function fogGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
const fogHash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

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
// The town's sign, a rising sun: rays in gold and cream over half a disc, lit after dark.
function fogSun(s: Batch, x: number, y: number, r: number, z: number, n = 7, a = FOG.gold, b: number = FOG.red, flat = 1) {
  const P = (i: number, k: number): [number, number] => { const t = Math.PI * i / n; return [x + Math.cos(t) * r * k, y + Math.sin(t) * r * k * flat]; };
  for (let i = 0; i < n; i++) fogFan(s, [[x, y], P(i, 1), P(i + 1, 1)], z, i % 2 ? b : a, true);
  fogFan(s, [P(0, 0.36), P(n / 4, 0.36), P(n / 2, 0.36), P(n * 3 / 4, 0.36), P(n, 0.36)], z - 0.03, FOG.cream, true);
}
// A window: its frame in cream and its glass, the upper part stained. The lamp is lit in most.
function fogSash(s: Batch, x0: number, x1: number, y0: number, y1: number, z: number, lit: boolean, c: number) {
  fogRect(s, x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1, z, FOG.cream);
  const m = y0 + (y1 - y0) * 0.66;
  if (lit) fogRect(s, x0, y0, x1, m, z - 0.02, FOG.amber, true); else fogRect(s, x0, y0, x1, m, z - 0.02, 0x2c3c50);
  fogRect(s, x0, m + 0.07, x1, y1, z - 0.02, c, true);
}
// A steep gable over x0 to x1, its foot at y: boards in cream, a sun in its face and a spike. It stands
// `out` in front of the wall and runs back `deep` into the roof.
function fogGable(s: Batch, x0: number, x1: number, y: number, h: number, out: number, deep: number, roof: number, face: number, n = 5) {
  const m = (x0 + x1) / 2, w = x1 - x0, l = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2);
  s.prism(m, y + h / 2, (deep - out) / 2, deep + out, h, w, roof, Math.PI / 2);
  fogFan(s, [[x0 + 0.1, y], [x1 - 0.1, y], [m, y + h - 0.1]], -out - 0.02, face);
  fogSun(s, m, y + 0.12, Math.min(w * 0.3, h * 0.5), -out - 0.05, n, FOG.gold, shade(face, 0.6));
  for (const k of [-1, 1]) s.boxR(m + k * w / 4, y + h / 2 + 0.08, -out - 0.06, l + 0.25, 0.2, 0.24, FOG.cream, 0, 0, -k * a);
  s.cone(m, y + h + 0.6, -out - 0.05, 0.13, 1.1, FOG.gold, 4);
}
// A bay window from y0 to y1, its middle at x, w wide and `out` deep, with cheeks at a slant.
function fogBay(s: Batch, x: number, w: number, out: number, y0: number, y1: number, floorH: number, wall: number, rnd: FogRnd) {
  const h = w / 2, k = Math.min(0.7, out * 0.8), p: [number, number][] = [[-h, 0], [-h + k, -out], [h - k, -out], [h, 0]], n = Math.max(1, Math.round((y1 - y0) / floorH)), c = FOG_GLASS[Math.floor(rnd() * 5)];
  for (let i = 0; i < 3; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], f = [bz - az, 0, -(bx - ax)] as const, L = Math.hypot(bx - ax, bz - az), at = (t: number, o: number) => [x + ax + (bx - ax) * t + f[0] / L * o, az + (bz - az) * t + f[2] / L * o];
    const face = (t0: number, t1: number, a: number, b: number, o: number, col: number, lit = false) => { const [px, pz] = at(t0, o), [qx, qz] = at(t1, o); if (lit) s.aux.set(0, 0, -6); s.tri(px, a, pz, qx, a, qz, qx, b, qz, col, f, lit); s.tri(px, a, pz, qx, b, qz, px, b, pz, col, f, lit); if (lit) s.aux.set(0, 0, -1); };
    face(0, 1, y0, y1, 0, FOG.cream);
    for (let j = 0; j < n; j++) {
      const a = y0 + (y1 - y0) * j / n, e = 0.14 / L, on = rnd() < 0.72;
      if (i === 1) face(e, 1 - e, a + 0.1, a + 0.72, 0.02, wall);
      face(e, 1 - e, a + 0.86, a + floorH * 0.66, 0.02, on ? FOG.amber : 0x2c3c50, on);
      face(e, 1 - e, a + floorH * 0.68, a + floorH - 0.2, 0.02, c, true);
    }
  }
}
// A round corner tower at (x, z), from y0 to y1, under a witch's hat.
function fogTurret(s: Batch, x: number, z: number, y0: number, y1: number, r: number, wall: number, hat: number, rnd: FogRnd) {
  s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, wall, 8); s.cone(x, y0 - 0.6, z, r, 1.2, FOG.cream, 8, Math.PI);
  s.cyl(x, y1 + 0.05, z, r + 0.28, 0.3, FOG.cream, 8); s.cone(x, y1 + 0.2 + r * 1.55, z, r + 0.3, r * 3.1, hat, 8); s.cone(x, y1 + 0.2 + r * 3.1 + 0.4, z, 0.14, 1.2, FOG.gold, 4);
  fogGlow(s, () => { for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, c = Math.cos(a), q = Math.sin(a), d = r * 0.924 + 0.03, u = r * 0.24, A = y1 - 1.75, B = y1 - 0.4; s.tri(x + c * d - q * u, A, z + q * d + c * u, x + c * d + q * u, A, z + q * d - c * u, x + c * d, B, z + q * d, i % 2 ? FOG.amber : FOG_GLASS[Math.floor(rnd() * 5)], [c, 0, q], true); } });
}

// ---- trim on the stock buildings --------------------------------------------------------------------
// With part of its chunk's allowance gone each piece takes less, so that every one has some.
const fogLean = () => CITY_TRIM.used > 1700;
const FOG_HATS = [0x2a5a5c, 0x7a3040, 0x3c4660, 0x5a3a66];
// Where facadeBox paints a house's front door along its front, and how many windows wide the front is.
function fogDoor(L: number) { const n = Math.max(1, Math.round(L / 3.4)), c = Math.floor(n / 2); return { n, x: L - L * (c + 0.5) / n, col: n - 1 - c }; }
// A hood over a door on two brackets, with a lamp under it.
function fogHood(s: Batch, x: number) {
  // (Round the door a cream frame, and beside it a lantern.)
  for (const k of [-1, 1]) fogRect(s, x + k * 0.85 - 0.14, CURB_H, x + k * 0.85 + 0.14, CURB_H + 2.72, -0.04, FOG.cream);
  fogGlow(s, () => s.box(x + 1.28, CURB_H + 1.95, -0.16, 0.24, 0.4, 0.24, FOG.globe), -2);
  const y = CURB_H + 2.75; s.prism(x, y + 0.35, -0.4, 1.0, 0.7, 2.1, FOG.red, Math.PI / 2); fogFan(s, [[x - 0.9, y + 0.02], [x + 0.9, y + 0.02], [x, y + 0.6]], -0.92, FOG.gold, true);
}
// A window of the ground floor: stained glass over clear, shutters in a colour, and a box of hydrangeas.
function fogSill(s: Batch, x: number, w: number, z: number, i: number, lit: boolean, shut = true) {
  const y = CURB_H + 0.95, c = FOG_GLASS[i % 5], q = FOG_BLOOM[i % 4];
  fogRect(s, x - w - 0.1, y - 0.1, x + w + 0.1, y + 1.65, z, FOG.cream); fogRect(s, x - w, y, x + w, y + 0.95, z - 0.02, lit ? FOG.amber : 0x3c5068, lit);
  for (let k = 0; k < 3; k++) fogRect(s, x - w + k * w * 2 / 3 + 0.02, y + 1.02, x - w + (k + 1) * w * 2 / 3 - 0.02, y + 1.55, z - 0.02, FOG_GLASS[(i + k) % 5], true);
  if (shut) for (const k of [-1, 1]) fogRect(s, x + k * (w + 0.32) - 0.2, y - 0.05, x + k * (w + 0.32) + 0.2, y + 1.6, z - 0.01, c);
  s.box(x, y - 0.32, z - 0.17, w * 2 + 0.3, 0.3, 0.32, FOG.red);
  for (let k = 0; k < 3; k++) fogFan(s, [[x + (k - 1) * w * 0.7 - 0.36, y - 0.16], [x + (k - 1) * w * 0.7 + 0.36, y - 0.16], [x + (k - 1) * w * 0.7 + 0.2, y + 0.16], [x + (k - 1) * w * 0.7 - 0.2, y + 0.16]], z - 0.35 - k * 0.02, k % 2 ? shade(q, 1.25) : q);
}
// A house: a bay of stained glass up its front under a gable with a sun in it, and a hood over its door.
function fogHouse(s: Batch, t: Trim, wall: number, rnd: FogRnd) {
  const top = t.top, hat = FOG_HATS[Math.floor(rnd() * 4)], lean = fogLean();
  fogFront(s, t, t.front, (L) => {
    const D = fogDoor(L), cw = L / D.n, out = t.front === 2 && t.z0 < 1.3 ? 0.55 : 0.95, H = Math.round((top - CURB_H) / 3.1);
    fogRect(s, 0, top - 0.42, L, top, -0.03, FOG.cream);
    if (D.n > 1) {
      const cols = [...Array(D.n).keys()].filter((i) => i !== D.col), wide = cols.length > 2 && !lean ? [cols[0], cols[cols.length - 1]] : [D.col > (D.n - 1) / 2 ? cols[0] : cols[cols.length - 1]];
      for (const i of wide) {
        const x = cw * (i + 0.5), w = Math.min(3.1, cw - 0.25);
        fogBay(s, x, w, out, CURB_H + 0.3, top - 0.05, (top - 0.35 - CURB_H) / H, wall, rnd);
        fogGable(s, x - w / 2 - 0.2, x + w / 2 + 0.2, top - 0.1, w * 0.85, out, 2.4, hat, wall);
      }
    } else fogGable(s, 0.3, L - 0.3, top - 0.1, L * 0.5, 0.2, 2, hat, wall);
    if (D.n > 2) for (const i of [...Array(D.n).keys()]) if (i !== D.col && (lean || i > 0 && i < D.n - 1)) fogSill(s, cw * (i + 0.5), Math.min(0.62, cw / 2 - 0.6), -0.05, i + Math.floor(top * 7), rnd() < 0.7, cw > 2.6);
    if (!lean) fogHood(s, D.x);
    if (!lean && L > 7.5 && rnd() < 0.3) fogTurret(s, D.col > (D.n - 1) / 2 ? L - 0.3 : 0.3, 0.1, CURB_H + 3.4, top + 1.5, 1.25, wall, hat, rnd);
  });
}
// A row house has a bay and a gable to the street already (districts.ts): it gains a sun, boards and a spike.
function fogRow(s: Batch, r: Recipe, t: Trim, rnd: FogRnd) {
  const wall = r.wall as number, top = t.top;
  fogFront(s, t, t.front, (L) => {
    const h = L * 0.54, z = -0.26, l = Math.hypot(L / 2, h), a = Math.atan2(h, L / 2);
    fogFan(s, [[0, top], [L, top], [L / 2, top + h]], z, shade(wall, 1.1));
    fogSun(s, L / 2, top + 0.45, L * 0.25, z - 0.03, fogLean() ? 5 : 7, FOG.gold, shade(wall, 0.55));
    fogRect(s, 0, top - 0.05, L, top + 0.3, z - 0.02, FOG.cream);
    for (const k of [-1, 1]) s.boxR(L / 2 + k * L / 4, top + h / 2 + 0.06, z - 0.05, l + 0.1, 0.24, 0.2, FOG.cream, 0, 0, -k * a);
    if (fogLean()) return;
    s.cone(L / 2, top + h + 0.6, z, 0.14, 1.2, FOG.gold, 4);
    fogHood(s, fogDoor(L).x);
    // (With two columns of windows its bay is the one that is not the door's, 0.7 m proud.)
    const D = fogDoor(L), cw = L / D.n;
    if (D.n === 2) fogSill(s, cw * (1.5 - D.col), Math.min(1, cw / 2 - 0.45), -0.73, Math.floor(rnd() * 20), rnd() < 0.7, false);
  });
}
// A picture in a window in stained glass, about 2 m across with its foot at y: a sun, a fish, a boat, a
// moon over waves, a whale, a pot of tea or the red bridge.
function fogGlassArt(s: Batch, x: number, y: number, k: number, g: number) {
  const z = -0.14, P = (q: [number, number][], c: number, d = 0) => fogFan(s, q.map(([a, b]) => [x + a, y + b] as const), z - d, c, true);
  if (k === 0) fogSun(s, x, y, 0.95, z, 5, FOG.gold, g);
  else if (k === 1) { P([[0.95, 0.4], [0.3, 0.85], [-0.5, 0.45], [-0.5, 0.35], [0.3, -0.05]], g); P([[-0.4, 0.4], [-0.95, 0.85], [-0.95, -0.05]], FOG.gold); P([[0.5, 0.45], [0.62, 0.45], [0.62, 0.57], [0.5, 0.57]], FOG.cream, 0.02); }
  else if (k === 2) { P([[-0.9, 0.3], [-0.6, -0.1], [0.6, -0.1], [0.9, 0.3]], 0xe8405a); P([[0.06, 0.38], [0.8, 0.38], [0.06, 1.3]], FOG.cream); P([[-0.06, 0.38], [-0.06, 1.1], [-0.7, 0.38]], g); }
  else if (k === 3) { P([[0.1, 0.35], [0.5, 0.15], [0.85, 0.4], [0.85, 0.8], [0.5, 1.05], [0.1, 0.85], [0.42, 0.6]], 0xffe08a); for (const q of [-0.7, -0.1]) P([[q - 0.3, -0.1], [q + 0.3, -0.1], [q, 0.35]], g); P([[-0.6, 0.8], [-0.45, 0.65], [-0.3, 0.8], [-0.45, 0.95]], FOG.gold); }
  else if (k === 4) { P([[0.95, 0.1], [0.9, 0.5], [0.5, 0.8], [0, 0.75], [-0.6, 0.3], [-0.5, 0], [0.5, -0.1]], 0x1fb8b0); P([[-0.5, 0.2], [-0.8, 0.75], [-1, 0.5]], 0x1fb8b0); P([[0.3, 0.85], [0.6, 1.2], [0.4, 1.2], [0.28, 1.05], [0.1, 1.2], [-0.05, 1.15]], FOG.cream); P([[0.62, 0.4], [0.74, 0.4], [0.74, 0.52], [0.62, 0.52]], FOG.cream, 0.02); }
  else if (k === 5) { P([[-0.55, 0.75], [-0.45, 0.1], [-0.2, -0.1], [0.3, -0.1], [0.55, 0.1], [0.65, 0.75]], g); P([[0.6, 0.6], [0.95, 0.6], [0.95, 0.2], [0.55, 0.1]], FOG.gold); for (const q of [-0.2, 0.2]) P([[q, 0.85], [q + 0.14, 0.85], [q + 0.24, 1.2], [q + 0.1, 1.2]], FOG.cream); }
  else { for (const q of [-0.5, 0.42]) P([[q, -0.1], [q + 0.1, -0.1], [q + 0.1, 1.15], [q, 1.15]], 0xff4a30); P([[-0.98, 0.2], [0.98, 0.2], [0.98, 0.32], [-0.98, 0.32]], 0xff4a30, 0.02); for (const q of [-1, 1]) P([[q * 0.98, 0.34], [q * 0.46, 1.12], [q * 0.46, 0.96], [q * 0.86, 0.34]], FOG.gold); P([[-0.4, 1.1], [0, 0.4], [0.4, 1.1], [0, 0.55]], FOG.gold); }
}
// A shop: a false front stepped up over the roof with a sun in it, a painted name board, and over its
// windows a row of stained glass, at the height that a truck at the kerb looks at.
function fogShop(s: Batch, t: Trim, f: number, wall: number, rnd: FogRnd, ground = 4.2) {
  const top = t.top, lean = fogLean(), k = Math.floor(rnd() * 4), c = [0x1f6f70, 0x9c2438, FOG.ink, 0x5a3a86][Math.floor(rnd() * 4)];
  fogFront(s, t, f, (L) => {
    if (L < 4) return;
    const m = L / 2, w = Math.min(L * 0.3, 3.2);
    s.span(0.02, top - 0.5, -0.5, L - 0.02, top - 0.02, -0.02, FOG.cream);
    s.span(0.02, top, -0.2, L - 0.02, top + 1.1, 0.06, wall); s.span(0, top + 1.1, -0.3, L, top + 1.3, 0.14, FOG.cream);
    s.span(m - w, top + 1.32, -0.2, m + w, top + 1.9, 0.06, wall); s.prism(m, top + 1.9 + w * 0.3, -0.07, w * 2 + 0.3, w * 0.6, 0.3, FOG.cream);
    fogSun(s, m, top + 0.16, w * 0.94, -0.33, lean ? 5 : 9, FOG.gold, c);
    if (!lean) for (let i = 0, n = Math.max(2, Math.round(L / 2.2)); i <= n; i++) s.box(0.2 + (L - 0.4) * i / n, top - 0.75, -0.18, 0.18, 0.5, 0.32, FOG.cream);
    // The name board over the stained glass.
    const b = Math.min(L - 0.6, 6.4) / 2, y = CURB_H + ground - 0.02, n = Math.max(4, Math.round(L / 1.1));
    s.span(0.03, y - 0.06, -0.24, L - 0.03, y + 0.86, -0.02, c);
    s.wall(m + b, -0.27, m - b, -0.27, y, y + 0.8, 0xffffff, fogPanel(3), 0, 1, k * 0.25 + 0.01, 0.23);
    fogRect(s, 0.05, y - 1.02, L - 0.05, y - 0.06, -0.13, FOG.cream);
    for (let i = 0; i < n; i++) { const a = 0.14 + (L - 0.28) * i / n, e = a + (L - 0.28) / n - 0.1; fogRect(s, a, y - 0.94, e, y - 0.14, -0.16, FOG_GLASS[(i * 2 + k) % 5], true); }
    // Between the windows red columns, and in each window a sun or a fish in stained glass.
    const q = Math.max(1, Math.round(L / 3.4)), door = Math.round(q / 2);
    for (let i = 0; i < q; i++) {
      const a = L * i / q, x = a + L / q / 2, g = FOG_GLASS[(i + k) % 5];
      if (i !== q - door || q === 1) fogRect(s, Math.max(0.05, a - 0.16), CURB_H + 0.05, a + 0.16, y - 1.02, -0.12, FOG.red);
      fogGlassArt(s, x, CURB_H + 1.7, (i * 3 + k * 2 + Math.floor(rnd() * 2)) % 7, g);
    }
    if (!lean) for (const x of [0.5, L - 0.5]) { s.box(x, y + 0.2, -0.55, 0.08, 0.08, 0.7, FOG.red); fogGlow(s, () => s.ico(x, y - 0.18, -0.85, 0.27, FOG.globe), -2); }
  });
}
// A wall of paint: a picture or two w m wide between lo and hi, in a cream frame.
function fogMural(s: Batch, x0: number, x1: number, lo: number, hi: number, z: number, k: number) {
  const h = hi - lo, n = Math.max(1, Math.min(4, Math.round((x1 - x0) / (h * 1.9)))), w = Math.min((x1 - x0) / n - 0.3, h * 2);
  if (h < 1.2 || w < 2) return;
  for (let i = 0; i < n; i++) {
    const m = x0 + (x1 - x0) * (i + 0.5) / n, a = m - w / 2, b = m + w / 2, f = (k + i) % 6;
    fogRect(s, a - 0.12, lo - 0.12, b + 0.12, hi + 0.12, z, FOG.cream);
    if (f < 3) s.quad([b, lo, z - 0.03], [a, lo, z - 0.03], [a, hi, z - 0.03], [b, hi, z - 0.03], 0xffffff, fogPanel(f)); else fogScene(s, m, lo, w, h, z - 0.03, f - 3);
  }
}
// A painting of plain shapes: a sun over waves, a row of painted houses under the moon, or a shoal.
function fogScene(s: Batch, m: number, y: number, w: number, h: number, z: number, k: number) {
  const a = m - w / 2, b = m + w / 2;
  if (k === 0) {
    fogRect(s, a, y, b, y + h, z, 0x2a5fc0, true); fogSun(s, m, y + h * 0.25, h * 0.7, z - 0.03, 9, FOG.gold, 0xff6a3a);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const q = w / 6, x = a + i * q; fogFan(s, [[x, y], [x + q, y], [x + q, y + h * (0.12 + j * 0.1)], [x + q / 2, y + h * (0.34 - j * 0.16)], [x, y + h * (0.12 + j * 0.1)]], z - 0.07 - j * 0.03, j ? 0xd8f4f0 : 0x1fa8b0, true); }
  } else if (k === 1) {
    fogRect(s, a, y, b, y + h, z, 0x35237a, true); fogFan(s, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [b - h * 0.3 + Math.cos(i * 0.785) * h * 0.17, y + h * 0.78 + Math.sin(i * 0.785) * h * 0.17] as const), z - 0.03, 0xffe08a, true);
    for (let i = 0; i < 5; i++) { const q = w / 5, x = a + i * q + q * 0.06, e = x + q * 0.88, t = y + h * (0.42 + (i * 3 % 4) * 0.05); fogFan(s, [[x, y], [e, y], [e, t], [(x + e) / 2, t + h * 0.24], [x, t]], z - 0.05, FOG_FISH[i], true); for (const u of [0.22, 0.6]) fogRect(s, x + q * u, y + h * 0.2, x + q * (u + 0.16), y + h * 0.36, z - 0.08, 0xffe9a0, true); }
  } else {
    fogRect(s, a, y, b, y + h, z, 0x0f7f92, true);
    for (let i = 0; i < 6; i++) { const x = a + w * ((i % 3) + 0.5) / 3, v = y + h * (i < 3 ? 0.28 : 0.72), q = Math.min(w / 8, h * 0.3), d = i % 2 ? 1 : -1; fogFan(s, [[x + q * d, v], [x + q * 0.3 * d, v + q * 0.5], [x - q * 0.5 * d, v], [x + q * 0.3 * d, v - q * 0.5]], z - 0.03, FOG_FISH[i], true); fogFan(s, [[x - q * 0.4 * d, v], [x - q * d, v + q * 0.45], [x - q * d, v - q * 0.45]], z - 0.03, FOG.cream, true); }
  }
}
// A long blank hall: a cream cornice, a line of suns along the roof's edge, and paintings on its walls.
function fogHallSide(s: Batch, t: Trim, f: number, rnd: FogRnd, lo: number, suns = true, door = false) {
  const k = Math.floor(rnd() * 3), top = t.top;
  fogFront(s, t, f, (L) => {
    if (L < 5) return;
    fogRect(s, 0.04, top - 0.5, L - 0.04, top - 0.1, -0.06, FOG.cream);
    if (suns) for (let i = 0, n = Math.max(1, Math.min(5, Math.round(L / 8))); i < n; i++) fogSunBack(s, L * (i + 0.5) / n, top + 0.02, Math.min(2.6, L / n * 0.4));
    const n = Math.max(1, Math.round(L / 3.4)), d = L * Math.round(n / 2) / n, hi = Math.min(top - 0.8, lo + 3.4);
    if (door && n > 1) { fogMural(s, 0.4, d - 1.2, lo, hi, -0.05, k); fogMural(s, d + 1.2, L - 0.4, lo, hi, -0.05, k + 1); } else if (!door) fogMural(s, 0.6, L - 0.6, lo, hi, -0.05, k);
  });
}
// A sun that stands up over a roof's edge, with a back.
function fogSunBack(s: Batch, x: number, y: number, r: number) {
  fogSun(s, x, y, r, -0.12, 7, FOG.gold, FOG.red);
  for (let i = 0; i < 4; i++) { const a = Math.PI * i / 4, b = Math.PI * (i + 1) / 4; s.tri(x, y, 0.02, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.02, x + Math.cos(b) * r, y + Math.sin(b) * r, 0.02, 0x9c2438, [0, 0, 1]); }
}
function fogDock(r: Recipe, _g: Batch, s: Batch, rnd: FogRnd, t: Trim) {
  const L = r.L as DockLayout, P = DOCK_PLATFORM, H = P + dockDoorH(L), w = dockDoorW(L), f = t.front, S = dockSign(L, DC.fac as any);
  for (const q of [1, 2, 3]) fogHallSide(s, t, (f + q) % 4, rnd, CURB_H + 1.0, q !== 2);
  // Over every door a fan of stained glass, and between the doors cream pilasters with a globe on each.
  fogFront(s, t, f, (W) => {
    const at = (a: number) => (f === 2 || f === 1 ? a - L.a0 : W - (a - L.a0)), bw = L.bays.length > 1 ? L.bays[1] - L.bays[0] : 4;
    fogRect(s, 0.04, t.top - 0.5, W - 0.04, t.top - 0.1, -0.06, FOG.cream);
    L.bays.forEach((b, i) => {
      const x = at(b); if (x < 1 || x > W - 1) return;
      fogSun(s, x, H + 0.98, Math.min(w, 1.5), -0.14, 7, FOG_GLASS[i % 5], FOG.gold, 0.72);
      if (i) { const p = x + (at(L.bays[i - 1]) - x) / 2; fogRect(s, p - 0.17, P + 0.02, p + 0.17, H + 0.9, -0.12, FOG.cream); if (i % 2) fogGlow(s, () => s.ico(p, H + 0.6, -0.4, 0.27, FOG.globe), -2); }
    });
    if (L.deep) { const sx = at(S.a); for (const [a, b] of [[0.5, sx - 5.4], [sx + 5.4, W - 0.5]]) if (b - a > 3) fogMural(s, a, b, H + 2.35, t.top - 0.7, -0.1, Math.floor(rnd() * 3)); }
    // A painting on every door that no truck uses, so that both beside the truck's own have one. (docksite.ts
    // leaves some of the others part open, by this same hash.)
    const used = dockUsedBays(L), ajar = (i: number) => hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1), v = Math.floor(L.look * 97);
    L.bays.forEach((b, i) => {
      if (used.includes(i) || ajar(i)) return;
      const x = at(b), h = Math.min(H - P - 0.3, w * 2 / 1.68 - 0.1), q = h * 0.84, y = (H + P - h) / 2;
      s.quad([x + q, y, -0.125], [x - q, y, -0.125], [x - q, y + h, -0.125], [x + q, y + h, -0.125], 0xffffff, fogPanel((v + i) % 3));
    });
    // (The platform's face, where the trucks back up.)
    for (let i = 0, n = Math.round(W / 1.2); i < n; i++) if (Math.abs(((i + 0.5) * W / n + L.a0 - L.bays[0]) % bw) > 0.1) fogRect(s, i * W / n + 0.06, 0.12, (i + 1) * W / n - 0.06, 0.55, -DOCK_DEPTH - 0.02, i % 2 ? FOG.red : FOG.cream);
    for (let i = 0, n = Math.max(1, Math.round(W / 11)); i < n; i++) fogSunBack(s, W * (i + 0.5) / n, t.top + 0.02, 2.2);
  });
}
// A tower: cream columns and a band of stained glass round its foot, and a mansard with lit dormers.
function fogTower(s: Batch, t: Trim, rnd: FogRnd) {
  const c = FOG_HATS[Math.floor(rnd() * 4)], y = t.top, h = 3.4, i = 1.7;
  fogShop(s, { ...t, top: CURB_H + 5 + 0.6 }, t.front, 0x7a3040, rnd, 4.3);
  for (let f = 0; f < 4; f++) fogFront(s, t, f, (L) => {
    s.span(-0.3, y - 0.2, -0.35, L + 0.3, y + 0.15, 0, FOG.cream);
    const q: [number, number, number][] = [[0, y + 0.15, 0], [L, y + 0.15, 0], [L - i, y + h, i], [i, y + h, i]];
    for (const [a, b, d, n] of [[0, 1, 2, -1], [0, 2, 3, -1]] as const) s.tri(...q[a], ...q[b], ...q[d], n < 0 ? c : shade(c, 0.6), [0, -n * 0.5 * n, n]);
    const m = f === t.front ? Math.max(1, Math.round(L / 5)) : 0; for (let k = 0; k < m; k++) { const x = L * (k + 0.5) / m; s.prism(x, y + 2.3, 0.75, 2, 1.1, 1.9, FOG.cream, Math.PI / 2); s.box(x, y + 1.1, 0.75, 1.5, 1.4, 1.9, FOG.cream); fogRect(s, x - 0.5, y + 0.6, x + 0.5, y + 1.7, -0.23, FOG.amber, true); }
  });
}
// A park's pavilion is a little glasshouse.
function fogPavilion(s: Batch, t: Trim) {
  const e = 0.4, y = t.high + 0.02, h = 2.4, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, q = [[t.x0 - e, t.z0 - e], [t.x1 + e, t.z0 - e], [t.x1 + e, t.z1 + e], [t.x0 - e, t.z1 + e]];
  s.span(t.x0 - e, y - 0.45, t.z0 - e, t.x1 + e, y, t.z1 + e, FOG.cream);
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (let k = 0; k < 4; k++) { const P = (f: number): [number, number] => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], p = P(k / 4), r = P((k + 1) / 4); fogGlow(s, () => s.tri(p[0], y, p[1], r[0], y, r[1], cx, y + h, cz, k % 2 ? 0x9fe0d0 : 0xd6f4e4, [(a[0] + b[0]) / 2 - cx, 1.5, (a[1] + b[1]) / 2 - cz], true)); } }
  s.cone(cx, y + h + 0.4, cz, 0.3, 1.4, FOG.gold, 5);
}
function fogLot(r: Recipe, _g: Batch, s: Batch, rnd: FogRnd, t: Trim) {
  const wall = r.wall as number;
  if ((r.use === "shop" || r.use === "tower") && FOG_FULL.includes(r.at![0])) return;
  if (r.use === "house") fogHouse(s, t, wall, rnd);
  else if (r.use === "shop") fogShop(s, t, t.front, wall, rnd);
  else if (r.use === "tower") fogTower(s, t, rnd);
  else if (r.use === "pavilion") fogPavilion(s, t);
  else for (const f of [2, 1, 3]) fogHallSide(s, t, f, rnd, CURB_H + 1.1, f === 2, f === 2);
}

// ---- the streetlight ---------------------------------------------------------------------------------
// A post in the bridge's red with a curled arm, a globe over the road and two at its neck.
function fogLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const l = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / l, uz = (hz - z) / l, yaw = Math.atan2(-uz, ux);
  s.tubeSeg(x, 4.1, z, 0.1, 7.9, FOG.red, 5); s.tubeSeg(x, CURB_H + 0.55, z, 0.24, 1.1, FOG.red, 6); s.cone(x, 8.4, z, 0.2, 0.8, FOG.gold, 4);
  s.boxR(x + ux * l * 0.5, 7.85, z + uz * l * 0.5, l, 0.12, 0.12, FOG.red, 0, yaw, 0); s.boxR(x + ux * 0.65, 7.2, z + uz * 0.65, 1.8, 0.1, 0.1, FOG.red, 0, yaw, 0.8);
  s.boxR(x, 5.2, z, 0.12, 0.12, 1.9, FOG.red, 0, yaw, 0);
  fogGlow(s, () => { s.ico(hx, 7.42, hz, 0.42, FOG.globe); for (const k of [-1, 1]) s.ico(x - uz * k * 0.9, 5.55, z + ux * k * 0.9, 0.3, FOG.globe); }, -2);
}

// ---- paper fish, hydrangeas and what stands about -----------------------------------------------------
// A paper whale or fish with its nose at +x and its middle at the origin, l m long, lit from inside.
function fogFish(s: Batch, x: number, y: number, z: number, l: number, yaw: number, c: number) {
  const n0 = s.mark(), r = l * 0.24, R = [[0, r], [r * 0.6, 0], [0, -r], [-r * 0.6, 0]];
  fogGlow(s, () => {
    for (let i = 0; i < 4; i++) { const [ay, az] = R[i], [by, bz] = R[(i + 1) % 4], f = [0, ay + by, az + bz] as const; s.tri(0.05 * l, ay, az, 0.05 * l, by, bz, l / 2, 0, 0, i % 3 ? shade(c, 1.25) : c, [1, f[1], f[2]], true); s.tri(0.05 * l, ay, az, 0.05 * l, by, bz, -l * 0.36, 0, 0, c, f, true); }
    for (const k of [-1, 1]) s.tri(-l * 0.3, 0, 0, -l / 2, r, 0, -l / 2, -r, 0, FOG.cream, [0, 0, k], true);
  });
  s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}
function fogHydrangea(s: Batch, x: number, z: number, r: number, c: number, y = CURB_H) { s.ico(x, y + r * 0.35, z, r, 0x2f7a48, 0.7, x * 3 + z); s.ico(x, y + r * 0.95, z, r * 0.92, c, 0.72, x * 5 + 1); }
const FOG_DRAWS: CityDress["draws"] = {
  // The bridge's red girders and railings along both sides of its street (the towers and the cables are a landmark).
  fogBridge(_r, _g, s) {
    for (const k of [-1, 1]) {
      for (let z = -27; z < 27; z += 9) { s.span(k * 9.45 - 0.08, -1.2, z, k * 9.45 + 0.08, 0.1, z + 8.9, FOG.red); s.box(k * 9.5, 1.75, z + 4.5, 0.2, 0.18, 9, FOG.red); }
      for (let z = -27; z <= 27; z += 3) { s.box(k * 9.5, 0.95, z, 0.2, 1.7, 0.2, FOG.red); if (z % 6 === 0) fogGlow(s, () => s.box(k * 9.5, 2.0, z, 0.3, 0.34, 0.3, FOG.globe), -2); }
      for (const z of [-11.5, 11.5]) pavementObstacle(k * 10.4, z, 1.1);
    }
  },
  // Beds round the glasshouse, and the plinth that it stands on.
  fogHall(_r, _g, s) {
    s.span(-7.6, CURB_H - 0.1, -14.8, 7.6, CURB_H + 0.06, 14.8, 0xe8dcc8); pavementObstacle(0, 0, 8); for (const z of [-10, 10]) pavementObstacle(0, z, 6);
    for (let i = 0; i < 14; i++) { const k = i % 2 ? 1 : -1, z = -13 + Math.floor(i / 2) * 4.3; fogHydrangea(s, k * 8.7, z, 0.9, FOG_BLOOM[i % 4]); }
  },
  fogRound(_r, _g, s) { s.cyl(0, CURB_H + 0.2, 0, 6.4, 0.4, 0xe8dcc8, 14); pavementObstacle(0, 0, 6.6); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3; fogGlow(s, () => s.ico(Math.cos(a) * 6.3, CURB_H + 1.2, Math.sin(a) * 6.3, 0.28, FOG.globe), -2); s.box(Math.cos(a) * 6.3, CURB_H + 0.7, Math.sin(a) * 6.3, 0.12, 0.8, 0.12, FOG.red); } },
  fogMast(r, _g, s) { const R = r.r as number; pavementObstacle(0, 0, R); for (let i = 0; i < 9; i++) { const a = i * Math.PI / 4.5; fogHydrangea(s, Math.cos(a) * (R + 0.6), Math.sin(a) * (R + 0.6), 0.85, FOG_BLOOM[i % 4]); } },

  fogSide(r, _g, s, rnd) {
    const h = r.w as number / 2, top = r.top as number, t: Trim = { x0: -h, x1: h, z0: 0, z1: 1, top, high: top, front: 2 };
    if (r.use === "shop") { fogShop(s, t, 2, 0x7a3040, rnd); return; }
    // (A house's side: its gable's triangle stands over the wall, so the sun is in it.)
    fogFront(s, t, 2, (L) => { const x = L / 2, w = Math.min(3.2, L * 0.4); fogBay(s, x, w, 0.8, CURB_H + 0.3, top - 0.1, 3.1, 0x2a8a8c, rnd); s.span(x - w / 2 - 0.15, top - 0.1, -0.95, x + w / 2 + 0.15, top + 0.2, 0, FOG.cream); fogRect(s, 0, top - 0.3, L, top, -0.04, FOG.cream); fogSun(s, x, top + 0.3, L * 0.23, -0.34, 9, FOG.gold, 0x9c2438); });
  },
  fogShoal(r, _g, s) {
    const h = r.half as number, y = CURB_H + 8.6, n = Math.max(3, Math.floor((h * 2 - 2.4) / 2.5)), c = r.c as number;
    for (const z of [-h, h]) { pavementObstacle(0, z, 0.16); s.tubeSeg(0, CURB_H + 4.5, z, 0.09, 9, FOG.red, 5); s.cone(0, CURB_H + 9.3, z, 0.18, 0.7, FOG.gold, 4); }
    cityString(s, 0, y, -h, 0, y, h, { hang: "bulb", colors: [FOG.globe], every: 2.5, sag: 0.6, wire: 0x7a2a20 });
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, z = (u - 0.5) * (h * 2 - 2); fogFish(s, (i % 2 - 0.5) * 0.5, y - 0.6 * 4 * u * (1 - u) - 0.85, z, i % 3 === 1 ? 2.4 : 1.7, Math.PI / 2 * (i % 2 ? 1 : -1) + 0.5, FOG_FISH[(i + c) % 6]); }
    overhead(-0.9, 0.4 - h, 0.9, h - 0.4, true);
  },
  fogPortal(r, _g, s) {
    const h = r.half as number, y = CURB_H;
    for (const z of [-h, h]) { pavementObstacle(0, z, 0.3); for (const [a, b, w] of [[0, 4, 0.5], [4, 7.6, 0.42], [7.6, 10.4, 0.34]]) s.box(0, y + (a + b) / 2, z, w, b - a, w, FOG.red); fogGlow(s, () => s.ico(0, y + 10.8, z, 0.36, 0xff5a3a)); }
    for (const [a, d] of [[6.7, 0.6], [9.4, 0.5]]) s.box(0, y + a, 0, 0.36, d, h * 2, FOG.red);
    for (const k of [-1, 1]) for (const q of [-1, 1]) s.boxR(0, y + 8.05, k * h / 2, 0.14, 0.18, Math.hypot(h, 2.1), FOG.red, q * Math.atan2(2.1, h), 0, 0);
    for (const k of [-1, 1]) { const m = s.mark(); fogSun(s, 0, y + 9.7, 1.7, -0.2, 9, FOG.gold, FOG.red); s.transformFrom(m, { ox: 0, oz: 0, rot: k * Math.PI / 2 }); }
    fogGlow(s, () => { for (let i = 1; i < 8; i++) for (const k of [-1, 1]) s.box(k * 0.2, y + 6.3, (i / 4 - 1) * h, 0.12, 0.2, 0.2, FOG.globe); });
    overhead(-0.4, 0.4 - h, 0.4, h - 0.4, true);
  },
  fogTub(r, _g, s) {
    const c = r.c as number; pavementObstacle(0, 0, 0.6);
    s.cyl(0, CURB_H + 0.3, 0, 0.58, 0.6, FOG.red, 8); fogHydrangea(s, 0.1, 0, 0.62, c, CURB_H + 0.5); s.ico(-0.34, CURB_H + 1.0, 0.1, 0.42, shade(c, 1.2), 0.8, 2);
    s.tubeSeg(0, CURB_H + 1.4, 0.2, 0.05, 2.2, FOG.red, 4); fogGlow(s, () => s.ico(0, CURB_H + 2.65, 0.2, 0.26, FOG.globe), -2);
  },
  // A picture set in the pavement, its foot to the road.
  fogWalk(r, _g, s) { const w = 1.9, h = 1.13, y = CURB_H + 0.025; s.span(-w - 0.1, CURB_H - 0.1, -h - 0.1, w + 0.1, y - 0.012, h + 0.1, FOG.gold); s.quad([w, y, -h], [-w, y, -h], [-w, y, h], [w, y, h], 0xffffff, fogPanel(r.f as number)); },
  fogGarden(r, _g, s, rnd) {
    const n = r.n as number, c = r.c as number, m = Math.max(1, Math.round(n / 1.5));
    for (const y of [0.3, 0.8]) s.box(0, CURB_H + y, -0.6, n, 0.08, 0.08, FOG.red); for (let i = 0; i <= m; i++) s.box((i / m - 0.5) * (n - 0.1), CURB_H + 0.5, -0.6, 0.12, 1.0, 0.12, FOG.red);
    for (let i = 0; i < m; i++) fogHydrangea(s, ((i + 0.5) / m - 0.5) * n, 0.1 + rnd() * 0.15, 0.6 + rnd() * 0.22, FOG_BLOOM[(c + (i % 2)) % 4]);
    for (const k of [-1, 1]) fogGlow(s, () => s.ico(k * (n / 2 - 0.05), CURB_H + 1.2, -0.6, 0.2, FOG.globe), -2);
  },
  fogTopiary(r, _g, s) {
    const y = CURB_H, g = 0x2f8a4c; s.cyl(0, y + 0.2, 0, 2.9, 0.4, FOG.red, 10); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; s.ico(Math.cos(a) * 2.3, y + 0.55, Math.sin(a) * 2.3, 0.5, FOG_BLOOM[((r.c as number) + i % 2) % 4], 0.7, a); }
    fogWhale(s, 5.4, g, 0x7ac070, -1, 0, y + 2.4, 0);
    fogGlow(s, () => { for (let i = 0; i < 6; i++) s.box(Math.cos(i * 1.05 + 0.5) * 2.6, y + 0.75, Math.sin(i * 1.05 + 0.5) * 2.6, 0.2, 0.2, 0.2, FOG.globe); });
  },
  fogRoof(r, _g, s) {
    const y = r.y as number, k = r.what as number;
    if (k === 0) { // a gold whale on a red frame, its two faces the same
      for (const x of [-1.4, 1.4]) s.box(x, y + 0.8, 0, 0.16, 1.6, 0.16, FOG.red); s.box(0, y + 1.5, 0, 3.6, 0.16, 0.3, FOG.red); fogWhale(s, 4.8, FOG.gold, FOG.cream, -6, 0, y + 2.7, 0);
    } else if (k === 1) { // a cupola of stained glass
      s.box(0, y + 0.4, 0, 2.5, 0.8, 2.5, FOG.cream); fogGlow(s, () => { for (let i = 0; i < 4; i++) s.box([0.55, -0.55, -0.55, 0.55][i], y + 1.7, [0.55, 0.55, -0.55, -0.55][i], 1.08, 1.8, 1.08, FOG_GLASS[i]); });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box(a * 1.1, y + 1.7, b * 1.1, 0.18, 1.8, 0.18, FOG.cream); s.cone(0, y + 3.7, 0, 1.95, 2.2, FOG_HATS[0], 8); s.cone(0, y + 5.2, 0, 0.15, 1.1, FOG.gold, 4);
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
  for (const k of [-1, 1]) { s.box(l * 0.33, r * 0.22, k * r * 0.72, l * 0.035, l * 0.035, 0.1, FOG.ink); }
  s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}
function fogOctopus(s: Batch, y: number, c: number) {
  fogGlow(s, () => {
    s.ico(0, y + 1.9, 0, 1.45, c, 1.15); s.cyl(0, y + 0.7, 0, 1.2, 1.2, c, 7);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.2, u = Math.cos(a), v = Math.sin(a); s.boxR(u * 1.6, y + 0.45, v * 1.6, 1.5, 0.42, 0.46, c, 0, -a, -0.3); s.boxR(u * 2.45, y + 0.75, v * 2.45, 1.0, 0.3, 0.34, shade(c, 1.2), 0, -a, 0.9); s.ico(u * 2.6, y + 1.2, v * 2.6, 0.26, FOG.gold); }
  });
  for (const f of [0, Math.PI]) for (const k of [-1, 1]) { const x = k * 0.55, z = Math.cos(f) * 1.28; s.ico(x, y + 2.2, z, 0.34, 0xffffff); s.box(x, y + 2.2, z + Math.cos(f) * 0.3, 0.2, 0.3, 0.12, FOG.ink); }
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
  fogTowers(b, FOG.red, 0);
  for (const x of [-FOG_LEG, FOG_LEG]) {
    for (let i = 0; i < 18; i++) { const z0 = -20.6 + 41.2 * i / 18, z1 = -20.6 + 41.2 * (i + 1) / 18, y0 = fogCable(z0), y1 = fogCable(z1); b.boxR(x, (y0 + y1) / 2, (z0 + z1) / 2, 0.36, 0.36, Math.hypot(z1 - z0, y1 - y0) + 0.2, FOG.red, -Math.atan2(y1 - y0, z1 - z0), 0, 0); }
    for (let z = -18; z <= 18; z += 3) { const y = fogCable(z); if (Math.abs(Math.abs(z) - FOG_TZ) > 1 && y > 2.5) b.box(x, (y + 1) / 2, z, 0.16, y - 1, 0.16, FOG.red); }
    for (const z of [-FOG_TZ, FOG_TZ]) b.cone(x, FOG_TOWER + 1, z, 0.9, 2, FOG.gold, 4, 0, Math.PI / 4);
  }
}
// The glasshouse: a long hall of glass ribbed in white with a dome over its middle, its length along z.
function fogGlasshouse(b: Batch, lit: boolean) {
  const w = lit ? 0.06 : 0, P = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r], c = (i: number) => (lit ? [0x5fd8b8, 0x9cf0cc][i % 2] : [0x8fd8d0, 0xd8f4ee][i % 2]);
  for (let i = 0; i < 8; i++) { const a = Math.PI * i / 8, e = Math.PI * (i + 1) / 8, [x0, y0] = P(a, 5 + w), [x1, y1] = P(e, 5 + w); for (let k = 0; k < 6; k++) { const z0 = -14 + k * 14 / 3, z1 = z0 + 14 / 3, o = [x0 + x1, y0 + y1, 0] as const; b.tri(x0, y0 + 2, z0, x1, y1 + 2, z0, x1, y1 + 2, z1, c(i + k), o); b.tri(x0, y0 + 2, z0, x1, y1 + 2, z1, x0, y0 + 2, z1, c(i + k), o); } for (const k of [-1, 1]) b.tri(x0, y0 + 2, k * (14 + w), x1, y1 + 2, k * (14 + w), 0, 2, k * (14 + w), c(i), [0, 0, k]); }
  for (const x of [-5 - w, 5 + w]) for (let k = 0; k < 6; k++) b.box(x, 1, -14 + (k + 0.5) * 14 / 3, 0.1, 2, 4.4, c(k));
  b.cyl(0, 4.5, 0, 6.6 + w, 9, c(0), 12);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const a = i * Math.PI / 6, e = a + Math.PI / 6, R = [7, 6, 3.9, 1.2][j] + w, S = [7, 6, 3.9, 1.2][j + 1] + w, y = [9, 13, 16.2, 17.8], [x0, z0] = P(a, R), [x1, z1] = P(e, R), [x2, z2] = P(e, S), [x3, z3] = P(a, S), o = [x0 + x1, 4, z0 + z1] as const; b.tri(x0, y[j], z0, x1, y[j], z1, x2, y[j + 1], z2, c(i + j), o); b.tri(x0, y[j], z0, x2, y[j + 1], z2, x3, y[j + 1], z3, c(i + j), o); }
  b.cyl(0, 19, 0, 1.2 + w, 2.6, c(1), 8);
  if (lit) return;
  b.cyl(0, 9, 0, 7.25, 0.5, 0xfafafa, 12); b.cone(0, 21.2, 0, 1.6, 2, FOG.red, 8); b.cone(0, 22.8, 0, 0.2, 1.8, FOG.gold, 4);
  for (let k = 0; k <= 6; k++) for (const x of [-5.1, 5.1]) b.box(x, 1.1, -14 + k * 14 / 3, 0.3, 2.2, 0.3, 0xfafafa);
}
// The red mast on the hill of the middle of town: three legs that meet at a waist and part again in prongs.
const FOG_MAST = [[0, 9], [26, 3.2], [38, 3.2], [64, 5.6]];
function fogMastBody(b: Batch) {
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
    const a = i * Math.PI * 2 / 3 + 0.4, [y0, r0] = FOG_MAST[k], [y1, r1] = FOG_MAST[k + 1], n = k === 1 ? 2 : 3;
    for (let j = 0; j < n; j++) { const p = (u: number) => [Math.cos(a) * (r0 + (r1 - r0) * u), y0 + (y1 - y0) * u, Math.sin(a) * (r0 + (r1 - r0) * u)], s = p(j / n), e = p((j + 1) / n), w = 1.5 - k * 0.3; b.boxR((s[0] + e[0]) / 2, (s[1] + e[1]) / 2, (s[2] + e[2]) / 2, w, Math.hypot(e[0] - s[0], e[1] - s[1], e[2] - s[2]) + 0.2, w, (j + k) % 2 ? FOG.cream : FOG.red, 0, -a, Math.atan2(r0 - r1, y1 - y0)); }
  }
  for (const [y, r] of [[13, 6.6], [26, 4], [38, 4], [50, 5]]) b.cyl(0, y, 0, r, 1, FOG.red, 6, 0, 0, 0.4);
}
// The town's foghorn, a brass horn on a red tower, which points over the river (its mouth at +x).
const FOG_HORN = [[0, 0], [0.16, 0.02], [0.18, 0.4], [0.3, 0.62], [0.56, 0.84], [1, 1]] as const;
function fogHorn(b: Batch, lit: boolean) {
  const g = lit ? 1.03 : 1, y = 17.5;
  b.pod("fogHorn", FOG_HORN, -8, y, 0, 16, 4.2 * g, 4.2 * g, lit ? 0xd88a18 : FOG.gold, 10); b.cyl(8.02, y, 0, 3.7, 0.1, lit ? 0xffd060 : 0x8a4a1c, 10, 0, Math.PI / 2);
  if (lit) { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; b.box(8.1, y + Math.sin(a) * 4.2, Math.cos(a) * 4.2, 0.5, 0.5, 0.5, 0xffe9b0); } return; }
  for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.boxR(p * 2.6, 8.4, q * 2.6, 0.6, 17, 0.6, FOG.red, -q * 0.09, 0, p * 0.09);
  for (const h of [5, 11, 16]) b.box(0, h, 0, 6.2 - h * 0.16, 0.5, 6.2 - h * 0.16, h === 16 ? FOG.cream : FOG.red);
  b.cyl(-8.2, y, 0, 1.2, 1.2, FOG.red, 8, 0, Math.PI / 2);
}

// ---- what moves ---------------------------------------------------------------------------------------
// A jellyfish of lit paper, its bell at the origin.
function fogJelly(b: Batch) {
  fogGlow(b, () => {
    b.lathe("fogBell", [[0.9, 0], [1, 0.18], [0.82, 0.62], [0.42, 0.92], [0, 1]], 0, 0, 0, 1.5, 1.7, 0xff7ac0, 9); b.lathe("fogBell", [[0.9, 0], [1, 0.18], [0.82, 0.62], [0.42, 0.92], [0, 1]], 0, -0.18, 0, 1.62, 0.5, 0xffd0e4, 9);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a), z = Math.sin(a); b.boxR(x * 0.85, -1.0, z * 0.85, 0.16, 1.8, 0.16, i % 2 ? 0x8a9cff : 0xffc0e0, 0, -a, 0.14); b.boxR(x * 0.8, -2.5, z * 0.8, 0.12, 1.4, 0.12, i % 2 ? 0x8a9cff : 0xffc0e0, 0, -a, -0.2); }
  });
}
// A round of whales on poles under a striped roof.
function fogCarousel(b: Batch) {
  const P = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r];
  b.cyl(0, 0.75, 0, 5.2, 0.3, FOG.cream, 12); b.cyl(0, 3, 0, 1.1, 4.6, FOG.gold, 8);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, [x, z] = P(a, 5.9), [u, v] = P(a + Math.PI / 8, 5.9), c = i % 2 ? FOG.cream : FOG.red; b.aux.set(0, 0, -6); b.tri(x, 5.4, z, u, 5.4, v, 0, 8.4, 0, c, [x + u, 8, z + v], true); b.tri(x, 4.7, z, u, 4.7, v, u, 5.4, v, i % 2 ? FOG.gold : 0x2fc0b4, [x + u, 0, z + v], true); b.tri(x, 4.7, z, u, 5.4, v, x, 5.4, z, i % 2 ? FOG.gold : 0x2fc0b4, [x + u, 0, z + v], true); b.aux.set(0, 0, -1); }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, [x, z] = P(a, 3.9); b.tubeSeg(x, 3.1, z, 0.08, 4.6, FOG.gold, 4); fogWhale(b, 2.9, FOG_FISH[i], FOG.cream, -6, x, 2.3 + (i % 2) * 0.6, z, -a - Math.PI / 2, 6); }
  b.cone(0, 8.8, 0, 0.3, 1.4, FOG.gold, 5);
}
// The river's serpent, which swims in a ring about the origin with its head up and its humps out of the water.
function fogSerpent(b: Batch) {
  const R = 11, at = (a: number) => [Math.cos(a) * R, Math.sin(a) * R];
  fogGlow(b, () => {
    for (let h = 0; h < 5; h++) for (let i = 0; i < 7; i++) {
      const a = 0.75 + h * 0.92 + i * 0.1, e = a + 0.1, r = 0.95 - h * 0.12, y = (u: number) => Math.sin(u / 7 * Math.PI) * (3.1 - h * 0.35) - 0.9, [x, z] = at(a), [u, v] = at(e), l = Math.hypot(u - x, v - z, y(i + 1) - y(i));
      const n0 = b.mark(); b.boxR(0, 0, 0, l + 0.25, r * 1.7, r * 1.7, (h + i) % 2 ? 0x1fb08a : 0x2fc4b0, 0, 0, Math.atan2(y(i + 1) - y(i), Math.hypot(u - x, v - z))); if (i > 0 && i < 6) b.cone(0, r + 0.35, 0, 0.45, 1, FOG.gold, 4);
      b.transformFrom(n0, { ox: (x + u) / 2, oz: (z + v) / 2, rot: Math.atan2(-(v - z), u - x) }); b.liftFrom(n0, (y(i) + y(i + 1)) / 2);
    }
    // (Its neck and head, which look the way it swims.)
    const [x, z] = at(0.25); b.tubeSeg(x, 1.6, z, 0.75, 5.2, 0x2fc4b0, 7); b.ico(x + 0.35, 4.6, z - 1.0, 1.35, 0x2fc4b0, 0.85); b.box(x + 0.5, 4.2, z - 2.5, 1.3, 0.8, 1.8, 0x1fb08a);
    for (const k of [-1, 1]) { b.cone(x + k * 0.7, 6.0, z - 0.5, 0.3, 1.3, FOG.gold, 4); b.ico(x + 0.4 + k * 0.9, 5.2, z - 1.6, 0.36, 0xfff6d0); }
  });
}
// The whales' way over the town, above its straight avenues, and over the bridge with room to spare.
const fogWay = new MoverPath([[-51, -531], [-51, 609], [69, 609], [69, -531]], true);
function fogSwim(t: number, i: number, p: MoverPose) {
  const s = t * 5 + i * fogWay.length / 7, a = { ...p }, b = { ...p };
  fogWay.at(s - 9, a); fogWay.at(s + 9, b);
  p.x = (a.x + b.x) / 2; p.z = (a.z + b.z) / 2; p.yaw = Math.atan2(a.z - b.z, b.x - a.x);
  p.y = 20.5 + Math.sin(t * 0.5 + i * 2) * 1.1 + (p.x < 0 ? 13 * Math.exp(-(((p.z - 339) / 34) ** 2)) : 0); p.pitch = Math.cos(t * 0.5 + i * 2) * 0.1;
}
// The skyline: dark hills, a bank of mist all round their feet, and the bridge's big sister out of it.
function fogSky(b: Batch, B: BackdropKit) {
  B.ridge(50, 125, 0x4f6f8a, B.R + 160, 60);
  for (let i = 0; i < 54; i++) { const a = i / 54 * Math.PI * 2, [x, z] = B.at(a, B.R - 20 - (i % 3) * 25); b.ico(x, 4, z, 62 + B.rnd() * 26, B.haze(i % 2 ? 0xf4f8fb : 0xdfe8ef, 0.12), 0.42, i); }
  // (After dark the mist has the town's light on it, and windows show along the hills.)
  for (let i = 0; i < 54; i++) { const a = i / 54 * Math.PI * 2, [x, z] = B.at(a, B.R - 45 - (i % 3) * 25); B.glow.ico(x, 2, z, 62, i % 2 ? 0x2a3566 : 0x3a2c5c, 0.42, i); }
  for (let i = 0; i < 160; i++) { const [x, z] = B.at(i * 2.4, B.R - 5); B.glow.box(x, 34 + (i * 17 % 46), z, 2.6, 2.6, 2.6, i % 4 ? 0xffc870 : 0xff7a5a); }
  const n = 44, w = 0.75, red = B.haze(FOG.red, 0.12);
  for (const a0 of [-1.5, 1.7]) {
    for (let i = 0; i < n; i++) { const u = i / n, a = a0 + (u - 0.5) * w, [x, z] = B.at(a, B.R - 10), v = (u - 0.5) / 0.22, y = Math.abs(v) < 1 ? 62 + 84 * v * v : 146 - 92 * (Math.abs(v) - 1) / 1.27, l = B.R * w / n * 1.12; B.glow.box(x, y + 4, z, 3.4, 3.4, 4, 0xffd890, -a); B.glow.box(x, 48, z, l, 3, 9, 0x7a2014, -a + Math.PI / 2); b.box(x, 48, z, l, 6, 8, red, -a + Math.PI / 2); b.box(x, y, z, l, 4, 3, red, -a + Math.PI / 2); if (i % 2) b.box(x, (48 + y) / 2, z, 1.4, y - 48, 1.4, red, -a); }
    for (const k of [-1, 1]) { const a = a0 + k * 0.22 * w, [x, z] = B.at(a, B.R - 12); B.glow.box(x, 156, z, 9, 7, 9, 0xff3a24, -a); for (const y of [30, 70, 100, 131]) B.glow.box(x, y, z, 8.4, 24, 22, 0x8a2416, -a); for (const q of [-8, 8]) b.box(x - Math.sin(a) * q, 76, z + Math.cos(a) * q, 7, 152, 7, red, -a); for (const y of [86, 116, 146]) b.box(x, y, z, 6, 6, 18, red, -a); }
  }
}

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
      for (const x of [-FOG_LEG, FOG_LEG]) { for (let z = -19.5; z <= 19.5; z += 1.5) b.box(x, fogCable(z) + 0.4, z, 0.34, 0.34, 0.34, 0xffe0a0); for (const z of [-FOG_TZ, FOG_TZ]) { b.box(x, FOG_TOWER + 0.6, z, 1.3, 0.9, 1.3, 0xff3a2a); for (const y of [4, 12.5, 19.5]) for (const k of [-1, 1]) b.box(x, y, z + k * 1.15, 1.1, 5, 0.1, 0xb83424); } }
      for (const z of [-FOG_TZ, FOG_TZ]) for (const y of [8.6, 16.4, 22.6]) for (const k of [-1, 1]) b.box(0, y, z + k * 0.5, 19, 0.8, 0.1, 0xd8452c);
    } },
    { name: "glasshouse", at: FOG_AT.hall, draw: (b) => fogGlasshouse(b, false), lights: (b) => fogGlasshouse(b, true) },
    { name: "mast", at: FOG_AT.mast, draw: fogMastBody, lights(b) { for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.4; b.box(Math.cos(a) * 5.6, 64.6, Math.sin(a) * 5.6, 1.6, 1.6, 1.6, 0xff3a2a); } for (const [y, r] of [[13, 6.9], [26, 4.3], [38, 4.3], [50, 5.3]]) for (let i = 0; i < 12; i++) b.box(Math.cos(i * 0.524) * r, y, Math.sin(i * 0.524) * r, 0.6, 0.7, 0.6, 0xffc860); } },
    { name: "foghorn", at: FOG_AT.horn, draw: (b) => fogHorn(b, false), lights: (b) => fogHorn(b, true) },
    { name: "octopus", at: FOG_AT.octopus, draw(b) { fogOctopus(b, 0, 0xe8506a); b.scaleFrom(0, 4.2, 0, 0, 0); }, lights(b) { const n0 = b.mark(); b.ico(0, 1.9, 0, 1.49, 0xc83a58, 1.15); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.2; b.ico(Math.cos(a) * 2.6, 1.2, Math.sin(a) * 2.6, 0.3, 0xffd060); b.boxR(Math.cos(a) * 1.6, 0.45, Math.sin(a) * 1.6, 1.55, 0.46, 0.5, 0xa82c48, 0, -a, -0.3); } for (const z of [-1, 1]) for (const x of [-0.55, 0.55]) b.ico(x, 2.2, z * 1.3, 0.35, 0xffffff); b.scaleFrom(n0, 4.2, 0, 0, 0); } },
  ],
  movers: () => [
    { n: 7, reach: 260, draw(b) { [0xff6a4a].forEach((c) => fogWhale(b, 9, c, FOG.cream, -6, 0, 0, 0, 0, 10)); }, pose: fogSwim },
    { n: 10, reach: 180, draw: fogJelly, pose(t, i, p) { const a = FOG_AT.jelly[i]; p.x = a[0] + Math.sin(t * 0.21 + i) * 3; p.z = a[1] + Math.cos(t * 0.17 + i * 2) * 3; p.y = 17 + (i % 3) * 2 + Math.sin(t * 0.6 + i * 1.7) * 1.4; p.yaw = t * 0.2 + i; p.roll = Math.sin(t * 0.8 + i) * 0.1; } },
    { n: 1, reach: 200, draw: fogCarousel, pose(t, _i, p) { p.x = FOG_AT.round[0]; p.z = FOG_AT.round[1]; p.yaw = t * 0.45; p.y = 0.2; } },
    { n: 2, reach: 220, draw: fogSerpent, pose(t, i, p) { p.x = i ? 39 : -21; p.z = 339; p.y = -1.3 + Math.sin(t * 0.7 + i) * 0.25; p.yaw = t * 0.16 + i * 2; } },
  ],
  smoke: () => [{ x: FOG_AT.horn[0] - 8, y: 18.5, z: FOG_AT.horn[1], size: 1.1, c: 0xf4f6f8, kind: "steam" }, { x: FOG_AT.hall[0], y: 23, z: FOG_AT.hall[1], size: 0.9, c: 0xf4f6f8, kind: "steam" }],
};
// An apartment court: two bays and a stepped front with a sun.
function fogCourt(s: Batch, r: Recipe, t: Trim, rnd: FogRnd) {
  const wall = r.wall as number, top = t.top, H = (r.floors as number);
  fogFront(s, t, t.front, (L) => {
    const D = fogDoor(L), cw = L / D.n, cols = [...Array(D.n).keys()].filter((i) => i !== D.col);
    for (const i of fogLean() ? [cols[0]] : [cols[0], cols[cols.length - 1]]) { const x = cw * (i + 0.5); fogBay(s, x, 2.9, 0.85, CURB_H + 0.3, top - 0.1, (top - 0.4 - CURB_H) / H, wall, rnd); fogGable(s, x - 1.65, x + 1.65, top - 0.1, 2.7, 0.85, 2.2, FOG_HATS[i % 4], wall); }
    s.span(0, top - 0.3, -0.3, L, top + 0.9, -0.02, FOG.cream); fogSunBack(s, L / 2, top + 0.92, 2.2); fogHood(s, D.x);
  });
}

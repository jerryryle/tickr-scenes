// Saguaro Springs's own drawing (docs/long-day-cities.md, "A city's own dressing"): an adobe town round its
// hot springs. Its trim plasters every stock wall and gives it painted doors, windows, murals, beam
// ends and paper lanterns; its recipes are its cactus, its springs and what stands in its streets.
// Every top-level name starts with "sag", "SAG" or "Sag", since the build joins all modules in one scope.
import type { BackdropKit, CityDress } from "../citydress.ts";
import type { CityMark, CityMover } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { PK } from "../cityprobes.ts";
import { shade } from "../colour.ts";
import { CITY_TRIM } from "../contents.ts";
import type { Recipe, Trim } from "../contents.ts";
import { frontDoor, pavementObstacle } from "../decor.ts";
import { FACADE, PANEL_H, PANEL_W, panelTile } from "../facadetiles.ts";
import { Batch } from "../geom.ts";
import { DOCK_PLATFORM, GARAGE_DOOR, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { PLACED, toTile } from "../placed.ts";
import { GARAGE_H } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { SmokeSource } from "../stacksmoke.ts";

const SAG_WOOD = 0x5a3a24, SAG_BLUE = 0x2a6fa8, SAG_TURQ = 0x1fa39a, SAG_PALE = 0xf4ead8;
const SAG_PAPER = 0xffb04a, SAG_WATER = 0x2fd0c0, SAG_GREEN = [0x4f8a4a, 0x5f9a50, 0x457c52];
const SAG_BLOOM = [0xe8307f, 0xf2c230, 0xff6a3c, 0xd03aa0];
const SAG_GLOWS = -6;   // (the tag of what shines in its own colour after dark: facade.ts)

// ---- walls ----------------------------------------------------------------------------------------
// The pieces of the painted sheet (src_world/art/panel-desert-saguaro-springs.ts): left, top, width, height in pixels.
const SAG_ART = {
  sun: [0, 0, 50, 46], bloom: [52, 0, 50, 46], bird: [104, 0, 50, 46], chilli: [156, 0, 46, 46], door: [204, 0, 25, 46], glassDoor: [231, 0, 25, 46],
  balloons: [0, 48, 62, 33], quail: [64, 48, 62, 33], pickup: [128, 48, 62, 33], moon: [192, 48, 62, 33],
  pots: [0, 83, 38, 33], books: [40, 83, 38, 33], window: [80, 83, 25, 33], runner: [107, 83, 62, 33], bath: [171, 83, 62, 33],
  sign0: [0, 118, 127, 16], sign1: [129, 118, 127, 16], sign2: [0, 136, 127, 16], sign3: [129, 136, 127, 16],
} as const;
type SagArt = keyof typeof SAG_ART;
const SAG_SIGNS: SagArt[] = ["sign0", "sign1", "sign2", "sign3"];
// The pictures in the order a wall shows them, so that no two alike hang side by side; those that fill a square; and a shop's windows.
const SAG_ROW: SagArt[] = ["balloons", "bloom", "pickup", "bird", "moon", "chilli", "quail", "sun", "bath", "window", "runner"];
const SAG_SQUARES: SagArt[] = ["sun", "bird", "chilli", "bloom"], SAG_GOODS: SagArt[] = ["pots", "bird", "books", "pots", "chilli", "books", "bloom", "pots", "sun"];
const SAG_TILE = panelTile("desert-saguaro-springs", "lit");

// One side of a box of walls, its u running left to right as seen from outside (facade.ts facadeBox's
// sides), and `at` the point u along it and n m proud.
interface SagSide { L: number; at(u: number, n: number): [number, number] }
function sagSide(t: { x0: number; z0: number; x1: number; z1: number }, k: number): SagSide {
  const c = [[t.x0, t.z1], [t.x1, t.z1], [t.x1, t.z0], [t.x0, t.z0]], [ax, az] = c[k], [bx, bz] = c[(k + 1) % 4], L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
  return { L, at: (u, n) => [ax + ux * u - uz * n, az + uz * u + ux * n] };
}
function sagFlat(s: Batch, S: SagSide, u0: number, u1: number, y0: number, y1: number, n: number, c: number, tile: number, a0 = 0, aLen = 1, v0 = 0, vLen = 1) {
  const [ax, az] = S.at(u0, n), [bx, bz] = S.at(u1, n);
  s.wall(ax, az, bx, bz, y0, y1, c, tile, a0, aLen, v0, vLen);
}
// Plaster over a side of a building, from y0 to y1, with a band of bright paint at its foot.
const sagPlaster = (s: Batch, S: SagSide, y0: number, y1: number, c: number) => { const y = y0 + 0.65; sagFlat(s, S, 0, S.L, y, y1, 0.03, c, FACADE.BLANK, 0, S.L / 3.4, 0, (y1 - y) / 3.4); sagFlat(s, S, 0, S.L, y0, y, 0.03, sagFoot(c), FACADE.BLANK, 0, 1, 0, 0.2); };
// What `draw` puts in a batch, its colours times k: over 1 they hold up in the shade and at dusk, before the lamps are lit.
let sagSpare: Batch | null = null;
function sagBright(s: Batch, k: number, draw: (b: Batch) => void) { const b = sagSpare ??= new Batch(); draw(b); const m = b.take(); for (let i = 0; i < m.col.length; i++) m.col[i] *= k; s.stamp(m, 0, 0, 0, 0); }
// A piece of the sheet on a side, its middle u along and its foot y up.
function sagArt(s: Batch, S: SagSide, art: SagArt, u: number, y: number, w: number, h: number, flip = false, n = 0.06) {
  const [x, top, pw, ph] = SAG_ART[art], a = x / PANEL_W, l = pw / PANEL_W;
  sagBright(s, 1.5, (b) => sagFlat(b, S, u - w / 2, u + w / 2, y, y + h, n, 0xffffff, SAG_TILE, flip ? a + l : a, flip ? -l : l, 1 - (top + ph) / PANEL_H, ph / PANEL_H));
}
// Pictures at eye level along a side from a to b, one about every `gap` m, the v-th of SAG_ROW first.
function sagRow(s: Batch, S: SagSide, a: number, b: number, v: number, gap = 3.9, n = 0.06) {
  const m = Math.max(1, Math.round((b - a) / gap)), slot = (b - a) / m;
  for (let i = 0; i < m && slot > 1.2; i++) { const art = slot < 2 ? "window" : SAG_ROW[(v + i) % 11], asp = SAG_ART[art][2] / SAG_ART[art][3], h = Math.min(gap * 0.62, (slot - 0.4) / asp); sagArt(s, S, art, a + (i + 0.5) * slot, CURB_H + 0.85, h * asp, h, false, n); }
}
// The colour of the band along the foot of a wall.
const sagFoot = (wall: number) => [SAG_BLUE, SAG_TURQ, 0xd8584a, 0xb8447a][(wall ^ wall >> 9) & 3];
// An upright box on a side from u0 to u1, its back on the wall and left out with its foot and, unless `top`, its top.
function sagBlock(s: Batch, S: SagSide, u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, c: number, top = true, glow = false) {
  const P = (u: number, y: number, n: number) => { const [x, z] = S.at(u, n); return [x, y, z]; }, tag = glow ? SAG_GLOWS : -1;
  s.quad(P(u0, y0, n1), P(u1, y0, n1), P(u1, y1, n1), P(u0, y1, n1), c, tag);
  s.quad(P(u0, y0, n0), P(u0, y0, n1), P(u0, y1, n1), P(u0, y1, n0), c, tag);
  s.quad(P(u1, y0, n1), P(u1, y0, n0), P(u1, y1, n0), P(u1, y1, n1), c, tag);
  if (top) s.quad(P(u0, y1, n1), P(u1, y1, n1), P(u1, y1, n0), P(u0, y1, n0), c, tag);
}
// A battered pier against a side: broad at its foot and flush with the wall at its top.
function sagPier(s: Batch, S: SagSide, u: number, w: number, y1: number, out: number, c: number) {
  const P = (a: number, y: number, n: number) => { const [x, z] = S.at(a, n); return [x, y, z]; }, y0 = CURB_H, a = u - w / 2, b = u + w / 2;
  s.quad(P(a, y0, out), P(b, y0, out), P(b, y1, 0.06), P(a, y1, 0.06), c, -1);
  for (const [e, o] of [[a, -1], [b, 1]]) { const [fx, , fz] = P(e + o, 0, 0), [gx, , gz] = P(e, 0, 0), A = P(e, y0, 0), B = P(e, y0, out), C = P(e, y1, 0.06); s.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], c, [fx - gx, 0, fz - gz]); }
}
// A lantern on a wall at eye level.
const sagSconce = (s: Batch, S: SagSide, u: number, y: number) => { sagBlock(s, S, u - 0.17, u + 0.17, y, y + 0.42, 0, 0.3, SAG_PAPER, false, true); sagBlock(s, S, u - 0.23, u + 0.23, y + 0.42, y + 0.52, 0, 0.36, SAG_WOOD); };

// The space between lamps, which is wider in a chunk whose trim nears its limit, so that every building has some.
const sagLean = (near: number, far: number) => CITY_TRIM.used > 1500 ? far : near;

// Paper lanterns standing along the foot of a front, clear of its door at du, and a swag of small coloured lamps at y.
function sagGlow(s: Batch, S: SagSide, du: number, y: number) {
  for (let i = 0, n = Math.max(2, Math.round(S.L / sagLean(2.6, 5))); i < n; i++) { const u = S.L * (i + 0.5) / n; if (Math.abs(u - du) > 1.15) sagBlock(s, S, u - 0.14, u + 0.14, CURB_H, CURB_H + 0.42, 0, 0.26, SAG_PAPER, false, true); }
  for (let i = 0, n = Math.max(4, Math.round(S.L / sagLean(1.1, 2))), span = n / Math.max(1, Math.round(S.L / 5)); i < n; i++) { const u = S.L * (i + 0.5) / n, k = (i + 0.5) % span / span * 2 - 1, v = y - 0.4 * (1 - k * k), [ax, az] = S.at(u - 0.09, 0.12), [bx, bz] = S.at(u + 0.09, 0.12); s.quad([ax, v, az], [bx, v, bz], [bx, v + 0.2, bz], [ax, v + 0.2, az], [0xffd070, 0xff6a4a, 0x40d8c8, 0xff70b0][i % 4], SAG_GLOWS); }
}

// What its trim draws on a lot's building, whose front is side 2.
function sagLot(r: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const use = r.use as string, wall = r.wall as number, floors = (r.floors as number | undefined) ?? 1, sides = [0, 1, 2, 3].map((k) => sagSide(t, k)), F = sides[2], L = F.L;
  const high = use === "shop" ? 4.2 : use === "tower" ? 5 : use === "house" ? floors * 3.1 : t.top - CURB_H, bays = Math.max(1, Math.round(L / 3.4)), bw = L / bays, y0 = CURB_H;
  for (const S of sides) sagPlaster(s, S, y0, y0 + high, wall);
  const v = Math.floor(rnd() * 99), d = Math.floor(bays / 2), du = use === "house" ? (d + 0.5) * bw : bays > 1 ? L - L * Math.round(bays / 2) / bays : L / 2;
  for (const k of [0, 1, 3]) sagRow(s, sides[k], 0.3, sides[k].L - 0.3, v + k * 4 + 3);
  if (use === "house") {
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) if (f || i !== d) sagArt(s, F, "window", (i + 0.5) * bw, y0 + 0.95 + f * 3.1, 1.2, 1.6);
    sagArt(s, F, "door", du, y0, 1.15, 2.7);
    if (bw > 2.4) sagSconce(s, F, du + 0.95, y0 + 1.75);
    sagGlow(s, F, du, y0 + 2.85);
  } else if (use === "works") {
    // (A works' or a shop's door stands at du, on the line between two bays: city.ts DRAW.lotBuilding.)
    sagRow(s, F, 0.6, du - 1.5, v, 4.8); sagRow(s, F, du + 1.5, L - 0.6, v + 6, 4.8);
    for (const e of [-1, 1]) if (L > 5) sagSconce(s, F, du + e * 1.4, y0 + 2.1);
    sagGlow(s, F, du, y0 + 5.2);
  } else {
    if (bays > 1) for (let i = 0; i < bays; i++) sagArt(s, F, SAG_GOODS[(i + v) % 9], (i + 0.5) * bw, y0 + 0.75, Math.min(2.15, bw - 1.1), 2.05);
    sagArt(s, F, "glassDoor", du, y0, 1.1, 2.75);
    // A timber porch roof over the pavement, as an awning would be, with lanterns under its edge.
    const [cx, cz] = F.at(L / 2, 0.62), py = y0 + 3.3;
    s.box(cx, py + 0.08, cz, L - 0.5, 0.16, 1.2, SAG_WOOD);
    for (const e of [0.18, 0.82]) sagBlock(s, F, L * e - 0.16, L * e + 0.16, py - 0.46, py - 0.02, 0.75, 1.05, SAG_PAPER, false, true);
    if (L > 5 && rnd() < 0.75) { const w = Math.min(4.7, L - 1); sagArt(s, F, SAG_SIGNS[Math.floor(rnd() * 4)], L / 2, py + 0.18, w, w / 7.94); }
  }
  sagRoofline(s, F, t, wall, rnd, use === "works" || use === "tower" ? 2.8 : 1.9);
  // (No pier where a delivery's door stands at the corner.)
  const D = frontDoor(r.at, t.x0, t.x1, t.z0);
  if (use !== "house") for (const u of [0.38, L - 0.38]) if (!D || Math.abs(u - D[0]) > D[1] + 0.4) sagPier(s, F, u, 0.7, y0 + Math.min(high, 5) * 0.8, 0.34, shade(wall, 0.93));
}
// The roofline over a front: beam ends, a stepped crest, paper lanterns, and bougainvillea over the edge.
function sagRoofline(s: Batch, F: SagSide, t: Trim, wall: number, rnd: () => number, gap: number) {
  const L = F.L, n = Math.max(2, Math.floor((L - 0.6) / sagLean(gap, 5))), top = t.top, lip = top + 0.6, pale = shade(wall, 1.06);
  for (let i = 0; i < n; i++) { const u = L * (i + 0.5) / n; sagBlock(s, F, u - 0.13, u + 0.13, top + 0.06, top + 0.32, 0, 0.5, SAG_WOOD, false); }
  const kind = rnd(), mid = Math.min(L * 0.5, 6), step = (u: number) => kind < 0.45 ? (Math.abs(u - L / 2) < mid * 0.25 ? 1.3 : Math.abs(u - L / 2) < mid / 2 ? 0.7 : 0) : 0;
  const crest = (a: number, b: number, h0: number, h1: number) => { const P = (u: number, y: number, m: number) => { const [x, z] = F.at(u, m); return [x, y, z]; }; sagBlock(s, F, a, b, lip + h0, lip + h1, -0.4, 0.02, pale); s.quad(P(b, lip + h0, -0.4), P(a, lip + h0, -0.4), P(a, lip + h1, -0.4), P(b, lip + h1, -0.4), pale, -1); };
  if (kind < 0.45) { crest(L / 2 - mid / 2, L / 2 + mid / 2, -0.2, 0.7); crest(L / 2 - mid / 4, L / 2 + mid / 4, 0.7, 1.3); }
  if (rnd() < 0.62) { const m = Math.max(2, Math.round(L / sagLean(2.8, 6))); for (let i = 0; i < m; i++) { const u = L * (i + 0.5) / m; sagBlock(s, F, u - 0.17, u + 0.17, lip + step(u), lip + step(u) + 0.46, -0.32, 0, SAG_PAPER, false, true); } }
  else { const c = SAG_BLOOM[rnd() < 0.7 ? 0 : 3], u = rnd() < 0.5 ? 1 : L - 1, [x, z] = F.at(u, -0.25), [x1, z1] = F.at(u + 0.7, 0.05); s.ico(x, lip + step(u) + 0.2, z, 0.95, c, 0.7, u); s.ico(x1, top - 0.35, z1, 0.66, shade(c, 0.85), 1.3, 1); }
}
// On a stock piece whose walls keep their own doors and windows: the roofline, and bright pennants over the pavement.
const sagEdge = (r: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) => {
  if (t.front < 0) return;
  const S = sagSide(t, t.front), n = Math.round(S.L / 0.8);
  sagRoofline(s, S, t, (r.wall as number | undefined) ?? 0xd09a66, rnd, 2);
  if (r.k !== "dock") for (let i = 0; i < n; i++) { const u = (i + 0.5) * S.L / n, y = CURB_H + 3.1 - 0.25 * Math.sin((i % 6 + 0.5) / 6 * Math.PI), [ax, az] = S.at(u - 0.3, 0.4), [bx, bz] = S.at(u + 0.3, 0.4), [cx, cz] = S.at(u, 0.4); s.quad([ax, y, az], [cx, y - 0.65, cz], [bx, y, bz], [cx, y, cz], [0xffd23a, 0xe8307f, 0x1fb8ae, 0xff6a3c][i % 4], SAG_GLOWS); }
};
const sagWorks = (r: Recipe, g: Batch, s: Batch, rnd: () => number, t: Trim) => { sagEdge(r, g, s, rnd, t); const v = Math.floor(rnd() * 99); for (let k = 0; k < 4; k++) if (k !== t.front) { const S = sagSide(t, k); sagRow(s, S, 0.5, S.L - 0.5, v + k * 4, 5.6, 0.12); } };
// A side along a street's frontage from a0 to a1 (shapes.ts frontPt), `p` giving the point a along it and n m out from the wall, and `of` the u at a.
function sagFace(p: (a: number, n: number) => [number, number], a0: number, a1: number): SagSide & { of(a: number): number } {
  const [ax, az] = p(0, 0), [bx, bz] = p(1, 0), [ox, oz] = p(0, 1), turned = (ox - ax) * (az - bz) + (oz - az) * (bx - ax) < 0;
  const of = (a: number) => turned ? a1 - a : a - a0;
  return { L: a1 - a0, of, at: (u, n) => p(turned ? a1 - u : a0 + u, n) };
}
// A dock: a picture on each shut door that no truck uses, lanterns between the doors and stripes along the platform.
function sagDock(r: Recipe, g: Batch, s: Batch, rnd: () => number, t: Trim) {
  sagWorks(r, g, s, rnd, t);
  const L = r.L as DockLayout, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), h = Math.min(H, dw * 2) - 0.2, used = dockUsedBays(L), S = sagFace((a, n) => frontPt(L.side, a, L.wall - n), L.a0, L.a1);
  L.bays.forEach((b, i) => {
    const u = S.of(b), q = S.of(b - dw / 0.82); if (i) sagBlock(s, S, q - 0.16, q + 0.16, P + H + 0.05, P + H + 0.5, 0.35, 0.65, SAG_PAPER, false, true);
    // (docksite.ts buildDockSite says which doors stand part open.)
    if (!used.includes(i) && (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) >= 0.18 || used.some((q) => Math.abs(q - i) <= 1))) sagArt(s, S, SAG_SQUARES[(i + Math.floor(L.look * 997)) % 4], u, P + (H - h) / 2, h, h, false, 0.13);
  });
  for (const [y, q, c] of [[0.3, 0.26, SAG_TURQ], [0.68, 0.14, SAG_PALE]]) sagFlat(s, S, 0.05, S.L - 0.05, y, y + q, L.wall - L.edge + 0.03, c, FACADE.BLANK);
}

// ---- plants ---------------------------------------------------------------------------------------
// A ribbed column, its lower part shining after dark with `glow`.
function sagColumn(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, n: number, turn: number, glow = 0) {
  const dark = shade(c, 0.7), P = (i: number, yy: number, k = 1) => { const a = turn + i / n * Math.PI * 2; return [x + Math.cos(a) * r * k, yy, z + Math.sin(a) * r * k]; }, cap = y + h, mid = y + h * glow;
  for (let i = 0; i < n; i++) {
    const q = i % 2 ? dark : c;
    if (glow) s.quad(P(i + 1, y), P(i, y), P(i, mid), P(i + 1, mid), q, SAG_GLOWS);
    s.quad(P(i + 1, mid), P(i, mid), P(i, cap), P(i + 1, cap), q, -1);
    const a = P(i, cap), b = P(i + 1, cap); s.tri(a[0], a[1], a[2], b[0], b[1], b[2], x, cap + r * 0.9, z, shade(q, 1.15), [a[0] + b[0] - 2 * x, r, a[2] + b[2] - 2 * z]);
  }
}
function sagSaguaro(s: Batch, x: number, y: number, z: number, h: number, c: number, rnd: () => number, lit: boolean) {
  const r = h * 0.058, turn = rnd() * 6, a = rnd() * Math.PI * 2, arms = h > 5.5 ? 2 + Math.floor(rnd() * 2) : 2;
  sagColumn(s, x, y, z, r, h, c, 6, turn, lit ? 0.45 : 0);
  for (let i = 0; i < arms; i++) {
    const d = a + i * (arms === 2 ? Math.PI : 2.1) + rnd() * 0.5, lo = h * (0.32 + 0.13 * i), out = r * 3.1, ax = x + Math.cos(d) * out, az = z + Math.sin(d) * out;
    s.boxR((x + ax) / 2, lo, (z + az) / 2, out + r * 0.9, r * 1.15, r * 1.15, shade(c, 0.85), 0, -d, 0);
    sagColumn(s, ax, lo - r * 0.5, az, r * 0.68, h * (0.26 + rnd() * 0.16), c, 4, turn + i);
  }
}
// A blade or a wand, seen from both sides.
function sagBlade(s: Batch, x: number, y: number, z: number, d: number, out: number, h: number, w: number, c: number, tip?: number) {
  const ux = -Math.sin(d) * w, uz = Math.cos(d) * w, tx = x + Math.cos(d) * out, tz = z + Math.sin(d) * out, k = tip === undefined ? 1 : 0.8, mx = x + Math.cos(d) * out * k, mz = z + Math.sin(d) * out * k;
  for (const f of [-1, 1]) {
    const face = [-Math.cos(d) * f, 0.2 * f, -Math.sin(d) * f] as const;
    s.tri(x + ux, y, z + uz, x - ux, y, z - uz, mx, y + h * k, mz, c, face);
    if (tip !== undefined) s.tri(mx + ux * 1.6, y + h * k - 0.15, mz + uz * 1.6, mx - ux * 1.6, y + h * k - 0.15, mz - uz * 1.6, tx, y + h, tz, tip, face);
  }
}
function sagPlant(s: Batch, v: number, h: number, x: number, y: number, z: number, rnd: () => number) {
  const c = SAG_GREEN[Math.floor(rnd() * 3)];
  if (v < 2) sagSaguaro(s, x, y, z, h, c, rnd, v === 1);
  else if (v === 2) { const a = rnd() * 6; for (let i = 0; i < 8; i++) sagBlade(s, x, y, z, a + i * 0.785, h * (0.22 + 0.16 * rnd()), h * (0.75 + 0.25 * rnd()), 0.1, 0x6d8a48, 0xf04a24); }   // ocotillo
  else if (v === 3) {   // prickly pear: flat pads, in flower
    const a = rnd() * 3, pads: [number, number, number][] = [[0, 0.5, 0.62], [-0.55, 1.15, 0.5], [0.5, 1.25, 0.52], [0.05, 1.75, 0.42]];
    pads.forEach(([u, yy, r], i) => { const d = a + i * 0.8, px = x + Math.cos(a) * u, pz = z + Math.sin(a) * u, q = i % 2 ? c : shade(c, 1.2); for (const f of [-1, 1]) for (let k = 0; k < 4; k++) { const E = (j: number) => { const t = j % 6 * Math.PI / 3; return [px + Math.cos(d) * Math.cos(t) * r * 0.8, y + yy + Math.sin(t) * r, pz + Math.sin(d) * Math.cos(t) * r * 0.8]; }, A = E(0), B = E(k + 1), C = E(k + 2); s.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], q, [-Math.sin(d) * f, 0.1, Math.cos(d) * f]); } if (i) sagBud(s, px, y + yy + r, pz, 0.2, SAG_BLOOM[i % 3]); });
  } else { const a = rnd() * 6; for (let i = 0; i < 9; i++) sagBlade(s, x, y, z, a + i * 0.7, 0.95, 0.75 + (i % 2) * 0.5, 0.17, i % 2 ? 0x7fae9a : 0x6a9a88); if (h > 3) { s.cyl(x, y + h / 2, z, 0.05, h, 0x9a8a4a, 4); s.cone(x, y + h * 0.8, z, 0.42, h * 0.45, 0xf2d040, 5); } }   // agave, in flower
}

// ---- recipes --------------------------------------------------------------------------------------
// A glazed pot with a plant in it.
function sagPot(s: Batch, x: number, z: number, r: number, c: number, bloom: number, rnd: () => number) {
  s.tubeSeg(x, CURB_H + r * 0.7, z, r * 0.85, r * 1.4, c, 6); s.tubeSeg(x, CURB_H + r * 1.5, z, r * 1.1, r * 0.3, shade(c, 1.25), 6);
  s.ico(x, CURB_H + r * 2, z, r * 1.05, 0x4f8a4a, 0.9, rnd() * 6); for (let i = 0; i < 4; i++) sagBud(s, x + Math.cos(i * 1.57) * r * 0.75, CURB_H + r * (2.4 + (i % 2) * 0.4), z + Math.sin(i * 1.57) * r * 0.75, r * 0.45, bloom);
}
const sagBag = (s: Batch, x: number, z: number, y = CURB_H, h = 0.5) => { for (const k of [0, 2]) sagBlock(s, sagSide({ x0: x - 0.17, z0: z - 0.01, x1: x + 0.17, z1: z + 0.01 }, k), 0, 0.34, y, y + h, 0, 0.16, SAG_PAPER, false, true); };
// An eight-sided bead, for a flower head.
function sagBud(s: Batch, x: number, y: number, z: number, r: number, c: number) {
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, d = a + Math.PI / 2, ax = Math.cos(a) * r, az = Math.sin(a) * r, bx = Math.cos(d) * r, bz = Math.sin(d) * r; for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * r, z, c, [ax + bx, k * r, az + bz]); }
}
// A round basin of warm water that shines after dark, on a rim.
function sagPool(s: Batch, x: number, z: number, r: number, y: number) {
  s.cyl(x, y / 2 + 0.2, z, r + 0.5, y + 0.1, 0xe3c8a0, 12);
  s.aux.set(0, 0, SAG_GLOWS); s.cyl(x, y + 0.26, z, r, 0.06, SAG_WATER, 12); s.cyl(x, y + 0.3, z, r * 0.45, 0.04, 0x8af0e0, 8); s.aux.set(0, 0, -1);
}
const sagPlants: CityDress["draws"][string] = (r, g, s, rnd) => {
  pavementObstacle(0, 0, 0.45, PK.tree); PLACED.trees.push(...toTile(0, 0));
  if (r.pit) g.box(0, CURB_H + 0.0175, 0, 1.4, 0.035, 1.4, 0xb98a5c);
  sagPlant(s, r.v as number, r.h as number, 0, (r.y as number | undefined) ?? CURB_H, 0, rnd);
};

// The stands of the town's recipes of a kind, as its movers and its steam need them.
function sagStands(plan: CityPlan, k: string): { x: number; z: number; rot: number; r: Recipe }[] {
  const C = plan.contents, all = C ? [...[...C.blocks.values()].flat(), ...[...C.tiles.values()].flat()] : [];
  return all.filter((r) => r.k === k).map((r) => ({ x: r.at![0], z: r.at![1], rot: r.at![2], r }));
}
const SAG_PUMP_H = 15;
// The mission's tower, its frame the front's: its foot on the roof, local -z to the street.
function sagTower(b: Batch) {
  const W = SAG_PALE, S = 0xe6d3b4;
  // The gable over the front: a curved wall in slices, with a round window.
  const g: [number, number][] = [[4.1, 0], [4.1, 2.6], [3.3, 3.4], [3.1, 4.9], [2.1, 5.8], [1.7, 7.2], [0.8, 8.2], [0, 8.5]];
  for (let i = 0; i + 1 < g.length; i++) { const [w0, y0] = g[i], [w1, y1] = g[i + 1]; for (const [zz, f] of [[-0.06, -1], [0.7, 1]] as const) { b.tri(-w0, y0, zz, w0, y0, zz, w1, y1, zz, W, [0, 0, f]); b.tri(-w0, y0, zz, w1, y1, zz, -w1, y1, zz, W, [0, 0, f]); } for (const e of [-1, 1]) { b.tri(e * w0, y0, -0.06, e * w0, y0, 0.7, e * w1, y1, 0.7, S, [e, 0.5, 0]); b.tri(e * w0, y0, -0.06, e * w1, y1, 0.7, e * w1, y1, -0.06, S, [e, 0.5, 0]); } }
  b.cyl(0, 4.2, -0.1, 1, 0.12, SAG_BLUE, 10, Math.PI / 2); b.cyl(0, 2.6, -0.12, 3.9, 0.02, S, 4, Math.PI / 2); b.ico(0, 8.9, 0.3, 0.5, 0xe0a030);
  b.span(-4, 0, 0.7, 4, 3.2, 7.2, shade(W, 0.94));
  // The bell tower: a shaft, two open storeys and a blue dome.
  const zt = 4.7;
  b.box(0, 5.5, zt, 5, 11, 5, W); b.box(0, 11.2, zt, 5.7, 0.5, 5.7, S);
  for (const [y, w, p, h] of [[11.4, 4.6, 1.15, 3.4], [15.4, 3.6, 0.9, 2.8]]) { for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(i * (w - p) / 2, y + h / 2, zt + k * (w - p) / 2, p, h, p, W); b.box(0, y + h + 0.3, zt, w + 0.5, 0.65, w + 0.5, S); }
  b.lathe("sagDome", [[1, 0], [0.97, 0.3], [0.78, 0.65], [0.42, 0.9], [0, 1]], 0, 18.8, zt, 1.9, 2.4, SAG_BLUE, 10); b.cyl(0, 21.4, zt, 0.25, 0.7, S, 6); b.ico(0, 22, zt, 0.42, 0xe0a030);
}
function sagTowerLights(b: Batch) {
  const zt = 4.7;
  b.box(0, 11.75, zt, 2.6, 0.25, 2.6, 0xffb860); b.box(0, 15.75, zt, 2, 0.25, 2, 0xffb860); for (const y of [14.55, 17.95]) b.box(0, y, zt, 1.9, 0.12, 1.9, 0xffc878);
  // Its walls floodlit from the roof below, dimmer as they rise.
  for (const k of [0, 1, 2, 3]) { const S = sagSide({ x0: -2.52, z0: zt - 2.52, x1: 2.52, z1: zt + 2.52 }, k); [0xb88a58, 0xa07449, 0x7c5a3c, 0x5c4432].forEach((c, i) => sagBlock(b, S, 0, S.L, 0.3 + i * 2.65, 2.95 + i * 2.65, 0, 0.01, c, false)); }
}
// The great clay jar, tipped with water.
function sagJar(b: Batch) {
  b.cyl(0, 0.5, 0, 6.4, 1, 0xd8bd92, 14); b.cyl(0, 1.02, 0, 5.8, 0.08, 0x35c4ba, 14); b.cyl(0, 1.3, 0, 2.6, 1.4, 0xc9a67c, 10);
  b.lathe("sagJar", [[0.35, 0], [0.72, 0.16], [1, 0.46], [0.93, 0.66], [0.55, 0.84], [0.48, 0.91], [0.64, 1]], 0, 2, 0, 3.4, 9, 0xc4532e, 12);
  for (const [y, r, h] of [[5.7, 3.43, 0.5], [8.1, 3.1, 0.4]]) b.tubeSeg(0, y, 0, r, h, SAG_PALE, 12);
  b.cyl(0, 10.92, 0, 1.95, 0.1, 0x35c4ba, 10);
}

const sagDraws: CityDress["draws"] = {
  sagPlant: sagPlants,
  // A pinwheel's pole (its wheel is a mover).
  sagWhirl(r, g, s) {
    const h = r.h as number; pavementObstacle(0, 0, 0.45, PK.tree);
    if (r.pit) g.box(0, CURB_H + 0.0175, 0, 1.4, 0.035, 1.4, 0xb98a5c);
    s.cyl(0, CURB_H + h / 2, 0, 0.09, h, SAG_PALE, 5); s.cyl(0, CURB_H + 0.25, 0, 0.42, 0.5, 0x1c8f88, 6);
  },
  // Three pots and a paper lantern at the kerb.
  sagPots(r, _g, s, rnd) {
    pavementObstacle(0, 0, 0.62); const c = r.c as number, cols = [0x1c6fc0, 0x1c8f88, 0xc4532e];
    sagPot(s, -0.3, 0.02, 0.32, cols[c % 3], SAG_BLOOM[c % 4], rnd); sagBag(s, 0.3, 0.22); sagBlade(s, 0.28, CURB_H, -0.22, 0.4, 0.3, 1.1, 0.12, 0x6a9a88); sagBlade(s, 0.28, CURB_H, -0.22, 2.5, 0.3, 1.2, 0.12, 0x7fae9a); sagBlade(s, 0.28, CURB_H, -0.22, 4.4, 0.3, 1, 0.12, 0x6a9a88);
  },
  // A garden wall `len` m long in the open ground behind a pavement, with an arched blue gate in it, cactus behind and lanterns on it.
  sagWall(r, _g, s, rnd) {
    const L = r.len as number, w = rnd() < 0.4 ? SAG_PALE : 0xd09a66, gate = r.gate as boolean, y0 = 0, half = L / 2 - 0.04, cap = w === SAG_PALE ? 1.43 : 1.38, parts = gate ? [[-half, -1.25], [1.25, half]] : [[-half, half]];
    for (const [a, b] of parts) {
      s.span(a, y0, -0.2, b, 1.25, 0.2, w); s.span(a, 1.25, -0.27, b, cap, 0.27, shade(w, 0.82));
      const n = Math.max(1, Math.round((b - a) / 2.8)); for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + 0.5) / n; sagBag(s, x, 0, cap, 0.45); }
      const S = sagSide({ x0: a, z0: -0.2, x1: b, z1: 0.2 }, 2); if (b - a > 4) sagArt(s, S, SAG_SQUARES[Math.floor(rnd() * 4)], (b - a) / 2, 0.14, 1.12, 1.03);
    }
    if (gate) {
      for (const e of [-1, 1]) s.box(e * 1.05, 1.35, 0, 0.5, 2.7, 0.55, w);
      s.box(0, 2.85, 0, 2.9, 0.5, 0.6, w); s.box(0, 3.25, 0, 1.6, 0.4, 0.5, w); sagBag(s, 0, 0, 3.45, 0.5);
      s.box(0, 1.25, 0, 1.6, 2.5, 0.1, SAG_BLUE); s.box(0, 1.25, 0, 0.1, 2.5, 0.16, shade(SAG_BLUE, 0.6));
    }
    for (let i = 0, n = Math.max(2, Math.round(L / 3.6)); i < n; i++) { const x = -half + L * (i + 0.5) / n, k = rnd(); if (gate && Math.abs(x) < 1.4) continue; sagPlant(s, k < 0.35 ? 1 : k < 0.5 ? 2 : k < 0.8 ? 3 : 4, 3 + rnd() * 2.2, x, 0.12, 0.95 + rnd() * 0.3, rnd); }
  },
  // A hot spring: a pool with boulders and reeds round it.
  sagSpring(r, _g, s, rnd) {
    const R = r.r as number;
    pavementObstacle(0, 0, R + 0.6);
    sagPool(s, 0, 0, R, 0.35);
    for (let i = 0; i < 7; i++) { const a = rnd() * 0.5 + i * 0.9, d = R + 0.85; s.ico(Math.cos(a) * d, 0.3, Math.sin(a) * d, 0.35 + rnd() * 0.35, 0xb98a68, 0.8, a); }
    for (const a of [0.2, 2.9]) sagPlant(s, 4, 3.4, Math.cos(a) * (R + 1.6), CURB_H, Math.sin(a) * (R + 1.6), rnd);
    for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.42; sagBag(s, Math.cos(a) * (R + 0.28), Math.sin(a) * (R + 0.28), 0.5, 0.4); }
  },
  // A round bed with a stone edge: a bougainvillea where c is even, else a cactus with an ocotillo or an agave, and flowers.
  sagBed(r, _g, s, rnd) {
    const R = r.r as number, c = r.c as number; s.cyl(0, 0.2, 0, R, 0.4, 0x8a6a50, 10);
    if (c % 2) { sagPlant(s, 1, 4.6 + rnd() * 2, -0.3, 0.3, 0.2, rnd); sagPlant(s, c > 1 ? 2 : 4, 4, 0.6, 0.35, -0.5, rnd); }
    else { const q = SAG_BLOOM[c]; for (const [x, y, z, k, e] of [[0, 1.2, 0, 1.15, 1], [0.8, 0.8, -0.5, 0.75, 0.82], [-0.7, 1.9, 0.3, 0.7, 1.15]]) s.ico(x, y, z, k, shade(q, e), 0.9, y); }
    for (let i = 0; i < 3; i++) sagBud(s, Math.cos(i * 2.1) * R * 0.75, 0.55, Math.sin(i * 2.1) * R * 0.75, 0.3, SAG_BLOOM[(i + c) % 3]);
  },
  // A windpump's tower and its tank (its wheel is a mover).
  sagPump(_r, _g, s) {
    const H = SAG_PUMP_H, c = 0xd8dcdc, leg = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number) => { const l = Math.hypot(x1 - x0, y1 - y0, z1 - z0); s.boxR((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, l, w, c, Math.atan2(z1 - z0, Math.hypot(x1 - x0, y1 - y0)), 0, Math.atan2(x0 - x1, y1 - y0)); };
    for (const i of [-1, 1]) for (const k of [-1, 1]) leg(i * 1.7, 0, k * 1.7, i * 0.3, H, k * 0.3, 0.17);
    for (const y of [3.6, 7.2, 10.8]) { const w = 1.7 - 1.4 * y / H; for (const e of [-1, 1]) { s.box(0, y, e * w, 2 * w, 0.12, 0.12, c); s.box(e * w, y, 0, 0.12, 0.12, 2 * w, c); } }
    s.cyl(3.6, 1.2, 0.4, 1.5, 2.4, 0x8f6a48, 10);
  },
  // Round a delivery's door in a shop's front, which stands beside the door painted there: plaster over each painted
  // window or door it would cut (`cuts`, pairs of ends from the door's middle), a blue surround and a lantern each side.
  sagDoor(r, _g, s) {
    const half = r.half as number, top = CURB_H + (r.h as number), cuts = r.cuts as number[], S: SagSide = { L: 1, at: (u, n) => [-u, -n] };
    for (let i = 0; i < cuts.length; i += 2) for (const [a, b] of [[cuts[i], Math.min(cuts[i + 1], -half - 0.1)], [Math.max(cuts[i], half + 0.1), cuts[i + 1]]]) if (b > a) for (const [y0, y1, c] of [[0, 0.65, sagFoot(r.wall as number)], [0.65, 2.95, r.wall as number]]) sagFlat(s, S, a, b, CURB_H + y0, CURB_H + y1, 0.085, c, FACADE.BLANK, 0, (b - a) / 3.4, 0, (y1 - y0) / 3.4);
    for (const e of [-1, 1]) { const u = e * (half + 0.2); sagBlock(s, S, u - 0.12, u + 0.12, CURB_H, top + 0.08, 0, 0.17, SAG_BLUE, false); if ((r.lamps as number) & (e + 3) / 2) sagSconce(s, S, e * (half + 0.65), CURB_H + 1.75); }
    sagBlock(s, S, -half - 0.42, half + 0.42, top + 0.08, top + 0.28, 0, 0.23, SAG_BLUE);
  },
  // Pictures on the stair tower of a garage's roof, each side of its door (garage.ts).
  sagStair(r, _g, s, rnd) { const S = sagFace((a, n) => frontPt(r.side as number, a, GARAGE_DOOR[1] - n), 29.5, 35.5), v = Math.floor(rnd() * 4); for (const i of [0, 1]) sagArt(s, S, SAG_SQUARES[(v + i) % 4], 1.2 + i * 3.6, GARAGE_H + 0.55, 2, 1.85); },
  // The great jar's ring of flowers, and the mission's courtyard (both stand under landmarks).
  sagOlla(_r, _g, s) { pavementObstacle(0, 0, 6.6); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; sagBag(s, Math.cos(a) * 6.1, Math.sin(a) * 6.1, 1, 0.5); } },
  sagMission() { /* (sagMarks draws it, and the next) */ }, sagSun() {},
};

// ---- far off, and moving ----------------------------------------------------------------------------
// The post and disc of a great sun, whose rays are a mover.
function sagSun(b: Batch) { for (const e of [-1, 1]) b.boxR(e * 1.6, 5.8, 0.6, 0.5, 11.8, 0.4, SAG_WOOD, 0, 0, e * 0.22); b.box(0, 0.4, 0.6, 6, 0.8, 2, SAG_TURQ); sagBright(b, 1.9, (q) => { q.cyl(0, 12, 0, 3.9, 0.7, 0xff8a2c, 14, Math.PI / 2); q.cyl(0, 12, 0, 2.9, 0.9, 0xffc83a, 14, Math.PI / 2); }); }
// A landmark on each roof that has the recipe k.
const sagRoof = (plan: CityPlan, k: string, draw: (b: Batch) => void, lights: (b: Batch) => void) => sagStands(plan, k).map(({ x, z, rot, r }): CityMark => { const on = (f: (b: Batch) => void) => (b: Batch) => { f(b); b.liftFrom(0, r.y as number); }; return { name: k, at: [x, z, rot], draw: on(draw), lights: on(lights) }; });
const sagMarks = (plan: CityPlan): CityMark[] => [
  ...sagRoof(plan, "sagMission", sagTower, sagTowerLights),
  ...sagRoof(plan, "sagSun", sagSun, (b) => { b.cyl(0, 12, 0, 3.94, 0.8, 0xff7a24, 14, Math.PI / 2); b.cyl(0, 12, 0, 2.94, 1, 0xffd850, 14, Math.PI / 2); }),
  ...sagStands(plan, "sagOlla").map(({ x, z }): CityMark => ({ name: "jar", at: [x, z, 0], draw: sagJar, lights(b) { b.cyl(0, 1.06, 0, 5.6, 0.1, 0x2fd0c0, 14); b.tubeSeg(0, 5.7, 0, 3.46, 0.18, 0xffc060, 12); } })),
];

const SAG_SPIN = [[0x1fa39a, 0xf2c230], [0xe8307f, 0xfff0c8], [0xff6a3c, 0x2a8fd8]];
// A wheel of n sails in the plane across x, facing +x, its sails pitched so both faces show.
function sagWheel(b: Batch, R: number, n: number, cols: number[], glow: boolean) {
  if (glow) b.aux.set(0, 0, SAG_GLOWS);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, d = a + Math.PI * 2 / n * 0.78, P = (t: number, r: number, x: number) => [x, Math.cos(t) * r, Math.sin(t) * r], A = P(a, R * 0.16, 0), B = P(a, R, 0.12), C = P(d, R, -0.12), c = cols[i % cols.length];
    for (const f of [1, -1]) b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], c, [f, 0, 0], true);
  }
  b.aux.set(0, 0, -1); b.ico(0, 0, 0, R * 0.16, cols[1] ?? 0xe8e8e0);
}
const sagHash = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
function sagMovers(plan: CityPlan): CityMover[] {
  const pumps = sagStands(plan, "sagPump"), whirls = sagStands(plan, "sagWhirl"), springs = sagStands(plan, "sagSpring"), out: CityMover[] = [];
  if (pumps.length) out.push({ n: pumps.length, draw(b) { sagWheel(b, 2.9, 14, [0xe8ecec, 0xd04a30], false); b.box(-1.4, 0, 0, 2.6, 0.12, 0.12, 0xd8dcdc); b.box(-3, 0, 0, 1.3, 1.5, 0.08, 0xd04a30); }, pose(t, i, p) { const P = pumps[i]; p.x = P.x; p.y = SAG_PUMP_H + 0.6; p.z = P.z; p.yaw = P.rot + Math.PI / 2 + Math.sin(t * 0.05 + i) * 0.25; p.roll = t * 1.5 + i; } });
  const suns = sagStands(plan, "sagSun"); if (suns.length) out.push({ n: suns.length, reach: 420, draw: (b) => sagBright(b, 1.9, (q) => sagWheel(q, 9, 16, [0xff6a24, 0xffc83c, 0xff3f90, 0xffc83c], true)), pose(t, i, p) { const P = suns[i]; p.x = P.x; p.y = (P.r.y as number) + 12; p.z = P.z; p.yaw = P.rot + Math.PI / 2; p.roll = t * 0.25 + i; } });
  SAG_SPIN.forEach((cols, c) => { const l = whirls.filter((w) => w.r.c === c); if (l.length) out.push({ n: l.length, reach: 130, draw: (b) => sagWheel(b, 1.25, 8, cols, true), pose(t, i, p) { const P = l[i]; p.x = P.x; p.y = CURB_H + (P.r.h as number); p.z = P.z; p.yaw = P.rot + Math.PI / 4 + Math.sin(t * 0.11 + i) * 0.5; p.roll = t * (1.6 + sagHash(i, c) * 1.6) + i; } }); });
  // Paper lanterns let go from the springs after dark, rising over the roofs on the warm air.
  if (springs.length) { const each = 14, LIFE = 84; out.push({ beam: true, n: springs.length * each, reach: 420, draw(b) { for (const [y0, y1, r0, r1, c] of [[-0.9, -0.3, 0.5, 0.75, 0xffc050], [-0.3, 1, 0.75, 0.6, 0xe06a14]]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, d = a + Math.PI / 2; b.quad([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(d) * r0, y0, Math.sin(d) * r0], [Math.cos(d) * r1, y1, Math.sin(d) * r1], [Math.cos(a) * r1, y1, Math.sin(a) * r1], c, -1); } },
    pose(t, i, p) { const S = springs[i % springs.length], k = Math.floor(i / springs.length), n = t / LIFE + k / each + sagHash(i % springs.length, 3), u = n - Math.floor(n), f = Math.floor(n) * 31 + i, a = sagHash(f, 1) * 6.28; p.x = S.x + Math.cos(a) * (3 + 26 * u) + Math.sin(t * 0.2 + i) * 1.5; p.z = S.z + Math.sin(a) * (3 + 26 * u); p.y = 2 + 58 * u; p.yaw = a + t * 0.2; p.scale = 1.15 * Math.min(1, u * 12, (1 - u) * 5); } }); }
  return out;
}

export const SAG_DRESS: CityDress = {
  draws: sagDraws,
  trim: { lotBuilding: sagLot, shop: sagEdge, house: sagEdge, court: sagEdge, warehouse: sagWorks, podiumTower: sagEdge, dock: sagDock },
  // A timber post with a lantern over the road, one at eye level and a picture banner to both ways of the street.
  lamp(s, x, z, hx, hz) {
    const ux = Math.sign(hx - x), uz = Math.sign(hz - z), box = (px: number, y: number, pz: number, w: number, h: number, c: number) => s.box(px, y, pz, w, h, w, c);
    s.box(x, 3.7, z, 0.24, 7.4, 0.24, SAG_WOOD); s.span(Math.min(x, hx) - 0.08, 7.2, Math.min(z, hz) - 0.08, Math.max(x, hx) + 0.08, 7.38, Math.max(z, hz) + 0.08, SAG_WOOD);
    const lx = x + ux * 0.02 - (uz ? 0.42 : 0), lz = z - (ux ? 0.42 : 0);
    s.aux.set(0, 0, SAG_GLOWS); box(hx, 6.78, hz, 0.46, 0.66, SAG_PAPER); box(lx, 3.1, lz, 0.36, 0.55, SAG_PAPER); s.aux.set(0, 0, -1);
    for (const e of [-1, 1]) sagArt(s, { L: 1, at: (u, n) => [x - ux * (0.8 + e * u) + uz * e * n, z - uz * (0.8 + e * u) - ux * e * n] }, SAG_SQUARES[Math.abs(Math.round(x + z)) % 4], 0, 4, 1.3, 1.3);
    box(hx, 7.15, hz, 0.66, 0.1, SAG_TURQ); box(lx, 3.42, lz, 0.5, 0.1, SAG_TURQ);
  },
  marks: sagMarks, markReach: 640, movers: sagMovers,
  smoke(plan) {
    const out: SmokeSource[] = sagStands(plan, "sagSpring").filter(({ r }) => r.steam).map(({ x, z }) => ({ x, y: 0.8, z, size: 0.45, c: 0xf4f4f8, kind: "steam" }));
    for (const { x, z } of sagStands(plan, "sagOlla")) out.push({ x, y: 11.2, z, size: 0.9, c: 0xc8f4f0, kind: "spray" });
    return out;
  },
  // A long blue range, and near it foothills with cactus and white villages on them, whose windows shine after dark.
  backdrop(b, B: BackdropKit) {
    B.fog();
    const ridge = (n: number, h0: number, h1: number, dist: number, c: number, seed: number) => {
      const H = (i: number) => h0 + (h1 - h0) * (0.35 * sagHash(i % n, seed) + 0.65 * (0.5 + 0.5 * Math.sin(i * 0.37 + seed) * Math.sin(i * 0.13)));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = (i + 1) / n * Math.PI * 2, [x0, z0] = B.at(a, dist), [x1, z1] = B.at(d, dist), q = i % 2 ? c : shade(c, 0.93), f = [-x0, 0, -z0] as const; b.tri(x0, 0, z0, x1, 0, z1, x1, H(i + 1), z1, q, f); b.tri(x0, 0, z0, x1, H(i + 1), z1, x0, H(i), z0, q, f); }
      return (a: number) => H(Math.floor(a / Math.PI / 2 * n + n) % n);
    };
    // (An upright shape at angle a, its corners u across and y up in order round it.)
    const flat = (a: number, dist: number, c: number, to: Batch, ...p: number[][]) => { const [x, z] = B.at(a, dist), P = (i: number) => [x - Math.sin(a) * p[i][0], p[i][1], z + Math.cos(a) * p[i][0]] as const; for (let i = 1; i + 1 < p.length; i++) to.tri(...P(0), ...P(i), ...P(i + 1), c, [-x, 0, -z]); };
    const up = (a: number, dist: number, u0: number, u1: number, y0: number, y1: number, c: number, to = b) => flat(a, dist, c, to, [u0, y0], [u1, y0], [u1, y1], [u0, y1]);
    const cactus = (a: number, dist: number, h: number, w: number, c: number, to = b) => { for (const [u0, u1, y0, y1] of [[-1, 1, 0, 1], [-4, 0, 0.4, 0.484], [-4, -2.6, 0.4, 0.74], [0, 4, 0.3, 0.384], [2.6, 4, 0.3, 0.62]]) up(a, dist, u0 * w, u1 * w, y0 * h, y1 * h, c, to); };
    // Giants on the hills at both ends of the two ways most streets run, where a street frames one far more often than
    // a landmark in the town: a saguaro in flower, a sun and a jar, each lit softly after dark.
    for (const [i, deg] of [0, -9, 10, 90, 81, 100, 180, 171, 190, 270, 261, 280].entries()) for (const [to, k] of [[b, 0], [B.glow, 1]] as const) {
      const a = deg * Math.PI / 180, D = B.R + 20 - k, C = (c: number) => k ? shade(c, 0.5) : B.haze(c, 0.06), ring = (u: number, y: number, r: number, c: number) => flat(a, D - r / 9, C(c), to, ...Array.from({ length: 14 }, (_, j) => [u + Math.cos(j * 0.449) * r, y + Math.sin(j * 0.449) * r]));
      if (i % 3 === 0) { cactus(a, D, 130, 9, C(0x2f9a5a), to); for (const [u, y] of [[0, 134], [-30, 100], [30, 85]]) ring(u, y, 10, 0xff4f9a); }
      else if (i % 3 === 1) { for (let j = 0; j < 16; j++) { const q = j * 0.3927, P = (d: number, r: number) => [Math.cos(q + d) * r, 78 + Math.sin(q + d) * r]; flat(a, D, C(j % 2 ? 0xff6a24 : 0xff4f9a), to, P(-0.13, 30), P(0.13, 30), P(0, 62)); } ring(0, 78, 32, 0xff9a2c); ring(0, 78, 24, 0xffd84a); }
      else { const J = [[14, 10], [34, 26], [44, 52], [40, 70], [22, 90], [19, 98], [28, 108]]; for (let j = 0; j < 6; j++) { const [r0, y0] = J[j], [r1, y1] = J[j + 1]; flat(a, D, C(j === 2 ? 0xfff0d0 : j % 2 ? 0xd85a34 : 0xc4482a), to, [-r0, y0], [r0, y0], [r1, y1], [-r1, y1]); } ring(0, 112, 18, 0x3ce0d4); }
    }
    ridge(84, 50, 185, B.R + 320, B.haze(0x5a62a8, 0.3), 1); ridge(72, 30, 92, B.R + 180, B.haze(0x8a5f9a, 0.22), 4); const hill = ridge(64, 12, 40, B.R + 60, B.haze(0xb9744a, 0.15), 7);
    for (let i = 0; i < 46; i++) { const a = B.rnd() * Math.PI * 2, h = 34 + B.rnd() * 30; cactus(a, B.R - 30, h, h * 0.06, B.haze(0x2f6a4c, 0.12)); }
    for (let i = 0; i < 30; i++) for (let k = 0, a0 = i / 30 * Math.PI * 2 + B.rnd() * 0.1; k < 9; k++) { const a = a0 + (k % 5 - 2 + (k > 4 ? 0.5 : 0)) * 0.021, y = k > 4 ? 12 : 0, h = 9 + B.rnd() * 5; if (y + h > hill(a) + 3) continue; up(a, B.R + 50 - y / 2, -8, 8, 0, y + h, B.haze(k % 3 ? 0xf4ead8 : 0xe0b080, 0.1)); for (const u of [-4, 3.5]) up(a, B.R + 42 - y / 2, u - 1.7, u + 1.7, y + 3, y + 7, [0xff9a3c, 0xffc870][(i + k) % 2], B.glow); }
  },
};

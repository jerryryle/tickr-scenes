// Elm Grove's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// elm-grove-look.ts, its trim, its streetlight, its backdrop, its movers and its smoke. Every top-level
// name starts with "elm", "ELM" or "Elm", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityMark, CityMover } from "../citymovers.ts";
import { stringAcross } from "../citystrings.ts";
import { PK } from "../cityprobes.ts";
import { BARE, SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim, TrimDrawer } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY } from "../facade.ts";
import { FACADE, FACADE_KINDS, panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import { C, CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { ELM_BOARDS, ELM_SIGNS, ELM_TOWERS } from "./elm-grove-look.ts";

const ELM_MAROON = 0x8c1f30, ELM_GOLD = 0xf0b82e, ELM_STONE = 0xe6dcc4, ELM_WHITE = 0xf6f1e2, ELM_BRICK = 0x9c4430, ELM_COPPER = 0x6fb094, ELM_LIGHT = 0xffc860, ELM_GLASS = 0x9cc0d8;
type ElmP = [number, number, number];

// ---- shapes ---------------------------------------------------------------------------------------
// A three-sided bar from p to q, `w` across.
function elmBar(s: Batch, p: ElmP, q: ElmP, w: number, c: number) { const n0 = s.mark();
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), up = Math.abs(d[1]) > 0.9 * L ? [1, 0, 0] : [0, 1, 0];
  const a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], la = Math.hypot(...a) || 1, u = a.map((v) => v / la);
  const v = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L];
  const at = (o: ElmP, k: number): ElmP => { const t = k * Math.PI * 2 / 3, x = Math.cos(t) * w * 0.6, y = Math.sin(t) * w * 0.6; return [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y]; };
  for (let k = 0; k < 3; k++) {
    const t = (k + 0.5) * Math.PI * 2 / 3, n: ElmP = [0, 1, 2].map((i) => u[i] * Math.cos(t) + v[i] * Math.sin(t)) as ElmP;
    s.tri(...at(p, k), ...at(p, k + 1), ...at(q, k + 1), c, n, true); s.tri(...at(p, k), ...at(q, k + 1), ...at(q, k), c, n, true);
  }
  s.fineFrom(n0);
}
// A clump of leaves: a 20-sided ball stretched to rx, ry and rz, turned by `a` before it is stretched.
// With `f` 1 or -1 it has only the faces towards that side of z, for one whose other side is buried.
const ELM_T = (1 + Math.sqrt(5)) / 2, ELM_K = Math.hypot(1, ELM_T);
const ELM_V = [[-1, ELM_T, 0], [1, ELM_T, 0], [-1, -ELM_T, 0], [1, -ELM_T, 0], [0, -1, ELM_T], [0, 1, ELM_T], [0, -1, -ELM_T], [0, 1, -ELM_T], [ELM_T, 0, -1], [ELM_T, 0, 1], [-ELM_T, 0, -1], [-ELM_T, 0, 1]].map((v) => v.map((q) => q / ELM_K));
const ELM_F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
function elmClump(s: Batch, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: number, a: number, f = 0) {
  const co = Math.cos(a), si = Math.sin(a), P = ELM_V.map(([u, v, w]): ElmP => [(co * u + si * w) * rx, v * ry, (co * w - si * u) * rz]);
  for (let i = 0; i < 60; i += 3) {
    const p = P[ELM_F[i]], q = P[ELM_F[i + 1]], r = P[ELM_F[i + 2]];
    if (f * (p[2] + q[2] + r[2]) < -0.6 * rz) continue;
    s.tri(x + p[0], y + p[1], z + p[2], x + q[0], y + q[1], z + q[2], x + r[0], y + r[1], z + r[2], c, [p[0] + q[0] + r[0], p[1] + q[1] + r[1], p[2] + q[2] + r[2]], true);
  }
}
// The four sides of a box whose top and bottom are covered.
function elmSides(s: Batch, x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
  for (const [a, e, f, g] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) s.wall(x + a * w / 2, z + e * d / 2, x + f * w / 2, z + g * d / 2, y - h / 2, y + h / 2, c, s.aux.z, 0, 0, 0, 0);
}
// A four-sided spike about its middle, as Batch.cone's but with no base, which what it stands on hides.
function elmSpike(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, rotX = 0, rotY = 0, rotZ = 0) {
  const u = -h / 2 * Math.cos(rotX);
  s.lathe("elmSpike", [[1, 0], [0, 1]], x - u * Math.sin(rotZ) * Math.cos(rotY), y + u * Math.cos(rotZ), z + u * Math.sin(rotZ) * Math.sin(rotY), r, h, c, 4, rotY, rotX, rotZ);
}
// A light: a bead of `n` sides above and as many below that shines in its own colour after dark, or its upper half (`half` 1).
function elmBead(s: Batch, x: number, y: number, z: number, r: number, c: number, tag = -6, half = -1, n = 4) { const n0 = s.mark();
  s.aux.set(0, 0, tag);
  for (let k = half; k < 2; k += 2) for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n, b = a + Math.PI * 2 / n, m = (a + b) / 2; s.tri(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x, y + k * r * 1.2, z, c, [Math.cos(m), k, Math.sin(m)], true); }
  s.aux.set(0, 0, -1);
  s.fineFrom(n0);
}
// A piece of the city's painted sheet (panel-mainstreet-elm-grove.ts), [x, y, w, h] in its pixels, on an
// upright from (x0, z0) to (x1, z1) that faces (z0 - z1, x1 - x0).
const ELM_PIC = { go: [144, 0, 56, 50], owl: [200, 0, 56, 50], books: [144, 50, 56, 50], jazz: [200, 50, 56, 50], name: [0, 100, 204, 52] };
const ELM_WALL = [ELM_PIC.owl, ELM_PIC.jazz, ELM_PIC.go, ELM_PIC.books];
const elmBanner = (i: number) => [i * 36, 0, 36, 100];
function elmPic(s: Batch, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, p: number[]) {
  s.wall(x0, z0, x1, z1, y0, y1, 0xffffff, panelTile("mainstreet-elm-grove", "lit"), p[0] / 256, p[2] / 256, 1 - (p[1] + p[3]) / 152, p[3] / 152);
}
// A disc on an upright facing -z, or +z (`f` 1).
function elmDisc(s: Batch, x: number, y: number, z: number, r: number, c: number, tag = -1, n = 8, f = -1) { const n0 = s.mark();
  const was = s.aux.z;
  s.aux.set(0, 0, tag);
  const P = (i: number): ElmP => [x + Math.cos((i + 0.5) * Math.PI * 2 / n) * r, y + Math.sin((i + 0.5) * Math.PI * 2 / n) * r, z];
  for (let i = 1; i + 1 < n; i++) s.tri(...P(0), ...P(i), ...P(i + 1), c, [0, 0, f], true);
  s.aux.set(0, 0, was);
  s.fineFrom(n0);
}
// A square light facing -z.
function elmGlow(s: Batch, x: number, y: number, z: number, h: number, c = ELM_LIGHT) { const n0 = s.mark(); s.quad([x + h, y - h, z], [x - h, y - h, z], [x - h, y + h, z], [x + h, y + h, z], c, -6); s.fineFrom(n0); }
// Pennants along a front between x0 and x1, hung at y, facing -z.
function elmPennants(s: Batch, x0: number, x1: number, y: number, z: number, n: number) { const n0 = s.mark();
  const w = (x1 - x0) / n;
  s.aux.set(0, 0, -6);
  for (let i = 0; i < n; i++) s.tri(x0 + w * (i + 0.12), y, z, x0 + w * (i + 0.88), y, z, x0 + w * (i + 0.5), y - 0.62, z, i % 2 ? ELM_GOLD : ELM_MAROON, [0, 0, -1], true);
  s.aux.set(0, 0, -1);
  s.fineFrom(n0);
}
// A white cupola with a lit window each side, a copper cap and a gold ball, its foot at y.
function elmCupola(s: Batch, x: number, y: number, z: number, k: number) {
  s.box(x, y + k * 0.25, z, k * 1.54, k * 0.5, k * 1.54, ELM_STONE);
  elmSides(s, x, y + k * 1.1, z, k * 1.15, k * 1.2, k * 1.15, ELM_WHITE);
  const h = k * 0.585, w = k * 0.36;
  for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
    const cx = x + nx * h, cz = z + nz * h, ux = nz * w, uz = -nx * w;
    s.quad([cx - ux, y + k * 0.65, cz - uz], [cx + ux, y + k * 0.65, cz + uz], [cx + ux, y + k * 1.55, cz + uz], [cx - ux, y + k * 1.55, cz - uz], 0xe8c070, -2);
  }
  s.cone(x, y + k * 2.15, z, k * 1.05, k * 0.95, ELM_COPPER, 4, 0, Math.PI / 4);
  elmSpike(s, x, y + k * 2.9, z, k * 0.14, k * 0.8, ELM_GOLD);
}
// A cloth on a slanting staff from a front at z, reaching out over the lawn or the pavement. It is in
// the solid batch and still, since a waving one costs a draw call in each chunk with no signals.
function elmFlag(s: Batch, x: number, y: number, z: number, c: number) { const n0 = s.mark();
  elmBar(s, [x, y, z], [x, y + 0.75, z - 1.3], 0.07, ELM_WHITE);
  for (const f of [-1, 1]) for (const [a, b, k] of [[0.25, 0.75, c], [0.75, 1.3, ELM_GOLD]]) {
    const P = (u: number, dy: number): ElmP => [x + f * 0.015 + (u - 0.25) * 0.15, y + u * 0.577 - dy, z - u];
    s.tri(...P(a, 0), ...P(b, 0), ...P(b, 0.8), k, [f, 0, 0]); s.tri(...P(a, 0), ...P(b, 0.8), ...P(a, 0.8), k, [f, 0, 0]);
  }
  s.fineFrom(n0);
}
// Ivy up a front from its corner at x, spreading towards +x or -x (`d`).
function elmIvy(s: Batch, x: number, z: number, d: number, top: number, rnd: () => number) {
  const c = elmSnowy() ? 0x7a7060 : [0x2f7a34, 0x3c8c3a, 0x8c2c28][CS.trees.greens === ELM_AUTUMN() ? 2 : rnd() < 0.5 ? 0 : 1], y = CURB_H, w = 1 + rnd() * 0.8, h = top * (0.7 + rnd() * 0.25);
  const P: [number, number][] = [[0, y], [w, y], [w * 1.25, h * 0.35], [w * 0.7, h * 0.6], [w * 0.9, h * 0.8], [w * 0.3, h], [0, h * 0.9]];
  for (let i = 1; i + 1 < P.length; i++) s.tri(x + d * P[0][0], P[0][1], z, x + d * P[i][0], P[i][1], z, x + d * P[i + 1][0], P[i + 1][1], z, i % 2 ? c : shade(c, 1.15), [0, 0, -1]);
}
const ELM_AUTUMN = () => CS.trees.seasons?.autumn;
// Whether the town lies under snow: its trees are bare then, and only then.
const elmSnowy = () => BARE.includes(CS.trees.greens[0]);

// ---- trim on the stock buildings ------------------------------------------------------------------
const elmSlate = (rnd: () => number) => { const c = CS.gables[Math.floor(rnd() * CS.gables.length)]; return elmSnowy() ? SNOW : c; };
// A brick gable on a front, x0 to x1 at z0, its foot at y, with the slate roof behind it back to z1:
// stone coping strung with lights, and a round window.
function elmGable(s: Batch, x0: number, x1: number, z0: number, z1: number, y: number, h: number, brick: number, slate: number) {
  const cx = (x0 + x1) / 2, w = x1 - x0, L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), z = z0 - 0.03;
  s.prism(cx, y + h / 2, (z0 + z1) / 2, z1 - z0 - 0.1, h, w - 0.1, slate, Math.PI / 2);
  s.tri(x0, y, z, x1, y, z, cx, y + h, z, brick, [0, 0, -1]);
  for (const k of [-1, 1]) {
    s.boxR(cx + k * w / 4, y + h / 2 + 0.12, z0 + 0.1, L, 0.3, 0.46, ELM_STONE, 0, 0, -k * a);
    for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4; elmGlow(s, cx + k * w / 2 * (1 - u), y + h * u + 0.12, z0 - 0.16, 0.13); }
  }
  const r = Math.min(1, h * 0.24);
  elmDisc(s, cx, y + h * 0.4, z - 0.02, r, ELM_STONE); elmDisc(s, cx, y + h * 0.4, z - 0.04, r * 0.74, ELM_GLASS, -2);
  return y + h;
}
function elmHouse(s: Batch, rnd: () => number, t: Trim, floors: number) {
  const { x0, x1, z0, top } = t, w = x1 - x0, cx = (x0 + x1) / 2, bays = Math.max(1, Math.round(w / BAY)), door = x1 - w * (Math.floor(bays / 2) + 0.5) / bays, k = rnd();
  const front = z0 - 1.05, col = (x: number, y: number, r: number) => s.tubeSeg(x, CURB_H + (y - CURB_H) / 2, front, r, y - CURB_H, ELM_WHITE, 6);
  if (w < 5.5) { elmIvy(s, x0, z0 - 0.03, 1, top, rnd); return; }
  if (floors > 1 && k < 0.2) {
    // A fraternity house: two-storey columns under a white pediment with a gold badge.
    const p0 = Math.max(x0 + 0.1, door - 2.9), p1 = Math.min(x1 - 0.1, door + 2.9), m = (p0 + p1) / 2, y = top - 0.1, h = (p1 - p0) * 0.3;
    for (const x of [p0 + 0.3, door - 1.3, door + 1.3, p1 - 0.3]) if (x > p0 + 0.2 && x < p1 - 0.2) col(x, y, 0.2);
    s.span(p0, y, front - 0.35, p1, y + 0.35, z0, ELM_WHITE);
    s.prism(m, y + 0.35 + h / 2, (front - 0.4 + z0 + 1.5) / 2, z0 + 1.9 - front, h, p1 - p0, elmSlate(rnd), Math.PI / 2);
    s.tri(p0, y + 0.35, front - 0.43, p1, y + 0.35, front - 0.43, m, y + 0.35 + h, front - 0.43, ELM_WHITE, [0, 0, -1]);
    elmDisc(s, m, y + 0.35 + h * 0.38, front - 0.46, h * 0.28, rnd() < 0.5 ? ELM_GOLD : ELM_MAROON, -6, rnd() < 0.5 ? 6 : 8);
    for (const x of [p0 + 0.8, p1 - 0.8]) if (Math.abs(x - door) > 0.5) elmPic(s, x + 0.55, front - 0.37, x - 0.55, front - 0.37, y - 2.4, y, elmBanner(Math.floor(rnd() * 4)));
    return;
  }
  // A porch on white posts, strung with lights, and over half of them a gable with a lit window.
  const y = CURB_H + 2.75;
  for (const x of [x0 + 0.25, door - 1.35, door + 1.35, x1 - 0.25]) if (x > x0 + 0.2 && x < x1 - 0.2) { const n0 = s.mark(); s.tubeSeg(x, (CURB_H + y) / 2, front, 0.145, y - CURB_H, ELM_WHITE, 4, 0, 0, Math.PI / 4); s.fineFrom(n0); }
  s.boxR(cx, y + 0.36, z0 - 0.62, w + 0.3, 0.12, 1.6, k < 0.6 || elmSnowy() ? elmSlate(rnd) : ELM_MAROON, -0.28, 0, 0);
  s.span(x0 - 0.05, y, front - 0.1, x1 + 0.05, y + 0.22, front + 0.08, ELM_WHITE);
  const n = Math.round(w / 1.15);
  for (let i = 0; i < n; i++) elmGlow(s, x0 + w * (i + 0.5) / n, y - 0.1 - (i % 2) * 0.1, front - 0.13, 0.1);
  if (k > 0.45) {
    const gw = Math.min(3.6, w * 0.5), gx = k > 0.72 ? cx : x0 + gw / 2 + 0.3, gy = top + 0.1, gh = gw * 0.55;
    s.prism(gx, gy + gh / 2, z0 + 0.7, 2.6, gh, gw, elmSlate(rnd), Math.PI / 2);
    s.tri(gx - gw / 2, gy, z0 - 0.63, gx + gw / 2, gy, z0 - 0.63, gx, gy + gh, z0 - 0.63, ELM_WHITE, [0, 0, -1]);
    elmDisc(s, gx, gy + gh * 0.36, z0 - 0.66, gw * 0.14, ELM_GLASS, -2);
  }
  if (rnd() < 0.4) elmFlag(s, x0 + 0.3, y + 0.6, z0 - 1.3, ELM_MAROON);
  else if (rnd() < 0.5) elmIvy(s, x1, z0 - 0.03, -1, top, rnd);
  // A lawn sign, where the lawn is deep enough for one.
  const lx = door < cx ? x1 - 1.1 : x0 + 1.1;
  if (z0 > 2.8 && rnd() < 0.12) {
    const p = rnd() < 0.5 ? ELM_PIC.go : ELM_PIC.owl, z = z0 - 2.15;
    s.box(lx, CURB_H + 0.75, z, 1.3, 1.1, 0.06, ELM_MAROON);
    elmPic(s, lx + 0.65, z - 0.05, lx - 0.65, z - 0.05, CURB_H + 0.2, CURB_H + 1.3, p); elmPic(s, lx - 0.65, z + 0.05, lx + 0.65, z + 0.05, CURB_H + 0.2, CURB_H + 1.3, p);
  }
}
function elmHall(s: Batch, rnd: () => number, t: Trim, use: string, wall: number) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, slate = elmSlate(rnd), k = rnd(), y = top + 0.02;
  if (w < 4.5) return;
  const brick = wall === 0xd8cdb4 || wall === 0xc9b48e ? ELM_BRICK : wall;
  // Corner stones, standing on the course over the ground floor: a door may stand at a wall's very end.
  const foot = CURB_H + 4.3;
  if (top > 6) for (const x of [x0 + 0.25, x1 - 0.25]) { const n0 = s.mark(); s.box(x, (foot + CURB_H + top) / 2, z0 + 0.12, 0.6, CURB_H + top - foot, 0.38, ELM_STONE); s.fineFrom(n0); }
  if (use === "pavilion") {
    // A park's pavilion: a hipped slate roof with a cupola.
    const h = 2.2, cz = (z0 + z1) / 2, P: ElmP[] = [[x0 - 0.4, y + 0.6, z0 - 0.3], [x1 + 0.4, y + 0.6, z0 - 0.3], [x1 + 0.4, y + 0.6, z1 + 0.3], [x0 - 0.4, y + 0.6, z1 + 0.3]];
    P.forEach((p, i) => { const q = P[(i + 1) % 4]; s.tri(...p, ...q, cx, y + 0.6 + h, cz, slate, [(p[0] + q[0]) / 2 - cx, 1, (p[2] + q[2]) / 2 - cz]); });
    elmCupola(s, cx, y + h - 0.3, cz, 1.1); elmPennants(s, x0 + 0.4, x1 - 0.4, y + 0.5, z0 - 0.32, 7);
    for (let i = 0; i < 6; i++) elmGlow(s, x0 + w * (i + 0.5) / 6, y + 0.66, z0 - 0.34, 0.11);
    return;
  }
  s.box(cx, CURB_H + 4.24, z0 - 0.02, w - 0.02, 0.3, 0.2, ELM_STONE);
  if (k < 0.5) elmPennants(s, x0 + 0.6, x1 - 0.6, CURB_H + 4.08, z0 - 0.14, Math.round((w - 1.2) / 0.95));
  if (w <= 12.5 && k < 0.72) {
    const h = elmGable(s, x0 + 0.02, x1 - 0.02, z0, z1 - 0.3, y, Math.min(5.2, w * 0.5), brick, slate);
    if (k < 0.16) elmCupola(s, cx, h - 0.7, (z0 + z1) / 2, 1.15);
  } else if (w > 12.5) {
    // A hall: a long slate roof with a gable over the middle of its front, and a cupola on the ridge.
    const h = Math.min(4.4, d * 0.34), gw = Math.min(8, w * 0.45);
    s.prism(cx, y + h / 2, (z0 + z1) / 2, w - 0.3, h, d - 0.3, slate, 0);
    elmGable(s, cx - gw / 2, cx + gw / 2, z0 - 0.04, (z0 + z1) / 2, y, gw * 0.5, brick, shade(slate, 0.92));
    elmCupola(s, cx, y + h - 0.5, (z0 + z1) / 2, 1.5);
  } else {
    // A flat roof behind a stone parapet, with a cupola on it or a lit sign at its front.
    s.box(cx, y + 0.75, z0 + 0.1, w + 0.1, 0.3, 0.5, ELM_STONE);
    for (let i = 0, n = Math.round(w / 1.1); i < n; i++) elmGlow(s, x0 + w * (i + 0.5) / n, y + 0.74, z0 - 0.17, 0.11);
    if (rnd() < 0.5) elmCupola(s, cx, y, (z0 + z1) / 2, 1.8);
    else { s.box(cx, y + 2.2, z0 + 0.45, 3, 2.6, 0.2, ELM_MAROON); elmPic(s, cx + 1.45, z0 + 0.33, cx - 1.45, z0 + 0.33, y + 0.95, y + 3.45, [ELM_PIC.books, ELM_PIC.jazz, ELM_PIC.owl][Math.floor(rnd() * 3)]); }
  }
  if (rnd() < 0.35) elmIvy(s, x0 + 0.56, z0 - 0.07, 1, top * 0.95, rnd);
  else if (top > 6.5 && rnd() < 0.6) elmFlag(s, x1 - 0.7, top - 2.1, z0, ELM_MAROON);
}
// ---- the works, docks and warehouses ----------------------------------------------------------------
// These are still drawn by the shared code, as plain boxes of a tile each under a flat roof. What is put on them is brick
// piers and stone bands on their walls, and one of several roofs over them, by the building's seed.
//
// A wall's frame takes u along it from its middle, to the right as one looks at it, a height, and how far out of it.
type ElmFrame = (u: number, y: number, d: number) => ElmP;
// Side k of the trim's box (0 faces +z, 1 +x, 2 -z and 3 -x), with half of its length and its depth.
function elmWallOf(t: Trim, k: number): [ElmFrame, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2, nx = [0, 1, 0, -1][k], nz = [1, 0, -1, 0][k], h = k % 2 ? a : b;
  return [(u, y, d) => [x + nx * (h + d) + nz * u, y, z + nz * (h + d) - nx * u], k % 2 ? b : a, h * 2];
}
const elmRect = (s: Batch, P: ElmFrame, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A flat piece by its corners in a wall's frame, that faces n there.
function elmFace(s: Batch, P: ElmFrame, q: readonly ElmP[], n: ElmP, c: number, tag = -1) {
  const o = P(0, 0, 0), e = P(...n), f: ElmP = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], w = q.map((p) => P(...p));
  s.aux.set(0, 0, tag); for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true); s.aux.set(0, 0, -1);
}
// A flat bar on a wall between two points, `t` wide.
function elmStroke(s: Batch, P: ElmFrame, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0) || 1, a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A brick pier on a wall about u, with its two sides unless it is `flat`. A pier's foot may stand over a door.
function elmPier(s: Batch, P: ElmFrame, u: number, w: number, y0: number, y1: number, d: number, c: number, flat = false) {
  elmRect(s, P, u - w / 2, u + w / 2, y0, y1, d, c, FACADE.VICT_PLAIN, 0.25, (y1 - y0) / 3.4);
  if (!flat) for (const k of [-1, 1]) elmFace(s, P, [[u + k * w / 2, y0, 0], [u + k * w / 2, y0, d], [u + k * w / 2, y1, d], [u + k * w / 2, y1, 0]], [k, 0, 0], shade(c, 0.86));
}
// The wall above the eaves, which hides the flat roof's parapet: brick from y0 to y1 all round, a stone band at its foot, and a stone cap where no roof comes down to it.
function elmCrown(s: Batch, t: Trim, y0: number, y1: number, c: number, cap: boolean) {
  for (let k = 0; k < 4; k++) { const [P, h] = elmWallOf(t, k), d = 0.07; elmRect(s, P, -h - d, h + d, y0, y1, d, k % 2 ? shade(c, 0.95) : c, FACADE.VICT_PLAIN, h / 1.7, 0.4); elmRect(s, P, -h - 0.12, h + 0.12, y0 - 0.06, y0 + 0.2, 0.12, ELM_STONE); if (cap) elmFace(s, P, [[-h - 0.07, y1, 0.07], [h + 0.07, y1, 0.07], [h - 0.4, y1, -0.4], [-h + 0.4, y1, -0.4]], [0, 1, 0], ELM_STONE); }
}
const ELM_LIGHTS: readonly number[] = [FACADE.INDUSTRIAL + 3 * FACADE_KINDS, 10, 40];   // (a strip of small panes: its tile, and its top and foot in the tile's 128 pixels)
function elmLights(s: Batch, P: ElmFrame, u0: number, u1: number, y0: number, y1: number, d: number) {
  const a = P(u0, 0, d), b = P(u1, 0, d), [tile, v0, v1] = ELM_LIGHTS; s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, tile, 0, Math.max(1, Math.round((u1 - u0) / 3.6)), 1 - v1 / 128, (v1 - v0) / 128);
}
// Tall flues in a row at the places `at`, each [u, how far back], from y up. They are brick with a stone cap, or iron.
function elmFlues(s: Batch, P: ElmFrame, at: readonly (readonly [number, number])[], y: number, h: number, c: number, iron: boolean) {
  for (const [u, v] of at) { const [x, , z] = P(u, 0, -v); if (iron) { s.tubeSeg(x, y + h / 2, z, 0.36, h, 0x6f7a80, 5); s.cone(x, y + h + 0.32, z, 0.62, 0.5, 0x56646c, 4); } else { s.boxFaces(51, x, y + h / 2, z, 0.95, h, 0.95, c); s.boxFaces(55, x, y + h + 0.12, z, 1.25, 0.26, 1.25, ELM_STONE); } }
}
// A roof over side k's box from u0 to u1, its front eave at v0 and its back one at v1, on walls that end at y. Its kinds are 0 a slate gable along the front with a row of flues on its
// ridge, 1 a slate roof with a glazed monitor along it, 2 steep slate gables side by side with stone copings, 3 saw teeth with north lights, 4 a hipped roof with a
// lantern, and 5 a flat roof with a row of flues.
const ELM_ROOFS = 6;
function elmRoof(s: Batch, P: ElmFrame, kind: number, u0: number, u1: number, v0: number, v1: number, y: number, wall: number, c: number, h: (i: number) => number) {
  const W = u1 - u0, D = v1 - v0, m = (v0 + v1) / 2, F = (q: readonly (readonly [u: number, y: number, v: number])[], n: ElmP, col: number, tag = -1) => elmFace(s, P, q.map(([u, e, v]): ElmP => [u, e, -v]), [n[0], n[1], -n[2]], col, tag), back = shade(c, 1.12), e = 0.32;
  const slope = (ya: number, va: number, yb: number, vb: number, col: number, a = u0 - 0.2, z = u1 + 0.2) => F([[a, ya, va], [z, ya, va], [z, yb, vb], [a, yb, vb]], [0, 1, Math.sign(yb - ya) * Math.sign(va - vb)], col), ends = (q: [number, number][]) => { for (const [u, k] of [[u0, -1], [u1, 1]]) F(q.map(([a, v]) => [u, a, v] as const), [k, 0, 0], wall); };
  const fascia = (col = ELM_STONE) => { const n0 = s.mark(); elmRect(s, P, u0 - 0.2, u1 + 0.2, y - 0.16, y + 0.06, e - v0, col); s.fineFrom(n0); }, rise = Math.min(4.2, D * 0.36);
  if (kind === 0) {
    const t = y + rise, n = Math.max(2, Math.min(3, Math.round(W / 6))); slope(y, v0 - e, t, m, c); slope(t, m, y, v1 + e, back); ends([[y, v0], [t, m], [y, v1]]); fascia();
    elmFlues(s, P, Array.from({ length: n }, (_, i) => [u0 + W * (i + 0.5) / n, m] as const), t - 0.5, 2.2, ELM_BRICK, h(5) < 0.4);
  } else if (kind === 1) {
    const k = D * 0.27, a = y + k * 0.4, t = a + 1.3, r = t + (D / 2 - k) * 0.42, z0 = u0 + W * 0.08, z1 = u1 - W * 0.08; slope(y, v0 - e, a, v0 + k, c); slope(a, v1 - k, y, v1 + e, back); F([[u0, a, v0 + k], [u1, a, v0 + k], [u1, a, v1 - k], [u0, a, v1 - k]], [0, 1, 0], c); ends([[y, v0], [a, v0 + k], [a, v1 - k], [y, v1]]); fascia();
    elmLights(s, P, z0, z1, a, t, -v0 - k - 0.02); F([[z0, a, v1 - k], [z1, a, v1 - k], [z1, t, v1 - k], [z0, t, v1 - k]], [0, 0, 1], shade(wall, 0.8)); for (const [u, q] of [[z0, -1], [z1, 1]]) F([[u, a, v0 + k + 0.02], [u, t, v0 + k + 0.02], [u, r, m], [u, t, v1 - k], [u, a, v1 - k]], [q, 0, 0], wall);
    slope(t - 0.08, v0 + k - 0.3, r, m, c, z0 - 0.25, z1 + 0.25); slope(r, m, t - 0.08, v1 - k + 0.3, back, z0 - 0.25, z1 + 0.25); { const n0 = s.mark(); elmRect(s, P, z0 - 0.25, z1 + 0.25, t - 0.26, t - 0.08, 0.3 - v0 - k, ELM_STONE); s.fineFrom(n0); }
  } else if (kind === 2) {
    const n = Math.max(1, Math.min(3, Math.round(W / 8))), p = W / n;
    for (let i = 0; i < n; i++) {
      const a = u0 + p * i, z = a + p, q = (a + z) / 2, t = y + Math.min(5, p * 0.56) * (n === 3 && i === 1 ? 1.15 : 1); F([[a, y, v0], [z, y, v0], [q, t, v0]], [0, 0, -1], wall); F([[a, y, v1], [z, y, v1], [q, t, v1]], [0, 0, 1], wall); F([[a, y, v0], [q, t, v0], [q, t, v1 + 0.2], [a, y, v1 + 0.2]], [-1, 1, 0], c); F([[z, y, v0], [q, t, v0], [q, t, v1 + 0.2], [z, y, v1 + 0.2]], [1, 1, 0], back);
      for (const k of [-1, 1]) elmStroke(s, P, q + k * (p / 2 - 0.05), y + 0.1, q, t + 0.12, 0.36, 0.1 - v0 + (k + 1) * 0.006, ELM_STONE);
      const n0 = s.mark(), r = Math.min(0.8, p * 0.11); F([[q - r, y + 0.6, v0 - 0.05], [q + r, y + 0.6, v0 - 0.05], [q + r, y + 0.6 + r * 1.5, v0 - 0.05], [q, y + 0.6 + r * 2.7, v0 - 0.05], [q - r, y + 0.6 + r * 1.5, v0 - 0.05]], [0, 0, -1], 0xd8b070, -5); s.fineFrom(n0);
    }
  } else if (kind === 3) {
    const n = Math.max(2, Math.min(4, Math.round(W / 5.4))), p = W / n, g = Math.min(2.3, p * 0.44);
    for (let i = 0; i < n; i++) { const a = u0 + p * i, z = a + p; F([[a, y + g, v0 - 0.2], [z, y, v0 - 0.2], [z, y, v1 + 0.2], [a, y + g, v1 + 0.2]], [1, 1, 0], i % 2 ? back : c); F([[a, y, v0], [z, y, v0], [a, y + g, v0]], [0, 0, -1], wall); F([[a, y, v1], [z, y, v1], [a, y + g, v1]], [0, 0, 1], wall); F([[a, y, v0], [a, y, v1], [a, y + g, v1], [a, y + g, v0]], [-1, 0, 0], 0xa8c0c8, -5); }
    fascia();
  } else if (kind === 4) {
    const q = Math.min(W * 0.36, D * 0.48), t = y + rise * 0.9; F([[u0 - e, y, v0 - e], [u1 + e, y, v0 - e], [u1 - q, t, m], [u0 + q, t, m]], [0, 1, -1], c); F([[u0 - e, y, v1 + e], [u1 + e, y, v1 + e], [u1 - q, t, m], [u0 + q, t, m]], [0, 1, 1], back); for (const [u, r, k] of [[u0 - e, u0 + q, -1], [u1 + e, u1 - q, 1]]) F([[u, y, v0 - e], [u, y, v1 + e], [r, t, m]], [k, 1, 0], shade(c, 1.06));
    fascia(); const [x, , z] = P((u0 + u1) / 2, 0, -m); elmCupola(s, x, t - 0.7, z, 1.15);
  } else {
    const n = Math.max(2, Math.min(3, Math.round(W / 4.4))), v = h(6) < 0.5 ? v0 + 1.2 : m; elmFlues(s, P, Array.from({ length: n }, (_, i) => [u0 + W * (i + 0.5) / n, v] as const), y - 0.9, 3.4, ELM_BRICK, h(5) < 0.5);
  }
}
const elmTone = (c: number, k: number) => (c === 0xd8cdb4 || c === 0xc9b48e || c === 0xa89a82 ? [ELM_BRICK, 0x8c3b2a][k & 1] : c);
// The eaves stand over what the shared code put on the flat roof. A stair head, over 2 m high, is left standing on a flat roof or goes under steep gables.
const elmEaves = (t: Trim) => t.top + Math.max(0.98, Math.min(1.9, t.high - t.top + 0.06)), elmRoofKind = (t: Trim, i: number) => (t.high > t.top + 2 ? [5, 2][i % 2] : i % ELM_ROOFS);
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const elmCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// A works in a yard inside a block, which has up to 71 of them, all under one limit (contents.ts TRIM_MAX): a stone band at the front's eaves, and a slate roof of 6 to 16 triangles.
function elmYard(s: Batch, t: Trim, i: number, c: number) {
  const long = t.x1 - t.x0 >= t.z1 - t.z0 ? 2 : 1, [P, h, D] = elmWallOf(t, long), y = t.top + 0.66, o = 0.05, slate = elmSnowy() ? SNOW : CS.gables[i % CS.gables.length], kind = t.high > t.top + 2 ? [0, 2][i % 2] : i % 4, F = (q: readonly (readonly [number, number, number])[], n: ElmP, col: number) => elmFace(s, P, q.map(([u, e, v]): ElmP => [u, e, -v]), [n[0], n[1], -n[2]], col), rise = Math.min(3.8, D * 0.4), b = D + 0.25, m = D / 2;
  for (let k = 0; k < 4; k++) { const [Q, q] = elmWallOf(t, k); elmRect(s, Q, -q - o, q + o, t.top - 0.25, y, o, c); }
  if (kind < 2) { const r = kind ? D * 0.28 : m; F([[-h - 0.2, y, -0.25], [h + 0.2, y, -0.25], [h + 0.2, y + rise, r], [-h - 0.2, y + rise, r]], [0, 1, -1], slate); F([[-h - 0.2, y, b], [h + 0.2, y, b], [h + 0.2, y + rise, r], [-h - 0.2, y + rise, r]], [0, 1, 1], shade(slate, 1.1)); for (const k of [-1, 1]) F([[k * h, y, 0], [k * h, y, D], [k * h, y + rise, r]], [k, 0, 0], c); if (i % 3 === 0) { const [x, , z] = P(h * 0.5, 0, -r); s.boxFaces(55, x, y + rise + 0.4, z, 0.9, 2, 0.9, ELM_BRICK); } }
  else if (kind === 2) { const q = Math.min(h * 0.6, m); for (const [v, w, k] of [[-0.25, -1, 1], [b, 1, 1.1]]) F([[-h - 0.2, y, v], [h + 0.2, y, v], [h - q, y + rise, m], [q - h, y + rise, m]], [0, 1, w], shade(slate, k)); for (const k of [-1, 1]) F([[k * (h + 0.2), y, -0.25], [k * (h + 0.2), y, b], [k * (h - q), y + rise, m]], [k, 1, 0], shade(slate, 1.05)); }
  else { const n = 2, p = h * 2 / n, g = Math.min(2.2, p * 0.4); for (let j = 0; j < n; j++) { const a = -h + p * j; F([[a, y + g, -0.1], [a + p, y, -0.1], [a + p, y, b], [a, y + g, b]], [1, 1, 0], slate); F([[a, y, 0], [a + p, y, 0], [a, y + g, 0]], [0, 0, -1], c); F([[a, y, D], [a + p, y, D], [a, y + g, D]], [0, 0, 1], c); F([[a, y, 0], [a, y, D], [a, y + g, D], [a, y + g, 0]], [-1, 0, 0], 0xa8c0c8); } }
}
// A works on a lot. Its roof goes by where it stands along its street, so that two side by side have different ones.
function elmWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, base = Math.floor(hash2(yard ? 7 : ax, yard ? 3 : az, 0x5a, 0xe19) * 60), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540), wall = elmTone(r.wall as number, i);
  if (yard) { elmYard(s, t, i, wall); return; }
  const [P, h, D] = elmWallOf(t, 2), hash = (k: number) => hash2(ax * 13 + i, az, k, 0xe19), kind = elmRoofKind(t, base + i), n = Math.max(1, Math.round(h * 2 / BAY)), step = Math.max(1, Math.ceil(n / 3)), y1 = kind === 5 ? t.top + 0.98 : elmEaves(t);
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const door = -(n > 1 ? h * 2 * Math.round(n / 2) / n - h : 0);
  // Piers stand between the bays, over a stone foot, behind what an elmWall hangs there. One over the door starts above it.
  for (let k = 0; k <= n; k += step) { const u = Math.max(-h + 0.25, Math.min(h - 0.25, -h + h * 2 * k / n)); elmPier(s, P, u, 0.5, Math.abs(u - door) < 1.9 ? CURB_H + 3.3 : CURB_H, t.top - 0.1, 0.07, shade(wall, 0.94)); }
  elmCrown(s, t, t.top - 0.1, y1, wall, kind === 5);
  { const n0 = s.mark(); for (const [a, z] of [[-h, door - 1.9], [door + 1.9, h]]) elmRect(s, P, a, z, CURB_H + 0.02, CURB_H + 0.5, 0.2, ELM_STONE); s.fineFrom(n0); }
  elmRoof(s, P, kind, -h, h, 0, D, y1, wall, elmSnowy() ? SNOW : CS.gables[Math.floor(hash(2) * CS.gables.length)], hash);
  if (kind !== 4 && t.top > 7.6 && h > 6.2 && hash(3) < 0.4) elmRect(s, P, -4.12, 4.12, t.top - 2.62, t.top - 0.38, 0.2, ELM_GOLD), elmPic(s, P(-4, 0, 0.22)[0], P(-4, 0, 0.22)[2], P(4, 0, 0.22)[0], P(4, 0, 0.22)[2], t.top - 2.5, t.top - 0.5, ELM_PIC.name);
}
// A dock's building over its doors and its canopy, whose front begins 6 m up and has the name in its middle (facilities.ts dockSign). A shallow dock's is left as it is, since a shop stands before it.
function elmDockTrim(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0xe19), up = t.high - t.top, saw = up > 1.62 && up < 1.75, tall = !saw && up > 1.3, brick = [ELM_BRICK, 0xa8482f, 0x8c3b2a, 0x7a3f34][Math.floor(h(1) * 4)];
  for (let k = 0; k < 4; k++) {
    const [P, q] = elmWallOf(t, k), front = k === t.front, y0 = front ? 6.02 : CURB_H + 0.01, us = front ? [-q + 0.35, q - 0.35, ...(q > 8.5 ? [-5.9, 5.9] : [])] : [-q + 0.35, q - 0.35]; for (const u of us) elmPier(s, P, u, 0.7, y0, t.top - 0.1, front ? 0.23 : 0.085, brick, !front);
    if (saw || tall) elmRect(s, P, -q - 0.12, q + 0.12, t.top - 0.3, t.top + 0.66, 0.12, ELM_STONE);
  }
  if (saw || tall) return;
  const [P, q, D] = elmWallOf(t, t.front), kind = [1, 2, 3, 5, 0][Math.floor(h(3) * 5)], y1 = kind === 5 ? t.top + 0.98 : elmEaves(t); elmCrown(s, t, t.top - 0.1, y1, brick, kind === 5); elmRoof(s, P, kind, -q, q, 0, D, y1, brick, elmSnowy() ? SNOW : CS.gables[Math.floor(h(2) * CS.gables.length)], h);
}
// A grid block's warehouse: piers and a stone band over its dock doors, and a slate roof, a monitor or a row of flues down its middle, over its vents.
function elmStore(s: Batch, r: Recipe, t: Trim) {
  const h = (i: number) => hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), i, 0xe19), brick = elmTone(r.wall as number, Math.floor(h(1) * 2)), y0 = CURB_H + 5.03, slate = elmSnowy() ? SNOW : CS.gables[Math.floor(h(2) * CS.gables.length)], pick = Math.floor(h(3) * 3);
  for (let k = 0; k < 4; k++) {
    const [P, q] = elmWallOf(t, k); elmRect(s, P, -q - 0.13, q + 0.13, t.top - 0.3, t.top + 0.7, 0.13, ELM_STONE); if (r.ghost === k) continue;   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    elmRect(s, P, -q - 0.1, q + 0.1, y0 - 0.06, y0 + 0.3, 0.1, ELM_STONE); for (const u of [-q + 0.45, q - 0.45]) elmPier(s, P, u, 0.9, y0 + 0.3, t.top - 0.3, k === r.yardSide ? 0.18 : 0.07, brick, k !== r.yardSide);
  }
  const [P, q, W] = elmWallOf(t, 1), u1 = q - (r.extra === "tanks" ? 6.4 : 1), y = t.top + 0.1;
  if (pick === 2) { const n = Math.floor((q * 2 - 5) / 6 - 0.001) + 1, at = Array.from({ length: Math.max(0, n) }, (_, i) => [q - 3 - 6 * i, W / 2] as const).filter(([u]) => u < u1 && u > -q + 1).slice(-3); elmFlues(s, P, at, y, 3, brick, false); }
  else elmRoof(s, P, pick ? 1 : 0, -q + 1, u1, W / 2 - 3.6, W / 2 + 3.6, y, brick, slate, h);
}

// ---- what hangs on the fronts (tools/streetledges.ts) -------------------------------------------------
// The signs' emblems are a few flat pieces each on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the board's own. A piece of six numbers is a
// bar from one point to another with its width, and one of nine is a quad's corners, anticlockwise.
const elmTile = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1], elmGem = (c: number, x: number, y: number, r: number) => [c, x, y - r, x + r, y, x, y + r, x - r, y];
const ELM_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // an owl
  [[0, 0.3, 0.02, 0.7, 0.02, 0.86, 0.6, 0.14, 0.6], [0, 0.18, 0.56, 0.82, 0.56, 0.96, 1, 0.04, 1], elmTile(1, 0.18, 0.64, 0.44, 0.88), elmTile(1, 0.56, 0.64, 0.82, 0.88), [2, 0.5, 0.42, 0.6, 0.6, 0.5, 0.68, 0.4, 0.6]],
  // an open book
  [[0, 0.02, 0.26, 0.47, 0.12, 0.47, 0.76, 0.02, 0.88], [0, 0.53, 0.12, 0.98, 0.26, 0.98, 0.88, 0.53, 0.76], [1, 0.5, 0.04, 0.5, 0.82, 0.08], [2, 0.11, 0.62, 0.38, 0.55, 0.06], [2, 0.62, 0.55, 0.89, 0.62, 0.06]],
  // a quill in its inkwell
  [[0, 0.36, 0.36, 0.68, 0.46, 0.98, 1, 0.46, 0.78], [1, 0.2, 0.14, 0.76, 0.78, 0.06], [1, 0.02, 0.02, 0.42, 0.02, 0.36, 0.26, 0.08, 0.26]],
  // a cup of coffee
  [[0, 0.22, 0.18, 0.62, 0.18, 0.74, 0.64, 0.1, 0.64], [1, 0.02, 0.1, 0.84, 0.1, 0.1], [0, 0.7, 0.56, 0.97, 0.5, 0.09], [0, 0.95, 0.53, 0.64, 0.26, 0.09], [1, 0.36, 0.72, 0.5, 0.98, 0.08]],
  // an acorn
  [[0, 0.5, 0, 0.84, 0.54, 0.5, 0.62, 0.16, 0.54], [1, 0.06, 0.5, 0.94, 0.5, 0.74, 0.82, 0.26, 0.82], [1, 0.5, 0.8, 0.62, 1, 0.1]],
  // a key
  [elmGem(0, 0.26, 0.5, 0.27), elmGem(2, 0.26, 0.5, 0.12), [0, 0.48, 0.5, 1, 0.5, 0.12], [1, 0.76, 0.46, 0.76, 0.22, 0.1], [1, 0.93, 0.46, 0.93, 0.28, 0.1]],
  // a bicycle
  [elmGem(0, 0.22, 0.3, 0.24), elmGem(0, 0.78, 0.3, 0.24), elmGem(2, 0.22, 0.3, 0.14), elmGem(2, 0.78, 0.3, 0.14), [1, 0.22, 0.3, 0.68, 0.68, 0.07], [1, 0.62, 0.84, 0.78, 0.3, 0.07]],
  // two notes under a beam
  [[0, 0.06, 0.04, 0.36, 0.12, 0.36, 0.32, 0.06, 0.24], [0, 0.52, 0.12, 0.82, 0.2, 0.82, 0.4, 0.52, 0.32], [0, 0.32, 0.16, 0.32, 0.86, 0.08], [0, 0.78, 0.26, 0.78, 0.94, 0.08], [1, 0.28, 0.74, 0.82, 0.84, 0.82, 1, 0.28, 0.9]],
  // a shoe
  [[0, 0.04, 0.22, 0.96, 0.22, 0.9, 0.42, 0.04, 0.5], [0, 0.04, 0.44, 0.54, 0.44, 0.42, 0.82, 0.04, 0.9], elmTile(1, 0.02, 0.1, 0.98, 0.2), [1, 0.4, 0.7, 0.66, 0.44, 0.08]],
  // a ball
  [elmGem(0, 0.5, 0.5, 0.5), elmTile(0, 0.15, 0.15, 0.85, 0.85), [1, 0.02, 0.5, 0.98, 0.5, 0.07], [1, 0.5, 0.02, 0.5, 0.98, 0.07]],
  // the lamp of learning
  [[0, 0.24, 0.24, 0.62, 0.24, 0.94, 0.6, 0.12, 0.52], [1, 0.22, 0.04, 0.64, 0.04, 0.52, 0.24, 0.34, 0.24], [0, 0.16, 0.5, 0.03, 0.4, 0.08], [0, 0.03, 0.42, 0.28, 0.27, 0.08], elmGem(1, 0.9, 0.79, 0.17)],
  // a star
  Array.from({ length: 5 }, (_, i) => { const P = (a: number, r: number) => [0.5 + Math.sin(a) * r, 0.48 + Math.cos(a) * r], a = -i * Math.PI * 0.4; return [i % 2, ...P(a, 0), ...P(a + Math.PI / 5, 0.22), ...P(a, 0.52), ...P(a - Math.PI / 5, 0.22)]; }),
];
const ELM_OUT: ElmP = [0, 0, 1], ELM_IRON = 0x24282a, ELM_SHOWN = -6;
const elmBoardOf = (v: number) => ELM_BOARDS[Math.floor(v / ELM_SIGNS) % ELM_BOARDS.length];
const elmPaints = (c: number) => (c === 0xe3b23c ? [0x5a1420, ELM_WHITE, c] : c === 0xf0ead8 ? [ELM_MAROON, 0x1f5a44, c] : [0xf6ecd2, 0xe3b23c, c]);
// An emblem on a wall, `h` m square about (u, y).
function elmEmblem(s: Batch, P: ElmFrame, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  ELM_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, ELM_SHOWN); else elmStroke(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, ELM_SHOWN);
  });
}
// The pieces of an elmFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type ElmHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A wall sign: a painted board with a gilt edge whose ends are pointed as a gothic arch is, or on the pale board's colour a stone tablet with stepped ends. It has an emblem in its middle and bars for its words.
const elmBoard: ElmHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: ElmFrame = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = elmBoardOf(v), stone = c === 0xf0ead8, paints = elmPaints(c), m = (a + e) / 2, y = (y0 + y1) / 2, rim = stone ? 0xb8ac92 : c === 0xe3b23c ? ELM_MAROON : 0xe3b23c, q = h * (stone ? 0.2 : 0.46);
  const O = (g: number, d: number): ElmP[] => (stone ? [[a + q, y0 + g, d], [e - q, y0 + g, d], [e - q, y1 - g, d], [a + q, y1 - g, d]] : [[a + q, y0 + g, d], [e - q, y0 + g, d], [e - g * 1.5, y, d], [e - q, y1 - g, d], [a + q, y1 - g, d], [a + g * 1.5, y, d]]);
  elmFace(s, P, O(0, 0.0767), ELM_OUT, rim); elmFace(s, P, O(0.065, 0.0923), ELM_OUT, c, ELM_SHOWN); const n0 = s.mark();
  if (stone) for (const [p, g] of [[a, a + q + 0.02], [e - q - 0.02, e]]) elmRect(s, P, p, g, y0 + h * 0.22, y1 - h * 0.22, 0.0701, rim);
  s.quad(P(a + q, y1, 0.0767), P(e - q, y1, 0.0767), P(e - q, y1, 0), P(a + q, y1, 0), rim, -1); s.quad(P(a + q, y0, 0), P(e - q, y0, 0), P(e - q, y0, 0.0767), P(a + q, y0, 0.0767), rim, -1);
  elmEmblem(s, P, m, y, h * 0.76, 0.1013, v % ELM_SIGNS, paints);
  for (const [p, g] of [[a + h * 0.62, m - h * 0.54], [m + h * 0.54, e - h * 0.62]]) if (g - p > 0.3) { elmRect(s, P, p, g, y - h * 0.02, y + h * 0.18, 0.1013, paints[0], ELM_SHOWN); elmRect(s, P, p + (g - p) * 0.18, g - (g - p) * 0.18, y - h * 0.26, y - h * 0.15, 0.1013, paints[1], ELM_SHOWN); }
  s.fineFrom(n0);
};
// A sign that hangs from an iron arm over the pavement, its emblem on both sides: a shield, a swallow-tailed pennant or an open book. Each outline runs round from its foot, by the sign's height, and goes with the emblem's middle and size.
const ELM_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[0, 0], [0.36, 0.3], [0.44, 0.62], [0.44, 1], [-0.44, 1], [-0.44, 0.62], [-0.36, 0.3]], y: 0.58, k: 0.62 },
  { at: [[0, 0.2], [0.4, 0], [0.4, 1], [-0.4, 1], [-0.4, 0]], y: 0.6, k: 0.6 },
  { at: [[0, 0.1], [0.5, 0.22], [0.5, 1], [0, 0.88], [-0.5, 1], [-0.5, 0.22]], y: 0.5, k: 0.56 },
];
const elmHanger: ElmHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = elmBoardOf(v), paints = elmPaints(c), z = -o - 0.18 - h * 0.5, H = ELM_HANGERS[Math.floor(v / 5) % 3], y = y1 + 0.13, t = 0.035, side = (k: number): ElmFrame => (u, q, d) => [x + k * (t + d), q, z - k * u];
  for (const k of [-1, 1]) elmFace(s, side(k), H.at.map(([p, q]): ElmP => [p * h, y0 + q * h, 0]), ELM_OUT, c, ELM_SHOWN);
  const n0 = s.mark(), rim = c === 0xe3b23c ? ELM_MAROON : 0xe3b23c, l = h * 0.52 - o - z;
  H.at.forEach(([p, q], i) => { const [g, f] = H.at[(i + 1) % H.at.length]; s.quad([x + t, y0 + q * h, z - p * h], [x - t, y0 + q * h, z - p * h], [x - t, y0 + f * h, z - g * h], [x + t, y0 + f * h, z - g * h], rim, -1); });
  for (const k of [-1, 1]) elmEmblem(s, side(k), 0, y0 + H.y * h, h * H.k, 0.012, v % ELM_SIGNS, paints);
  // The arm, and the brace under it.
  s.boxFaces(15, x, y, -o - l / 2, 0.05, 0.05, l, ELM_IRON); for (const k of [-1, 1]) elmStroke(s, (u, q, d) => [x + k * (0.02 + d), q, -o - 0.02 - (k > 0 ? u : -u)], k * 0.02, y + 0.36, k * h * 0.66, y + 0.02, 0.05, 0, ELM_IRON);
  s.fineFrom(n0);
};
// A gothic lantern by a door: four panes that widen upward under a steep iron spire, on a plate with a pointed head.
const elmDoorLamp: ElmHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.23, n0 = s.mark(), P: ElmFrame = (u, y, d) => [x - u, y, -o - d];
  const ring = (ya: number, ra: number, yb: number, rb: number, c: number, tag = -1) => { for (let i = 0; i < 4; i++) { const f = (k: number, r: number, y: number): ElmP => { const q = (k + 0.5) * Math.PI / 2; return [x + Math.cos(q) * r, y, z + Math.sin(q) * r]; }, m = (i + 1) * Math.PI / 2, n: ElmP = [Math.cos(m), 0.5, Math.sin(m)]; s.aux.set(0, 0, tag); s.tri(...f(i, ra, ya), ...f(i + 1, ra, ya), ...f(i + 1, rb, yb), c, n, true); if (rb > 0.01) s.tri(...f(i, ra, ya), ...f(i + 1, rb, yb), ...f(i, rb, yb), c, n, true); s.aux.set(0, 0, -1); } };
  elmFace(s, P, [[-0.08, y0 - 0.34, 0.03], [0.08, y0 - 0.34, 0.03], [0.08, y0 + 0.2, 0.03], [0, y0 + 0.36, 0.03], [-0.08, y0 + 0.2, 0.03]], ELM_OUT, ELM_IRON); s.boxFaces(15, x, y0 - 0.24, (z - o) / 2, 0.045, 0.045, -z - o, ELM_IRON);
  ring(y0 - 0.26, 0.05, y0 - 0.17, 0.13, ELM_IRON); ring(y0 - 0.17, 0.1, y0 + 0.17, 0.17, 0xffd890, ELM_SHOWN); ring(y0 + 0.165, 0.22, y0 + 0.28, 0.1, ELM_IRON); ring(y0 + 0.28, 0.1, y0 + 0.62, 0, ELM_IRON);
  s.fineFrom(n0);
};
const ELM_HUNG: readonly (ElmHung | null)[] = [null, elmBoard, elmHanger, elmDoorLamp];

const ELM_TRIM: Record<string, TrimDrawer> = {
  lotBuilding(r, _g, s, rnd, t) {
    if (r.use === "works") elmWorks(s, r, elmCm(t));
    else if (r.use === "house" || r.use === "row") elmHouse(s, rnd, t, r.floors as number);
    else elmHall(s, rnd, t, r.use as string, r.wall as number);
  },
  dock(r, _g, s, _rnd, t) { elmDockTrim(s, r, elmCm(t)); },
  warehouse(r, _g, s, _rnd, t) { elmStore(s, r, elmCm(t)); },
};

// The streetlight: a green iron post with a globe over the road and a smaller one at its foot's side,
// and on a third of them a college banner that shines after dark.
function elmLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, h = Math.abs(Math.sin((DC.cx * 60 + x) * 12.9898 + (DC.cz * 60 + z) * 78.233) * 43758.5453) % 1;
  s.tubeSeg(x, 3.75, z, 0.1, 7.5, C.pole, 6); const n0 = s.mark(); s.cyl(x, 0.5, z, 0.2, 0.8, C.pole, 6); s.fineFrom(n0);
  elmBar(s, [x, 6.5, z], [hx, 7.75, hz], 0.11, C.pole); elmBar(s, [x, 7.4, z], [hx, 7.75, hz], 0.09, C.pole);
  s.aux.set(0, 0, -2); s.ico(hx, 7.3, hz, 0.36, 0xfff2cc); s.aux.set(0, 0, -1);
  s.cone(hx, 7.72, hz, 0.42, 0.3, C.pole, 6);
  const bx = x - ux * 0.75, bz = z - uz * 0.75;
  elmBar(s, [x, 4.9, z], [x - ux * 1.2, 4.9, z - uz * 1.2], 0.07, C.pole);
  if (h < 0.65) { elmBead(s, bx, 4.6, bz, 0.26, 0xfff0c0, -2); return; }
  const i = Math.floor(h * 97) % 4, ax = x - ux * 0.14, az = z - uz * 0.14, ex = x - ux * 1.14, ez = z - uz * 1.14;
  elmPic(s, ax, az, ex, ez, 2.35, 4.85, elmBanner(i)); elmPic(s, ex, ez, ax, az, 2.35, 4.85, elmBanner(i));
}

// ---- recipes --------------------------------------------------------------------------------------
// A painted owl's body and its breast and cap, by `c`. It has a face on each side, so that traffic sees
// one whichever way it comes.
const ELM_OWLS: [number, number][] = [[ELM_MAROON, ELM_GOLD], [ELM_GOLD, ELM_MAROON], [0x1f8f8a, 0xffe08a], [0x6a3fa0, 0xff9fc0], [0xe8622a, 0xfff0d0], [0x2a62c8, 0xf6f1e2], [0xf27fa8, 0x8c1f30], [0x3f9a3a, 0xf8e04a], [0xf6f1e2, 0x2a62c8], [0x46d0e0, 0x2c3038]];
function elmOwl(s: Batch, y: number, k: number, c: number) {
  const [body, trim] = ELM_OWLS[c % ELM_OWLS.length];
  elmClump(s, 0, y + k * 0.95, 0, k * 0.7, k * 0.95, k * 0.62, body, 0.3);
  elmClump(s, 0, y + k * 2.05, 0, k * 0.72, k * 0.6, k * 0.6, body, 1.4);
  const n0 = s.mark();
  for (const f of [-1, 1]) elmClump(s, 0, y + k * 0.85, f * k * 0.2, k * 0.5, k * 0.68, k * 0.52, trim, 0.9, f);
  for (const e of [-1, 1]) {
    elmSpike(s, e * k * 0.5, y + k * 2.6, -k * 0.05, k * 0.2, k * 0.5, body, 0, 0.4, -e * 0.25);
    s.boxR(e * k * 0.7, y + k * 1.05, k * 0.05, k * 0.18, k * 1.15, k * 0.6, shade(body, 0.75), 0, 0, e * 0.16);
    for (const f of [-1, 1]) { elmDisc(s, e * k * 0.3, y + k * 2.08, f * k * 0.62, k * 0.31, 0xfff4c0, -6, 8, f); elmDisc(s, e * k * 0.28, y + k * 2.08, f * k * 0.65, k * 0.14, 0x14100c, -1, 6, f); }
  }
  for (const f of [-1, 1]) elmSpike(s, 0, y + k * 1.82, f * k * 0.64, k * 0.13, k * 0.32, 0xf08a1c, Math.PI);
  elmSides(s, 0, y + k * 2.62, 0, k * 0.8, k * 0.2, k * 0.8, 0x23262c); s.box(0, y + k * 2.75, 0, k * 1.5, k * 0.08, k * 1.5, 0x23262c, 0.5);
  elmBar(s, [0, y + k * 2.8, 0], [k * 0.75, y + k * 2.78, -k * 0.35], 0.06 * k, ELM_GOLD); elmBar(s, [k * 0.75, y + k * 2.78, -k * 0.35], [k * 0.75, y + k * 2.32, -k * 0.35], 0.11 * k, ELM_GOLD);
  s.fineFrom(n0);
}
const elmRing = (s: Batch, x: number, y: number, z: number, r: number, c: number) => {
  for (let i = 0; i < 7; i++) {
    const P = (k: number, q: number): ElmP => [x + Math.cos(k * Math.PI * 2 / 7) * q, y + Math.sin(k * Math.PI * 2 / 7) * q, z];
    for (const f of [-1, 1]) { s.tri(...P(i, r), ...P(i + 1, r), ...P(i, r - 0.09), c, [0, 0, f]); s.tri(...P(i + 1, r), ...P(i + 1, r - 0.09), ...P(i, r - 0.09), c, [0, 0, f]); }
  }
};

// ---- landmarks --------------------------------------------------------------------------------------
// A landmark has no painted walls, so its windows are boxes, lit by others over them after dark. The
// four sides of a square tower: `fn` is given a box's place on a side by how far along it, how far up
// and how far out from the middle.
type ElmSide = (u: number, y: number, n: number, w: number, h: number, d: number, c: number) => void;
function elmFour(b: Batch, x: number, z: number, fn: (box: ElmSide) => void) {
  for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos(k * Math.PI / 2)), q = Math.round(Math.sin(k * Math.PI / 2)); fn((u, y, n, w, h, d, col) => b.box(x + c * u + q * n, y, z - q * u + c * n, c ? w : d, h, c ? d : w, col)); }
}
// A disc on each of those sides, from its middle (`u` 0) out at n.
function elmDial(b: Batch, x: number, y: number, z: number, n: number, r: number, c: number) {
  for (let k = 0; k < 4; k++) {
    const q = Math.round(Math.sin(k * Math.PI / 2)), o = Math.round(Math.cos(k * Math.PI / 2)), m = n + 0.06;
    const P = (i: number): ElmP => { const a = i * Math.PI / 7, u = Math.sin(a) * r; return [x + q * m + o * u, y + Math.cos(a) * r, z + o * m - q * u]; };
    for (let i = 1; i < 13; i++) b.tri(...P(0), ...P(i), ...P(i + 1), c, [q, 0, o]);
  }
}
const ELM_LIT = 0xffd488;
// The towers rise through a hall's roof, so nothing of them but a plain shaft is drawn below 10 m. Each
// kind has its body and its lights: 0 is Old Main's clock tower, 1 the chapel's white steeple, 2 the
// library's drum under a copper dome.
const ELM_TOWER: Pick<CityMark, "draw" | "lights">[] = [{
  draw(b) {
    b.box(0, 12.2, 0, 7, 24.4, 7, ELM_BRICK);
    for (const x of [-3.3, 3.3]) for (const z of [-3.3, 3.3]) { b.box(x, 12.3, z, 1.1, 24.6, 1.1, ELM_STONE); b.box(x, 27.6, z, 1.3, 7.2, 1.3, ELM_STONE); b.cone(x, 33.6, z, 0.9, 4, ELM_STONE, 4, 0, Math.PI / 4); }
    for (const y of [16.4, 24.4, 31.2]) b.box(0, y, 0, 8.2, 0.6, 8.2, ELM_STONE);
    elmFour(b, 0, 0, (box) => { for (const u of [-1.3, 1.3]) { box(u, 12.4, 3.5, 1.3, 5.2, 0.24, ELM_STONE); box(u, 12.4, 3.6, 0.8, 4.6, 0.14, 0x3a5068); } box(0, 30.2, 3.3, 5.6, 1.4, 0.8, ELM_STONE); });
    elmDial(b, 0, 20.4, 0, 3.55, 2.9, ELM_STONE); elmDial(b, 0, 20.4, 0, 3.64, 2.45, 0xfff4d0);
    elmFour(b, 0, 0, (box) => { box(0, 21.2, 3.74, 0.35, 1.7, 0.1, 0x201c1a); box(0.6, 20.4, 3.74, 1.4, 0.35, 0.1, 0x201c1a); });
    b.ico(0, 27.2, 0, 1.2, ELM_GOLD); b.cone(0, 38.6, 0, 4.6, 14.4, ELM_MAROON, 4, 0, Math.PI / 4); b.ico(0, 46, 0, 0.7, ELM_GOLD);
  },
  lights(b) {
    elmDial(b, 0, 20.4, 0, 3.68, 2.35, 0xffe6a0);
    elmFour(b, 0, 0, (box) => { box(0, 21.2, 3.8, 0.35, 1.7, 0.1, 0x201c1a); box(0.6, 20.4, 3.8, 1.4, 0.35, 0.1, 0x201c1a); for (const u of [-1.3, 1.3]) box(u, 12.4, 3.66, 0.6, 4.4, 0.14, ELM_LIT); box(0, 27.2, 2.2, 4, 4.8, 0.2, 0xe8a050); });
  },
}, {
  draw(b) {
    b.box(0, 9, 0, 5.6, 18, 5.6, ELM_WHITE); b.box(0, 18.2, 0, 6.4, 0.6, 6.4, ELM_STONE); b.box(0, 22, 0, 4.4, 7, 4.4, ELM_WHITE); b.box(0, 25.7, 0, 5.2, 0.6, 5.2, ELM_STONE);
    b.cone(0, 34, 0, 3.2, 16, ELM_COPPER, 8); b.ico(0, 42.2, 0, 0.6, ELM_GOLD); elmDial(b, 0, 15, 0, 2.86, 1.8, ELM_MAROON);
    elmFour(b, 0, 0, (box) => box(0, 22, 2.24, 2.4, 5, 0.1, 0x3a5068));
  },
  lights(b) { elmFour(b, 0, 0, (box) => box(0, 22, 2.3, 2.3, 4.9, 0.1, ELM_LIT)); elmDial(b, 0, 15, 0, 2.95, 1.7, 0xff8a5a); b.cyl(0, 26.2, 0, 3.3, 0.3, 0x8affc8, 8); },
}, {
  draw(b) {
    b.cyl(0, 9, 0, 4.4, 18, ELM_BRICK, 16); b.cyl(0, 18.4, 0, 4.9, 0.9, ELM_STONE, 16);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.box(Math.cos(a) * 4.2, 13.4, Math.sin(a) * 4.2, 1.7, 6.6, 0.5, ELM_STONE, Math.PI / 2 - a); b.box(Math.cos(a) * 4.3, 13.4, Math.sin(a) * 4.3, 1.1, 6, 0.5, 0x3a5068, Math.PI / 2 - a); }
    b.lathe("elmDome", [[1, 0], [0.93, 0.36], [0.73, 0.68], [0.4, 0.92], [0, 1]], 0, 18.8, 0, 4.7, 6.2, ELM_COPPER, 16); elmCupola(b, 0, 24.6, 0, 1.6);
  },
  lights(b) {
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.box(Math.cos(a) * 4.36, 13.4, Math.sin(a) * 4.36, 1, 5.8, 0.5, ELM_LIT, Math.PI / 2 - a); }
    b.cyl(0, 19, 0, 4.85, 0.3, 0x8affc8, 16); b.box(0, 26.4, 0, 2, 1.4, 2, ELM_LIT);
  },
}];
// Where they stand: at the ends of the streets the trucks drive most, as [x, z, heading, kind].

// ---- what moves -------------------------------------------------------------------------------------
// A striped hot-air balloon of radius 6.5 about its own origin, glowing after dark as the others do.
function elmBalloon(b: Batch, cols: number[]) {
  const R = [0.12, 0.5, 0.86, 1, 0.9, 0.55, 0], Y = [-1.25, -0.8, -0.3, 0.2, 0.62, 0.92, 1.05], n = 12, k = 6.5;
  b.aux.set(0, 0, -6);
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) {
    const a = i / n * Math.PI * 2, d = (i + 1) / n * Math.PI * 2, P = (t: number, q: number): ElmP => [Math.cos(t) * R[q] * k, Y[q] * k, Math.sin(t) * R[q] * k], c = j === 3 ? cols[2] : cols[i % 2], f: ElmP = [Math.cos((a + d) / 2), Y[j] + 0.1, Math.sin((a + d) / 2)];
    b.tri(...P(a, j), ...P(d, j), ...P(d, j + 1), c, f, true); if (j < 5) b.tri(...P(a, j), ...P(d, j + 1), ...P(a, j + 1), c, f, true);
  }
  b.aux.set(0, 0, -1);
  elmBasket(b, -11.4, 1);
}
function elmBasket(b: Batch, y: number, r: number) {
  b.box(0, y, 0, 1.7, 1.2, 1.7, 0x9a6a3a); b.box(0, y + 0.65, 0, 1.9, 0.2, 1.9, ELM_MAROON);
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) elmBar(b, [x, y + 0.6, z], [x * r, y + 3.6, z * r], 0.08, 0x3a3028);
  b.aux.set(0, 0, -2); b.box(0, y + 2, 0, 0.5, 0.5, 0.5, 0xffd080); b.aux.set(0, 0, -1);
}
// Where the balloons ride at their tethers, over the blocks beside the streets the trucks drive most. Each
// sways about its place and turns, and kind k of the three has every third place. A third number lifts
// one over the roof under it.
const ELM_AIR: number[][] = [
  [260, -568], [152, -568], [272, -448, 2], [32, -436], [332, -628], [80, -40, 2], [-88, -436], [152, -436], [-196, -436], [-268, -496], [224, -496, 2], [56, 92, 2], [392, -688], [44, 416], [-136, -182, 4], [-28, -64], [224, -676], [-88, -304], [104, 20], [332, -520], [464, -628], [-64, -160], [-208, -88], [140, -628], [212, -568, 6], [-328, -508], [-196, -268], [92, -508], [380, -604], [-40, 44, 2],
];
const elmAir = (k: number): Pick<CityMover, "n" | "pose"> => ({ n: Math.ceil((ELM_AIR.length - k) / 3), pose(t, i, p) {
  const j = i * 3 + k, [x, z, up = 0] = ELM_AIR[j];
  p.x = x + Math.sin(t * 0.21 + j) * 3; p.z = z + Math.cos(t * 0.17 + j * 2) * 3; p.y = 19.5 + up + (j * 5) % 3 + Math.sin(t * 0.3 + j) * 1.2; p.scale = 0.75; p.yaw = t * 0.16 + j; p.roll = Math.sin(t * 0.5 + j) * 0.05;
} });
// The college band, in ranks of three, marches round a ring on each of these lawns: its middle and radius.
export const ELM_LAWNS = [[-132, -340, 6], [-187.6, -515.4, 5.6], [228, 76, 6], [-84, -80, 6], [-36, -196, 4.6], [262, -516, 4.4]];
function elmBand(b: Batch) {
  [-0.95, 0, 0.95].forEach((z, i) => {
    for (const k of [-0.11, 0.11]) b.box(0, 0.4, z + k, 0.18, 0.8, 0.16, ELM_WHITE);
    b.box(0, 1.1, z, 0.3, 0.65, 0.46, ELM_MAROON); b.box(0.16, 1.15, z, 0.03, 0.5, 0.2, ELM_GOLD); b.box(0, 1.56, z, 0.24, 0.26, 0.24, [0xd9a67e, 0x8a5a3c, 0xf0c8a0][i]);
    b.box(0, 1.85, z, 0.3, 0.34, 0.3, ELM_MAROON); b.box(0, 2.16, z, 0.1, 0.34, 0.1, ELM_WHITE);
    if (i === 1) b.cyl(0.42, 1.05, z, 0.4, 0.4, ELM_WHITE, 8, 0, Math.PI / 2); else { b.box(0.45, 1.5, z, 0.7, 0.1, 0.1, ELM_GOLD); b.cone(0.85, 1.5, z, 0.22, 0.3, ELM_GOLD, 6, 0, 0, Math.PI / 2); }
  });
}
const ELM_RANKS = 4;

export const ELM_DRESS: CityDress = {
  markReach: 1000,
  marks: () => ELM_TOWERS.map(([x, z, h, k]) => ({ name: `tower ${k}`, at: [x, z, h], ...ELM_TOWER[k] })),
  movers: () => [
    { draw: (b) => elmBalloon(b, [0xc81e3a, 0xffd21a, ELM_WHITE]), ...elmAir(0) },
    { draw(b) { b.aux.set(0, 0, -6); elmOwl(b, -7.5, 5, 1); b.aux.set(0, 0, -1); elmBasket(b, -11, 1.4); }, ...elmAir(1) },
    { draw: (b) => elmBalloon(b, [0x1a7ae0, 0xff6a1a, 0xffe83a]), ...elmAir(2) },
    { n: ELM_LAWNS.length * ELM_RANKS, draw: elmBand, reach: 140, pose(t, i, p) {
      const [x, z, r] = ELM_LAWNS[Math.floor(i / ELM_RANKS)], a = t * 1.2 / r - (i % ELM_RANKS) * 1.7 / r;
      p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.yaw = -a - Math.PI / 2; p.y = CURB_H + Math.abs(Math.sin(t * 5.4)) * 0.07;
    } },
  ],
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    elmFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); ELM_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
    elmTree(r, g, s, rnd) {
      const n = r.n as number, sg = Math.sign(n), a = Math.abs(n), out = r.out as number, up = r.h as number, greens = CS.trees.greens, c = greens[(r.g as number) % greens.length], bare = BARE.includes(c);
      pavementObstacle(0, n, 0.45, PK.tree);
      g.quad([-0.7, CURB_H + 0.025, n + 0.7], [0.7, CURB_H + 0.025, n + 0.7], [0.7, CURB_H + 0.025, n - 0.7], [-0.7, CURB_H + 0.025, n - 0.7], 0x5a4a38, -1); g.fineFrom(g.mark() - 6);
      const y = CURB_H, bark = C.trunk, A = 5.3, B = a + out, m = (A + B) / 2, R = (B - A) / 2, q = rnd() * 3, at = (k: number) => sg * (m + k * R);
      s.tubeSeg(0, y + 2.6, n, 0.21, 5.2, bark, 5, 0, 0, q);
      s.aux.set(0, 0, -6); const n0 = s.mark(); s.tubeSeg(0, y + 1.7, n, 0.26, 0.4, ELM_GOLD, 5, 0, 0, q); s.fineFrom(n0); s.aux.set(0, 0, -1);
      for (const [x, k] of [[-2.8, -0.3], [2.8, 0.2], [-0.9, 0.55], [1, -0.5]]) elmBar(s, [0, y + 4.8, n], [x, up - 1.2, at(k)], 0.34, bark);
      if (bare) {
        // Bare twigs with snow along their tops, and snow swept to the pavement's two edges.
        for (const [x, k, e] of [[-4.6, 0.5, 0], [-3.4, -0.7, 1], [4.6, -0.4, 0], [3.2, 0.7, 1], [0.4, 0, 1.2], [-1.8, 0.8, 0.7], [2, -0.8, 0.8]]) for (const o of [0, 0.1]) elmBar(s, [x * 0.5, up - 1.6 + o, at(k * 0.4)], [x, up + e + o, at(k)], o ? 0.13 : 0.16, o ? SNOW : bark);
        for (const [o, w] of [[6.45, 0.8], [8.6, 0.7]]) g.box(0, CURB_H + 0.03, sg * o, 9, 0.06, w, SNOW);
      } else {
        // (Lower on the pavement's side, and clear of the road's middle, where the high camera rides.)
        const d = rnd() * 0.4, l = shade(c, 1.12);
// Lights lie on the crown, since the high camera looks down on it.
        for (const [x, e, k] of [[-4.4, 0.1, -0.3], [-2.2, 0.75, 0.45], [0.2, 1.75, -0.2], [2.4, 0.95, 0.5], [4.5, 0.2, -0.1]]) elmBead(s, x, up + e, at(k), 0.23, x > 0 && x < 3 ? 0xff8a5a : ELM_LIGHT, -6, 1, 3);
        elmClump(s, -3, up - 0.9 + d, at(0.12), 2.6, 1.5, R * 0.86, shade(c, 0.94), q);
        elmClump(s, 3, up - 0.7 - d, at(0.05), 2.6, 1.5, R * 0.92, c, q + 1);
        elmClump(s, 0.2, up + 0.5, at(0), 3, 1.3, R * 0.98, l, q + 2);
      }
      if (r.lit) for (const x of [-2.2, 0.2, 2.5]) { const z = at(x > 0 ? -0.2 : -0.5), ly = up - 2.3 - Math.abs(x) * 0.1; elmSpike(s, x, (up - 1 + ly) / 2, z, 0.025, up - 1 - ly, bark, Math.PI); elmBead(s, x, ly - 0.2, z, 0.27, x > 2 ? 0xff7a5a : ELM_LIGHT); }
      overhead(-5.9, sg * A, 5.9, sg * B);
    },
    elmOwl(r, _g, s) {
      const k = (r.size as number | undefined) ?? 1;
      pavementObstacle(0, 0, 0.75 * k);
      s.box(0, CURB_H + 0.25 * k, 0, 1.5 * k, 0.5 * k, 1.5 * k, ELM_STONE); s.quad([0.45 * k, CURB_H + 0.175 * k, -0.79 * k], [-0.45 * k, CURB_H + 0.175 * k, -0.79 * k], [-0.45 * k, CURB_H + 0.425 * k, -0.79 * k], [0.45 * k, CURB_H + 0.425 * k, -0.79 * k], ELM_GOLD, -1);
      s.aux.set(0, 0, -6); elmOwl(s, CURB_H + 0.5 * k, 0.8 * k, r.c as number); s.aux.set(0, 0, -1);   // (It shines after dark as a paper lantern does.)
    },
    elmString(r, _g, s) {
      const half = r.half as number;
      stringAcross(s, half, 7.5, C.pole, r.kind ? { hang: ["bulb", "lantern", "bulb"], colors: [0xffd27a, 0xff5a4a, 0xffd27a, 0xffb02e], every: 1.25, sag: 0.45, size: 0.55 } : { hang: ["pennant", "pennant", "bulb"], colors: [ELM_MAROON, ELM_GOLD, 0xffd27a, ELM_GOLD, ELM_MAROON, 0xffd27a], every: 0.85, sag: 0.5 });
    },
    elmRack(r, _g, s, rnd) {
      const n = r.n as number, n0 = s.mark();
      pavementObstacle(0, 0, 1.15);
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * 0.55, c = [0xe23c3c, 0x2a7ad0, 0xf0b82e, 0x2fa05a, 0xf27fa8][Math.floor(rnd() * 5)], y = CURB_H + 0.38;
        for (const x of [-0.52, 0.52]) elmRing(s, x, y, z, 0.38, 0x202226);
        elmBar(s, [-0.52, y, z], [-0.18, y + 0.52, z], 0.07, c); elmBar(s, [-0.18, y + 0.52, z], [0.4, y + 0.55, z], 0.07, c); elmBar(s, [0.4, y + 0.6, z], [0.52, y, z], 0.07, c); elmBar(s, [-0.1, y, z], [0.4, y + 0.5, z], 0.07, c); elmBar(s, [-0.52, y, z], [-0.1, y, z], 0.06, c);
        s.box(-0.2, y + 0.66, z, 0.3, 0.09, 0.14, 0x2a2420); s.box(0.38, y + 0.72, z, 0.08, 0.06, 0.5, 0x2a2420);
      }
      s.fineFrom(n0);
    },
    elmKiosk(_r, _g, s) {
      pavementObstacle(0, 0, 0.8);
      s.tubeSeg(0, CURB_H + 1.45, 0, 0.62, 2.9, 0x1f5a44, 8); s.cyl(0, CURB_H + 0.2, 0, 0.75, 0.4, ELM_STONE, 8);
      const P = [ELM_PIC.go, ELM_PIC.jazz, ELM_PIC.books, ELM_PIC.owl];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), q = Math.sin(a), n = 0.68, w = 0.55; elmPic(s, c * n + q * w, q * n - c * w, c * n - q * w, q * n + c * w, CURB_H + 0.85, CURB_H + 2.5, P[i]); }
      s.aux.set(0, 0, -2); s.cyl(0, CURB_H + 2.98, 0, 0.72, 0.18, 0xfff0c0, 8); s.aux.set(0, 0, -1);
      s.cone(0, CURB_H + 3.5, 0, 0.9, 0.9, ELM_COPPER, 8); s.ico(0, CURB_H + 4.02, 0, 0.14, ELM_GOLD);
    },
    // What hangs on a wall that faces a street, from a person's feet to a storey's height, and glows after
    // dark: a poster, or two banners under a lantern. Its frame stands at the wall, and each of `p` is a
    // place along it and what hangs there.
    elmWall(r, _g, s) {
      const y = CURB_H;
      for (const [x, i] of r.p as number[][]) {
        if (i < 4) { s.box(x, y + 1.85, -0.08, 1.96, 1.76, 0.08, ELM_GOLD); elmPic(s, x + 0.9, -0.14, x - 0.9, -0.14, y + 1.05, y + 2.65, ELM_WALL[i]); }
        else { for (const k of [-0.57, 0.57]) elmPic(s, x + k + 0.43, -0.16, x + k - 0.43, -0.16, y + 0.5, y + 2.89, elmBanner((k < 0 ? i : i + 1) % 4)); elmBead(s, x, y + 2.55, -0.3, 0.2, ELM_LIGHT); }
      }
    },
    // A star in a ring, laid in the pavement. It shines after dark.
    elmPave(r, g) {
      const P = (a: number, q: number, y: number) => [Math.cos(a) * q, CURB_H + y, Math.sin(a) * q], c = r.c ? [ELM_GOLD, ELM_MAROON] : [ELM_MAROON, ELM_GOLD], up: ElmP = [0, 1, 0];
      const n0 = g.mark(); g.aux.set(0, 0, -6);
      for (const [q, y, k] of [[1.15, 0.014, c[1]], [1, 0.026, shade(c[0], 0.85)]]) for (let i = 1; i < 7; i++) g.tri(...P(0, q, y) as ElmP, ...P(i * Math.PI / 4, q, y) as ElmP, ...P((i + 1) * Math.PI / 4, q, y) as ElmP, k, up, true);
      // (Three triangles laid over each other make the star: each spans two of its points and the notch across from them.)
      for (const i of [1, 3, 5]) g.tri(...P((i - 2) * Math.PI / 5, 0.86, 0.038) as ElmP, ...P((i + 2) * Math.PI / 5, 0.86, 0.038) as ElmP, ...P((i + 5) * Math.PI / 5, 0.34, 0.038) as ElmP, c[1], up, true);
      g.aux.set(0, 0, -1);
      g.fineFrom(n0);
    },
    // A dock's front: the college's name over the first door trucks use, and at each such door lanterns over it and a banner either side.
    elmDock(r, _g, s) {
      const L = r.L as DockLayout, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 97);
      const pic = (a: number, w: number, y0: number, y1: number, q: number[]) => { const n = L.wall - 0.17, [x0, z0] = frontPt(L.side, a - w / 2, n), [x1, z1] = frontPt(L.side, a + w / 2, n), [ox, oz] = frontPt(L.side, a, n - 1), [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2]; if ((z0 - z1) * (ox - mx) + (x1 - x0) * (oz - mz) > 0) elmPic(s, x0, z0, x1, z1, y0, y1, q); else elmPic(s, x1, z1, x0, z0, y0, y1, q); };
      const step = L.bays.length > 1 ? L.bays[1] - L.bays[0] : dw + 2, bw = Math.min(0.95, step - dw - 0.5);
      pic(L.bays[used[0]], 3.6, P + H + 0.82, P + H + 1.6, ELM_PIC.name);   // (over the lanterns, and under the dock's own sign)
      for (const i of used) for (const k of [-0.5, 0, 0.5]) { const [x, z] = frontPt(L.side, L.bays[i] + k * dw, L.wall - 0.4); elmBead(s, x, P + H + 0.55 - (k ? 0 : 0.2), z, 0.2, k ? ELM_LIGHT : 0xff7a5a); }
      for (const i of new Set(used.flatMap((u) => [u - 1, u]))) { const m = (L.bays[0] ?? 0) + (i + 0.5) * step; if (bw > 0.4 && m > L.a0 + 0.5 && m + 0.5 < L.a1 && i >= 0) pic(m, bw, P + 0.5, P + 0.5 + bw * 2.78, elmBanner(v + i & 3)); }
    },
    // A lamp with two globes beside a campus path.
    elmPost(_r, _g, s) {
      elmBar(s, [0, CURB_H, 0], [0, CURB_H + 3.8, 0], 0.14, C.pole); elmBar(s, [-0.7, CURB_H + 3.5, 0], [0.7, CURB_H + 3.5, 0], 0.1, C.pole);
      for (const x of [-0.7, 0.7]) elmBead(s, x, CURB_H + 3.95, 0, 0.32, 0xfff2cc, -2);
    },
    // A bed of the college's flowers, `r` across.
    elmBed(r, g, s, rnd) {
      const R = r.r as number; s.cyl(0, CURB_H + 0.2, 0, R, 0.4, ELM_BRICK, 14); g.cyl(0, CURB_H + 0.42, 0, R - 0.3, 0.06, 0x3a7a2e, 14);
      for (let i = 0, n = Math.round(R * 7); i < n; i++) { const a = i * 2.4, q = (R - 0.6) * Math.sqrt((i + 0.5) / n); s.box(Math.cos(a) * q, CURB_H + 0.62, Math.sin(a) * q, 0.45, 0.4, 0.45, i % 2 ? ELM_GOLD : 0xc22a44, rnd() * 3); }
    },
    elmGate(_r, _g, s, rnd) {
      pavementObstacle(0, 0, 0.8);
      elmSides(s, 0, CURB_H + 1.7, 0, 1.1, 3.4, 1.1, ELM_BRICK); s.box(0, CURB_H + 3.5, 0, 1.35, 0.25, 1.35, ELM_STONE); s.box(0, CURB_H + 0.2, 0, 1.3, 0.4, 1.3, ELM_STONE);
      elmBead(s, 0, CURB_H + 4.1, 0, 0.42, 0xfff0c0, -2);
      elmPic(s, 0.42, -0.57, -0.42, -0.57, CURB_H + 0.9, CURB_H + 3.0, elmBanner(Math.floor(rnd() * 4)));
    },
  },
  trim: ELM_TRIM,
  lamp: elmLamp,
};

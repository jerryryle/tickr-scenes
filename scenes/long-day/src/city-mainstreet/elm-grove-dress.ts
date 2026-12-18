// Elm Grove's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// elm-grove-look.ts, its trim, its streetlight, its backdrop, its movers and its smoke. Every top-level
// name starts with "elm", "ELM" or "Elm", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityMark, CityMover } from "../citymovers.ts";
import { stringAcross } from "../citystrings.ts";
import { PK } from "../cityprobes.ts";
import { BARE, SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
import type { Trim, TrimDrawer } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { C, CS } from "../palette.ts";

const ELM_MAROON = 0x8c1f30, ELM_GOLD = 0xf0b82e, ELM_STONE = 0xe6dcc4, ELM_WHITE = 0xf6f1e2, ELM_BRICK = 0x9c4430, ELM_COPPER = 0x6fb094, ELM_LIGHT = 0xffc860, ELM_GLASS = 0x9cc0d8;
type ElmP = [number, number, number];

// ---- shapes ---------------------------------------------------------------------------------------
// A three-sided bar from p to q, `w` across.
function elmBar(s: Batch, p: ElmP, q: ElmP, w: number, c: number) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), up = Math.abs(d[1]) > 0.9 * L ? [1, 0, 0] : [0, 1, 0];
  const a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], la = Math.hypot(...a) || 1, u = a.map((v) => v / la);
  const v = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L];
  const at = (o: ElmP, k: number): ElmP => { const t = k * Math.PI * 2 / 3, x = Math.cos(t) * w * 0.6, y = Math.sin(t) * w * 0.6; return [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y]; };
  for (let k = 0; k < 3; k++) {
    const t = (k + 0.5) * Math.PI * 2 / 3, n: ElmP = [0, 1, 2].map((i) => u[i] * Math.cos(t) + v[i] * Math.sin(t)) as ElmP;
    s.tri(...at(p, k), ...at(p, k + 1), ...at(q, k + 1), c, n, true); s.tri(...at(p, k), ...at(q, k + 1), ...at(q, k), c, n, true);
  }
}
// A clump of leaves: a 20-sided ball stretched to rx, ry and rz, turned by `a` before it is stretched.
const ELM_T = (1 + Math.sqrt(5)) / 2, ELM_K = Math.hypot(1, ELM_T);
const ELM_V = [[-1, ELM_T, 0], [1, ELM_T, 0], [-1, -ELM_T, 0], [1, -ELM_T, 0], [0, -1, ELM_T], [0, 1, ELM_T], [0, -1, -ELM_T], [0, 1, -ELM_T], [ELM_T, 0, -1], [ELM_T, 0, 1], [-ELM_T, 0, -1], [-ELM_T, 0, 1]].map((v) => v.map((q) => q / ELM_K));
const ELM_F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
function elmClump(s: Batch, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: number, a: number) {
  const co = Math.cos(a), si = Math.sin(a), P = ELM_V.map(([u, v, w]): ElmP => [(co * u + si * w) * rx, v * ry, (co * w - si * u) * rz]);
  for (let i = 0; i < 60; i += 3) {
    const p = P[ELM_F[i]], q = P[ELM_F[i + 1]], r = P[ELM_F[i + 2]];
    s.tri(x + p[0], y + p[1], z + p[2], x + q[0], y + q[1], z + q[2], x + r[0], y + r[1], z + r[2], c, [p[0] + q[0] + r[0], p[1] + q[1] + r[1], p[2] + q[2] + r[2]], true);
  }
}
// A light: an eight-sided bead that shines in its own colour after dark.
function elmBead(s: Batch, x: number, y: number, z: number, r: number, c: number, tag = -6) {
  s.aux.set(0, 0, tag);
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2; s.tri(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x, y + k * r * 1.2, z, c, [Math.cos(a + 0.8), k, Math.sin(a + 0.8)], true); }
  s.aux.set(0, 0, -1);
}
// A piece of the city's painted sheet (panel-mainstreet-elm-grove.ts), [x, y, w, h] in its pixels, on an
// upright from (x0, z0) to (x1, z1) that faces (z0 - z1, x1 - x0).
const ELM_PIC = { go: [144, 0, 56, 50], owl: [200, 0, 56, 50], books: [144, 50, 56, 50], jazz: [200, 50, 56, 50], name: [0, 100, 204, 52], clock: [204, 100, 52, 52] };
const elmBanner = (i: number) => [i * 36, 0, 36, 100];
function elmPic(s: Batch, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, p: number[], lit = true) {
  s.wall(x0, z0, x1, z1, y0, y1, 0xffffff, panelTile("mainstreet-elm-grove", lit ? "lit" : "still"), p[0] / 256, p[2] / 256, 1 - (p[1] + p[3]) / 152, p[3] / 152);
}
// A disc on an upright facing -z.
function elmDisc(s: Batch, x: number, y: number, z: number, r: number, c: number, tag = -1, n = 8) {
  const was = s.aux.z;
  s.aux.set(0, 0, tag);
  const P = (i: number): ElmP => [x + Math.cos((i + 0.5) * Math.PI * 2 / n) * r, y + Math.sin((i + 0.5) * Math.PI * 2 / n) * r, z];
  for (let i = 1; i + 1 < n; i++) s.tri(...P(0), ...P(i), ...P(i + 1), c, [0, 0, -1], true);
  s.aux.set(0, 0, was);
}
// A square light facing -z.
function elmGlow(s: Batch, x: number, y: number, z: number, h: number, c = ELM_LIGHT) { s.quad([x + h, y - h, z], [x - h, y - h, z], [x - h, y + h, z], [x + h, y + h, z], c, -6); }
// Pennants along a front between x0 and x1, hung at y, facing -z.
function elmPennants(s: Batch, x0: number, x1: number, y: number, z: number, n: number) {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) s.tri(x0 + w * (i + 0.12), y, z, x0 + w * (i + 0.88), y, z, x0 + w * (i + 0.5), y - 0.62, z, i % 2 ? ELM_GOLD : ELM_MAROON, [0, 0, -1]);
}
// A white cupola with a lit window each side, a copper cap and a gold ball, its foot at y.
function elmCupola(s: Batch, x: number, y: number, z: number, k: number) {
  s.box(x, y + k * 0.25, z, k * 1.5, k * 0.5, k * 1.5, ELM_STONE);
  s.box(x, y + k * 1.1, z, k * 1.15, k * 1.2, k * 1.15, ELM_WHITE);
  const h = k * 0.585, w = k * 0.36;
  for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
    const cx = x + nx * h, cz = z + nz * h, ux = nz * w, uz = -nx * w;
    s.quad([cx - ux, y + k * 0.65, cz - uz], [cx + ux, y + k * 0.65, cz + uz], [cx + ux, y + k * 1.55, cz + uz], [cx - ux, y + k * 1.55, cz - uz], 0xe8c070, -2);
  }
  s.cone(x, y + k * 2.15, z, k * 1.05, k * 0.95, ELM_COPPER, 4, 0, Math.PI / 4);
  s.cone(x, y + k * 2.9, z, k * 0.14, k * 0.8, ELM_GOLD, 4);
}
// A cloth on a slanting staff from a front at z, reaching out over the lawn or the pavement. It is in
// the solid batch and still, since a waving one costs a draw call in each chunk with no signals.
function elmFlag(s: Batch, x: number, y: number, z: number, c: number) {
  elmBar(s, [x, y, z], [x, y + 0.75, z - 1.3], 0.07, ELM_WHITE);
  for (const f of [-1, 1]) for (const [a, b, k] of [[0.25, 0.75, c], [0.75, 1.3, ELM_GOLD]]) {
    const P = (u: number, dy: number): ElmP => [x + f * 0.015 + (u - 0.25) * 0.15, y + u * 0.577 - dy, z - u];
    s.tri(...P(a, 0), ...P(b, 0), ...P(b, 0.8), k, [f, 0, 0]); s.tri(...P(a, 0), ...P(b, 0.8), ...P(a, 0.8), k, [f, 0, 0]);
  }
}
// Ivy up a front from its corner at x, spreading towards +x or -x (`d`).
function elmIvy(s: Batch, x: number, z: number, d: number, top: number, rnd: () => number) {
  const c = [0x2f7a34, 0x3c8c3a, 0x8c2c28][CS.trees.greens === ELM_AUTUMN() ? 2 : rnd() < 0.5 ? 0 : 1], y = CURB_H, w = 1 + rnd() * 0.8, h = top * (0.7 + rnd() * 0.25);
  const P: [number, number][] = [[0, y], [w, y], [w * 1.25, h * 0.35], [w * 0.7, h * 0.6], [w * 0.9, h * 0.8], [w * 0.3, h], [0, h * 0.9]];
  for (let i = 1; i + 1 < P.length; i++) s.tri(x + d * P[0][0], P[0][1], z, x + d * P[i][0], P[i][1], z, x + d * P[i + 1][0], P[i + 1][1], z, i % 2 ? c : shade(c, 1.15), [0, 0, -1]);
}
const ELM_AUTUMN = () => CS.trees.seasons?.autumn;

// ---- trim on the stock buildings ------------------------------------------------------------------
const elmSlate = (rnd: () => number) => CS.gables[Math.floor(rnd() * CS.gables.length)];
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
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, cx = (x0 + x1) / 2, bays = Math.max(1, Math.round(w / BAY)), door = x1 - w * (Math.floor(bays / 2) + 0.5) / bays, k = rnd();
  const front = z0 - 1.5, col = (x: number, y: number, r: number) => s.tubeSeg(x, CURB_H + (y - CURB_H) / 2, front, r, y - CURB_H, ELM_WHITE, 6);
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
  for (const x of [x0 + 0.25, door - 1.35, door + 1.35, x1 - 0.25]) if (x > x0 + 0.2 && x < x1 - 0.2) col(x, y, 0.11);
  s.boxR(cx, y + 0.42, z0 - 0.85, w + 0.3, 0.12, 2.1, k < 0.6 ? elmSlate(rnd) : ELM_MAROON, -0.28, 0, 0);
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
  if (z0 > 2.8 && rnd() < 0.4) {
    const p = rnd() < 0.5 ? ELM_PIC.go : ELM_PIC.owl, z = z0 - 2.15;
    s.box(lx, CURB_H + 0.75, z, 1.3, 1.1, 0.06, ELM_MAROON);
    elmPic(s, lx + 0.65, z - 0.05, lx - 0.65, z - 0.05, CURB_H + 0.2, CURB_H + 1.3, p); elmPic(s, lx - 0.65, z + 0.05, lx + 0.65, z + 0.05, CURB_H + 0.2, CURB_H + 1.3, p);
  }
}
function elmHall(s: Batch, rnd: () => number, t: Trim, use: string, wall: number) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, slate = elmSlate(rnd), k = rnd(), y = top + 0.02;
  if (w < 4.5) return;
  const brick = wall === 0xd8cdb4 || wall === 0xc9b48e ? ELM_BRICK : wall;
  for (const x of [x0 + 0.25, x1 - 0.25]) s.box(x, CURB_H + top / 2, z0 + 0.12, 0.6, top, 0.36, ELM_STONE);
  if (use === "pavilion") {
    // A park's pavilion: a hipped slate roof with a cupola.
    const h = 2.2, cz = (z0 + z1) / 2, P: ElmP[] = [[x0 - 0.4, y + 0.6, z0 - 0.3], [x1 + 0.4, y + 0.6, z0 - 0.3], [x1 + 0.4, y + 0.6, z1 + 0.3], [x0 - 0.4, y + 0.6, z1 + 0.3]];
    P.forEach((p, i) => { const q = P[(i + 1) % 4]; s.tri(...p, ...q, cx, y + 0.6 + h, cz, slate, [(p[0] + q[0]) / 2 - cx, 1, (p[2] + q[2]) / 2 - cz]); });
    elmCupola(s, cx, y + h - 0.3, cz, 1.1); elmPennants(s, x0 + 0.4, x1 - 0.4, y + 0.5, z0 - 0.32, 7);
    for (let i = 0; i < 6; i++) elmGlow(s, x0 + w * (i + 0.5) / 6, y + 0.66, z0 - 0.34, 0.11);
    return;
  }
  s.box(cx, CURB_H + 4.24, z0 - 0.02, w - 0.02, 0.3, 0.2, ELM_STONE);
  elmPennants(s, x0 + 0.6, x1 - 0.6, CURB_H + 4.08, z0 - 0.14, Math.round((w - 1.2) / 0.95));
  // A works' long blank wall shows at a stop only below its first floor, so it has lit signs over the
  // doors' height there, and a lantern between each two.
  if (use === "works") for (let i = 0, n = Math.floor(w / 3.4), q = Math.floor(k * 97); i < n; i++) {
    const x = x1 - w * (i + 0.5) / n;
    if (i % 2) { s.box(x, CURB_H + 3.62, z0 - 0.16, 0.16, 0.3, 0.2, C.pole); elmBead(s, x, CURB_H + 3.3, z0 - 0.3, 0.24, ELM_LIGHT); continue; }
    s.box(x, CURB_H + 3.4, z0 - 0.12, 1.7, 1.5, 0.2, ELM_GOLD);
    elmPic(s, x + 0.77, z0 - 0.24, x - 0.77, z0 - 0.24, CURB_H + 2.72, CURB_H + 4.08, [ELM_PIC.go, ELM_PIC.owl, ELM_PIC.books, ELM_PIC.jazz][(q + i / 2) % 4]);
  }
  if (w <= 12.5 && k < 0.72) {
    const h = elmGable(s, x0 + 0.02, x1 - 0.02, z0, z1 - 0.3, y, Math.min(5.2, w * 0.5), brick, slate);
    if (k < 0.16) elmCupola(s, cx, h - 0.7, (z0 + z1) / 2, 1.15);
  } else if (w > 12.5) {
    // A hall: a long slate roof with a gable over the middle of its front, and a cupola on the ridge.
    const h = Math.min(4.4, d * 0.34), gw = Math.min(8, w * 0.45);
    s.prism(cx, y + h / 2, (z0 + z1) / 2, w - 0.3, h, d - 0.3, slate, 0);
    elmGable(s, cx - gw / 2, cx + gw / 2, z0 - 0.04, (z0 + z1) / 2, y, gw * 0.5, brick, shade(slate, 0.92));
    elmCupola(s, cx, y + h - 0.5, (z0 + z1) / 2, 1.5);
    if (use === "works") elmPic(s, cx + 4, z0 - 0.06, cx - 4, z0 - 0.06, top - 2.5, top - 0.5, ELM_PIC.name);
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
const ELM_TRIM: Record<string, TrimDrawer> = {
  lotBuilding(r, _g, s, rnd, t) {
    if (r.use === "house" || r.use === "row") elmHouse(s, rnd, t, r.floors as number);
    else elmHall(s, rnd, t, r.use as string, r.wall as number);
  },
};

// The streetlight: a green iron post with a globe over the road and a smaller one at its foot's side,
// and on most of them a college banner that shines after dark.
function elmLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, h = Math.abs(Math.sin((DC.cx * 60 + x) * 12.9898 + (DC.cz * 60 + z) * 78.233) * 43758.5453) % 1;
  s.tubeSeg(x, 3.75, z, 0.1, 7.5, C.pole, 6); s.cyl(x, 0.5, z, 0.2, 0.8, C.pole, 6);
  elmBar(s, [x, 6.5, z], [hx, 7.75, hz], 0.11, C.pole); elmBar(s, [x, 7.4, z], [hx, 7.75, hz], 0.09, C.pole);
  s.aux.set(0, 0, -2); s.ico(hx, 7.3, hz, 0.36, 0xfff2cc); s.aux.set(0, 0, -1);
  s.cone(hx, 7.72, hz, 0.42, 0.3, C.pole, 6);
  const bx = x - ux * 0.75, bz = z - uz * 0.75;
  elmBar(s, [x, 4.9, z], [x - ux * 1.2, 4.9, z - uz * 1.2], 0.07, C.pole);
  if (h < 0.3) { elmBead(s, bx, 4.6, bz, 0.26, 0xfff0c0, -2); return; }
  const i = Math.floor(h * 97) % 4, ax = x - ux * 0.14, az = z - uz * 0.14, ex = x - ux * 1.14, ez = z - uz * 1.14;
  elmPic(s, ax, az, ex, ez, 2.35, 4.85, elmBanner(i)); elmPic(s, ex, ez, ax, az, 2.35, 4.85, elmBanner(i));
}

// ---- recipes --------------------------------------------------------------------------------------
// A painted owl's body and its breast and cap, by `c`.
const ELM_OWLS: [number, number][] = [[ELM_MAROON, ELM_GOLD], [ELM_GOLD, ELM_MAROON], [0x1f8f8a, 0xffe08a], [0x6a3fa0, 0xff9fc0], [0xe8622a, 0xfff0d0], [0x2a62c8, 0xf6f1e2], [0xf27fa8, 0x8c1f30], [0x3f9a3a, 0xf8e04a], [0xf6f1e2, 0x2a62c8], [0x2c3038, 0x46d0e0]];
function elmOwl(s: Batch, y: number, k: number, c: number) {
  const [body, trim] = ELM_OWLS[c % ELM_OWLS.length];
  elmClump(s, 0, y + k * 0.95, 0, k * 0.7, k * 0.95, k * 0.62, body, 0.3);
  elmClump(s, 0, y + k * 0.85, -k * 0.2, k * 0.5, k * 0.68, k * 0.52, trim, 0.9);
  elmClump(s, 0, y + k * 2.05, 0, k * 0.72, k * 0.6, k * 0.6, body, 1.4);
  for (const e of [-1, 1]) {
    s.cone(e * k * 0.5, y + k * 2.6, -k * 0.05, k * 0.2, k * 0.5, body, 4, 0, 0.4, -e * 0.25);
    s.boxR(e * k * 0.7, y + k * 1.05, k * 0.05, k * 0.18, k * 1.15, k * 0.6, shade(body, 0.75), 0, 0, e * 0.16);
    elmDisc(s, e * k * 0.3, y + k * 2.08, -k * 0.62, k * 0.31, 0xfff4c0, -6); elmDisc(s, e * k * 0.28, y + k * 2.08, -k * 0.65, k * 0.14, 0x14100c, -1, 6);
  }
  s.cone(0, y + k * 1.82, -k * 0.64, k * 0.13, k * 0.32, 0xf08a1c, 4, Math.PI);
  s.box(0, y + k * 2.62, 0, k * 0.8, k * 0.2, k * 0.8, 0x23262c); s.box(0, y + k * 2.75, 0, k * 1.5, k * 0.08, k * 1.5, 0x23262c, 0.5);
  elmBar(s, [0, y + k * 2.8, 0], [k * 0.75, y + k * 2.78, -k * 0.35], 0.06 * k, ELM_GOLD); s.box(k * 0.75, y + k * 2.55, -k * 0.35, k * 0.1, k * 0.45, k * 0.1, ELM_GOLD);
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
function elmSides(b: Batch, x: number, z: number, fn: (box: ElmSide) => void) {
  for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos(k * Math.PI / 2)), q = Math.round(Math.sin(k * Math.PI / 2)); fn((u, y, n, w, h, d, col) => b.box(x + c * u + q * n, y, z - q * u + c * n, c ? w : d, h, c ? d : w, col)); }
}
// A disc on each of those sides, from its middle (`u` 0) out at n.
function elmDials(b: Batch, x: number, y: number, z: number, n: number, r: number, c: number) {
  for (let k = 0; k < 4; k++) b.cyl(x + Math.sin(k * Math.PI / 2) * n, y, z + Math.cos(k * Math.PI / 2) * n, r, 0.12, c, 14, k % 2 ? 0 : Math.PI / 2, k % 2 ? Math.PI / 2 : 0);
}
const ELM_LIT = 0xffd488, ELM_SLATE = 0x4a5868;
const ELM_WINGS = [-8.4, 8.4];
const elmMain: CityMark = {
  name: "Old Main", at: [277, -506, 0.17],
  draw(b) {
    b.box(0, 12.2, 0, 7, 24.4, 7, ELM_BRICK);
    for (const x of [-3.3, 3.3]) for (const z of [-3.3, 3.3]) { b.box(x, 12.3, z, 1.1, 24.6, 1.1, ELM_STONE); b.box(x, 27.6, z, 1.3, 7.2, 1.3, ELM_STONE); b.cone(x, 33.6, z, 0.9, 4, ELM_STONE, 4, 0, Math.PI / 4); }
    for (const y of [8.4, 16.4, 24.4, 31.2]) b.box(0, y, 0, 8.2, 0.6, 8.2, ELM_STONE);
    elmSides(b, 0, 0, (box) => {
      box(0, 2.2, 3.5, 3.2, 4.4, 0.2, 0x2a2420); box(0, 4.6, 3.55, 4, 0.5, 0.4, ELM_STONE);
      for (const u of [-1.3, 1.3]) { box(u, 12.4, 3.5, 1.3, 5.2, 0.24, ELM_STONE); box(u, 12.4, 3.6, 0.8, 4.6, 0.14, 0x3a5068); }
      box(0, 30.2, 3.3, 5.6, 1.4, 0.8, ELM_STONE);
    });
    elmDials(b, 0, 20.4, 0, 3.55, 2.7, ELM_STONE); elmDials(b, 0, 20.4, 0, 3.64, 2.25, 0xfff4d0);
    elmSides(b, 0, 0, (box) => { box(0, 21.1, 3.74, 0.3, 1.5, 0.1, 0x201c1a); box(0.55, 20.4, 3.74, 1.3, 0.3, 0.1, 0x201c1a); });
    b.cone(0, 26.7, 0, 1.3, 2, ELM_GOLD, 8); b.ico(0, 27.4, 0, 0.9, ELM_GOLD);
    b.cone(0, 38.6, 0, 4.6, 14.4, ELM_SLATE, 4, 0, Math.PI / 4); b.ico(0, 46, 0, 0.7, ELM_GOLD); b.cone(0, 47.3, 0, 0.2, 2.4, ELM_GOLD, 4);
    for (const x of ELM_WINGS) {
      b.box(x, 4, 0, 9.8, 8, 9, ELM_BRICK); b.box(x, 8, 0, 10.2, 0.4, 9.4, ELM_STONE); b.prism(x, 10.9, 0, 9.6, 5.4, 10, ELM_SLATE, Math.PI / 2);
      for (const z of [-4.83, 4.83]) b.tri(x - 4.7, 8.2, z, x + 4.7, 8.2, z, x, 13.3, z, ELM_BRICK, [0, 0, z]);
      for (const k of [-1, 1]) b.boxR(x + k * 2.45, 10.9, -4.85, 7.3, 0.4, 0.5, ELM_STONE, 0, 0, -k * 0.84);
      for (const y of [2.4, 6]) for (const u of [-3.2, 0, 3.2]) { b.box(x + u, y, 0, 1.6, 2.4, 9.3, ELM_STONE); b.box(x + u, y, 0, 1.1, 1.9, 9.46, 0x3a5068); }
    }
  },
  lights(b) {
    elmDials(b, 0, 20.4, 0, 3.68, 2.15, 0xffe6a0);
    elmSides(b, 0, 0, (box) => { box(0, 21.1, 3.8, 0.3, 1.5, 0.1, 0x201c1a); box(0.55, 20.4, 3.8, 1.3, 0.3, 0.1, 0x201c1a); for (const u of [-1.3, 1.3]) box(u, 12.4, 3.66, 0.6, 4.4, 0.14, ELM_LIT); box(0, 27.2, 2.2, 4, 4.8, 0.2, 0xd89a48); });
    for (const x of ELM_WINGS) for (const y of [2.4, 6]) for (const u of [-3.2, 0, 3.2]) if ((x + y + u) % 2 > -1) b.box(x + u, y, 0, 0.95, 1.75, 9.6, ELM_LIT);
  },
};
const elmLibrary: CityMark = {
  name: "library", at: [88, -508, -0.28],
  draw(b) {
    b.cyl(0, 4.5, 0, 8.6, 9, ELM_BRICK, 20); b.cyl(0, 9.2, 0, 9, 0.9, ELM_STONE, 20); b.cyl(0, 0.6, 0, 8.9, 1.2, ELM_STONE, 20);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) * Math.PI / 6, c = Math.cos(a), q = Math.sin(a); b.box(c * 8.5, 4.9, q * 8.5, 1.5, 5.4, 0.5, ELM_STONE, Math.PI / 2 - a); b.box(c * 8.6, 4.9, q * 8.6, 1, 4.8, 0.5, 0x3a5068, Math.PI / 2 - a); }
    b.lathe("elmDome", [[1, 0], [0.93, 0.36], [0.73, 0.68], [0.4, 0.92], [0, 1]], 0, 9.6, 0, 8.5, 8, ELM_COPPER, 18);
    elmCupola(b, 0, 17.2, 0, 2);
    for (let i = 0; i < 6; i++) b.cyl(-5 + i * 2, 3.5, -10.4, 0.42, 6, ELM_WHITE, 8);
    b.box(0, 0.35, -9.6, 12.4, 0.6, 3.6, ELM_STONE); b.box(0, 6.9, -9.3, 12.4, 0.9, 3.6, ELM_WHITE); b.prism(0, 8.5, -9.3, 3.8, 2.4, 12.6, ELM_SLATE, Math.PI / 2);
    b.tri(-6.1, 7.35, -11.25, 6.1, 7.35, -11.25, 0, 9.6, -11.25, ELM_WHITE, [0, 0, -1]); b.box(0, 8.2, -11.28, 1.2, 1.2, 0.1, ELM_MAROON, 0);
  },
  lights(b) {
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) * Math.PI / 6; b.box(Math.cos(a) * 8.66, 4.9, Math.sin(a) * 8.66, 0.85, 4.6, 0.5, ELM_LIT, Math.PI / 2 - a); }
    b.cyl(0, 9.75, 0, 8.75, 0.25, 0x8affc8, 20); b.box(0, 6.3, -9.6, 11, 0.12, 2.4, ELM_LIT); b.box(0, 19.4, 0, 2.5, 1.7, 2.5, ELM_LIT);
  },
};
const ELM_OBS = [-127.5, -320.4], ELM_CHAPEL = [-209.6, -509.4];
const elmObservatory: CityMark = {
  name: "observatory", at: [ELM_OBS[0], ELM_OBS[1], 0],
  draw(b) {
    b.box(0, 4, 0, 11, 8, 11, ELM_BRICK); b.box(0, 8.2, 0, 11.6, 0.6, 11.6, ELM_STONE); b.cyl(0, 9.2, 0, 5.4, 1.6, ELM_STONE, 18);
    for (const x of [-5.3, 5.3]) for (const z of [-5.3, 5.3]) b.box(x, 4.1, z, 1, 8.2, 1, ELM_STONE);
    elmSides(b, 0, 0, (box) => { for (const u of [-2.6, 0, 2.6]) { box(u, 4.4, 5.5, 1.5, 4.4, 0.2, ELM_STONE); box(u, 4.4, 5.6, 1, 3.8, 0.14, 0x3a5068); } });
  },
  lights(b) { elmSides(b, 0, 0, (box) => { for (const u of [-2.6, 0, 2.6]) box(u, 4.4, 5.66, 0.9, 3.6, 0.14, ELM_LIT); }); b.cyl(0, 10.05, 0, 5.6, 0.2, 0xff7a4a, 18); },
};
const elmChapel: CityMark = {
  name: "chapel", at: [ELM_CHAPEL[0], ELM_CHAPEL[1], 0.21],
  draw(b) {
    b.box(0, 3.5, 1.5, 8, 7, 13, ELM_BRICK); b.prism(0, 9.6, 1.5, 13.6, 5.2, 9, ELM_SLATE, Math.PI / 2);
    b.tri(-4.1, 7, -5.06, 4.1, 7, -5.06, 0, 11.9, -5.06, ELM_BRICK, [0, 0, -1]);
    b.box(0, 7, -5.2, 4, 14, 3.4, ELM_WHITE); b.box(0, 14.2, -5.2, 4.6, 0.5, 4, ELM_STONE); b.box(0, 17, -5.2, 2.9, 5, 2.9, ELM_WHITE); b.box(0, 19.6, -5.2, 3.5, 0.4, 3.5, ELM_STONE); b.cone(0, 25.2, -5.2, 2.2, 11, ELM_COPPER, 8); b.ico(0, 31, -5.2, 0.45, ELM_GOLD);
    b.box(0, 2, -6.95, 1.9, 3.6, 0.16, ELM_MAROON); elmSides(b, 0, -5.2, (box) => box(0, 17, 1.5, 1.4, 3.2, 0.1, 0x3a5068));
    for (const z of [-2, 1.6, 5.2]) { b.box(0, 3.9, z, 8.2, 3.8, 1.5, ELM_STONE); b.box(0, 3.9, z, 8.36, 3.3, 1, 0x3a6a8a); }
  },
  lights(b) { elmSides(b, 0, -5.2, (box) => box(0, 17, 1.54, 1.3, 3.1, 0.1, ELM_LIT)); [-2, 1.6, 5.2].forEach((z, i) => b.box(0, 3.9, z, 8.5, 3.1, 0.9, [0xff8a5a, 0xffd25a, 0x6ac0ff][i])); b.box(0, 10.5, -6.96, 1.6, 1.6, 0.16, 0xffb04a, 0); },
};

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
// The balloons drift round loops on a grid 180 m apart, so from anywhere in town a few are near: copy i
// of a kind that has every third place from `k` on. They rise over the college's tower.
const ELM_AIR = 21;
const elmAir = (k: number): CityMover["pose"] => (t, i, p) => {
  const j = i * 3 + k, gx = j % 8, gz = Math.floor(j / 8), a = t * 0.035 * (j % 2 ? 1 : -1) + j * 2.4, r = 40 + (j * 37) % 35;
  p.x = -630 + gx * 180 + Math.cos(a) * r; p.z = -630 + gz * 180 + Math.sin(a) * r * 0.8;
  const d = Math.hypot(p.x - 277, p.z + 506);
  p.y = 35 + (j * 5) % 8 + Math.sin(t * 0.11 + j) * 2 + 34 * Math.max(0, Math.min(1, (75 - d) / 45));
  p.yaw = t * 0.05 + j;
};
// The college band, in ranks of three, marches round a ring on each of these lawns: its middle and radius.
const ELM_LAWNS = [[240.1, 66.8, 6], [-153.5, -352.4, 6], [-187.6, -515.4, 5.6], [284.7, -520.5, 4.4], [-79.8, -92.3, 6], [-37.2, -197.5, 4.6]];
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
  markReach: 700,
  marks: () => [elmMain, elmLibrary, elmObservatory, elmChapel],
  movers: () => [
    { n: ELM_AIR, draw: (b) => elmBalloon(b, [ELM_MAROON, ELM_GOLD, ELM_WHITE]), pose: elmAir(0) },
    { n: ELM_AIR, draw(b) { b.aux.set(0, 0, -6); elmOwl(b, -7.5, 5, 1); b.aux.set(0, 0, -1); elmBasket(b, -11, 1.4); }, pose: elmAir(1) },
    { n: ELM_AIR, draw: (b) => elmBalloon(b, [0x2a8fd0, 0xff7a3a, 0xffe04a]), pose: elmAir(2) },
    { n: ELM_LAWNS.length * ELM_RANKS, draw: elmBand, reach: 140, pose(t, i, p) {
      const [x, z, r] = ELM_LAWNS[Math.floor(i / ELM_RANKS)], a = t * 1.2 / r - (i % ELM_RANKS) * 1.7 / r;
      p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.yaw = -a - Math.PI / 2; p.y = CURB_H + Math.abs(Math.sin(t * 5.4)) * 0.07;
    } },
    // The observatory's dome turns a quarter turn in 8 s, then rests 20 s.
    { reach: 420, draw(b) {
      b.lathe("elmDome", [[1, 0], [0.93, 0.36], [0.73, 0.68], [0.4, 0.92], [0, 1]], 0, 0, 0, 5.3, 5.4, 0xf2f4f6, 16);
      for (let i = 0; i < 5; i++) { const a = 0.2 + i * 0.28; b.boxR(Math.cos(a) * 5.15, Math.sin(a) * 5.25, 0, 0.5, 1.7, 1.3, 0x1c2026, 0, 0, a); }
      b.aux.set(0, 0, -6); b.boxR(5, 4.4, 0, 3.2, 0.7, 0.7, 0xe06a3a, 0, 0, 0.75); b.aux.set(0, 0, -1);
    }, pose(t, _i, p) { const n = Math.floor(t / 28), u = Math.min(1, (t - n * 28) / 8); p.x = ELM_OBS[0]; p.z = ELM_OBS[1]; p.y = 10; p.yaw = (n + u * u * (3 - 2 * u)) * Math.PI / 2; } },
  ],
  draws: {
    elmTree(r, g, s, rnd) {
      const n = r.n as number, sg = Math.sign(n), a = Math.abs(n), out = r.out as number, up = r.h as number, greens = CS.trees.greens, c = greens[(r.g as number) % greens.length], bare = BARE.includes(c);
      pavementObstacle(0, n, 0.45, PK.tree);
      g.box(0, CURB_H + 0.0125, n, 1.4, 0.025, 1.4, 0x5a4a38);
      const y = CURB_H, bark = C.trunk, A = 4.6, B = a + out, m = (A + B) / 2, R = (B - A) / 2, q = rnd() * 3, at = (k: number) => sg * (m + k * R);
      s.tubeSeg(0, y + 2.6, n, 0.3, 5.2, bark, 5, 0, 0, q);
      s.aux.set(0, 0, -6); s.tubeSeg(0, y + 1.7, n, 0.36, 0.4, ELM_GOLD, 5, 0, 0, q); s.aux.set(0, 0, -1);
      for (const [x, k] of [[-2.8, -0.3], [2.8, 0.2], [-0.9, 0.55], [1, -0.5]]) elmBar(s, [0, y + 4.8, n], [x, up - 1.2, at(k)], 0.34, bark);
      if (bare) {
        for (const [x, k, e] of [[-4.6, 0.5, 0], [-3.4, -0.7, 1], [4.6, -0.4, 0], [3.2, 0.7, 1], [0.4, 0, 1.2]]) elmBar(s, [x * 0.55, up - 1.6, at(k * 0.4)], [x, up + e, at(k)], 0.16, bark);
        for (const [x, k, e] of [[-2.9, -0.2, -0.9], [2.9, 0.2, -0.8], [0, 0.1, -0.1]]) elmClump(s, x, up + e, at(k), 1.9, 0.32, R * 0.6, SNOW, q + x);
      } else {
        // (Lower on the pavement's side, and clear of the road's middle, where the high camera rides.)
        const d = rnd() * 0.4, l = shade(c, 1.12);
        s.aux.set(0, 0, -6); elmClump(s, 0.3, up - 1.3, at(0.1), 3.2, 1.1, R * 0.8, shade(c, 0.46), q + 2); s.aux.set(0, 0, -1);
        elmClump(s, -3, up - 0.9 + d, at(0.12), 2.8, 1.9, R * 0.86, shade(c, 0.94), q);
        elmClump(s, 3, up - 0.7 - d, at(0.05), 2.8, 1.9, R * 0.92, c, q + 1);
        elmClump(s, 0.2, up + 0.5, at(0), 3.1, 1.7, R * 0.98, l, q + 2);
      }
      if (r.lit) for (const x of [-2.2, 0.2, 2.5]) { const z = at(x > 0 ? -0.2 : -0.5), ly = up - 2.3 - Math.abs(x) * 0.1; elmBar(s, [x, up - 1, z], [x, ly, z], 0.03, bark); elmBead(s, x, ly - 0.2, z, 0.27, x > 2 ? 0xff7a5a : ELM_LIGHT); }
      overhead(-5.9, sg * A, 5.9, sg * B);
    },
    elmOwl(r, _g, s) {
      const k = (r.size as number | undefined) ?? 1;
      pavementObstacle(0, 0, 0.75 * k);
      s.box(0, CURB_H + 0.25 * k, 0, 1.5 * k, 0.5 * k, 1.5 * k, ELM_STONE); s.box(0, CURB_H + 0.3 * k, -0.77 * k, 0.9 * k, 0.25 * k, 0.06 * k, ELM_GOLD);
      s.aux.set(0, 0, -6); elmOwl(s, CURB_H + 0.5 * k, 0.8 * k, r.c as number); s.aux.set(0, 0, -1);   // (It shines after dark as a paper lantern does.)
    },
    elmString(r, _g, s) {
      const half = r.half as number;
      stringAcross(s, half, 7.5, C.pole, r.kind ? { hang: ["bulb", "lantern", "bulb"], colors: [0xffd27a, 0xff5a4a, 0xffd27a, 0xffb02e], every: 1.25, sag: 0.45, size: 0.55 } : { hang: ["pennant", "pennant", "bulb"], colors: [ELM_MAROON, ELM_GOLD, 0xffd27a, ELM_GOLD, ELM_MAROON, 0xffd27a], every: 0.85, sag: 0.5 });
    },
    elmRack(r, _g, s, rnd) {
      const n = r.n as number;
      pavementObstacle(0, 0, 1.15);
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * 0.55, c = [0xe23c3c, 0x2a7ad0, 0xf0b82e, 0x2fa05a, 0xf27fa8][Math.floor(rnd() * 5)], y = CURB_H + 0.38;
        for (const x of [-0.52, 0.52]) elmRing(s, x, y, z, 0.38, 0x202226);
        elmBar(s, [-0.52, y, z], [-0.18, y + 0.52, z], 0.07, c); elmBar(s, [-0.18, y + 0.52, z], [0.4, y + 0.55, z], 0.07, c); elmBar(s, [0.4, y + 0.6, z], [0.52, y, z], 0.07, c); elmBar(s, [-0.1, y, z], [0.4, y + 0.5, z], 0.07, c); elmBar(s, [-0.52, y, z], [-0.1, y, z], 0.06, c);
        s.box(-0.2, y + 0.66, z, 0.3, 0.09, 0.14, 0x2a2420); s.box(0.38, y + 0.72, z, 0.08, 0.06, 0.5, 0x2a2420);
      }
    },
    elmKiosk(_r, _g, s) {
      pavementObstacle(0, 0, 0.8);
      s.cyl(0, CURB_H + 1.45, 0, 0.62, 2.9, 0x1f5a44, 8); s.cyl(0, CURB_H + 0.2, 0, 0.75, 0.4, ELM_STONE, 8);
      const P = [ELM_PIC.go, ELM_PIC.jazz, ELM_PIC.books, ELM_PIC.owl];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), q = Math.sin(a), n = 0.68, w = 0.55; elmPic(s, c * n + q * w, q * n - c * w, c * n - q * w, q * n + c * w, CURB_H + 0.85, CURB_H + 2.5, P[i]); }
      s.aux.set(0, 0, -2); s.cyl(0, CURB_H + 2.98, 0, 0.72, 0.18, 0xfff0c0, 8); s.aux.set(0, 0, -1);
      s.cone(0, CURB_H + 3.5, 0, 0.9, 0.9, ELM_COPPER, 8); s.ico(0, CURB_H + 4.02, 0, 0.14, ELM_GOLD);
    },
    // The Commons' open-air stage: steps, and a white shell ribbed in lights.
    elmStage(_r, _g, s) {
      s.box(0, CURB_H + 0.4, 0, 13, 0.8, 7, 0x9a6a44); s.box(0, CURB_H + 0.2, -3.9, 13.6, 0.4, 1, ELM_STONE);
      const A = 9, P = (i: number, r: number, z: number): ElmP => [Math.cos(i / A * Math.PI) * r, CURB_H + 0.8 + Math.sin(i / A * Math.PI) * r * 1.05, z];
      for (let j = 0; j < 3; j++) { const r0 = 6.4 - j * 1.3, r1 = r0 - 1.3, z0 = -2.6 + j * 2, z1 = z0 + 2; for (let i = 0; i < A; i++) {
        const m: ElmP = [Math.cos((i + 0.5) / A * Math.PI), Math.sin((i + 0.5) / A * Math.PI), 0.6], c = (i + j) % 2 ? ELM_WHITE : 0xf2d28a;
        for (const f of [1, -1]) { const N = m.map((v) => v * f) as ElmP, e = f * 0.06; s.tri(...P(i, r0 + e, z0), ...P(i + 1, r0 + e, z0), ...P(i + 1, r1 + e, z1), f > 0 ? ELM_WHITE : c, N); s.tri(...P(i, r0 + e, z0), ...P(i + 1, r1 + e, z1), ...P(i, r1 + e, z1), f > 0 ? ELM_WHITE : c, N); }
        const [x, y] = P(i + 0.5, r0 + 0.05, z0); elmGlow(s, x, y, z0 - 0.08, 0.24, j % 2 ? 0xff7a5a : ELM_LIGHT);
      } }
      s.box(0, CURB_H + 2.6, 3.45, 5, 4, 0.2, ELM_MAROON); elmPic(s, 2, 3.3, -2, 3.3, CURB_H + 1.2, CURB_H + 4.4, ELM_PIC.jazz);
      for (const x of [-3.4, 0, 3.4]) { s.box(x, CURB_H + 1.5, 0.6, 0.5, 1.4, 0.35, ELM_MAROON); s.ico(x, CURB_H + 2.45, 0.6, 0.24, 0xd9a67e); s.box(x + 0.35, CURB_H + 1.6, 0.35, 0.8, 0.25, 0.12, ELM_GOLD, 0.4); }
    },
    // A book stall under a striped awning.
    elmStall(_r, _g, s) {
      s.box(0, CURB_H + 0.5, 0, 3.2, 1, 1.3, 0x8a5a3a);
      for (let i = 0; i < 9; i++) s.box(-1.4 + i * 0.35, CURB_H + 1.16, -0.2, 0.28, 0.34, 0.6, [0xe23c3c, 0x2a7ad0, 0xf0b82e, 0x2fa05a, 0xf27fa8][i % 5]);
      for (const x of [-1.6, 1.6]) for (const z of [-0.8, 0.8]) elmBar(s, [x, CURB_H, z], [x, CURB_H + 2.5, z], 0.1, ELM_WHITE);
      for (let i = 0; i < 6; i++) s.boxR(-1.5 + i * 0.6, CURB_H + 2.6, 0, 0.6, 0.08, 2.2, i % 2 ? ELM_WHITE : ELM_MAROON, 0.18, 0, 0);
      for (const x of [-1, 0, 1]) elmBead(s, x, CURB_H + 2.2, -0.7, 0.14, ELM_LIGHT);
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
      s.box(0, CURB_H + 1.7, 0, 1.1, 3.4, 1.1, ELM_BRICK); s.box(0, CURB_H + 3.5, 0, 1.35, 0.25, 1.35, ELM_STONE); s.box(0, CURB_H + 0.2, 0, 1.3, 0.4, 1.3, ELM_STONE);
      elmBead(s, 0, CURB_H + 4.1, 0, 0.42, 0xfff0c0, -2);
      elmPic(s, 0.42, -0.57, -0.42, -0.57, CURB_H + 0.9, CURB_H + 3.0, elmBanner(Math.floor(rnd() * 4)));
    },
  },
  trim: ELM_TRIM,
  lamp: elmLamp,
};

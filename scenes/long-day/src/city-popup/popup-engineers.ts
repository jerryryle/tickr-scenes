// Storybrook's buildings of the paper engineers, 1960 on (docs/histories/storybrook.md): castles that
// rise in one pull, flats that open like a concertina, and towers of honeycomb tissue. They are cut
// and drawn as the collage's houses are (popup-collage.ts), and their folds are what sets them apart.
//
// 1. The **castle** (ptCastle) is a centre piece: four towers in the four quarters, a battlemented wall
//    between each two with a gatehouse on every street, and a square keep or an open court inside. It is
//    one spine piece (popup-cards.ts), so its walls and towers all rise together. The walls and the
//    keep cross the block's middle lines and are split there, and each tower keeps to its own quarter.
// 2. The **concertina flats** (ptConcertina, ptConcertinaCorner) are a block with a flat roof whose
//    street front is pleated in plan, a colour a pleat in turn, on either side of a flat panel that holds
//    the door. The whole building is on one squeezed flap (PP_SQUEEZE) along its front, so it shuts to
//    a third of its length. The corner block has two pleated fronts, and its flap runs across the
//    corner's diagonal, so both fronts shut together as a book does.
// 3. The **honeycomb tower** (ptHoneycombCorner, ptHoneycomb) is balls, a bell or a lantern of tissue
//    paper in one colour on a box of plain card with the doors in it. The tissue is a turned shape in
//    flat facets whose ribs stand out and in by turns (peTissue). It is squeezed to a twentieth of its
//    width, which is the thickness of a card.
import type { Batch } from "../geom.ts";
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { PP_SQUEEZE } from "./popup-cards.ts";
import { KG_DOOR_H, KG_ROOFS, KG_STEP, KG_T_DOOR, KG_TG, KG_UP, KG_WALLS, kgAround, kgBox, kgCut, kgCutQ, kgDoor, kgDoorPt, kgFit, kgFoot, kgGrass, kgJ, kgLean, kgPick, kgUOf, kgWalled, kgWindow, kgZig } from "./popup-collage.ts";
import type { KgFace, KgP2, KgV3 } from "./popup-collage.ts";
import { ppEdgeOf, pcfSheet } from "./popup-craft.ts";
import { ppQBox, ppQPrint } from "./popup-kit.ts";
import { KG } from "./popup-palette.ts";
import { ppLitTile, ppTile } from "./popup-print.ts";

// (Colour `col` darkened to k of each channel, as a number and as CSS.)
const peShade = (col: number, k: number) => [16, 8, 0].reduce((s, h) => s | Math.round(((col >> h) & 255) * k) << h, 0);
const peCss = (col: number, k: number) => `rgb(${[16, 8, 0].map((h) => (peShade(col, k) >> h) & 255).join(",")})`;

// ---- The concertina flats ---------------------------------------------------------------------------

// A wall of the flats, from its point to the next one round the footprint: its colour, how many windows
// stand side by side on it, the door's spot if it has the door, and its tone (PE_BACK or 1).
interface PeWall { p: KgP2; col: number; wins: number; door?: KgP2; shade?: number }

// The faces of the pleats that look one way along the front are a shade darker, as a fold's far side is,
// so that the pleats show from straight in front, where the paper's even light would hide them.
const PE_BACK = 0.84;

// The points of a pleated front from P to Q, whose inside lies along `into` (a unit vector): `n` pleats
// `deep` deep (outward if negative) either side of a flat panel `panel` wide. The colours run on through cols, panel included.
function peFront(P: KgP2, Q: KgP2, into: KgP2, panel: number, n: number, deep: number, cols: number[], door: KgP2, r: () => number): PeWall[] {
  const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), a: KgP2 = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L], side = (L - panel) / 2, out: PeWall[] = [];
  const at = (s: number, d: number): KgP2 => [P[0] + a[0] * s + into[0] * d, P[1] + a[1] * s + into[1] * d];
  for (let i = 0; i <= 2 * n; i++) {   // (Q is the next wall's first point)
    const s = i <= n ? side * i / n : L - side * (2 * n + 1 - i) / n, k = i <= n ? i : 2 * n + 1 - i;
    const fixed = i === 0 || i === n || i === n + 1;
    out.push({ p: at(s + (fixed ? 0 : kgJ(r, side / n * 0.12)), k % 2 ? deep : 0), col: cols[i % cols.length], wins: 1, shade: i !== n && k % 2 === (i < n ? 1 : 0) ? PE_BACK : 1, ...(i === n ? { door } : {}) });
  }
  return out;
}

// The flats standing on the walls round their footprint, H tall in `floors` storeys, under a flat roof of
// white card that follows the pleats. It gives each door's marks and look (popup-collage.ts kgDoorPt).
function peFlats(b: Batch, y0: number, walls: PeWall[], H: number, floors: number, r: () => number): number[][] {
  const n = walls.length, fl = H / floors, dm: number[][] = [], t = 0.1;
  let area = 0;
  walls.forEach((w, i) => { const q = walls[(i + 1) % n].p; area += w.p[0] * q[1] - q[0] * w.p[1]; });
  const sg = area > 0 ? 1 : -1, faces: KgFace[] = [];
  walls.forEach((w, i) => {
    const P = w.p, Q = walls[(i + 1) % n].p, L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    const N: KgV3 = [sg * (Q[1] - P[1]) / L, 0, -sg * (Q[0] - P[0]) / L], F: KgFace = { o: [(P[0] + Q[0]) / 2, y0, (P[1] + Q[1]) / 2], U: [N[2], 0, -N[0]], N };
    faces.push(F);
    kgCut(b, [F.o[0] - N[0] * t / 2, y0, F.o[2] - N[2] * t / 2], F.U, KG_UP, [[-L / 2, 0.002], [L / 2, 0.002], [L / 2, H], [-L / 2, H]], t, peShade(w.col, w.shade ?? 1), -1, false, true);
    if (w.door) {
      const m0 = b.mark(), du = Math.max(-0.12, Math.min(0.12, kgUOf(F, w.door[0], w.door[1]))), dw = Math.min(1.15, L - 0.2), d = kgDoor(b, F, r, du, dw, Math.max(KG_DOOR_H + 0.05, Math.min(2.1, fl * 0.85)), w.col);
      dm.push([m0, b.mark(), ...d]);
    } else kgGrass(b, F, r, 0, L, 0.45 + r() * 0.15);
    const pw = Math.min(L > 3 ? 1.15 : 0.95, L / w.wins - 0.24);
    for (let k = w.door ? 1 : 0; k < floors; k++) for (let j = 0; j < w.wins; j++) kgWindow(b, F, r, (j - (w.wins - 1) / 2) * L / w.wins + kgJ(r, 0.04), k * fl + (k ? 0.5 : 0.56) * fl, pw, w.col);
  });
  // The roof: a sheet cut 0.13 m bigger than the walls all round, with a band down its edge that slopes in
  // to the walls.
  const out = walls.map((w, i) => {
    const A = faces[(i + n - 1) % n].N, C = faces[i].N, mx = A[0] + C[0], mz = A[2] + C[2], l = Math.hypot(mx, mz), k = Math.min(0.26 / l, 0.22) / l;   // (blunted at a sharp corner)
    return [w.p[0] + mx * k, w.p[1] + mz * k];
  });
  const y = y0 + H + 0.06, drop = 0.36, white = pcfSheet(KG.white, out[0][0], y, out[0][1]);
  kgCut(b, [0, y, 0], [1, 0, 0], [0, 0, -1], out.map(([x, z]) => [x, -z]), 0.001, KG.white, -1, false, true);
  const m = b.mark();
  out.forEach((P, i) => {
    const Q = out[(i + 1) % n], S = walls[i].p, T = walls[(i + 1) % n].p, N = faces[i].N, col = peShade(white, walls[i].shade ?? 1);
    b.tri(S[0], y - drop, S[1], T[0], y - drop, T[1], Q[0], y, Q[1], col, N); b.tri(S[0], y - drop, S[1], Q[0], y, Q[1], P[0], y, P[1], col, N);
  });
  b.unshaded(m);
  return dm;
}
// The pleats' colours: two to four in turn, neighbours always different, white one of them now and then.
function peColours(r: () => number): number[] {
  const q = r(), n = q < 0.5 ? 2 : q < 0.85 ? 3 : 4, first = kgPick(KG_WALLS, r), cols = [first];
  while (cols.length < n) cols.push(kgPick(KG_WALLS, r, ...cols));
  if (r() < 0.4) cols[1] = KG.white;
  kgWalled(first);
  return cols;
}
const PE_STOREY = 2.15;   // m: the least a storey of flats is.

export function ptConcertina(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null {
  const b = c.b, xm = (x0 + x1) / 2, map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  c.piece({ block: B, mech: [mech, mech] });
  c.flap({ x: xm, y: B.y0, z: F + e * depth / 2, axis: 0, fold: 0.67, kind: PP_SQUEEZE });
  const n0 = b.mark(), cols = peColours(r), w = x1 - x0 - 0.35, H = Math.min(9.2, tall - 0.25 - r() * Math.min(0.5, (tall - 3.4) * 0.3)), floors = Math.max(1, Math.floor(H / PE_STOREY));
  const panel = w < 3.9 ? 1.3 : 1.5, n = Math.max(1, Math.round((w - panel) / 2 / 0.95)), deep = Math.min(0.7, (w - panel) / 2 / n * 0.75);
  const D = mech === "spine" ? depth - 0.4 : Math.min(depth - 0.6, 5.6 + r() * 1.2);
  const front = peFront(map(-w / 2, 0.25), map(w / 2, 0.25), [0, e], panel, n, deep, cols, [xm, F], r), side = cols[0], back = Math.max(1, Math.round(w / 3.4)), deepWins = D > 4.6 ? 2 : 1;
  const walls: PeWall[] = [...front, { p: map(w / 2, 0.25), col: side, wins: deepWins }, { p: map(w / 2 + kgJ(r, 0.1), D), col: side, wins: back }, { p: map(-w / 2 + kgJ(r, 0.1), D), col: side, wins: deepWins }];
  const [m0, m1, ...dd] = peFlats(b, B.y0, walls, H, floors, r)[0], [lx, lz] = map(0, 2);
  kgLean(b, n0, lx, B.y0, lz, kgJ(r, 0.025), kgJ(r, 0.02), 0); kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth);
  c.flap(null);
  return kgDoorPt(b, m0, m1, dd, B.y0);
}

export function ptConcertinaCorner(c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number): number[][] {
  const b = c.b, map = (u: number, d: number): KgP2 => [cx - sx * u, cz - sz * d], [mx, mz] = map(4, 4);
  c.piece({ block: B, mech: ["edge", "edge"] });
  c.flap({ x: mx, y: B.y0, z: mz, axis: Math.atan2(sz, sx), fold: 0.67, kind: PP_SQUEEZE });
  const n0 = b.mark(), cols = peColours(r), z = 7.6, n = r() < 0.5 ? 2 : 3, deep = n === 2 ? 0.8 : 0.6, a = 0.35 + deep, H = Math.min(tall - 0.25, 6.6 + r() * 3), floors = Math.floor(H / PE_STOREY);
  // (Round the footprint from the street along z's far end to the corner, then along the street along x, the
  // colours running on round the corner. The pleats start at their inner folds and stand out from there,
  // since two that met at an outer fold on the corner would make a blade of it.)
  const f1 = peFront(map(a, z), map(a, a), [-sx, 0], 1.6, n, -deep, cols, map(0, 4), r), f0 = peFront(map(a, a), map(z, a), [0, -sz], 1.6, n, -deep, cols.map((_, i) => cols[(2 * n + 1 + i) % cols.length]), map(4, 0), r);
  const dm = peFlats(b, B.y0, [...f1, ...f0, { p: map(z, a), col: cols[0], wins: 1 }, { p: map(z + kgJ(r, 0.1), z), col: cols[0], wins: 1 }], H, floors, r);
  const [fx, fz] = map(-0.3, -0.3), [bx, bz] = map(7.95, 7.95);
  kgLean(b, n0, mx, B.y0, mz, kgJ(r, 0.015), kgJ(r, 0.015), 0); kgFit(b, n0, fx, bx, fz, bz);
  c.flap(null);
  const [dz, dx] = dm.map(([m0, m1, ...d]) => kgDoorPt(b, m0, m1, d, B.y0));
  return [dx, dz];   // (the street along x first, as kgCorner gives them)
}

// ---- Honeycomb tissue ---------------------------------------------------------------------------------

// The tissue's colours, none of them the sky's, and a tile of each. A tile holds two ribs side by side,
// the second darker, each with a column of the lens-shaped cells that open tissue shows, staggered from
// one rib to the next. The cells are left mostly clear, so they show the facet's own darker colour by day
// and lamplight after dark.
const PE_TISSUE = [KG.pink, KG.orange, KG.purple, KG.blue, KG.red, KG.yellow];
const PE_T_TISSUE = PE_TISSUE.map((col, i) => ppLitTile(`pe tissue ${i}`, (p) => {
  p.rect(0, 0, 64, 128, peCss(col, 1)); p.rect(64, 0, 64, 128, peCss(col, 0.86));
  p.g.globalCompositeOperation = "destination-out";
  for (const [cx, cy] of [[32, 32], [32, 96], [96, 0], [96, 64], [96, 128]]) p.poly([[cx - 25, cy], [cx - 9, cy - 10], [cx + 9, cy - 10], [cx + 25, cy], [cx + 9, cy + 10], [cx - 9, cy + 10]], "rgba(0,0,0,0.8)");
  p.g.globalCompositeOperation = "source-over";
}));

// A turned shape of honeycomb tissue about the upright line through (cx, cz): `prof` is its outline as
// [radius, height over y] from the foot up, in `sides` flat facets round. Every other upright edge stands
// in by a tenth, so it is ribbed. The edges fall on the lines through the middle along x and z when
// `sides` divides by four, so no facet of a centre piece crosses a fold.
function peTissue(b: Batch, cx: number, y: number, cz: number, prof: number[][], sides: number, tissue: number) {
  const P = (i: number, [rad, h]: number[]) => { const a = i * 2 * Math.PI / sides, q = i % 2 ? rad * 0.9 : rad; return [cx + Math.cos(a) * q, y + h, cz + Math.sin(a) * q]; };
  for (let i = 0; i < sides; i++) for (let j = 0; j + 1 < prof.length; j++) {
    // (A cell and its gap take about 1.1 m up the band, a whole number of cells to each.)
    const m = b.mark(), up = Math.max(1, Math.round(Math.hypot(prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1]) / 1.1)) / 2;
    b.quad(P(i + 1, prof[j]), P(i, prof[j]), P(i, prof[j + 1]), P(i + 1, prof[j + 1]), peShade(PE_TISSUE[tissue], 0.65), PE_T_TISSUE[tissue], 0.46, up);
    const A = b.view().aux;
    if (A) for (let o = m * 3; o < b.vertexCount * 3; o += 3) A[o] += 0.02 + (i % 2) * 0.5;
  }
}
// The tissue on a tower whose card box is `foot` tall: from there up to `top`, its widest radius R. By
// `kind` it is balls one on another (0), one bell with a small ball on it (1) or a long lantern (2). The
// outline ends in a point.
function peTissueStack(b: Batch, x: number, y: number, z: number, top: number, R: number, kind: number, sides: number, tissue: number) {
  const ball = (r: number, y0: number, h: number, n: number) => peTissue(b, x, y + y0, z, [[0.42, 0], [0.92, 0.2], [1, 0.5], [0.86, 0.8], [0.36, 1]].map(([a, v]) => [a * r, v * h]), n, tissue);
  const tip = (r: number, y0: number, h: number) => peTissue(b, x, y + y0, z, [[r, 0], [0.02, h]], 8, tissue);
  if (kind === 0) {
    // (Balls each about seven tenths the last, as many as the height holds.)
    const n = top > 9 ? 3 : 2, q = 0.72, tipH = top * 0.1, unit = (top - tipH) / (n === 3 ? 1 + q + q * q : 1 + q);
    let y0 = 0;
    for (let k = 0; k < n; k++) { ball(R * q ** k, y0, unit * q ** k * 1.02, sides); y0 += unit * q ** k; }
    tip(R * q ** (n - 1) * 0.36, y0, tipH);
  } else if (kind === 1) {
    const h = top * 0.68;
    peTissue(b, x, y, z, [[0.8, 0], [1, 0.1], [0.97, 0.38], [0.76, 0.7], [0.42, 0.92], [0.2, 1]].map(([a, v]) => [a * R, v * h]), sides, tissue);
    ball(R * 0.42, h * 0.99, top * 0.22, 8); tip(R * 0.15, h + top * 0.21, top * 0.11);
  } else {
    const h = top * 0.8;
    peTissue(b, x, y, z, [[0.6, 0], [0.9, 0.1], [0.94, 0.5], [0.9, 0.9], [0.6, 1]].map(([a, v]) => [a * R, v * h]), sides, tissue);
    tip(R * 0.62, h, top * 0.2);
  }
}
const peTissueKind = (r: () => number) => [Math.floor(r() * 3), Math.floor(r() * PE_TISSUE.length)];

export function ptHoneycombCorner(c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number): number[][] {
  const b = c.b, map = (u: number, d: number): KgP2 => [cx - sx * u, cz - sz * d], [mx, mz] = map(4, 4);
  c.piece({ block: B, mech: ["edge", "edge"] });
  c.flap({ x: mx, y: B.y0, z: mz, axis: Math.atan2(sz, sx), fold: 0.95, kind: PP_SQUEEZE });
  const n0 = b.mark(), [kind, tissue] = peTissueKind(r), card = r() < 0.5 ? KG.cream : KG.white, foot = 2.9, dm: number[][] = [];
  kgWalled(PE_TISSUE[tissue]);
  const k = kgBox(b, B.y0, kgFoot(r, map, 3.85, 0.6, 6.0, 6.0, 0.14, kgJ(r, 0.03)), [foot, foot, foot, foot], card, r, null);
  k.faces.forEach((F, j) => {
    const w = k.len[j], street = j === 0 || j === 3, du = j === 0 ? kgUOf(F, cx - sx * 4, cz) : kgUOf(F, cx, cz - sz * 4);
    if (street) { const m0 = b.mark(), d = kgDoor(b, F, r, du, 1.3, 2.15, card, PE_TISSUE[tissue]); dm.push([m0, b.mark(), ...d]); }
    for (const s of [-1, 1]) kgWindow(b, F, r, street ? du + s * 1.85 : s * 1.4, 1.5, 1.15, card);
    kgGrass(b, F, r, 0, w, 0.5 + r() * 0.2, street ? [du, 1.3] : null);
  });
  const top = Math.min(tall - 0.1, 8.4 + r() * 1.6) - foot;
  peTissueStack(b, mx, B.y0 + foot, mz, top, 3.6 - (kind === 2 ? 0.3 : 0), kind, 12, tissue);
  const [fx, fz] = map(-0.3, -0.3), [bx, bz] = map(7.95, 7.95);
  kgLean(b, n0, mx, B.y0, mz, kgJ(r, 0.015), kgJ(r, 0.015), 0); kgFit(b, n0, fx, bx, fz, bz);
  c.flap(null);
  return dm.map(([m0, m1, ...d]) => kgDoorPt(b, m0, m1, d, B.y0));
}

// The four street faces of a centre piece, each an outward normal along x or z, and the frame of a card
// d out from the block's middle on one of them.
const PE_FACES = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
const peFace = (B: PpBlockRef, nx: number, nz: number, d: number): KgFace => ({ o: [B.x + nx * d, B.y0, B.z + nz * d], U: [nz, 0, -nx], N: [nx, 0, nz] });
const peOut = (F: KgFace, d: number): KgFace => ({ ...F, o: [F.o[0] + F.N[0] * d, F.o[1], F.o[2] + F.N[2] * d] });

export function ptHoneycomb(c: PpCards, B: PpBlockRef, r: () => number) {
  const b = c.b, [kind, tissue] = peTissueKind(r), card = r() < 0.5 ? KG.cream : KG.white, foot = 3.2, a = 4.1, door = 1.9;
  c.piece({ block: B, mech: ["spine", "spine"] });
  c.flap({ x: B.x, y: B.y0, z: B.z, axis: r() < 0.5 ? 0 : Math.PI / 2, fold: 0.95, kind: PP_SQUEEZE });
  kgWalled(PE_TISSUE[tissue]);
  ppQBox(b, B, B.x, B.y0 + foot / 2, B.z, 2 * a, foot, 2 * a, card);
  for (const [nx, nz] of PE_FACES) {
    const F = peFace(B, nx, nz, a), G = peOut(F, KG_STEP), H = peOut(F, KG_STEP * 2.4);
    ppQPrint(b, B, G.o[0], B.y0 + 1.26, G.o[2], door, 2.5, nx, nz, KG_T_DOOR, PE_TISSUE[tissue]);
    for (const s of [-1, 1]) kgWindow(b, F, r, s * 2.5, 1.7, 1.35, card);
    for (const [u0, u1] of kgAround(0, 2 * a, [0, door])) kgCut(b, H.o, H.U, KG_UP, kgZig(r, (u0 + u1) / 2, 0, u1 - u0, 0.6, 0.45), KG_TG, KG.grass, -1, false, true);
  }
  peTissueStack(b, B.x, B.y0 + foot, B.z, 10.4 + r() * 1.6, kind === 2 ? 4.4 : 4.8, kind, 16, tissue);
  c.flap(null);
}

// ---- The castle -----------------------------------------------------------------------------------------

// A wall's outline w across from height v0 to v1, its top cut into n battlements mh tall, each cut by eye.
function peBattle(r: () => number, w: number, v0: number, v1: number, n: number, mh: number): KgP2[] {
  const s = w / (2 * n - 1), pts: KgP2[] = [[-w / 2, v0], [w / 2, v0]], j = Math.min(0.1, s * 0.14);
  for (let k = n - 1; k >= 0; k--) {
    const a = -w / 2 + 2 * k * s, ends = [a + s + (k === n - 1 ? 0 : kgJ(r, j)), a + (k ? kgJ(r, j) : 0)];
    if (k < n - 1) pts.push([ends[0], v1 - mh]);
    pts.push([ends[0], v1 + kgJ(r, 0.08)], [ends[1], v1 + kgJ(r, 0.08)]);
    if (k) pts.push([ends[1], v1 - mh]);
  }
  return pts;
}
// A castle's gate: a brown arch with a crayon outline, two crossbars and the crack between its two leaves.
// Its corners are clear, so that the wall's colour shows there.
const PE_T_GATE = ppTile("pe gate", (p) => {
  const arch: number[][] = [[8, 132], [8, 62]];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); arch.push([64 + 56 * Math.cos(a), 62 - 54 * Math.sin(a)]); }
  arch.push([120, 132]);
  p.poly(arch, "#8a5528"); p.crayon(arch, "#2a2630", 12);
  p.crayon([[64, 12], [64, 128]], "#2a2630", 7); for (const y of [60, 98]) p.crayon([[12, y], [116, y]], "#2a2630", 7);
  for (const x of [48, 80]) p.disc(x, 79, 7, "#ffd02a");
});
// A sheet of the castle at block B: its two faces and no cut edge, split where it crosses a middle line.
function peSheet(b: Batch, B: PpBlockRef, F: KgFace, pts: KgP2[], col: number) {
  kgCutQ(b, B, F.o, F.U, pts, 0.05, col, true);
  const m = b.mark();
  kgCutQ(b, B, F.o, [-F.U[0], 0, -F.U[2]], pts.map(([u, v]) => [-u, v]), 0.05, peShade(col, 0.9), true);
  b.unshaded(m);
}
// The castle's half-width out to its walls, its towers' half-width, and its gatehouses' half-width.
const PE_WALL_AT = 5.5, PE_TOWER = 1.35, PE_GATE = 1.8;

export function ptCastle(c: PpCards, B: PpBlockRef, r: () => number) {
  const b = c.b, Y = B.y0;
  c.piece({ block: B, mech: ["spine", "spine"] });
  // (Its walls and towers are of one colour, and its gatehouses and keep of another, neither the sky's.)
  const wall = kgPick([KG.purple, KG.pink, KG.orange, KG.blue, KG.red], r), second = kgPick([KG.yellow, KG.white, KG.pink, KG.cream], r, wall), roof = kgPick(KG_ROOFS, r, wall, second, KG.brown);
  kgWalled(wall);
  const pointed = r() < 0.55, keep = r() < 0.65, wallH = 4.6 + r() * 0.5, towerH = 8.6 + r() * 1.2, at = PE_WALL_AT;
  const grass = (F: KgFace, cu: number, w: number) => kgCut(b, peOut(F, KG_STEP * 2.4).o, F.U, KG_UP, kgZig(r, cu, 0, w, 0.75, 0.75), KG_TG, KG.grass, -1, false, true);
  for (const [nx, nz] of PE_FACES) {
    // The wall either side of the gatehouse, from it to the tower.
    const F = peFace(B, nx, nz, at), w = at - PE_TOWER - PE_GATE + 0.2, cu = (at - PE_TOWER + PE_GATE) / 2;
    for (const s of [-1, 1]) {
      peSheet(b, B, F, peBattle(r, w, 0, wallH + 0.8, 2, 0.8).map(([u, v]) => [u + s * cu, v]), wall);
      kgWindow(b, peOut(F, 0.025), r, s * cu, wallH * 0.52, 1.25, wall);
      grass(F, s * cu, w - 0.2);
    }
    // The gatehouse, a taller sheet before them with the gate, and a card back to the walls on each side.
    const G = peOut(F, 0.4), gh = wallH + 1.9, m = peOut(G, 0.045), edge = ppEdgeOf(second);
    peSheet(b, B, G, peBattle(r, 2 * PE_GATE, 0, gh, 3, 0.75), second);
    for (const s of [-1, 1]) {
      const S: KgV3 = [F.U[0] * s, 0, F.U[2] * s], p = [F.o[0] + S[0] * PE_GATE, F.o[2] + S[2] * PE_GATE], q = [G.o[0] + S[0] * PE_GATE, G.o[2] + S[2] * PE_GATE], y1 = Y + gh - 0.1;
      b.tri(p[0], Y, p[1], q[0], Y, q[1], q[0], y1, q[1], edge, S); b.tri(p[0], Y, p[1], q[0], y1, q[1], p[0], y1, p[1], edge, S);
      kgWindow(b, peOut(G, 0.025), r, s * 0.76, 4.15, 0.9, second);
    }
    ppQPrint(b, B, m.o[0], Y + 1.62, m.o[2], 2.6, 3.2, nx, nz, PE_T_GATE, pcfSheet(second, ...G.o));
  }
  // The towers.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const n0 = b.mark(), tx = B.x + sx * at, tz = B.z + sz * at, a = PE_TOWER, h = towerH + kgJ(r, 0.25);
    const foot = (k: number): KgP2[] => [[-k, -k], [k, -k], [k, k], [-k, k]].map(([x, z]) => [tx + x + kgJ(r, 0.05), tz + z + kgJ(r, 0.05)]);
    kgBox(b, Y, foot(a), [h, h, h, h], wall, r, null).faces.forEach((F) => {
      if (F.N[0] * sx + F.N[2] * sz > 0) {
        for (const v of [h - (pointed ? 1.5 : 2.5), h * 0.4]) kgWindow(b, F, r, 0, v, 1.15, wall);
        grass(F, 0, 2 * a);
      }
      // (A battlemented tower's crown, wider than its shaft: a card on each face.)
      if (!pointed) kgCut(b, peOut(F, 0.16).o, F.U, KG_UP, peBattle(r, 2 * a + 0.4, h - 1.2, h + 0.8, 3, 0.7), 0.06, wall, -1, false, true);
    });
    let top = h;
    if (pointed) {
      // (The roof: four triangles folded to a point, wider than the tower, and its underside.)
      const rh = 2.9 + r() * 0.5, A: KgV3 = [tx + kgJ(r, 0.15), Y + h + rh, tz + kgJ(r, 0.15)], q = foot(a + 0.4).map(([x, z]): KgV3 => [x, Y + h - 0.15 + kgJ(r, 0.1), z]), rc = pcfSheet(roof, tx, h, tz);
      q.forEach((P, i) => { const Q = q[(i + 1) % 4]; b.tri(...P, ...Q, ...A, i % 2 ? rc : peShade(rc, 0.88), [(P[0] + Q[0]) / 2 - tx, 1, (P[2] + Q[2]) / 2 - tz]); });
      const m = b.mark(); b.tri(...q[0], ...q[1], ...q[2], ppEdgeOf(rc), [0, -1, 0]); b.tri(...q[0], ...q[2], ...q[3], ppEdgeOf(rc), [0, -1, 0]); b.unshaded(m);
      top = h + rh - 0.2;
    }
    // (A flag on two of the four.)
    if (sx === sz) {
      const up = pointed ? 1.4 : 2.4;
      b.box(tx, Y + top + up / 2 - 0.1, tz, 0.14, up + 0.2, 0.14, KG.brown);
      kgCut(b, [tx, Y + top + up, tz], [1, 0, 0], KG_UP, [[-sx * 0.07, 0], [-sx * 0.07, -1], [-sx * 1.5, -0.5]], 0.08, second === KG.white ? KG.red : second);
    }
    kgLean(b, n0, tx, Y, tz, -sx * r() * 0.012, -sz * r() * 0.012, 0);
  }
  // The keep in the court, split at the middle lines, under a roof folded up to a point on them.
  if (keep) {
    const a = 2.3, h = wallH + 2.8, w = a + 0.4, rh = 2.6 + r() * 0.5, y = Y + h, A: KgV3 = [B.x, y + rh, B.z];
    for (const [nx, nz] of PE_FACES) {
      const F = peFace(B, nx, nz, a), P = (s: number): KgV3 => [B.x + nx * w + nz * s * w, y - 0.1, B.z + nz * w - nx * s * w];
      kgCutQ(b, B, F.o, F.U, [[-a, 0], [a, 0], [a, h], [-a, h]], 0.001, second, true);
      for (const s of [-1, 1]) {
        kgWindow(b, F, r, s * 1.05, h - 1.1, 1.05, second);
        b.tri(...P(s), ...P(0), ...A, nx ? roof : peShade(roof, 0.88), [nx, 1, nz]);
        const m = b.mark(); b.tri(...P(s), ...P(0), B.x, y - 0.1, B.z, ppEdgeOf(roof), [0, -1, 0]); b.unshaded(m);
      }
    }
  }
}

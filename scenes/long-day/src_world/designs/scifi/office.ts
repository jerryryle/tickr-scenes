// Overpost's freight exchange: where its goods are sorted, stored, listened for, disputed, refused and lost.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBeam, poCollar, poDark, poDisc, poFine, poFrame, poGon, poGrow, poIcon, poLid, poLit, poMix, poMove, poNeonBar, poNeonEdge, poNeonFrame, poNeonRing, poOn, poPanel, poRect, poRoundAt, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing, PoTurnStep } from "../../../src/kit/scifi.ts";
import { plSlide, plTurn } from "../../../src/city-scifi/moving.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { phSmall } from "./examples.ts";
import { PO_C, poAntennas, poDish, poEntrance, poFlag, poFoot, poFootDrum, poFootLegs, poHoop, poLot, poNameBoard } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

const POO_HULL = PO_TRIM.hull;
// A lot's second hull, which is never the first one again and never an accent. Where the lot was given an accent, it is `spot`, for one part alone.
const pooHues = (L: PoLot) => { const hot = L.c2 === PO_C.accentA || L.c2 === PO_C.accentB; return { c2: hot || L.c2 === L.c ? PO_C.hullMid : L.c2, spot: hot ? L.c2 : L.c === PO_C.hull ? PO_C.apricot : PO_C.hull }; };
// A pressure vessel round (x, z) from y0 to y1, r across to its wall, domed at both ends. 10 n triangles.
const pooVessel = (s: Batch, x: number, z: number, y0: number, y1: number, r: number, c: number, tile: number, n = 10) => {
  const h = y1 - y0, d = Math.min(r * 0.8, h * 0.3); poTurn(s, x, z, y0, [[r * 0.4, 0], [r, d * 0.7, poDark(c, 0.62), PO.HULL], [r, h - d, c, tile], [r * 0.72, h - d * 0.36, c, PO.RIBS], [0, h, poDark(c, 0.86), PO.RIBS]], n);
};
// Walls that climb a shaft which leans or bends: from each [y, r, x, z] to the next in the next one's colour and tile. 2 n triangles a step.
type PooStep = readonly [y: number, r: number, x: number, z: number, c?: number, tile?: number];
const pooLean = (s: Batch, P: readonly PooStep[], n: number) => { for (let i = 1; i < P.length; i++) { const [y0, r0, x0, z0] = P[i - 1], [y1, r1, x1, z1, c = 0xffffff, tile = PO.HULL] = P[i]; poWalls(s, poGon(n, r0, x0, z0), poGon(n, r1, x1, z1), y0, y1, c, tile); } };
// A line of level lights up a wall (poAt's frame): a dark strip h high with `q` of it lit, in steps. 14 triangles, 4 from afar.
const pooLevel = (s: Batch, h: number, q: number, w: number, neon: number) => { poPanel(s, 0, 0, w + 0.7, h, PO_C.dark, -1, 0.12); poNeonBar(s, 0, 0.4, w, h * q, neon, 0.2); poFine(s, () => { for (let i = 1; i < 6; i++) poPanel(s, 0, h * i / 6, w + 0.7, 0.4, PO_C.dark, -1, 0.28); }); };
// A works' foot, h high: hatches, vents and one tall lit bay where another building has its shops. 330 triangles, 110 from afar.
const pooYard = (s: Batch, L: PoLot, R: PoRing, h: number, c: number, c2: number) => {
  poWalls(s, R, R, 0, h, c, PO.HULL); poLid(s, R, h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, h - 0.7, 0.55, L.neon);
  const part = (x: number, w: number, k: number, flat: boolean) => {
    if (k === 0) { poPanel(s, x, 0.5, w, h - 2, c2, poTile(PO.CURTAIN, POO_HULL), 0.08, Math.max(1, Math.round(w / 2.4)), 2); poFine(s, () => poFrame(s, x, 0.5, w, h - 2, 0.4, flat ? 0.2 : 0.6, PO_C.hullDark)); }
    else if (k === 1) { poPanel(s, x, 0, w + 0.9, h - 1.3, PO_C.neonC, PO.HAZARD, 0.05, 3, 3); poPanel(s, x, 0, w, h - 1.8, c2, poTile(PO.HATCH, L.neonT), 0.1, 1, 1); }
    else poPanel(s, x, h * 0.36, w, h * 0.4, poDark(c, 0.7), PO.VENT, 0.12, Math.max(1, Math.round(w / 2.8)), 1);
  };
  const run = (a: number, b: number, k0: number, flat: boolean) => { const n = Math.floor((b - a) / 5.4), w = (b - a) / n; for (let i = 0; i < n; i++) part(a + (i + 0.5) * w, Math.min(5.2, w - 1.3), (k0 + i) % 3, flat); };
  for (const i of [0, 1, 2, 3]) poOn(s, R, i * (R.length / 4), 0, 0, (l) => {
    if (i) { run(-l / 2 + 0.6, l / 2 - 0.6, i, L.shut(i)); return; }
    run(-l / 2 + 0.6, L.door - 2.7, 0, false); run(L.door + 2.7, l / 2 - 0.6, 1, false); poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, c2, 0, L.neon));
  });
};

// The Undeliverable Store, great: goods that cannot be delivered are kept in vessels without air, so that they do not go off before the owner is found.
// One vessel hangs off its neighbour, because the lot was full before the goods were.
const pooSilos = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 6.6, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), up = (q: number) => y1 + (H - y1) * q;
  pooYard(s, L, poRect(L.w, L.d, 3), y1, c2, L.c);
  const V: [number, number, number, number, number, number, number, number][] = [[-m * 7.4, -6.6, 8.6, y1 + 1.4, H, L.c, 0.86, 12], [m * 8.4, -7.6, 6.9, y1 + 1.4, up(0.74), c2, 0.4, 10], [-m * 6.6, 9.4, 5.7, y1 + 1.4, up(0.46), L.c, 0.62, 10], [m * 9.6, 5.6, 5.9, up(0.3), up(0.92), spot, 0.24, 10]];
  V.forEach(([x, z, r, a, e, c, q, n], i) => {
    pooVessel(s, x, z, a, e, r, c, i ? PO.HULL : poTile(PO.DASH, POO_HULL), n);
    if (i < 3) poTurn(s, x, z, y1, [[r * 0.82, 0], [r * 0.7, 2.6, PO_C.hullDark, PO.BLANK]], 8);
    poFine(s, () => { for (const k of [0.3, 0.72]) poCollar(s, x, z, a + (e - a) * k, r, 0.35, 1.1, PO_C.hullDark, n); });
    for (const k of i === 1 ? [Math.PI] : i === 0 ? [m * -0.5, Math.PI] : [0]) poRoundAt(s, x, z, r + 0.36, a + (e - a) * 0.2, k, () => pooLevel(s, (e - a) * 0.58, q, 1.5, L.neon));
  });
  // The arms that hold the hanging one, the bridges, and the loader that reaches from the tallest over the next.
  const [hx, hz, , ha, he] = V[3]; for (const k of [0.24, 0.66]) { const y = ha + (he - ha) * k; if (y < V[1][4] - 3) s.box(hx, y, -1, 2.6, 2.6, 9, PO_C.hullMid); } poBeam(s, [m * 5.4, ha - 5, -6], [hx, ha + 1.6, hz], 1.8, PO_C.hullMid);
  const bridge = (a: PoP3, c: PoP3) => { const l = Math.hypot(c[0] - a[0], c[2] - a[2]); s.box((a[0] + c[0]) / 2, a[1], (a[2] + c[2]) / 2, l, 2.6, 2.4, PO_C.hullMid, Math.atan2(-(c[2] - a[2]), c[0] - a[0])); };
  bridge([-m * 7.4, up(0.58), -6.6], [m * 8.4, up(0.58), -7.6]); bridge([-m * 7.4, up(0.3), -6.6], [-m * 6.6, up(0.3), 9.4]);
  poTurn(s, -m * 7.4, -6.6, H - 2.4, [[3.4, 0], [3.4, 4.4, PO_C.hullDark, poTile(PO.RIBBON, POO_HULL)], [2, 5.4]], 8);
  poAt(s, -m * 7.4, H + 3.4, -6.6, 0, () => { s.box(m * 7, 0.4, -0.5, 24, 1.5, 1.7, PO_C.steel); poBeam(s, [m * 16.6, 0, -0.5], [m * 16.6, -H * 0.16, -0.5], 0.4, PO_C.hullDark); s.box(m * 16.6, -H * 0.16 - 1.2, -0.5, 3, 2.8, 3, PO_C.kraft); poFine(s, () => poBeam(s, [0, 4.6, -0.5], [m * 12, 1, -0.5], 0.4, PO_C.hullDark)); poBeam(s, [0, 0, -0.5], [0, 5, -0.5], 0.9, PO_C.hullDark); poLit(s, "always", () => s.boxOpen(3, 0, 5.4, -0.5, 0.9, 0.9, 0.9, PO_C.warn)); });
});

// The Overflow Store, slab: the first frame that the Hall's overflow was racked in. Containers that nobody claimed were let as offices with the goods still in them.
const pooRack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.4, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), n = Math.max(4, Math.round((L.h - y1 - 6) / 6.8)), ch = (L.h - y1 - 6) / n, w = 10.2, D = 11, rows = [n, Math.max(2, n - 1 - Math.floor(n / 5)), Math.max(2, Math.round(n * 0.52))], X = (i: number) => -m * (1 - i) * w, C = [L.c, c2, L.c, PO_C.kraft, spot];
  poFootLegs(s, L, y1, c2, L.c);
  for (let i = 0; i <= 3; i++) { const h = Math.max(i ? rows[i - 1] : 0, i < 3 ? rows[i] : 0) * ch; for (const z of [-1, 1]) s.boxFaces(0b110011, X(i) - m * w / 2, y1 + h / 2, z * D / 2, 1.1, h, 1.1, PO_C.hullDark); }
  for (let i = 0; i < 3; i++) for (let j = 0; j <= rows[i]; j++) {
    const x = X(i), y = y1 + j * ch, k = L.M(20 + i * 17 + j), full = j < rows[i] && ((i + j) % 2 ? k < 0.72 : k < 0.34);
    if (j) { const top = j === rows[i]; s.boxFaces(0b110100, x, y, 0, w, 0.8, D + 1.1, PO_C.hullDark); poFine(s, () => s.boxFaces(0b001000, x, y - 0.02, 0, w, 0.8, D, poDark(PO_C.hullDark, 0.7))); if (top) for (const z of [-1, 1]) poAt(s, x, y, 0, z > 0 ? 0 : Math.PI, () => poNeonBar(s, 0, -0.6, w + 1.1, 1.2, L.neon, D / 2 + 0.62)); }
    if (!full) continue;
    // (A container let as an office: some stand out from the frame, and each has the paint of its last owner.)
    const out = k * 17 % 1 < 0.4 ? 1.5 : 0, c = C[Math.floor(k * 97 % 1 * (i === 1 && j === 2 ? 5 : 3.99))], R = poRect(w - 1.5, D - 1 + out, 0, x, out / 2), q = k * 41 % 1;
    poWalls(s, R, R, y + 0.45, y + ch - 1, c, poTile(q < 0.6 ? PO.RIBBON : PO.CAPSULE, POO_HULL), PO_BAY, PO_FLOOR, [0, 2]); poWalls(s, R, R, y + 0.45, y + ch - 1, c, PO.RIBS, PO_BAY, PO_FLOOR, [1, 3]); poFine(s, () => poLid(s, R, y + ch - 1, poDark(c, 0.7)));
  }
  // Braces in the empty bays' ends, and the crane on its rail along the top step.
  poFine(s, () => { for (const i of [0, 3]) { const h = rows[i ? 2 : 0] * ch, x = X(i) - m * w / 2; for (let j = 0; j < Math.min(4, rows[i ? 2 : 0] / 2); j++) poBeam(s, [x, y1 + j * 2 * ch, (j % 2 ? 1 : -1) * D / 2], [x, y1 + Math.min(h, (j * 2 + 2) * ch), (j % 2 ? -1 : 1) * D / 2], 0.6, PO_C.hullDark); } });
  const yt = y1 + rows[0] * ch, x0 = X(0) - m * w * 0.4, x1 = X(1) + m * w * 0.7; for (const z of [-3, 3]) s.box((x0 + x1) / 2, yt + 4.6, z, Math.abs(x1 - x0), 1, 0.8, PO_C.steel); for (const z of [-3, 3]) for (const x of [X(0) - m * w * 0.36, X(0) + m * w * 0.36]) poBeam(s, [x, yt, z], [x, yt + 4.4, z], 0.8, PO_C.steel);
  s.box(X(0) - m * 1, yt + 6, 0, 4, 2.2, 5, PO_C.hullDark); poFlag(s, X(0) - m * 1, yt + 7, 0, 5);
  const xc = X(1) + m * w * 0.36; s.box(xc, yt + 5.3, 0, 2.4, 1, 7.4, PO_C.hullDark); for (const z of [-2.4, 2.4]) s.box(xc, yt + 1.4, z, 0.3, 7, 0.3, PO_C.dark); s.box(xc, yt - 3, 0, 4.4, 3.4, 7.6, L.c);
});

// The Refusals Office, small: a refusal is confirmed here for any sender who did not find the laser clear.
const pooHandstamp = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), hh = Math.min(20, H * 0.36), yh = H - hh, z = 2, r = 7.8, fw = Math.cos(Math.PI / 12);
  poFootDrum(s, L, 7.9, 6, y1, c2, L.c);
  // The waist, and the ribs that take the head's weight back to it.
  poTurn(s, 0, -1.6, y1, [[5.2, 0], [3.4, (yh - y1) * 0.42, c2, PO.HULL], [3, (yh - y1) * 0.7, c2, poTile(PO.SLIT, POO_HULL)], [3.6, yh - y1 + hh * 0.3, c2, PO.HULL]], 8);
  poFine(s, () => poCollar(s, 0, -1.6, y1 + (yh - y1) * 0.42, 3.4, 0.7, 1.4, PO_C.hullDark, 8)); poBeam(s, [0, yh - hh * 0.4, -2], [0, yh + hh * 0.22, 6], 1.7, PO_C.hullDark);
  // The head.
  poLid(s, poGon(12, 3.2, 0, z), yh, poDark(L.c, 0.5), true); poTurn(s, 0, z, yh, [[3.2, 0], [r * 0.94, hh * 0.2, poDark(L.c, 0.6), PO.HULL], [r, hh * 0.34, L.c, PO.HULL], [r, hh * 0.7, L.c, PO.HULL], [r * 0.86, hh * 0.84, L.c, poTile(PO.RIBBON, POO_HULL)], [r * 0.4, hh, L.c, PO.RIBS], [0, hh + 0.5, L.roof]], 12, 3);
  poAt(s, 0, yh + hh * 0.52, z, 0, () => poAt(s, 0, 0, r * fw, 0, () => {
    poDisc(s, 0, 0, 3.9, PO_C.hullDark, -1, 0.3); poLit(s, "own", () => { poDisc(s, 0, 0, 3.85, L.neon, -1, 0.7); }); poDisc(s, 0, 0, 3.2, PO_C.hullDark, -1, 0.8);
    poLit(s, "always", () => poDisc(s, 0, 0, 2.4, PO_C.core, -1, 1.0)); poFine(s, () => poDisc(s, 0, 0, 3.1, PO_C.steel, poTile(PO.IRIS, L.neonT), 0.9)); poHoop(s, 0, 0, 3.9, 0.7, 1.3, spot);
  }));
  // Its cooling fins behind, on one side the taller, and the aerials.
  for (const k of [-1, 1]) if (!L.shut(k > 0 ? 1 : 3)) poFine(s, () => poRoundAt(s, 0, z, r * fw, yh + hh * 0.36, k * Math.PI / 2, () => poPanel(s, 0, 0, 3, hh * 0.3, PO_C.hullDark, PO.VENT, 0.1, 1, 2)));
  for (const [x, q] of [[-2.2, 0.7], [0, 1], [2.2, 0.5]]) s.box(m * x, yh + hh * 0.7 + 4 * q, -3.8, 0.7, 8 * q + 2, 4.4, c2);
  poAntennas(s, m * 2, H - 1, 1, 8, PO_C.steel, m);
});

// The Disputed Goods Vault, great and low: goods whose ownership is in dispute. The ground's own receipt is thought to be inside, and the key is in dispute.
const pooPadlock = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), y1 = 6, y2 = Math.max(H * 0.42, H - 25), F = poRect(L.w, L.d, 8), B = poGon(8, 16.6), T = poGon(8, 15.2), gap = 2.2, sx = m * 3;
  poWalls(s, F, F, 0, y1, c2, PO.HULL); poNeonEdge(s, F, y1 - 0.8, 0.8, L.neon); poWalls(s, F, B, y1, y1 + 1.4, poDark(c2, 0.8), PO.BLANK); poWalls(s, B, T, y1 + 1.4, y2, L.c, PO.HULL); poLid(s, T, y2, PO_C.hullDark);
  poOn(s, F, 0, 0, 0, (l) => { poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c2, L.trim, L.c, 0, L.neon)); for (const [a, e] of [[-l / 2, L.door - 2.6], [L.door + 2.6, l / 2]]) if (e - a > 3) poPanel(s, (a + e) / 2, 1.2, e - a - 1.4, 2.2, c2, poTile(PO.SHOP, L.neonT), 0.06, Math.round((e - a) / 2), 2); });
  for (const i of [1, 2, 3, 5, 6, 7]) poOn(s, F, i, 0, 0, (l) => poPanel(s, 0, 1.4, l * 0.62, 2.4, c2, i % 2 ? PO.VENT : poTile(PO.DASH, POO_HULL), 0.06, Math.round(l * 0.62 / 2.8), 1));
  // The dome, in two halves that do not match, with the slot between them. (A half's flat face looks into the slot.)
  poLit(s, "own", () => poLid(s, poRect(gap * 2, 25, 0, sx), y2 + 0.3, L.neon));
  for (const k of [-1, 1]) {
    const big = k === m ? 0.86 : 1, R = (k === m ? 11.4 : 15) * 0.98, h = (H - y2) * big, x = sx + k * gap, P = [[1, 0], [1, 0.3], [0.9, 0.58], [0.66, 0.84], [0.3, 1]], N = 7, at = (i: number, j: number) => { const g = -Math.PI / 2 + Math.PI * i / N, [a, e] = P[j]; return [x + k * Math.cos(g) * a * R, y2 + e * h, Math.sin(g) * a * 14.2]; };
    for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < N; i++) { const Q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; s.poly(k > 0 ? Q : [...Q].reverse(), [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].slice().map(([u, v]) => [u * 2, v * 2]), j < 1 ? L.c : j < 3 ? L.c : poDark(L.c, 0.86), PO.HULL); }
    const top = Array.from({ length: N + 1 }, (_, i) => at(i, 4)); s.poly(k > 0 ? [...top].reverse() : top, null, poDark(L.c, 0.8));
    const face = [...P.map((_, j) => at(0, j)), ...P.map((_, j) => at(N, 4 - j))]; s.poly(k > 0 ? [...face].reverse() : face, null, PO_C.hullDark);
    poLit(s, "own", () => s.skin(face, () => 0.42, () => L.neon, 4));
    // The hazard lamps along its edge.
    poFine(s, () => poLit(s, "always", () => { for (const i of [2, 3, 6, 7]) { const [, y, z] = face[i]; s.box(x + k * 0.6, y + 0.7, z, 0.9, 0.9, 0.9, PO_C.warn); } }));
  }
  // Three clamps across the slot hold the halves together.
  for (const [z, q, tip] of [[-12.2, 0.72, -0.9], [0, 0.98, 0], [12.2, 0.72, 0.9]]) s.boxR(sx, y2 + (H - y2) * q, z, gap * 2 + 5, 2.8, 3.6, c2, tip, 0, 0);
  // The blast door, eight-sided, its four clamps, and the slit of light round it. The back has a hatch.
  const dr = 5.6 + H * 0.045, dx = sx, dy = y1 + 1.2 + dr, bz = 16.6 * Math.cos(Math.PI / 8), hr = Math.min(4.6, (y2 - y1) * 0.42);
  poAt(s, dx, dy, 9.6, 0, () => {
    poHoop(s, 0, 0, dr, 1.2, 5.8, c2, 8); poLit(s, "own", () => poDisc(s, 0, 0, dr + 0.1, PO_C.core, -1, 5.2, 8)); poDisc(s, 0, 0, dr * 0.9, PO_C.steel, poTile(PO.HATCH, L.neonT), 5.5, 8); poFine(s, () => poHoop(s, 0, 0, dr * 0.42, 0.7, 5.9, PO_C.hullDark, 8));
    for (const [i, k] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const a = Math.PI / 4, q = (dr + 0.5) * Math.cos(a); s.boxR(i * q, k * q, 4.9, 6.6, 3, 4, spot, 0, 0, i * k * a); poFine(s, () => s.boxR(i * q * 1.16, k * q * 1.16, 5.1, 2.2, 3.8, 3.8, PO_C.hullDark, 0, 0, i * k * a)); }
  });
  poAt(s, 0, 0, 0, Math.PI, () => poAt(s, 0, y1 + 1.8, bz - 0.6, 0, () => { poPanel(s, 0, 0, hr * 2 + 1.2, hr * 2, PO_C.neonC, PO.HAZARD, 0.8, 4, 3); poPanel(s, 0, 0.6, hr * 2, hr * 2 - 1.2, c2, poTile(PO.HATCH, L.neonT), 0.9, 1, 1); }));
  // The guard turret.
  const tx = -m * 13, tz = 11, th = y2 * 0.94; poTurn(s, tx, tz, y1, [[2.6, 0], [2, th - y1, c2, PO.HULL], [3.6, th - y1 + 1.6, PO_C.hullDark, PO.BLANK], [3.6, th - y1 + 4, PO_C.hullDark, poTile(PO.CURTAIN, POO_HULL)], [1.4, th - y1 + 5.6, spot, PO.BLANK], [0, th - y1 + 5.9]], 8);
  poFlag(s, tx, th + 5.6, tz, 3); poFine(s, () => poDish(s, sx + m * 6, H - 3, -3, 2.6, m * 0.8, 0.7, PO_C.steel, 3)); poAntennas(s, sx - m * 5.6, H - 0.6, -2, 7, PO_C.steel, m);
});

// The Approach Tower, great: Ottoline Tare talked the ships down from here. Two were built, so that they could disagree.
const pooQuill = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), yb = H - 17, z0 = 4.6, zt = (y: number) => z0 - (y - y1) * 0.105, zb = zt(yb) + 3.6, xs = -m * 2, tile = poTile(PO.CURTAIN, POO_HULL);
  poFootDrum(s, L, 15, 11.6, y1, c2, L.c);
  // The shaft, which leans back under the bulb, and the strut that keeps it there.
  const st = (q: number, r: number, c?: number, t?: number): PooStep => { const y = y1 + (yb - y1) * q; return [y, r, xs, zt(y), c, t]; };
  pooLean(s, [st(0, 7.4), st(0.2, 5.2, c2, PO.HULL), st(0.62, 4.6, c2, PO.HULL), st(1, 4.2, c2, poTile(PO.SLIT, POO_HULL)), [yb + 3, 4.2, xs, zt(yb), c2]], 8);
  poBeam(s, [xs, y1, -11.6], [xs, y1 + (yb - y1) * 0.64, zt(y1 + (yb - y1) * 0.64) - 2.6], 2.6, PO_C.hullDark);
  // An older look-out, a third of the way up, on the side it grew from.
  const yo = y1 + (yb - y1) * 0.36; poTurn(s, xs + m * 4.4, zt(yo), yo, [[1.4, 0], [5, 3, poDark(spot, 0.6), PO.HULL], [5.2, 6.6, spot, poTile(PO.PORT, POO_HULL)], [3, 8.6, spot, PO.RIBS], [0, 9]], 8, 3.6);
  // The bulb. Its glass goes all the way round.
  poLid(s, poGon(12, 4, xs, zb), yb, poDark(L.c, 0.5), true); poTurn(s, xs, zb, yb, [[4, 0], [10, 4, poDark(L.c, 0.6), PO.HULL], [11.6, 6.4, L.c, PO.HULL], [12.4, 10.6, PO_C.hullDark, tile], [9, 13.8, L.c, PO.HULL], [3.6, 15.6, L.c, PO.RIBS], [3, 17.4, PO_C.hullDark, PO.BLANK], [0, 17.6]], 12, 2.2, 3); poNeonRing(s, xs, yb + 5.9, zb, 11.6, 0.7, L.neon); poFine(s, () => poNeonRing(s, xs, yb + 10.9, zb, 12.3, 0.25, L.neon));
  // The radar bar, going round, and the aerial behind it all.
  plTurn(s, [xs, H + 1.6, zb], "y", 9, () => { s.box(xs, H + 1, zb, 0.8, 2.4, 0.8, PO_C.steel); s.box(xs, H + 2.8, zb, 13, 2.2, 1, PO_C.steel); poLit(s, "always", () => { for (const k of [-1, 1]) s.box(xs + k * 6.7, H + 2.8, zb, 0.7, 1.2, 1.3, PO_C.warn); }); });
  const za = zt(yb) - 5.4, ya = yb - 14; poBeam(s, [xs, ya, za + 2], [xs, H + 6, za - 3], 1.3, PO_C.hullDark); poBeam(s, [xs, H + 6, za - 3], [xs, H + 19, za - 3], 0.6, PO_C.steel); poBeam(s, [xs, yb + 6, za - 1.6], [xs, yb + 7, zb - 8], 1, PO_C.hullDark); poLit(s, "always", () => s.box(xs, H + 19.4, za - 3, 0.9, 0.9, 0.9, PO_C.warn));
  poFine(s, () => { for (const k of [2, 6, 10]) s.box(xs, H + 6 + k, za - 3, 5 - k * 0.3, 0.4, 0.4, PO_C.steel); poDish(s, xs - m * 3.4, y1 + (yb - y1) * 0.7, zt(y1 + (yb - y1) * 0.7) + 1, 2.8, -m * 1.1, 0.5, PO_C.steel, 0.4); });
});

// The Wrong Turning, great: two crews laid a freight tube from opposite ends in 2712, and each believed its own plan. Three departments have been stacked
// beside it since, each in its own idea of the middle, and the tube winds round them and stops in the open air. It is still listed as opening shortly.
const pooWrong = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 2, H = L.h - y1, m = L.M(1) < 0.5 ? 1 : -1, a = L.M(4) * 6.28, win = (k: number) => poTile(k, PO_TRIM.hull), at = (g: number, r: number): [number, number] => [Math.sin(g) * r, Math.cos(g) * r];
  poFootLegs(s, L, y1);
  // Three hulls, each a long drop that leans out over the one below.
  const P: [number, number, number, number, number, number, number][] = [[0, 0.44, 10.2, 0.6, L.c, PO.RIBBON, 0], [0.36, 0.38, 9.2, 4.2, PO_C.hull, PO.CAPSULE, a], [0.68, 0.36, 7.2, 3.2, L.c2, PO.RIBBON, a + m * 2.4]];
  P.forEach(([q, h, r, off, c, tile, g], i) => {
    const [x, z] = at(g, off), y = y1 + q * H, t = h * H, d = poDark(c, 0.6);
    poTurn(s, x, z, y, i ? [[r * 0.3, 0, d, PO.HULL], [r * 0.94, t * 0.2, d, PO.HULL], [r, t * 0.6, c, win(tile)], [r * 0.8, t * 0.84, c, win(tile)], [r * 0.24, t, c, PO.RIBS]] : [[r * 0.7, 0, d, PO.HULL], [r, t * 0.3, c, win(tile)], [r * 0.95, t * 0.72, c, win(tile)], [r * 0.4, t, c, PO.RIBS]], 12);
    if (i) poNeonRing(s, x, y + t * 0.2, z, r * 0.94, 0.8, L.neon);
  });
  poTurn(s, 0, 0, y1, [[3.4, 0, PO_C.hullDark, PO.HULL], [3, H * 0.9, PO_C.hullDark, PO.HULL]], 6);
  // The tube.
  const N = 13, turns = 1.35, pt = (i: number): PoP3 => { const q = i / N, g = a + m * (0.8 + q * turns * Math.PI * 2), r = 14.6, [x, z] = at(g, r); return [x, y1 + 4 + q * H * 0.78, z]; }, T = Array.from({ length: N + 1 }, (_, i) => pt(i));
  poLit(s, "own", () => s.skin([[T[0][0], y1, T[0][2]], ...T], () => 1.25, (i) => (i % 2 ? PO_C.glass : poDark(PO_C.glass, 0.8)), 4));
  T.forEach((p, i) => { if (i % 4 === 1 && i < N) poFine(s, () => { const u = T[i - 1], v = T[i + 1]; s.skin([-0.12, 0.12].map((k) => [p[0] + (v[0] - u[0]) * k, p[1] + (v[1] - u[1]) * k, p[2] + (v[2] - u[2]) * k]), () => 1.75, () => PO_C.hull, 6); poBeam(s, p, [p[0] * 0.5, p[1] - 1.5, p[2] * 0.5], 0.5, PO_C.hullMid); }); });
  poLit(s, "always", () => s.box(T[N][0], T[N][1], T[N][2], 1.2, 1.2, 1.2, PO_C.warn));
  const [ax, az] = at(P[2][6], P[2][3]); poAntennas(s, ax, L.h + H * 0.03, az, H * 0.14 + 4, PO_C.steel, m);
  const [px, pz] = at(P[1][6], P[1][3]); poRoundAt(s, px, pz, 9, y1 + H * 0.52, P[1][6] + 0.5, () => poNameBoard(s, "LOST", 0, 0, 2.6, PO_C.neonC, L.neon, 0.9));
});

// The Cable Hall, great and low: it pays out the cable for the city's cranes. All of it is one length, and nobody has yet seen the end.
const pooReel = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 6.4, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), yr = H - 6.6, dark = PO_C.hullDark, D = 25, W = 31;
  pooYard(s, L, poRect(L.w, L.d, 2), y1, c2, L.c);
  // The back wall of light, which stands down the middle, so that the drums are dark against it from both streets.
  poLit(s, "own", () => { for (const k of [0, Math.PI]) poAt(s, 0, y1, 0, k, () => poPanel(s, 0, 0, W - 3, yr - y1 - 5, PO_C.lamp, -1, 0.2)); }); poFine(s, () => { for (const k of [0, Math.PI]) poAt(s, 0, y1, 0, k, () => { for (const q of [-0.36, -0.12, 0.12, 0.36]) poPanel(s, q * W, 0, 0.8, yr - y1 - 5, dark, -1, 0.3); }); });
  for (const i of [-1, 1]) for (const k of [-1, 1]) s.boxFaces(0b110011, i * (W / 2 - 0.9), (y1 + yr) / 2, k * (D / 2 - 0.9), 1.8, yr - y1, 1.8, c2);
  // The two drums on their axles, wound with cable.
  const room = yr - y1 - 5, r1 = Math.min(9.4, room / 2 + 1.2), r2 = Math.min(6, r1 * 0.68), X1 = -m * (W / 2 - r1 - 0.4), X2 = m * (W / 2 - r2 - 0.8);
  for (const [x, r, secs, cc] of [[X1, r1, 40, spot], [X2, r2, -26, PO_C.steel]]) {
    const y = y1 + r + 0.9, z = D / 2 - 2.2; for (const k of [-1, 1]) s.box(x, (y1 + y) / 2, k * (z + 0.9), 1.6, y - y1, 1, dark);
    s.skin([[x, y, -z + 1], [x, y, z - 1]], () => r * 0.72, (i) => PO_C.kraft, 10); poFine(s, () => { for (const q of [-0.6, -0.2, 0.2, 0.6]) s.skin([[x, y, q * z - 0.5], [x, y, q * z + 0.5]], () => r * 0.75, () => PO_C.iron, 10); });
    plTurn(s, [x, y, 0], "z", secs, () => { for (const k of [0, Math.PI]) poAt(s, x, y, 0, k, () => poAt(s, 0, 0, z - 1.2, 0, () => { poDisc(s, 0, 0, r, dark, -1, 1.2); s.skin([[0, 0, 0], [0, 0, 1.2]], () => r, () => cc, 12); for (const a of [0, 1, 2]) s.boxR(0, 0, 1.3, r * 1.7, r * 0.16, 0.3, cc, 0, 0, a * Math.PI / 3); })); });
  }
  // The roof: offices in its deep edge, hung out over one side.
  const R = poRect(W + 2, D + 4, 2.4, m * 1.7), I = poGrow(R, -1.6); poLid(s, I, yr - 5, poDark(dark, 0.7), true); poWalls(s, I, R, yr - 5, yr - 3.8, dark, PO.BLANK); poWalls(s, R, R, yr - 3.8, yr, L.c, poTile(PO.RIBBON, POO_HULL)); poLid(s, R, yr, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, yr - 0.9, 0.9, L.neon);
  // The cable, up from the great drum through the roof and over the gantry's wheel.
  const gx = X1 + m * r1 * 0.7, top = H + 4; poBeam(s, [gx, y1 + r1, 0], [gx, top - 1.6, 0], 0.5, PO_C.iron); for (const k of [-1, 1]) poBeam(s, [gx + k * 5, yr, 0], [gx, top, 0], 1.1, spot); poBeam(s, [gx, top - 0.4, 0], [m * 19, top - 3, 0], 1.3, spot); poBeam(s, [m * 18.4, top - 3, 0], [m * 18.4, yr - 11, 0], 0.4, PO_C.iron); s.box(m * 18.4, yr - 11.6, 0, 1.6, 1.8, 1.6, PO_C.steel); poLit(s, "always", () => s.box(gx, top + 0.8, 0, 0.9, 0.9, 0.9, PO_C.warn));
  const K = poRect(8, 9, 1.4, -m * 11, -6); poWalls(s, K, K, yr, yr + 4.4, c2, poTile(PO.RIBBON, POO_HULL)); poLid(s, K, yr + 4.4, poDark(c2, 0.7)); poFine(s, () => { for (const z of [2, 8]) poTurn(s, m * 6, z - 1, yr, [[2.2, 0], [2.2, 1.6, PO_C.steel, PO.VENT], [1.6, 2, dark], [0, 2]], 8); });
});

// The Listening Post, slab: each panel listens to a different moon. They were put close together to save on lamps.
const pooEnvelopes = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 1.6, H = L.h - y1, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), Q = [0.5, 0.66, 0.84, 1], t = 1.4, X = (i: number) => m * (-11.6 + i * 7.4), tip = (y: number) => m * -0.07 * y;
  poFoot(s, L, poRect(L.w, L.d, 2), y1, c2, L.c);
  for (let i = 0; i < 4; i++) {
    const x = X(i), h = H * Q[i], P: [number, number][] = [[-5.4, 0], [5.4, 0], [7.4, h * 0.3], [7.4, h - 4.4], [3.6, h], [-5, h], [-7.4, h - 2.6], [-7.4, h * 0.3]], at = (k: number, e: number) => { const [z, y] = P[(k + 8) % 8]; return [x + tip(y) + e * t / 2, y1 + y, z]; }, U = P.map(([z, y]) => [z / PO_BAY + 20, y / PO_FLOOR]), c = i === 1 ? spot : i % 2 ? c2 : L.c;
    const F = P.map((_, k) => at(k, 1)), B = P.map((_, k) => at(k, -1)); s.poly([...F].reverse(), [...U].reverse(), c, poTile(PO.HEX, POO_HULL)); s.poly(B, U, c, poTile(PO.HEX, POO_HULL));
    poLit(s, "own", () => { for (let k = 1; k < 8; k++) s.poly([at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1)].reverse(), null, L.neon); });
    // The feed that each panel listens with, on an arm from its face.
    const fy = h * 0.72, fx = x + tip(fy); poFine(s, () => { for (const z of [-4.6, 4.6]) poBeam(s, [fx - m * t / 2, y1 + fy - 3, z], [fx - m * 3.4, y1 + fy, 0], 0.35, PO_C.steel); s.box(fx - m * 3.4, y1 + fy, 0, 1.4, 1.8, 1.8, PO_C.hullDark); poLit(s, "always", () => s.box(fx - m * 3.4, y1 + fy + 1.2, 0, 0.6, 0.6, 0.6, PO_C.warn)); });
    // The offices behind it, up to a good way under the next one's top.
    if (i === 3) { for (const z of [-3.6, 3.6]) poBeam(s, [x + m * 4.4, y1, z], [x + tip(h * 0.6), y1 + h * 0.6, z], 1.2, PO_C.hullDark); continue; }
    const hh = Math.round(h * [0.5, 0.66, 0.58][i] / PO_FLOOR) * PO_FLOOR, lo = poRect(6.4, 11.4, 0, x + m * 3.7), hi = poMove(lo, tip(hh), 0); poWalls(s, lo, hi, y1, y1 + hh, c2, poTile(PO.RIBBON, POO_HULL), PO_BAY, PO_FLOOR, [0, 2]); poLid(s, hi, y1 + hh, poDark(L.roof, 0.9), false, PO.PAVE);
  }
  poAntennas(s, X(3) + tip(H), L.h - 0.4, -1, 8, PO_C.steel, m);
});

// The Records Office, slab: every record has two backups, and so does the building that keeps them. The third is switched on when it is needed.
const pooTriplicate = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 1.6, m = L.M(1) < 0.5 ? 1 : -1, { c2 } = pooHues(L), rise = 7, h = L.h - y1 - rise - 4, r = 5.1, win = poTile(PO.CAPSULE, POO_HULL), P = (dark: boolean): PoTurnStep[] => { const c = dark ? PO_C.hullDark : L.c; return [[r * 0.6, 0], [r, 3, poDark(c, 0.62), PO.HULL], [r, h - 3.4, c, dark ? PO.HULL : win], [r * 0.74, h - 1.2, c, PO.RIBS], [r * 0.3, h, c, PO.RIBS], [0, h + 0.2]]; };
  poFoot(s, L, poRect(L.w, L.d, 2), y1, c2, L.c);
  for (let i = 0; i < 3; i++) {
    const x = m * (i - 1) * 11, dark = i === 2, y = y1 + (dark ? rise : 0) + 1.6;
    if (dark) { const R = poRect(9.6, 11, 1.8, x), T = poRect(8, 9, 1.8, x); poWalls(s, R, T, y1, y1 + rise + 0.4, c2, PO.HULL); poLid(s, T, y1 + rise + 0.4, poDark(L.roof, 0.8)); }
    poTurn(s, x, 0, y - 1.8, [[r * 0.7, 0], [r * 0.6, 2, PO_C.hullDark, PO.BLANK]], 8); poTurn(s, x, 0, y, P(dark), 10, PO_FLOOR);
    // (Two have a cap of neon. The third has the windows, and nobody in.)
    if (dark) { poFine(s, () => { for (const q of [0.22, 0.36, 0.5, 0.64, 0.78]) poTurn(s, x, 0, y + h * q, [[r + 0.06, 0], [r + 0.06, 1.3, PO_C.dark, -1]], 10); }); poLit(s, "always", () => s.box(x, y + h + 1, 0, 1.3, 1.3, 1.3, PO_C.warn)); }
    else { poNeonRing(s, x, y + h - 3.6, 0, r, 0.75, L.neon, 10); poFine(s, () => poFlag(s, x, y + h, 0, 5)); }
    // Its heat sink: three fins up the back and over the shoulder.
    for (const k of [-1, 0, 1]) poAt(s, x + k * 2, y, 0, Math.PI, () => { const c = dark ? PO_C.hullMid : c2, e = 7.6, a = k ? 4.4 : 4.9, y0 = h * 0.34, yt = h + (k ? 1 : 3); s.poly([[0.35, y0, a], [0.35, y0 + 1.6, e], [0.35, yt, e], [0.35, yt, 0.6], [0.35, h - 3, a]], null, c); s.poly([[-0.35, h - 3, a], [-0.35, yt, 0.6], [-0.35, yt, e], [-0.35, y0 + 1.6, e], [-0.35, y0, a]], null, c); s.poly([[-0.35, y0 + 1.6, e], [0.35, y0 + 1.6, e], [0.35, yt, e], [-0.35, yt, e]], null, poDark(c, 1.2)); s.poly([[-0.35, yt, e], [0.35, yt, e], [0.35, yt, 0.6], [-0.35, yt, 0.6]], null, c); s.poly([[-0.35, yt, 0.6], [0.35, yt, 0.6], [0.35, h - 3, a], [-0.35, h - 3, a]], null, c); });
  }
  for (const [i, q] of [[-0.5, 0.36], [0.5, 0.66]]) { const y = y1 + Math.round(h * q / PO_FLOOR) * PO_FLOOR; s.box(m * i * 11, y, 1, 4, 3, 3.4, PO_C.hullMid); for (const k of [0, Math.PI]) poAt(s, m * i * 11, y, 1, k, () => poNeonBar(s, 0, -1.2, 3.2, 0.7, L.neon, 1.76)); }
});

// The Chute, small: parcels had waited a week for the lifts. It was meant to be temporary.
const pooHelter = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.6, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), yt = H - 7, y0 = y1 + 1.4, N = 12, glass = poMix(L.neon, PO_C.hullDark, 0.3);
  poFootLegs(s, L, y1, c2, L.c); poTurn(s, 0, 0, y1, [[4.4, 0], [2.7, 5, c2, PO.HULL], [2.7, H - y1 - 4, c2, PO.HULL]], 8);
  // The chute: a closed box that widens as it climbs one and a half times round, in lengths joined by thick collars, with a lit window in each and containers going by in it.
  const P = (i: number, k: number, up: number, out = 0) => { const q = i / N, g = m * (q * 1.5 * Math.PI * 2 + 0.5), r = k ? 5.7 + q * 1.75 : 2.2; return [Math.sin(g) * (r + out), y0 + (yt - y0) * q * 0.9 + up * (3.8 + q * 1.6) * Math.max(1, (yt - y0) / 30), Math.cos(g) * (r + out)]; };
  const quad = (A: number[][], c: number) => s.poly(m > 0 ? A : [...A].reverse(), null, c);
  const face = (i: number, j: number, u: number, v: number, o: number, c: number) => quad([P(i, 1, u, o), P(j, 1, u, o), P(j, 1, v, o), P(i, 1, v, o)], c);
  for (let i = 0; i < N; i++) {
    const j = i + 1, e = i + 0.93, w0 = i + 0.24, w1 = i + 0.82;
    face(i, j, 0, 1, 0, L.c); quad([P(i, 1, 1), P(j, 1, 1), P(j, 0, 1), P(i, 0, 1)], poDark(L.c, 0.8)); quad([P(i, 0, 0), P(j, 0, 0), P(j, 1, 0), P(i, 1, 0)], poDark(L.c, 0.45));
    poLit(s, "own", () => face(w0, w1, 0.26, 0.76, 0.08, glass)); poFine(s, () => { if (i % 3 !== 1) face(i + 0.36, i + 0.7, 0.26, 0.62, 0.14, i % 2 ? PO_C.kraft : PO_C.hullDark); });
    // (The collar.)
    face(e, e + 0.22, -0.06, 1.06, 0.45, PO_C.hullDark); quad([P(e, 1, 1.06, 0.45), P(e + 0.22, 1, 1.06, 0.45), P(e + 0.22, 0, 1.06), P(e, 0, 1.06)], PO_C.hullDark);
    poFine(s, () => { quad([P(e, 1, -0.06), P(e, 1, -0.06, 0.45), P(e, 1, 1.06, 0.45), P(e, 1, 1.06)], PO_C.dark); quad([P(e + 0.22, 1, -0.06, 0.45), P(e + 0.22, 1, -0.06), P(e + 0.22, 1, 1.06), P(e + 0.22, 1, 1.06, 0.45)], PO_C.dark); });
  }
  quad([P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)], PO_C.hullDark); quad([P(N, 1, 0), P(N, 0, 0), P(N, 0, 1), P(N, 1, 1)], PO_C.hullDark);
  // The head, with the hopper that feeds it over one side.
  poTurn(s, 0, 0, yt, [[2.5, 0], [4.6, 2.4, poDark(c2, 0.7), PO.HULL], [4.8, 5.6, c2, poTile(PO.RIBBON, POO_HULL)], [2.4, 7, c2, PO.RIBS], [0, 7.2]], 10, 3.4); poNeonRing(s, 0, yt + 5.9, 0, 4.6, 0.6, L.neon, 10);
  const g = m * (1.5 * Math.PI * 2 + 0.5) + m * 0.7, hx = Math.sin(g) * 4.2, hz = Math.cos(g) * 4.2; poWalls(s, poRect(2.4, 2.4, 0, hx, hz), poRect(6.2, 6.2, 0, hx, hz), yt + 5, yt + 10, L.c, PO.HULL); poWalls(s, poRect(6.2, 6.2, 0, hx, hz), poRect(6.2, 6.2, 0, hx, hz), yt + 10, yt + 11.4, PO_C.neonC, PO.HAZARD, 1.4, 1.4); poLit(s, "own", () => poLid(s, poRect(6.2, 6.2, 0, hx, hz), yt + 11.1, L.neon)); poFlag(s, -hx * 0.4, yt + 6.8, -hz * 0.4, 7);
});

// The Public Intake, small: it takes in the public's parcels. The notices buried its hatch each time the street moved up, so it put in four spare ones above the deck, and nobody has shut those
// that were not needed.
const pooPillar = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 5.6, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), top = H - 4.6, h = (top - y1) / 4, R = [7, 6.3, 7.4, 5.9], O = [[0, 0], [-m * 1.2, -0.8], [m * 0.4, 0.4], [-m * 1.2, 1]], C = [L.c, c2, L.c, spot], F = poRect(15.6, 16, 2.4), W = [0, m * 1.35, Math.PI, m * 0.5];
  poWalls(s, F, F, 0, y1, c2, PO.HULL); poLid(s, F, y1, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, F, y1 - 0.7, 0.6, L.neon);
  poOn(s, F, 0, 0, 0, () => { poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c2, L.trim, L.c, 0, L.neon)); }); for (const i of [2, 4, 6]) poOn(s, F, i, 0, 0, () => poPanel(s, 0, 0.8, 9.4, 2.6, c2, poTile(PO.SHOP, L.neonT), 0.06, 5, 2));
  for (let i = 0; i < 4; i++) {
    const r = R[i], [x, z] = O[i], y = y1 + i * h, c = C[i], e = Math.min(1.8, h * 0.18);
    poTurn(s, x, z, y, [[r - 2, -0.6], [r - 1.6, e, PO_C.hullDark, PO.BLANK], [r, e + 0.4, poDark(c, 0.5)], [r, h * 0.84, c, i % 2 ? poTile(PO.PORT, POO_HULL) : PO.HULL], [r - 3.2, h, poDark(c, 0.86), PO.RIBS]], 10);
    // Its hatch: a hood that stands out of the drum round a lit mouth.
    const w = Math.min(5.2, r * 0.76), hh = Math.min(5.2, h * 0.5), out = 1.1; poRoundAt(s, x, z, r * 0.951 - 0.6, y + e + (h * 0.84 - e - hh) / 2, W[i], () => {
      poFine(s, () => { for (const k of [-1, 1]) s.boxOpen(5, k * (w / 2 + 0.35), hh / 2, out / 2 + 0.3, 0.7, hh + 1.4, out + 0.6, PO_C.hullDark); s.boxOpen(5, 0, hh + 0.35, out / 2 + 0.6, w, 0.7, out + 1.2, PO_C.hullDark); s.boxOpen(5, 0, -0.35, out / 2 + 0.3, w, 0.7, out + 0.6, PO_C.hullDark); });
      poLit(s, "own", () => poPanel(s, 0, 0, w, hh, PO_C.lamp, -1, 0.75)); poNeonFrame(s, 0, 0, w, hh, 0.45, L.neon, out + 0.64); poFine(s, () => { s.box(w * 0.18, hh * 0.2, 1, w * 0.4, hh * 0.4, 0.6, PO_C.kraft); });
      if (i === 3) { poBeam(s, [0, hh + 0.8, 0], [0, hh + 1.8, 5.4], 1, PO_C.steel); poBeam(s, [0, hh + 1.8, 5.2], [0, hh * 0.4 + 1.6, 5.2], 0.35, PO_C.hullDark); s.box(0, hh * 0.4, 5.2, 2.4, 2.4, 2.4, PO_C.kraft); }
    });
  }
  // The dome that hangs over the top one.
  const [x, z] = O[2]; poTurn(s, x * 0.5, z, top, [[4, 0], [7.8, 0.6, PO_C.hullDark, PO.BLANK], [7.8, 1.6, L.c, PO.BLANK], [5.4, 3.6, L.c, PO.RIBS], [0, 4.6, L.c, PO.RIBS]], 10); poNeonRing(s, x * 0.5, top + 1.1, z, 7.6, 0.5, L.neon, 10); poAntennas(s, x * 0.5 + m, H - 0.6, z, 7, PO_C.steel, m);
});

// The Night Freight, small: the night's goods were hoisted up here as the decks rose. One cabin was so heavy that a department moved in.
const pooMailbag = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.4, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, { c2, spot } = pooHues(L), mx = -m * 5.4, mz = -5.4, x = m * 1.2, z = 1.4, r = 6.2, oh = 14, yo = Math.max(15, y1 + (H - y1) * (0.28 + L.M(3) * 0.16)), arm = H - 4, M = poRect(4.4, 4.4, 0.7, mx, mz), Y = m * Math.PI / 4;
  poFootLegs(s, L, y1, c2, L.c); poWalls(s, M, M, y1, H, c2, poTile(PO.SLIT, POO_HULL)); poLid(s, M, H, poDark(c2, 0.7)); poWalls(s, poRect(7, 7, 1, mx + m * 0.9, mz + 0.9), M, y1, y1 + 6, PO_C.hullDark, PO.HULL);
  // The jib, with the winch house on its short end.
  poAt(s, mx, arm, mz, Y, () => { s.box(0, 0, 4.6, 1.8, 2, 17, PO_C.steel); s.box(0, 0.4, -2.6, 4.4, 4, 3.6, spot); poBeam(s, [0, 8, 0], [0, 1, 12.6], 0.4, PO_C.hullDark); poBeam(s, [0, 8, 0], [0, 1, -3.4], 0.4, PO_C.hullDark); poBeam(s, [0, 3, 0], [0, 8.4, 0], 1.2, PO_C.hullDark); poBeam(s, [0, -8, 1.6], [0, -0.8, 7], 1, PO_C.hullDark); poLit(s, "always", () => { s.box(0, 9, 0, 1, 1, 1, PO_C.warn); s.box(0, 1.6, 13, 0.8, 0.8, 0.8, PO_C.warn); }); });
  poLit(s, "always", () => { for (const q of [0.4, 0.7]) s.box(mx - m * 2.3, y1 + (H - y1) * q, mz + 2.3, 0.8, 0.8, 0.8, PO_C.warn); });
  // The hanging office, on its two cables.
  for (const k of [-1, 1]) poBeam(s, [x + k * 2.6, yo + oh - 1.6, z - m * k * 2.6], [x + k * 0.9, arm - 0.8, z - m * k * 0.9], 0.55, PO_C.hullDark);
  poTurn(s, x, z, yo, [[1.6, 0], [r * 0.8, 1.8, poDark(L.c, 0.55), PO.HULL], [r, 3.6, L.c, PO.HULL], [r, 7.6, L.c, poTile(PO.CURTAIN, POO_HULL)], [r * 0.9, 11, L.c, poTile(PO.PORT, POO_HULL)], [r * 0.5, 13.2, L.c, PO.RIBS], [2, oh, PO_C.hullDark, PO.BLANK], [0, oh]], 12); poNeonRing(s, x, yo + 3.2, z, r, 0.8, L.neon);
  poLit(s, "lamp", () => poLid(s, poGon(8, 1.5, x, z), yo - 0.05, PO_C.lamp, true)); poFine(s, () => { poBeam(s, [x, yo - 3.4, z], [x, yo, z], 0.24, PO_C.iron); s.box(x, yo - 4.2, z, 1.8, 1.8, 1.8, PO_C.kraft); });
});

// ---- the Grand Sorting Hall ----
// The hall of 2604, on a block of its own. The company adds a drum, a collar and a taller vent each time the city outgrows the last. Freight goes up a shaft that is open to the
// front, from over the dock to the crown. Its dock yard (x -1 to 21, z over 7) is left open up to 14 m, and scifi-dock.ts draws the dock in it.
// The mouth of a city's tube in a wall, its middle at (x, 9.4). 50 triangles.
const pooMouth = (s: Batch, x: number, neon: number) => { poHoop(s, x, 9.4, 1.72, 0.62, 0.7, PO_C.hullDark, 10); poLit(s, "own", () => poHoop(s, x, 9.4, 1.58, 0.2, 0.86, neon, 10)); poLit(s, "dim", () => poDisc(s, x, 9.4, 1.74, PO_C.lamp, -1, 0.06, 10)); };
const pooHall = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const A = L.w / 2, y1 = 14, dark = PO_C.hullDark, mid = PO_C.hullMid, teal = L.c, blue = PO_C.apricot, neon = L.neon, cut = 5, H = L.h, k = H / 111.6;
  const main: PoRing = [[-A, 6.6], [A, 6.6], [A, cut - A], [A - cut, -A], [cut - A, -A], [-A, cut - A]], wing = poRect(A - 1.4, A - 6.6, 0, -(A + 1.4) / 2, (A + 6.6) / 2);
  // The old ground floor, and the wing that holds the public door. (Nothing is hung on the wall behind the dock.)
  poWalls(s, main, main, 0, y1, mid, PO.RIBS, PO_BAY, PO_FLOOR, [0]); poWalls(s, main, main, 0, y1, mid, poTile(PO.DASH, POO_HULL), PO_BAY, PO_FLOOR, [1, 2, 3, 4, 5]); poWalls(s, wing, wing, 0, 12, mid, poTile(PO.DASH, POO_HULL), PO_BAY, PO_FLOOR, [0, 1, 3]); poLid(s, wing, 12, poDark(dark, 0.8), false, PO.PAVE); poLid(s, main, y1, poDark(dark, 0.8), false, PO.PAVE); poFine(s, () => { poNeonEdge(s, wing, 11, 0.8, neon, [0, 1, 3]); poNeonEdge(s, main, 13, 0.5, neon, [1, 2, 3, 4, 5]); poOn(s, wing, 1, 0, 0, () => poPanel(s, 0, 0.4, 5.6, 10.4, dark, poTile(PO.CONDUIT, L.neonT), 0.1, 2, 3)); });
  // The public door: a bay that forty people can walk through abreast.
  poAt(s, -(A + 1.4) / 2, 0, A, 0, () => { poPanel(s, 0, 0.4, 9.6, 8.6, teal, poTile(PO.CURTAIN, POO_HULL), 0.1, 4, 3); poPanel(s, 0, 0.4, 9, 2.8, dark, poTile(PO.SHOP, L.neonT), 0.2, 4, 2); poFine(s, () => poFrame(s, 0, 0.4, 9.6, 8.6, 1, 1.1, dark, false)); poNeonFrame(s, 0, 0.4, 9.6, 8.6, 0.4, neon, 1.16); poFine(s, () => { s.box(0, 0.2, 1, 12, 0.4, 2, PO_C.steel); poIcon(s, "crate", 0, 4.4, 3.8, dark, L.neonT, 0.5); }); });
  // An entrance and shops at the back, doors on landings a storey up at the sides, and the mouths that take in the city's tubes.
  poOn(s, main, 3, 0, 0, () => { poFine(s, () => { poEntrance(s, 0, 0, mid, L.trim, teal, 0, neon); for (const x of [-9, 9]) pooMouth(s, x, neon); }); for (const k of [-1, 1]) poPanel(s, k * 7.2, 0.6, 8, 2.6, mid, poTile(PO.SHOP, L.neonT), 0.06, 4, 2); });
  poAt(s, -A, 0, 0, -Math.PI / 2, () => { poFine(s, () => { poEntrance(s, 8, 7.2, mid, L.trim, teal, 2.6, neon); pooMouth(s, -7, neon); }); poPanel(s, 2.2, 0.6, 24, 2.6, mid, poTile(PO.SHOP, L.neonT), 0.06, 12, 2); });
  poAt(s, A, 0, -5, Math.PI / 2, () => { poFine(s, () => { poEntrance(s, 6.5, 7.2, mid, L.trim, teal, 2.6, neon); pooMouth(s, -4, neon); }); poPanel(s, -2.4, 0.6, 16, 2.6, mid, poTile(PO.SHOP, L.neonT), 0.06, 8, 2); });
  // The three drums, each narrower than the last and off to one side of it, with a collar where one meets the next.
  const Y = (y: number) => y * k - y1, D1 = [-1.2, -1.2], D2 = [1.6, 0.4], D3 = [4.4, 3.4], win = poTile(PO.RIBBON, POO_HULL);
  poLid(s, poGon(12, 15, D1[0], D1[1]), y1 + 0.06, poDark(dark, 0.7), true);
  poTurn(s, D1[0], D1[1], y1, [[15, 0.06], [17.7, 3, dark, PO.BLANK], [16.6, 10.4, teal, poTile(PO.HATCH, L.neonT)], [17.4, Y(41), teal, win], [12.6, Y(46), dark, PO.RIBS]], 12, 5.2, 5); poNeonRing(s, D1[0], y1 + 3.2, D1[1], 17.5, 1, neon, 12);
  poTurn(s, D2[0], D2[1], y1, [[12, Y(45)], [14.2, Y(49), dark, PO.HULL], [13.2, Y(69), blue, win], [8.4, Y(74), dark, PO.RIBS]], 12); poNeonRing(s, D2[0], 49.2 * k, D2[1], 14, 0.8, neon);
  poTurn(s, D3[0], D3[1], y1, [[8, Y(73)], [10.4, Y(77), dark, PO.HULL], [8.6, Y(83), teal, PO.HULL], [10.2, Y(92), teal, poTile(PO.CURTAIN, POO_HULL)], [0, Y(97), dark, PO.RIBS]], 10); poFine(s, () => poNeonRing(s, D3[0], 77.2 * k, D3[1], 10.2, 0.7, neon, 10));
  // The shaft: two thin walls that stand out of all three drums, with light between them, and freight on its way up.
  const sx = 8.5, w = 4.1, zb = 15.4, zf = 18.6, top = 99 * k, h = top - y1;
  poLit(s, "own", () => { poPanel(s, sx, y1, w * 2, h, PO_C.core, -1, zb); poLid(s, poRect(w * 2, 9, 0, sx, 14.2), y1 - 0.12, PO_C.core, true); });
  for (const i of [-1, 1]) { s.boxFaces(0b010011, sx + i * (w + 0.4), (y1 + top) / 2, 11.6, 0.8, h, 14, mid); poLit(s, "own", () => s.boxFaces(0b010011, sx + i * (w + 0.4), (y1 + top) / 2, zf + 0.1, 0.7, h, 0.5, neon)); }
  poFine(s, () => { for (let y = y1 + 10; y < top - 3; y += 10) poPanel(s, sx, y, w * 2, 0.6, dark, -1, zb + 0.3); });
  for (const [i, c] of [PO_C.kraft, dark, PO_C.kraft].entries()) plSlide(s, [0, h / 3 - 5, 0], 18, () => { const y = y1 + 2 + i * h / 3; s.box(sx + (i % 2 ? -1 : 1) * 0.7, y + 2.2, zb + 1.8, 5.4, 5, 2.4, c); }, i * 0.13);
  // The shaft's head, where the crane is, with the great dish on it.
  const K = poRect(12.4, 9, 0, sx, 14.2), E = poRect(9.8, 7, 0, sx, 14.2); poWalls(s, E, K, top - 2, top, dark, PO.BLANK); poWalls(s, K, K, top, top + 5, teal, win, PO_BAY, 5); poLid(s, K, top + 5, dark); poFine(s, () => { poLid(s, E, top - 2, poDark(dark, 0.7), true); poNeonEdge(s, K, top + 0.1, 0.9, neon); }); poDish(s, sx, top + 5, 12, 5, 0.5, 0.75, PO_C.steel, 3.6);
  // The vents: the newest is the tallest. They stand on the drums' shoulders, on the side away from the shaft.
  for (const [x, z, y, t, r] of [[-7.8, -6, 44, 111, 3.8], [-12.4, 3, 42, 88, 3.2], [-6.4, 5.4, 71, 100, 2.6]]) {
    const y0 = y * k - 1, q = t * k - y0; poTurn(s, x, z, y0, [[r * 1.3, 0], [r * 0.72, q * 0.76, mid, PO.RIBS], [r * 1.25, q, PO_C.accentA, PO.RIBS]], 8); poNeonRing(s, x, y0 + q - 0.8, z, r * 1.2, 0.8, neon, 8); poLit(s, "own", () => poLid(s, poGon(8, r * 1.2, x, z), y0 + q - 0.1, poDark(neon, 0.6)));
  }
  poFine(s, () => { poDish(s, -9.6, 42 * k, 9.4, 3.4, -0.5, 0.6, PO_C.steel, 3.4); poAntennas(s, D3[0], 96 * k, 1.6, 13 * k, PO_C.steel); });
});

export const SCIFIOFFICE_TYPES: Record<string, BuildingType> = {
  poSortingHall: { draw: pooHall, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [31, 31], mats: ["tile"], corner: "may" },
  pooSilos: { draw: pooSilos, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [14, 24], mats: ["tile"], corner: "may" },
  pooPadlock: { draw: pooPadlock, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [11, 16], mats: ["tile"], corner: "may" },
  pooQuill: { draw: pooQuill, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [15, 24], mats: ["tile"], corner: "may" },
  pooWrong: { draw: pooWrong, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [16, 28], mats: ["tile"], corner: "may" },
  pooReel: { draw: pooReel, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [9, 11], mats: ["tile"], corner: "may" },
  pooRack: { draw: pooRack, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [13, 24], mats: ["tile"], corner: "may" },
  pooEnvelopes: { draw: pooEnvelopes, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [9, 15], mats: ["tile"], corner: "may" },
  pooTriplicate: { draw: pooTriplicate, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [11, 17], mats: ["tile"], corner: "may" },
  pooHandstamp: { draw: pooHandstamp, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 16], mats: ["tile"], corner: "may" },
  pooHelter: { draw: pooHelter, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 18], mats: ["tile"], corner: "may" },
  // (The accounts department has moved into the Unclaimed Pods. The row stays until the town is laid out again.)
  pooSpike: { draw: phSmall, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 18], mats: ["tile"], corner: "may" },
  pooPillar: { draw: pooPillar, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 15], mats: ["tile"], corner: "may" },
  pooMailbag: { draw: pooMailbag, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [11, 17], mats: ["tile"], corner: "may" },
};

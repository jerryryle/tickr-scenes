// The surreal town's planting and street furniture: the trees that are each one enormous leaf, the black lamps, the benches, the
// oxblood letter boxes and the smaller iron things. Each piece fits a builder hook (themebuild.ts ThemeBuild), and SURREAL_PIECES
// holds them all under the hooks' names, for the theme's builder set to spread into its own. Everything here is sober, because it is
// ordinary. Each piece draws the few triangles that show from afar first, and the rest is marked fine (geom.ts Batch.fineFrom).
// What is strange about a lamp or a door comes and goes with the vignettes (surreal-life.ts).
import { PK } from "../cityprobes.ts";
import { BARE } from "../climate.ts";
import { DC, pavementObstacle } from "../decor.ts";
import type { FurniturePiece } from "../decor.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import type { ThemeBuild } from "../themebuild.ts";

export const SURREAL_PAINT = { kerb: 0xc0baa9, soil: 0x4b443a, leaf: 0x5d6a50, leafDark: 0x4f5d48, rim: 0x78836a, bark: 0x38352d, iron: 0x2b3034, glass: 0xd8d2bc, wood: 0x8a7055, woodDark: 0x7c5f3e, post: 0x5e2a27, chalk: 0xe0d9c8, door: 0x26362f, panel: 0x34483f, brass: 0xb59a68 };
const SUS = SURREAL_PAINT;
export const SURREAL_LAMP = 4.7;   // m: the middle of a lamp's lantern over the pavement

// ---- the leaf tree --------------------------------------------------------------------------------
const susLeafW = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2);   // the leaf's half width, of its widest, up its height (0 to 1)
type SusV = [number, number, number];
// A leaf h tall on its own stalk, its face turned `turn` from the x axis. It bends back a little on both sides of its middle vein.
// `inks` are its lit half, its shaded half and its edge.
function susLeaf(b: Batch, x: number, y: number, z: number, h: number, turn: number, inks: number[]) {
  const N = [-Math.cos(turn), -Math.sin(turn)], A = [-N[1], N[0]], T = 0.34 * h / 7, y0 = h * 0.29, H = h - y0, half = H * 0.33, w = 0.03 * h, n = 9;
  const at = (u: number, up: number, d: number): SusV => { const e = d - 0.2 * Math.abs(u); return [x + A[0] * u + N[0] * e, y + up, z + A[1] * u + N[1] * e]; };
  const four = (p: SusV, q: SusV, r: SusV, t: SusV, ink: number, f: SusV) => { b.tri(...p, ...q, ...r, ink, f); b.tri(...p, ...r, ...t, ink, f); };
  const front: SusV = [N[0], 0, N[1]], back: SusV = [-N[0], 0, -N[1]], faces: [number, SusV][] = [[T / 2, front], [-T / 2, back]];
  // (Half a face is flat, and from its foot all of its outline is in sight, so a fan from there draws it.)
  const edge = (i: number, k: number, d: number) => at(k * susLeafW(i / n) * half, y0 + i / n * H, d);
  for (const k of [-1, 1]) for (const [d, f] of faces) for (let i = 1; i < n; i++) b.tri(...at(0, y0, d), ...edge(i, k, d), ...edge(i + 1, k, d), inks[k === 1 ? 0 : 1], f);
  for (const [d, f] of faces) b.tri(...at(-w * 0.8, y0, d * 1.1), ...at(w * 0.8, y0, d * 1.1), ...at(0, y0 + H * 0.94, d + Math.sign(d) * 0.04), SUS.bark, f);   // (its middle vein from afar)
  b.lathe("susTrunkFar", [[0.6, 0], [0.42, 1]], x, y, z, 0.36 * h / 7, y0 + 0.25, SUS.bark, 4);   // (inside the trunk)
  const fine = b.mark();
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) four(edge(i, k, T / 2), edge(i, k, -T / 2), edge(i + 1, k, -T / 2), edge(i + 1, k, T / 2), inks[2], [A[0] * k, i / n < 0.4 ? -0.6 : 0.6, A[1] * k]);
  // Its veins, on both faces: a middle one that the trunk runs up into, and four pairs that leave it as branches do.
  for (const [d0, f] of faces) for (const k of [-1, 1]) {
    const d = d0 + Math.sign(d0) * 0.05;
    four(at(0, y0, d + Math.sign(d) * 0.05), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), SUS.bark, f);
    for (let i = 0; i < 4; i++) { const a = 0.1 + i * 0.18, c = a + 0.19 - i * 0.012, u = susLeafW(c) * half * 0.9, v = w * (1 - i * 0.12); four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), SUS.bark, f); }
  }
  b.lathe("susTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, y, z, 0.36 * h / 7, y0 + 0.25, SUS.bark, 8);
  b.fineFrom(fine);
}
// The leaf's colours, by the colour that the season gives a tree: green, russet in the autumn, and brown and dry in the winter.
function susLeafInks(color: number): number[] {
  if (BARE.includes(color)) return [0x6a5644, 0x5c4a3b, 0x84705a];
  return (color >> 16) > ((color >> 8) & 255) ? [0x7d5238, 0x6d4631, 0x97704f] : [SUS.leaf, SUS.leafDark, SUS.rim];
}
// (Its broad face is turned halfway between the two ways that streets run, so that it is a leaf from either.)
export function surrealTree(s: Batch, x: number, y: number, z: number, h: number, _r: number, _kind: string, color: number) {
  pavementObstacle(x, z, 0.45, PK.tree);
  susLeaf(s, x, y, z, Math.min(8.5, Math.max(6, h * 1.15)), Math.PI / 4 + 0.22 * Math.sin(x * 1.7 + z), susLeafInks(color));
}
function surrealPit(g: Batch, x: number, z: number) { const fine = g.mark(); g.boxTop(x, CURB_H + 0.0125, z, 1.5, 0.025, 1.5, SUS.kerb); g.boxTop(x, CURB_H + 0.0225, z, 1.2, 0.045, 1.2, SUS.soil); g.fineFrom(fine); }

// ---- the lamp -------------------------------------------------------------------------------------
// A black lamp at (x, z) on ground y, a lit lantern on a turned post with a ladder bar across the street, which is along x or along z.
function susLamp(b: Batch, x: number, y: number, z: number, alongX: boolean) {
  const I = SUS, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = SURREAL_LAMP - 0.42;
  // (Its glass, tagged to light after dark.)
  b.aux.set(0, 0, -2); b.lathe("susGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 * Math.SQRT2 * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.set(0, 0, -1);
  b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4); b.lathe("susLampFar", [[1, 0], [1, 1]], x, y, z, 0.068, SURREAL_LAMP - 0.45, I.iron, 3);   // (a plain post inside the turned one)
  const fine = b.mark();
  b.lathe("susLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.5, 1]], x, y, z, 0.24, SURREAL_LAMP - 0.45, I.iron, 7);
  b.box(x, y + SURREAL_LAMP - 0.85, z, alongX ? 1 : 0.07, 0.07, alongX ? 0.07 : 1, I.iron);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 3);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron); b.ico(x, y + g0 + h + 0.44, z, 0.1, I.iron);
  b.fineFrom(fine);
  DC.lampSites.push(x, y + SURREAL_LAMP, z);
}
const surrealLamp = (s: Batch, px: number, pz: number, hx: number, hz: number) => susLamp(s, px, CURB_H, pz, Math.abs(hx - px) > Math.abs(hz - pz));

// ---- the furniture ----------------------------------------------------------------------------------
// A bench 2 m long whose middle is at (x, z), its back towards (ix, iz).
function susBench(b: Batch, x: number, y: number, z: number, ix: number, iz: number) {
  const yaw = Math.atan2(ix, iz), at = (a: number, d: number): [number, number] => [x + iz * a + ix * d, z - ix * a + iz * d], put = (a: number, h: number, d: number, w: number, t: number, e: number, ink: number) => { const [px, pz] = at(a, d); b.box(px, y + h, pz, w, t, e, ink, yaw); };
  put(0, 0.47, 0.08, 2, 0.07, 0.2, SUS.woodDark); put(0, 0.86, 0.2, 2, 0.14, 0.06, SUS.woodDark);
  const fine = b.mark();
  for (const a of [-0.8, 0.8]) { put(a, 0.22, 0, 0.08, 0.44, 0.5, SUS.iron); put(a, 0.66, 0.24, 0.08, 0.5, 0.08, SUS.iron); }
  put(0, 0.47, -0.16, 2, 0.07, 0.2, SUS.woodDark); put(0, 0.66, 0.2, 2, 0.14, 0.06, SUS.woodDark);
  b.fineFrom(fine);
}
const susNone: FurniturePiece = () => {};
// (Each stands 0.7 m in from the kerb's face, as the modern piece that it replaces does.)
const surrealFurniture: Record<number, FurniturePiece> = {
  [PK.bench]: (s, x, z, ix, iz, y) => susBench(s, x + ix * 0.8, y, z + iz * 0.8, ix, iz),
  [PK.mailbox]: (s, x, z, ix, iz, y) => {
    const px = x + ix * 0.7, pz = z + iz * 0.7, yaw = Math.atan2(ix, iz);
    s.tubeSeg(px, y + 0.85, pz, 0.3, 1.3, SUS.post, 10); const fine = s.mark(); s.cyl(px, y + 0.1, pz, 0.34, 0.2, SUS.iron, 10); s.cyl(px, y + 1.54, pz, 0.37, 0.09, SUS.post, 10); s.lathe("susDome", [[1, 0], [0.7, 0.6], [0, 1]], px, y + 1.58, pz, 0.34, 0.14, SUS.post, 10);
    for (const [h, t, w, ink] of [[1.3, 0.07, 0.32, SUS.iron], [0.95, 0.24, 0.24, SUS.chalk]]) s.box(px + ix * 0.27, y + h, pz + iz * 0.27, w, t, 0.1, ink, yaw);   // (its slot and its plate are toward those who walk by)
    s.fineFrom(fine);
  },
  [PK.trash]: (s, x, z, ix, iz, y) => { const px = x + ix * 0.7, pz = z + iz * 0.7; s.lathe("susBinFar", [[0.76, 0.02], [0.92, 0.86]], px, y, pz, 0.27, 0.92, SUS.iron, 4); const fine = s.mark(); s.lathe("susBin", [[0.8, 0], [1, 0.9], [1.08, 0.92], [1.08, 1], [0.8, 1], [0.7, 0.9], [0, 0.9]], px, y, pz, 0.27, 0.92, SUS.iron, 8); s.fineFrom(fine); },
  [PK.hydrant]: (s, x, z, ix, iz, y) => { const px = x + ix * 0.7, pz = z + iz * 0.7, fine = s.mark(); s.lathe("susBollard", [[1, 0], [1, 0.08], [0.62, 0.14], [0.5, 0.78], [0.8, 0.82], [0.72, 0.93], [0, 1]], px, y, pz, 0.17, 0.95, SUS.iron, 8); s.fineFrom(fine); },
  [PK.shelter]: (s, x, z, ix, iz, y) => {
    // A flat roof on four thin posts, with a bench under it and its back open.
    const yaw = Math.atan2(ix, iz), at = (a: number, d: number): [number, number] => [x + iz * a + ix * d, z - ix * a + iz * d], [cx, cz] = at(0, 1.05);
    s.box(cx, y + 2.55, cz, 3.8, 0.14, 1.6, SUS.chalk, yaw); const fine = s.mark(); s.box(cx, y + 2.45, cz, 3.6, 0.08, 1.4, SUS.iron, yaw);
    for (const a of [-1.7, 1.7]) for (const d of [0.4, 1.7]) { const [px, pz] = at(a, d); s.tubeSeg(px, y + 1.22, pz, 0.05, 2.44, SUS.iron, 6); }
    s.fineFrom(fine);
    const [bx, bz] = at(0, 1.4); susBench(s, bx, y, bz, ix, iz);
  },
  [PK.rack]: (s, x, z, ix, iz, y) => { const yaw = Math.atan2(ix, iz), fine = s.mark(); for (const k of [-0.6, 0, 0.6]) { const px = x + ix * 0.7 + iz * k, pz = z + iz * 0.7 - ix * k; for (const d of [-0.27, 0.27]) s.box(px + ix * d, y + 0.4, pz + iz * d, 0.06, 0.8, 0.06, SUS.iron, yaw); s.box(px, y + 0.8, pz, 0.06, 0.06, 0.6, SUS.iron, yaw); } s.fineFrom(fine); },
  [PK.news]: susNone, [PK.meter]: susNone,
};

// ---- a square's middle --------------------------------------------------------------------------------
const SUS_TURNED = [[1, 0], [1, 0.05], [0.8, 0.08], [0.86, 0.13], [0.6, 0.19], [0.36, 0.3], [0.3, 0.42], [0.38, 0.52], [0.62, 0.58], [0.4, 0.64], [0.34, 0.72], [0.62, 0.84], [0.5, 0.92], [0.7, 0.95], [0.7, 1]] as const;
// A turned wooden table leg 8 m tall stands on a stone step where another town has its fountain.
function surrealPlazaPiece(s: Batch, cx: number, y: number, cz: number, R: number) { s.cyl(cx, y + 0.12, cz, R, 0.24, SUS.kerb, 20); s.cyl(cx, y + 0.33, cz, R * 0.8, 0.18, SUS.chalk, 20); s.lathe("susTurned", SUS_TURNED, cx, y + 0.42, cz, Math.min(R * 0.6, 1.4), 8, SUS.wood, 14); }

// The hooks. A lamp's light is over its own post, and `lampReach` is a centimetre only so that the lamp knows which way the road is.
export const SURREAL_PIECES: Pick<ThemeBuild, "tree" | "pit" | "lamp" | "lampReach" | "furniture" | "plazaPiece" | "plazaBench" | "plazaLamp" | "medianShrub" | "medianLamp" | "parapetLamp" | "quayBench"> = {
  tree: surrealTree, pit: surrealPit, lamp: surrealLamp, lampReach: 0.01, furniture: surrealFurniture, plazaPiece: surrealPlazaPiece,
  plazaBench(s, bx, bz, ux, uz, y) { susBench(s, bx, y, bz, ux, uz); },
  plazaLamp(s, x, z, _cx, _cz, _r, y) { susLamp(s, x, y, z, true); },
  medianShrub(s, x, z, _k, p) { susLeaf(s, x, CURB_H, z, 1.5, Math.PI / 4 + 0.3 * Math.sin(p), [SUS.leaf, SUS.leafDark, SUS.rim]); },
  medianLamp(s, px, pz, axis) { susLamp(s, px, CURB_H, pz, axis === 1); },
  parapetLamp(s, x, z, hx, hz) { susLamp(s, x, CURB_H + 1.07, z, Math.abs(hx - x) > Math.abs(hz - z)); },
  // (Its back is to the street, and `out` is the way to the water.)
  quayBench(s, axis, p, ac, out) { if (axis === 0) susBench(s, p, CURB_H, ac, 0, -out); else susBench(s, ac, CURB_H, p, -out, 0); },
};

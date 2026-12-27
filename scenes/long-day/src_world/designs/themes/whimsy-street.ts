// This file draws the whimsy city's street pieces (styles.ts, `whimsy`), each in the place of a
// modern piece that another city draws: its lollipop signals and their name boards (signals.ts), its
// street furniture (decor.ts), the twin crook lamps on its avenue medians (city.ts), the Very Long
// Scarf strung over a street in place of bunting, and the patchwork balloon over the town
// (ambient.ts). Each piece is sweets, curls and stripes in the palette of
// whimsy-buildings-town.ts, and keeps about the triangle count of the piece it replaces, since a
// chunk holds dozens of them. Its paving is drawn by a patch on the ground's shader ("the candy
// paving", below).
// The file imports only geometry and three's types, so city.ts and the others can import it at load.
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { WH_BULB, WH_GLOW, WH_LENS, whCurve, whTube } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { pickBy, whLocal } from "../../../src/city-whimsy/whimsy-street.ts";
import type { FurniturePiece } from "../../../src/decor.ts";
import { Batch } from "../../../src/geom.ts";
import { hash2 } from "../../../src/rng.ts";

// ---- junctions ----------------------------------------------------------------------------------
// The signal's tag for its lamps (signals.ts): `lamp` is the state each shows in (0 red, 1 yellow, 2 green),
// and with `hide` the geometry is drawn only while that state shows.
export type WhimsySignalTag = (lamp: 0 | 1 | 2, hide?: boolean) => void;
const SS_LAMPS = [0xff2a1a, 0xffb000, 0x22ff66];
// (Each lamp has a glow, a paler disc round it that is drawn only while the lamp is lit. The glows overlap, so each
// stands a little further out than the one above it, off the plane the coplanar test checks.)
const SS_GLOWS = [0xff8a70, 0xffd870, 0x9affb8];
// whimsySignal draws the whimsy's lollipop signal at (px, pz) for the traffic coming up heading
// (fx, fz), the road towards (ax, az). A candy-striped pole leans out towards the road and carries a
// plum lollipop disc that faces the traffic. The disc's ink face holds three gumball lamps, red over
// yellow over green and tagged as any signal's, and the lit one has a glow round it. A gold ball
// and a curl of pink ribbon sit on top of the disc. Under the disc, a
// butter board pointing towards the road carries the cross street's name: `letter` places its
// lettering (signals.ts, through the plates), and is null where there is none. `room` is how far the
// kerb's face is from the pole, which the board keeps short of. Pole and board go in `solid`, the
// lamps in `lamps`. The head's measures are written at scale one and drawn SS_HEAD times that, so
// that the lamps read at the board's resolution from the truck's camera.
const SS_HEAD = 1.8;
export function whimsySignal(solid: Batch, lamps: Batch, px: number, pz: number, fx: number, fz: number, ax: number, az: number, room: number, tag: WhimsySignalTag,
  letter: ((x: number, y: number, z: number, w: number, h: number, rotY: number) => void) | null) {
  // (Local frame: +z towards the road, +x along it; the traffic heads along local +x times f, and
  // the disc faces it, along -x times f.)
  const rot = Math.atan2(ax, az), f = Math.sign(fx * Math.cos(rot) - fz * Math.sin(rot)) || 1;
  // (The pole leans less as the head grows, so the disc's road-side edge stays 0.6 + 0.47 = 1.07 m
  // out from the pole. The lean reaches zero at SS_HEAD = 1 + 0.6 / 0.47, about 2.3.)
  const H = 4.6, k = SS_HEAD, lean = 0.6 + 0.47 * (1 - k), dy = H + 0.35 * k, at = (y: number): WhP3 => [0, y, lean * (y / H) ** 2];
  whLocalBoth(solid, lamps, px, pz, rot, () => {
    whTube(solid, whCurve(5, (t) => at(t * H)), () => 0.11, (i) => (i % 2 ? WH.cream : WH.pink), 5, px + pz);
    // The disc is a plum lollipop with an ink face and a gold ball on top. (From far off the signal is its
    // pole, its disc and the glow of the lamp that is lit: Batch.fineFrom.)
    solid.cyl(0, dy, lean, 0.47 * k, 0.12 * k, WH.plum, 12, 0, Math.PI / 2);
    const m0 = solid.mark();
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 1) / 10) * Math.PI * 2, x = -f * 0.065 * k, R = 0.38 * k;
      solid.tri(x, dy, lean, x, dy + Math.sin(a0) * R, lean + Math.cos(a0) * R, x, dy + Math.sin(a1) * R, lean + Math.cos(a1) * R, WH.ink, [-f, 0, 0]);
    }
    solid.ico(0, dy + 0.55 * k, lean, 0.11 * k, WH.mustard);
    // (The ribbon: from the ball, a loop over and back down the disc's far side.)
    whTube(solid, whCurve(4, (t): WhP3 => [f * 0.1 * k, dy + (0.62 + Math.sin(t * Math.PI) * 0.3) * k, lean + Math.sin(t * Math.PI * 1.6) * 0.32 * k]), () => 0.035 * k, () => WH.pink, 4, px);
    solid.fineFrom(m0);
    for (const j of [0, 1, 2] as const) {
      const y = dy + (0.25 - j * 0.25) * k, x = -f * (0.075 + 0.003 * j) * k, G = 0.19 * k;
      const m1 = lamps.mark(); tag(j); lamps.ico(-f * 0.13 * k, y, lean, 0.11 * k, SS_LAMPS[j]); lamps.fineFrom(m1);
      tag(j, true);
      for (let i = 0; i < 10; i++) {
        const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 1) / 10) * Math.PI * 2;
        lamps.tri(x, y, lean, x, y + Math.sin(a0) * G, lean + Math.cos(a0) * G, x, y + Math.sin(a1) * G, lean + Math.cos(a1) * G, SS_GLOWS[j], [-f, 0, 0], true);
      }
    }
    lamps.aux.set(0, 0, -1);
    // The name board, on the pole's traffic side, pointing to the road.
    if (letter) {
      const y = 3.45, len = Math.min(1.9, room + 0.45 - 0.35), zc = at(y)[2] + len / 2 - 0.55, d = -f * 0.13;
      if (len < 1.2) return;
      const m2 = solid.mark();
      solid.box(d, y, zc, 0.05, 0.36, len, WH.butter);
      solid.box(d + f * 0.01, y, zc, 0.04, 0.44, len + 0.08, WH.plum);
      solid.boxR(d + f * 0.01, y, zc + len / 2 + 0.04, 0.04, 0.31, 0.31, WH.plum, Math.PI / 4, 0, 0);
      solid.boxR(d, y, zc + len / 2 + 0.01, 0.05, 0.25, 0.25, WH.butter, Math.PI / 4, 0, 0);
      solid.fineFrom(m2);
      const [wx, wz] = frameXZ(d - f * 0.03, zc, px, pz, rot);
      letter(wx, y, wz, len - 0.12, 0.24, rot - f * Math.PI / 2);
    }
  });
}
// (A point in whLocal's frame, moved as it moves what it draws.)
function frameXZ(x: number, z: number, ox: number, oz: number, rot: number): [number, number] {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [ox + c * x + s * z, oz - s * x + c * z];
}
// (whLocal over two batches at once.)
function whLocalBoth(a: Batch, b: Batch, x: number, z: number, rot: number, fn: () => void) {
  const na = a.mark(), nb = b.mark();
  fn();
  a.transformFrom(na, { ox: x, oz: z, rot }); b.transformFrom(nb, { ox: x, oz: z, rot });
}

// ---- streetlights -------------------------------------------------------------------------------
// The glass of a whimsy lamp glows after dark in its own colour (WH_GLOW): butter mostly, now and
// then pink or aqua, by where it hangs.
export const whLampGlass = (x: number, z: number) => { const h = hash2(Math.round(x * 10), Math.round(z * 10), 0, 0x1a3); return h < 0.6 ? WH.lamp : h < 0.8 ? WH.pink : WH.aqua; };
// whimsyCrook draws a crook's curl, its shade and its lamp from the top of a pole at (px, top, pz)
// over towards (hx, hz), as whimsyLamp's (whimsy-buildings-town.ts) curls. It returns where its
// light hangs.
export function whimsyCrook(s: Batch, px: number, pz: number, hx: number, hz: number, top: number): WhP3 {
  const dx = hx - px, dz = hz - pz, k = 1 - Math.cos(Math.PI * 0.95);
  const pts = whCurve(4, (t): WhP3 => { const a = t * Math.PI * 0.95, f = (1 - Math.cos(a)) / k; return [px + dx * f, top + Math.sin(a) * 0.9, pz + dz * f]; });
  const m0 = s.mark();
  whTube(s, pts, () => 0.075, () => WH.ink, 5, px * 1.3 + pz + hx);
  const [ex, ey, ez] = pts[pts.length - 1];
  s.cyl(ex, ey - 0.25, ez, 0.03, 0.5, WH.ink, 4);
  s.cone(ex, ey - 0.55, ez, 0.42, 0.36, WH.ink, 7, 0, hx + hz);
  s.fineFrom(m0);
  s.aux.set(0, 0, WH_GLOW); s.ico(ex, ey - 0.86, ez, 0.26, whLampGlass(ex, ez), 1.15, hx * 0.7 + hz); s.aux.set(0, 0, -1);
  return [ex, ey - 0.9, ez];
}
// whimsyTwinLamp draws an avenue median's streetlight at (px, pz) on ground y0: one pole, a gold
// knob on top and two crooks back to back, one curling over each carriageway, to (px ± ux, pz ± uz).
// It returns where its two lights hang.
export function whimsyTwinLamp(s: Batch, px: number, pz: number, ux: number, uz: number, y0: number): WhP3[] {
  const top = y0 + 5.8;
  whTube(s, [[px, y0, pz], [px, y0 + 0.5, pz], [px, top, pz]], (i) => (i < 1 ? 0.13 : 0.09), (i) => (i < 1 ? WH.plum : WH.ink), 6, px + pz);
  s.ico(px, top + 0.06, pz, 0.14, WH.mustard);
  return [whimsyCrook(s, px, pz, px + ux, pz + uz, top), whimsyCrook(s, px, pz, px - ux, pz - uz, top)];
}

// ---- street furniture ---------------------------------------------------------------------------
// Each piece is drawn by decor.ts streetFurniture in the pavement's frame, as the Victorian city's
// are (decor.ts FurniturePiece): at (x, z) on the kerb's face, `inward` (ix, iz) from the road
// towards the buildings, on ground y0. Each keeps to the footprint of the modern piece it stands in
// for, which decor.ts records for the walkers, and stands as far in from the kerb (d) as that one.
// None is drawn from far off, where it is under a pixel or two (Batch.fineFrom).
// (In the piece's frame: +z inward, +x along the kerb. `h` hashes where it stands, for its colours.)
const whPiece = (d: number, draw: (s: Batch, y0: number, h: number) => void): FurniturePiece => (s, x, z, ix, iz, y0) => {
  const m0 = s.mark();
  whLocal(s, x + ix * d, z + iz * d, Math.atan2(ix, iz), () => draw(s, y0, hash2(Math.round(x * 10), Math.round(z * 10), 0, 0x5b7)));
  s.fineFrom(m0);
};
// A squirter (for a hydrant): a round-bellied pump with a cream band, its curly gold spout over the
// kerb and a tap wheel on top.
export const whimsySquirter = whPiece(0.7, (s, y0, h) => {
  s.lathe("bulb", WH_BULB, 0, y0, 0, 0.21, 0.66, pickBy(h, [WH.red, WH.coral, WH.violet]), 6);
  s.tubeSeg(0, y0 + 0.3, 0, 0.215, 0.07, WH.cream, 6, 0, 0, 0.3);
  s.cyl(0, y0 + 0.69, 0, 0.13, 0.04, WH.mustard, 6, 0, 0, 0.3);
  whTube(s, [[0, y0 + 0.4, -0.12], [0, y0 + 0.46, -0.36], [0, y0 + 0.3, -0.42]], () => 0.045, () => WH.mustard, 4, 0);
});
// A striped barrel (for a trash can): teal, sky or mint with a white band, its gold lid sprung open
// on a coil at the back.
export const whimsyBarrel = whPiece(0.7, (s, y0, h) => {
  s.cyl(0, y0 + 0.42, 0, 0.27, 0.84, pickBy(h, [WH.teal, WH.mint, WH.sky]), 6);
  s.tubeSeg(0, y0 + 0.5, 0, 0.285, 0.12, WH.white, 6, 0, 0, 0.3);
  s.boxR(0, y0 + 0.94, 0.24, 0.04, 0.2, 0.04, WH.ink, 0.3, 0, 0);
  s.cyl(0, y0 + 1.16, 0.14, 0.3, 0.04, WH.mustard, 6, -1.0);
});
// A curl-backed bench (for a bench): a pink seat and back between two ink curls, each a leg at the
// front that sweeps up under the seat and curls over at the top of the back.
export const whimsyBench = whPiece(0.7, (s, y0) => {
  s.box(0, y0 + 0.46, 0.12, 1.8, 0.08, 0.42, WH.pink);
  s.boxR(0, y0 + 0.8, 0.36, 1.7, 0.34, 0.06, WH.pink, 0.18, 0, 0);
  for (const x of [-0.86, 0.86]) whTube(s, [[x, y0, -0.06], [x, y0 + 0.44, 0.2], [x, y0 + 0.86, 0.42], [x, y0 + 1.04, 0.3]], () => 0.04, () => WH.ink, 4, x);
});
// A post pot (for a mailbox): a round plum, navy or red pot on a crooked ink stalk, with a gold knob
// on its lid.
export const whimsyPostPot = whPiece(0.7, (s, y0, h) => {
  whTube(s, [[0, y0, 0], [0.05, y0 + 0.45, 0.02], [0, y0 + 0.92, 0]], () => 0.05, () => WH.ink, 4, 0.3);
  s.lathe("bulb", WH_BULB, 0, y0 + 0.86, 0, 0.3, 0.62, pickBy(h, [WH.plum, WH.navy, WH.red]), 6);
  s.cone(0, y0 + 1.52, 0, 0.07, 0.14, WH.mustard, 4);
});
// A paper kiosk (for newspaper boxes): a round kiosk in cream and teal stripes under a pointed red
// roof, with a plum shelf of papers on its road side.
export const whimsyKiosk = whPiece(0.7, (s, y0) => {
  for (let k = 0; k < 2; k++) s.tubeSeg(0, y0 + 0.32 + k * 0.64, 0, 0.36, 0.65, k ? WH.teal : WH.cream, 6, 0, 0, k * 0.3);
  s.cone(0, y0 + 1.5, 0, 0.5, 0.5, WH.red, 6);
  s.box(0, y0 + 0.82, -0.42, 0.56, 0.06, 0.16, WH.plum);
});
// A candy hitching post (for a parking meter): a red and cream striped post a metre high with a gold
// knob on top.
export const whimsyCandyPost = whPiece(0.45, (s, y0) => {
  for (let k = 0; k < 2; k++) s.tubeSeg(0, y0 + 0.25 + k * 0.5, 0, 0.045, 0.51, k ? WH.cream : WH.red, 4, 0, 0, k * 0.4);
  s.cone(0, y0 + 1.06, 0, 0.08, 0.12, WH.mustard, 4);
});
// A toadstool shelter (for a bus shelter): a red toadstool cap spotted cream on a fat cream stalk at
// the back, a pink bench in its shade. The cap keeps over the pavement, short of the kerb.
export const whimsyToadstool = whPiece(1.05, (s, y0) => {
  const z = 0.55, R = 1.3, H = 0.75, y = y0 + 2.25;
  s.tubeSeg(0, y0 + 1.15, z, 0.24, 2.3, WH.cream, 6);
  s.lathe("lens", WH_LENS, 0, y, z, R, H, WH.red, 9);
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; s.cone(Math.cos(a) * R * 0.5, y + H * 0.9, z + Math.sin(a) * R * 0.5, 0.22, 0.08, WH.cream, 4, 0, a); }
  s.box(0, y0 + 0.45, -0.1, 1.6, 0.07, 0.4, WH.pink);
  for (const x of [-0.7, 0.7]) s.box(x, y0 + 0.21, -0.1, 0.07, 0.42, 0.32, WH.ink);
});
// A hoop rack (for a bike rack): three hoops in a row for tethering pogo bubbles and unicycles.
export const whimsyHoops = whPiece(0.7, (s, y0) => {
  [-0.6, 0, 0.6].forEach((x, k) => whTube(s, whCurve(3, (t): WhP3 => [x, y0 + Math.sin(t * Math.PI) * 0.8, Math.cos(t * Math.PI) * 0.3]), () => 0.035, () => [WH.violet, WH.teal, WH.coral][k], 3, k));
});

// ---- the Very Long Scarf ------------------------------------------------------------------------
// whimsyScarf strings the Very Long Scarf across a street in place of bunting (whimsy-buildings-
// town.ts bunting): the same two striped poles at the backs of the pavements, (ax, az) and (bx, bz),
// and a knitted scarf half a metre deep hung between them, sagging lower than bunting does but well
// above any truck, striped by the metre in its own colours, tasselled at both ends.
export function whimsyScarf(s: Batch, ax: number, az: number, bx: number, bz: number, y0: number, salt: number) {
  const H = y0 + 8.6, sag = 1.9, W = 0.5, L = Math.hypot(bx - ax, bz - az), n = Math.max(8, Math.round(L / 0.75));
  for (const [x, z] of [[ax, az], [bx, bz]]) {
    whTube(s, whCurve(3, (t) => [x, y0 + t * (H - y0 + 0.4), z]), () => 0.09, (i) => (i % 2 ? WH.white : WH.teal), 5, x + z);
    s.ico(x, H + 0.55, z, 0.2, WH.pink, 1, x - z);
  }
  const cols = [[WH.red, WH.mustard, WH.teal], [WH.violet, WH.lime, WH.orange], [WH.magenta, WH.cream, WH.navy]][salt % 3];
  const at = (t: number): WhP3 => [ax + (bx - ax) * t, H - Math.sin(t * Math.PI) * sag, az + (bz - az) * t];
  const nx = -(bz - az) / (L || 1) * 0.02, nz = (bx - ax) / (L || 1) * 0.02;
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n), c = cols[i % 3];
    for (const k of [1, -1]) {
      const ox = nx * k, oz = nz * k;
      s.tri(p[0] + ox, p[1], p[2] + oz, q[0] + ox, q[1], q[2] + oz, q[0] + ox, q[1] - W, q[2] + oz, c, [ox, 0, oz]);
      s.tri(p[0] + ox, p[1], p[2] + oz, q[0] + ox, q[1] - W, q[2] + oz, p[0] + ox, p[1] - W, p[2] + oz, c, [ox, 0, oz]);
    }
  }
  // (The tassels: a fringe of three under each end.)
  for (const t of [0.012, 0.988]) { const [x, y, z] = at(t); for (const k of [-1, 0, 1]) s.cone(x + (bx - ax) / L * k * 0.15, y - W - 0.18, z + (bz - az) / L * k * 0.15, 0.06, 0.36, cols[0], 4, Math.PI); }
}

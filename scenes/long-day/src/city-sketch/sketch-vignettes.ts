// The sketch city's own vignettes (vignettes.ts Kind), in the kinds table (vignettes.ts K) where they stood before.
import type { Kind } from "../vignettes.ts";
import { along, cast, castAt, city, day, frameOf, freeSpot, lerp, P, PAPERBOY_GAP, PAPERBOY_PACE, release, sideOk, sketch, spanOf, toBldg, toStreet, wet, Y0 } from "../vignettekit.ts";
import type { V3 } from "../bodies.ts";
import { walkSwing } from "../bodies.ts";

export type SketchVK = "painter" | "chalker" | "paperboy";

// The sketch city's (`painter`, `chalker`, `paperboy`): its paper and ink; the painter's picture, as
// strokes across the canvas (u from -0.5 to 0.5) and up it (0 to 1): hills, a house with its door,
// window and smoke, a tree and the sun; the chalker's, as strokes in (a, n) metres about its spot,
// and the stars added after. (How fast the paperboy walks, and how far apart his doorsteps are:
// vignettekit.ts PAPERBOY_PACE.)
const SK_P = 0xd8d2c0, SK_K = 0x1e1e24;
const PAINTING: number[][][] = [
  [[-0.5, 0.3], [-0.2, 0.42]], [[-0.2, 0.42], [0.15, 0.34]], [[0.15, 0.34], [0.5, 0.45]],
  [[-0.3, 0.2], [-0.3, 0.55]], [[-0.3, 0.55], [0.05, 0.55]], [[0.05, 0.55], [0.05, 0.2]], [[-0.36, 0.55], [-0.125, 0.78]], [[-0.125, 0.78], [0.11, 0.55]],
  [[-0.2, 0.2], [-0.2, 0.38]], [[-0.2, 0.38], [-0.1, 0.38]], [[-0.1, 0.38], [-0.1, 0.2]], [[-0.04, 0.42], [0.0, 0.42]],
  [[0.0, 0.72], [0.0, 0.85]], [[0.0, 0.85], [0.08, 0.9]],
  [[0.3, 0.3], [0.3, 0.55]], [[0.2, 0.6], [0.3, 0.75]], [[0.3, 0.75], [0.42, 0.6]], [[0.42, 0.6], [0.2, 0.6]],
  [[0.36, 0.85], [0.44, 0.85]], [[0.4, 0.81], [0.4, 0.89]],
];
const CHALK_PICTURE: number[][][] = [
  // the sun, a ring and its rays
  ...Array.from({ length: 8 }, (_, i) => { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; return [[-1.0 + Math.cos(a0) * 0.3, -0.5 + Math.sin(a0) * 0.3], [-1.0 + Math.cos(a1) * 0.3, -0.5 + Math.sin(a1) * 0.3]]; }),
  ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return [[-1.0 + Math.cos(a) * 0.42, -0.5 + Math.sin(a) * 0.42], [-1.0 + Math.cos(a) * 0.6, -0.5 + Math.sin(a) * 0.6]]; }),
  // the house: its walls, its roof, its door and its chimney's smoke
  [[-0.3, 0.6], [0.5, 0.6]], [[0.5, 0.6], [0.5, -0.1]], [[0.5, -0.1], [-0.3, -0.1]], [[-0.3, -0.1], [-0.3, 0.6]],
  [[-0.4, -0.1], [0.1, -0.55]], [[0.1, -0.55], [0.6, -0.1]], [[0.0, 0.6], [0.0, 0.25]], [[0.0, 0.25], [0.2, 0.25]], [[0.2, 0.25], [0.2, 0.6]],
  [[0.35, -0.3], [0.45, -0.65]], [[0.45, -0.65], [0.38, -0.85]],
  // a figure waving
  [[1.1, 0.6], [1.2, 0.2]], [[1.3, 0.6], [1.2, 0.2]], [[1.2, 0.2], [1.2, -0.2]], [[1.0, -0.05], [1.4, -0.25]], [[1.2, -0.2], [1.2, -0.38]],
];
const CHALK_STARS: number[][] = [[-1.4, 0.3], [0.9, -0.7], [-0.6, -0.9], [1.5, 0.1], [-1.5, -0.9]];

export const SKETCH_VIG: Record<SketchVK, Kind> = {
  // In the sketch city a painter stands at an easel on the pavement, their back to the street,
  // drawing the house across from them: the picture grows stroke by stroke on the canvas, which faces
  // the street, the brush dabbing; now and then they step back, head on one side, to look, and step
  // in again. A palette in the other hand.
  painter: {
    w: (d, c) => (sketch(c) && city(d, "residential", "park", "commercial") && !wet(c) && day(c, 8, 18) ? 2.2 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 2.4, -2.8, -0.6, r);
      if (a === null) return false;
      v.a = a; v.n = -1.2; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), W = 0.9, H = 0.7, cy = Y0 + 1.05, top = cy + H + 0.15;
      // The easel: two legs either side of the canvas and one behind it, to a peak over it; a ledge under it.
      const at = (a: number, n: number) => P(f, v.a + a, v.n + n);
      const [tx, tz] = at(0, 0.02);
      for (const [da, dn] of [[-0.38, -0.12], [0.38, -0.12], [0, 0.45]] as const) { const [x, z] = at(da, dn); F.seg(x, Y0, z, tx, top, tz, 0.03, SK_K); }
      { const [x0, z0] = at(-0.42, -0.1), [x1, z1] = at(0.42, -0.1); F.seg(x0, cy - 0.04, z0, x1, cy - 0.04, z1, 0.04, SK_K); }
      // The canvas, paper with its frame, and the picture on it so far (its face to the street).
      const [cx, cz] = at(0, -0.06);
      F.box(cx, cy + H / 2, cz, W, H, 0.03, along(f), 0, SK_P);
      const on = (u: number, w: number): V3 => { const [x, z] = at(-u * W, -0.09); return [x, cy + w * H, z]; };
      const stroke = (a: number[], b: number[]) => { const p = on(a[0], a[1]), q = on(b[0], b[1]); F.seg(p[0], p[1], p[2], q[0], q[1], q[2], 0.022, SK_K); };
      for (const [a, b] of [[[-0.5, 0], [0.5, 0]], [[0.5, 0], [0.5, 1]], [[0.5, 1], [-0.5, 1]], [[-0.5, 1], [-0.5, 0]]]) stroke(a, b);
      const shown = Math.min(PAINTING.length, Math.floor(t / 1.3));
      for (let i = 0; i < shown; i++) stroke(PAINTING[i][0], PAINTING[i][1]);
      // The painter: at the canvas, dabbing; every 9 s a step back to look, and in again.
      const cyc = t % 9, back = cyc > 6.5 ? Math.sin((cyc - 6.5) / 2.5 * Math.PI) : 0, dab = Math.sin(t * 7) * (1 - back);
      const [x, z] = at(0.1, -0.85 - 0.6 * back);
      F.person({ x, z, yaw: toBldg(f), arms: [0.55, lerp(1.25 + 0.15 * dab, 0.3, back)], fore: [1.3, lerp(1.5, 0.3, back)], armOut: [0.3, 0], tilt: 0.18 * back, nod: 0.15 - 0.2 * back, ...castAt(v, 0) });
      // (The brush in the right hand, the palette in the left.)
      const hr = F.handR, hl = F.handL, bx = Math.cos(toBldg(f)) * 0.22, bz = -Math.sin(toBldg(f)) * 0.22;
      F.seg(hr[0], hr[1], hr[2], hr[0] + bx, hr[1] + 0.06, hr[2] + bz, 0.02, SK_K);
      F.box(hl[0], hl[1] + 0.02, hl[2], 0.26, 0.02, 0.2, toBldg(f) + 0.4, 0, SK_P);
    },
    foot: (v) => [v.a - 1.2, v.a + 1.2, -2.8, -0.6],
  },

  // In the sketch city a child kneels on the pavement drawing a big picture in chalk (drawn, as the
  // town draws everything, in strokes): a sun, a house with its smoke, a figure, stroke by stroke,
  // the child shuffling along to each; once it is done they stand to look at it, then kneel to add
  // stars round it.
  chalker: {
    w: (d, c) => (sketch(c) && city(d, "residential", "park") && !wet(c) && !c.snow && day(c, 9, 19) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 3.4, -2.6, -0.3, r);
      if (a === null) return false;
      v.a = a; v.n = -1.3; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), y = Y0 + 0.008;
      // (The picture's strokes in (a, n) metres about the spot, one every 0.9 s; from 6 s after it is
      // done, a star every 4 s, each drawn kneeling over the last 2.5 s of its turn.)
      const T0 = CHALK_PICTURE.length * 0.9 + 6, shown = Math.min(CHALK_PICTURE.length, Math.floor(t / 0.9)), stars = Math.max(0, Math.min(CHALK_STARS.length, Math.floor((t - T0) / 4)));
      const line = (a: number[], b: number[]) => { const [x0, z0] = P(f, v.a + a[0], v.n + a[1]), [x1, z1] = P(f, v.a + b[0], v.n + b[1]); F.seg(x0, y, z0, x1, y, z1, 0.035, SK_K); };
      for (let i = 0; i < shown; i++) line(CHALK_PICTURE[i][0], CHALK_PICTURE[i][1]);
      for (let i = 0; i < stars; i++) { const [sa, sn] = CHALK_STARS[i]; line([sa - 0.12, sn], [sa + 0.12, sn]); line([sa, sn - 0.12], [sa, sn + 0.12]); }
      // The child: kneeling by the stroke being drawn, the chalk going; standing to look between.
      const drawing = shown < CHALK_PICTURE.length || (t > T0 && stars < CHALK_STARS.length && (t - T0) % 4 > 1.5);
      const at = shown < CHALK_PICTURE.length ? CHALK_PICTURE[shown][0] : stars < CHALK_STARS.length ? CHALK_STARS[stars] : [0, 0];
      const [kx, kz] = P(f, v.a + at[0], v.n + 0.75), sc = Math.sin(t * 6) * 0.2;
      if (drawing) F.person({ x: kx, z: kz, s: 0.6, yaw: toStreet(f), hip: 0.3, legs: [0.1, 0.1], shins: [-1.5, -1.5], lean: 0.75, arms: [1.3 + sc, 0.6], nod: 0.6, ...castAt(v, 0) });
      else { const [sx, sz] = P(f, v.a + 0.1, v.n + 0.95); F.person({ x: sx, z: sz, s: 0.6, yaw: toStreet(f), arms: [0.15, 0.15], nod: 0.5, tilt: Math.sin(t * 0.7) * 0.15, ...castAt(v, 0) }); }
      F.box(F.handL[0], F.handL[1] - 0.02, F.handL[2], 0.03, 0.05, 0.03, 0, 0, SK_P);
    },
    foot: (v) => [v.a - 1.7, v.a + 1.7, -2.6, -0.3],
  },

  // In the sketch city, of a morning, a paperboy walks along the pavement with his bag of papers,
  // throwing one rolled up at each doorstep he passes: it turns over in the air and lands by the
  // building line, where it lies. At the block's end he walks on as anyone does.
  paperboy: {
    w: (d, c) => (sketch(c) && city(d, "residential", "commercial") && c.hour >= 6 && c.hour < 10 && !c.snow ? 2.4 : 0), trigger: 0,
    place(v, c, r, V) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      // (Nor through another vignette along his walk.)
      if (sp.a1 - sp.a0 < 24 || V.clashes(v.bx, v.bz, v.side, sp.a0 + 3, sp.a1 - 3, -1.4, -0.1)) return false;
      v.a = sp.a0 + 3; v.n = -0.8; cast(r, v.c);
      v.c.push(sp.a1 - 3);
      return true;
    },
    step(v, c, V) {
      const end = v.c[4], a = v.a + v.t * PAPERBOY_PACE;
      if (a >= end) release(v, 0, V, { a: end, n: -0.8, dir: 1, ...castAt(v, 0), hat: SK_K });
    },
    // (Once he has walked on, the papers he threw lie where they fell until the vignette is left
    // behind.)
    draw(v, F, t) {
      const end = v.c[4], a = Math.min(end, v.a + t * PAPERBOY_PACE), f = frameOf(v.bx, v.bz, v.side, a), ws = walkSwing(t * 1.7);
      // (A throw every PAPERBOY_GAP metres: its time, and where it lands.)
      const nThrown = Math.floor((a - v.a) / PAPERBOY_GAP);
      for (let i = 1; i <= nThrown + 1; i++) {
        const ta = (i * PAPERBOY_GAP) / PAPERBOY_PACE, u = (t - ta) / 0.8;
        if (u < 0) continue;
        const la = v.a + i * PAPERBOY_GAP + 1.2, k = Math.min(1, u), from = v.a + i * PAPERBOY_GAP;
        const pa = lerp(from, la, k), pn = lerp(v.n + 0.2, -0.2, k), py = lerp(Y0 + 1.1, Y0 + 0.05, k) + Math.sin(k * Math.PI) * 0.8;
        const [x, z] = P(f, pa, pn), spin = k < 1 ? u * 9 : 0.3;
        F.box(x, py, z, 0.34, 0.09, 0.09, along(f) + spin, 0, SK_P);
        F.box(x, py, z, 0.06, 0.1, 0.1, along(f) + spin, 0, SK_K);
      }
      // The boy: walking, the bag on his hip; his arm swings out to throw.
      if (v.rel & 1) return;
      const thr = ((a - v.a) % PAPERBOY_GAP) / PAPERBOY_PACE, fling = thr < 0.5 ? Math.sin(thr / 0.5 * Math.PI) : 0;
      const [x, z] = P(f, a, v.n);
      F.person({ x, z, s: 0.7, yaw: along(f), y: Y0 + ws.bob, legs: ws.legs, arms: [ws.arms[0], lerp(ws.arms[1], 1.6, fling)], armOut: [0, 0.9 * fling], hat: SK_K, ...castAt(v, 0) });
      const hl = F.handL; F.box(hl[0], hl[1] + 0.12, hl[2], 0.14, 0.32, 0.36, along(f), 0, SK_P);
    },
    foot: () => null,
  },
};

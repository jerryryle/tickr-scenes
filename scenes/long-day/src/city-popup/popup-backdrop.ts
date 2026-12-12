// Storybrook's horizon and fog as paper (backdrop.ts Backdrop.build, kind "tunnel"; atmosphere.ts
// Atmosphere.collage).
//
// 1. The backdrop is a tunnel book: four rings of child-cut paper hills round the horizon (PBK_LAYERS),
//    each farther back and taller in angle than the one before, so every layer's wonky top edge shows
//    above the one in front. The second ring carries a row of little paper houses and lollipop trees
//    along its hilltops.
// 2. After dark the book is lit from behind: a soft warm band glows up from behind each ring's top
//    edge (pbkGlowMat, additive), and the houses' windows light.
// 3. Fog is one flat tint of sugar paper (PBK_FOG_DAY, PBK_FOG_NIGHT) that the town, the sky and the
//    book's rings fade into with distance, the back rings most (pbkFog), so the book reads as paler
//    and paler layers of hills. The backlight goes out in full fog.
import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import { KG } from "./popup-palette.ts";

type PbkP2 = number[];
const PBK_DEG = Math.PI / 180;

// The rings, front to back: distance (m), colour, the top edge's lowest and highest elevation
// (degrees), and how many hills go round.
const PBK_LAYERS: { d: number; col: number; lo: number; hi: number; hills: number }[] = [
  { d: 780, col: KG.green, lo: 0.9, hi: 2.3, hills: 7 },
  { d: 930, col: KG.lime, lo: 1.9, hi: 3.2, hills: 9 },
  { d: 1100, col: 0x1d8a5c, lo: 3.1, hi: 4.5, hills: 6 },
  { d: 1300, col: 0x9a6ad6, lo: 4.1, hi: 6.0, hills: 5 },
];
// These are the fog's sugar paper by day and after dark (Atmosphere.collage blends them by the night).
export const PBK_FOG_DAY = 0xb4bfd4, PBK_FOG_NIGHT = 0x2c3876;
// In full fog Storybrook's haze comes this fraction closer than other cities' haze (Atmosphere.applyFog).
export const PBK_FOG_PULL = 0.3;

// This material is the backlight after dark (Atmosphere.collage sets its brightness each frame).
export const pbkGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true });
// This is the backdrop pass's fog in Storybrook, which Backdrop.build gives to the tunnel book's scene. Out of
// fog it starts beyond the horizon; in full fog it runs from PBK_FOG_NEAR to PBK_FOG_FAR (m), so the
// front ring keeps about two thirds of its colour and the back ring almost none.
export const pbkFog = new THREE.Fog(PBK_FOG_DAY, 1e6, 2e6);
export const PBK_FOG_NEAR = 400, PBK_FOG_FAR = 1400;

// A flat cut-out standing on the ring at angle `a`, d out, facing the middle: polygon pts in (u, v),
// u metres along the ring and v metres up.
function pbkFlat(b: Batch, a: number, d: number, pts: PbkP2[], col: number) {
  const cx = Math.cos(a) * d, cz = Math.sin(a) * d, tx = -Math.sin(a), tz = Math.cos(a), face: [number, number, number] = [-Math.cos(a), 0, -Math.sin(a)];
  const P = (p: PbkP2) => [cx + tx * p[0], p[1], cz + tz * p[0]] as const;
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), [])) b.tri(...P(pts[i]), ...P(pts[j]), ...P(pts[k]), col, face);
}
// A quad on the ring between angles a0 and a1, d out, its bottom at y0 and y1 and its top at t0
// and t1 at each end, all in col.
function pbkStrip(b: Batch, d: number, a0: number, a1: number, y0: number, y1: number, t0: number, t1: number, col: number) {
  const x0 = Math.cos(a0) * d, z0 = Math.sin(a0) * d, x1 = Math.cos(a1) * d, z1 = Math.sin(a1) * d, f: [number, number, number] = [-(x0 + x1), 0, -(z0 + z1)];
  b.tri(x0, y0, z0, x1, y1, z1, x1, t1, z1, col, f); b.tri(x0, y0, z0, x1, t1, z1, x0, t0, z0, col, f);
}

// The tunnel book into b (unlit, tinted by the atmosphere), its glow into glow; r is the city's
// stream. Every colour goes through haze (backdrop.ts), a little towards the sky.
export function pbkTunnel(b: Batch, glow: Batch, r: () => number, haze: (c: number, k?: number) => number) {
  PBK_LAYERS.forEach((L, li) => {
    // The top edge: a few round hills (sines that close round the ring) cut in short, straight snips
    // that stray a little, as safety scissors cut.
    const n = 150, ph = [r() * 6.3, r() * 6.3, r() * 6.3], tops: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const w = 0.5 + 0.32 * Math.sin(a * L.hills + ph[0]) + 0.13 * Math.sin(a * (L.hills * 2 + 1) + ph[1]) + 0.05 * Math.sin(a * 23 + ph[2]);
      tops.push(L.d * Math.tan((L.lo + (L.hi - L.lo) * w + (r() - 0.5) * 0.12) * PBK_DEG));
    }
    const col = haze(L.col, 0.08 + li * 0.04), warm = new THREE.Color(0x9a7a48);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, h0 = tops[i], h1 = tops[(i + 1) % n];
      pbkStrip(b, L.d, a0, a1 * 1.0004, -2, -2, h0, h1, col);
      // The backlight: a band behind the edge, bright where it leaves the edge and fading up to nothing.
      const g = L.d * Math.tan(0.9 * PBK_DEG), dd = L.d + 4;
      pbkStrip(glow, dd, a0, a1, h0 - 1, h1 - 1, h0 + g * 0.35, h1 + g * 0.35, warm.getHex());
      pbkStrip(glow, dd, a0, a1, h0 + g * 0.35, h1 + g * 0.35, h0 + g, h1 + g, 0x3a2c1c);
    }
    if (li !== 1) return;
    // The second ring's villages: little paper houses (a wall, a lopsided roof, a window) and lollipop
    // trees, glued on along its hilltops in clusters.
    const top = (a: number) => { const u = (((a / (Math.PI * 2)) % 1) + 1) % 1 * n, i = Math.floor(u), f = u - i; return tops[i % n] * (1 - f) + tops[(i + 1) % n] * f; };
    const d = L.d - 3, walls = [KG.red, KG.yellow, KG.blue, KG.orange, KG.pink, KG.white], roofs = [KG.red, KG.blue, KG.purple, KG.brown, KG.orange];
    for (let v = 0; v < 9; v++) {
      let a = (v / 9 + r() * 0.06) * Math.PI * 2;
      const count = 3 + Math.floor(r() * 4);
      for (let k = 0; k < count; k++) {
        const w = 17 + r() * 9, h = 13 + r() * 7, rh = 9 + r() * 6, y = top(a) - 5, j = () => (r() - 0.5) * 2.4;
        const wall = walls[Math.floor(r() * walls.length)];
        if (r() < 0.3) {   // a lollipop tree
          pbkFlat(b, a, d, [[-1.6, y], [1.6, y], [1.4, y + 22], [-1.4, y + 22]], haze(KG.brown, 0.1));
          const disc: PbkP2[] = []; for (let s = 0; s < 10; s++) { const t = s / 10 * Math.PI * 2, rr = 9 * (1 + (r() - 0.5) * 0.12); disc.push([Math.cos(t) * rr, y + 25 + Math.sin(t) * rr]); }
          pbkFlat(b, a, d - 0.5, disc, haze(r() < 0.5 ? KG.green : 0x1f7a3a, 0.1));
        } else {
          pbkFlat(b, a, d, [[-w / 2 + j(), y], [w / 2 + j(), y], [w / 2 + j(), y + h], [-w / 2 + j(), y + h]], haze(wall, 0.1));
          const peak = (r() - 0.5) * w * 0.3;
          pbkFlat(b, a, d - 0.5, [[-w / 2 - 2.5 + j(), y + h - 1], [w / 2 + 2.5 + j(), y + h - 1 + j()], [peak, y + h + rh]], haze(roofs[Math.floor(r() * roofs.length)], 0.1));
          // Its window: cream paper by day, and lit from behind at night.
          const wx = (r() - 0.5) * w * 0.3, wy = y + 5 + h * 0.35, s = 3.6;
          pbkFlat(b, a, d - 0.6, [[wx - s, wy - s], [wx + s, wy - s], [wx + s, wy + s], [wx - s, wy + s]], haze(KG.cream, 0.1));
          pbkFlat(glow, a, d - 0.7, [[wx - s, wy - s], [wx + s, wy - s], [wx + s, wy + s], [wx - s, wy + s]], 0xffc040);
        }
        a += (w + 6 + r() * 14) / d;
      }
    }
  });
}

// The sketch city's sky (README.md, "Source"): drawn in ink on the paper, in
// the backdrop's pass (backdrop.ts), so it never moves with the truck. Two parts make it.
//
// 1. The skyline (skSkyline, the backdrop kind "sketch") is Inkwell drawn round the horizon: a
//    hill line, rows of gabled houses, flats with water tanks, sawtooth sheds, chimneys smoking in
//    loops, a spire and the printing works' tall stack, each a paper shape outlined in ink.
// 2. SketchSky is what moves: a ringed sun with its rays by day, a crescent moon and starry crosses
//    after dark, and bumpy-topped clouds drifting round, more of them under cloud. The sun and the
//    moon are drawn low over the horizon, where a street shot shows the sky, in the direction the
//    real ones are.
//
// Every line is in the sky's ink (sketch.ts skSkyInkMaterial, skSkyFadeInkMaterial), which the pass
// turns to chalk after dark, as it turns the paper to slate.
import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import { InkBatch, SK, skHash, skSkyFadeInkMaterial } from "../sketch.ts";
import { SK_PAPER } from "./sketch-style.ts";

type SkyRand = () => number;
const DEG = Math.PI / 180;

// ---- the skyline ----------------------------------------------------------------------------------
// Inkwell round the horizon, `R` metres out (beyond the streamed town's fogged edge), half as tall
// again as life so it reads from the streets. Fills go into `b` (paper), outlines into `k`.
export function skSkyline(b: Batch, k: InkBatch, r: SkyRand, R: number) {
  const at = (a: number, d: number) => [Math.cos(a) * d, Math.sin(a) * d] as const;
  // A point `u` along the horizon's tangent from (x, z), `y` up.
  const P = (a: number, x: number, z: number, u: number, y: number) => [x - Math.sin(a) * u, y, z + Math.cos(a) * u];
  // A shape's front outline: points (u across, y up) about (x, z), facing the town's middle.
  const outline = (a: number, x: number, z: number, pts: number[][], over = 1.2) => k.poly(pts.map(([u, y]) => P(a, x, z, u, y)), false, over);
  // The hills behind it all: a low ridge of paper with its line wavering round.
  const N = 120, hill = (i: number) => 8 + 14 * (0.5 + 0.5 * Math.sin(i * 0.41 + 1.3) * Math.sin(i * 0.17));
  const line: number[][] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, [x, z] = at(a, R + 260), h = hill(i);
    if (i < N) b.box(x, h / 2, z, 2 * Math.PI * (R + 260) / N * 1.08, h, 20, SK_PAPER, -a + Math.PI / 2);
    line.push([x, h, z]);
  }
  k.poly(line, false, 0);
  // A gabled house or a row of them: a box under a roof, its roof line drawn. (Far off, only the
  // tops of the low shapes are drawn: their sides and feet ran together into a grey smudge.)
  const house = (a: number, d: number, w: number, h: number, rise: number) => {
    const [x, z] = at(a, d);
    b.box(x, h / 2, z, 14, h, w, SK_PAPER, -a);
    b.prism(x, h + rise / 2, z, 14, rise, w, SK_PAPER, -a);
    outline(a, x, z, [[-w / 2, h], [0, h + rise], [w / 2, h]]);
    if (r() < 0.5) { const u = (r() - 0.5) * w * 0.6, top = h + rise * (1 - Math.abs(u) / (w / 2)) + 3; b.box(P(a, x, z, u, 0)[0], top / 2, P(a, x, z, u, 0)[2], 1.6, top, 1.6, SK_PAPER, -a); outline(a, x, z, [[u - 0.8, top - 3.5], [u - 0.8, top], [u + 0.8, top], [u + 0.8, top - 3.5]], 0.5); }
  };
  // A block of flats: a box with a flat roof, a cornice line and maybe a water tank on legs.
  const flats = (a: number, d: number, w: number, h: number) => {
    const [x, z] = at(a, d);
    b.box(x, h / 2, z, w, h, w, SK_PAPER, -a);
    outline(a, x, z, [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]]);
    k.seg(...P(a, x, z, -w / 2 - 1, h - 2) as [number, number, number], ...P(a, x, z, w / 2 + 1, h - 2) as [number, number, number]);
    if (r() < 0.6) {
      const u = (r() - 0.5) * w * 0.5, y0 = h + 4, tw = 4.5, th = 5.5;
      b.box(P(a, x, z, u, 0)[0], y0 + th / 2, P(a, x, z, u, 0)[2], tw, th, tw, SK_PAPER, -a);
      outline(a, x, z, [[u - tw / 2, y0], [u - tw / 2, y0 + th], [u, y0 + th + 2.5], [u + tw / 2, y0 + th], [u + tw / 2, y0], [u - tw / 2, y0]], 0.4);
      for (const s of [-1, 1]) outline(a, x, z, [[u + s * tw * 0.4, y0], [u + s * tw * 0.55, h]], 0.3);
    }
  };
  // A sawtooth shed: a long low box under a row of teeth.
  const sawtooth = (a: number, d: number, w: number, h: number) => {
    const [x, z] = at(a, d), n = Math.max(3, Math.round(w / 9)), tw = w / n, pts: number[][] = [[-w / 2, 0], [-w / 2, h]];
    b.box(x, h / 2, z, w, h, 30, SK_PAPER, -a + Math.PI / 2);
    for (let i = 0; i < n; i++) { const u0 = -w / 2 + i * tw; pts.push([u0, h + 5], [u0 + tw, h]); b.prism(P(a, x, z, u0 + tw / 2, 0)[0], h + 2.5, P(a, x, z, u0 + tw / 2, 0)[2], tw, 5, 30, SK_PAPER, -a); }
    outline(a, x, z, pts.slice(1));
  };
  // A chimney, `h` tall, and the loops of its smoke drifting off.
  const stack = (a: number, d: number, h: number, wd: number) => {
    const [x, z] = at(a, d);
    b.box(x, h / 2, z, wd, h, wd, SK_PAPER, -a);
    outline(a, x, z, [[-wd / 2, 0], [-wd * 0.4, h], [wd * 0.4, h], [wd / 2, 0]]);
    k.seg(...P(a, x, z, -wd * 0.6, h - 2) as [number, number, number], ...P(a, x, z, wd * 0.6, h - 2) as [number, number, number]);
    const dir = r() < 0.5 ? 1 : -1;
    for (let j = 0; j < 3; j++) {
      const cu = dir * (5 + j * 16), cy = h + 8 + j * 7, cr = 5 + j * 3, ring: number[][] = [];
      for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI * 2; ring.push([cu + Math.cos(t) * cr, cy + Math.sin(t) * cr * 0.7]); }
      outline(a, x, z, ring, 0);
    }
  };
  // A church's tower and its spire.
  const spire = (a: number, d: number) => {
    const [x, z] = at(a, d), th = 34 + r() * 10, tw = 9, sh = 34 + r() * 16;
    b.box(x, th / 2, z, tw, th, tw, SK_PAPER, -a);
    b.cone(x, th + sh / 2, z, tw * 0.6, sh, SK_PAPER, 4, 0, -a + Math.PI / 4);
    outline(a, x, z, [[-tw / 2, 0], [-tw / 2, th], [tw / 2, th], [tw / 2, 0]]);
    outline(a, x, z, [[-tw * 0.45, th], [0, th + sh], [tw * 0.45, th]], 0.6);
    outline(a, x, z, [[0, th + sh], [0, th + sh + 4]], 0);
    outline(a, x, z, [[-1.5, th + sh + 2.5], [1.5, th + sh + 2.5]], 0);
  };
  // The town in rows round the horizon: houses mostly, flats among them, sheds and chimneys here and
  // there, a few spires and the works' stack standing over the rest.
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * Math.PI * 2 + r() * 0.02, d = R + 20 + r() * 180, q = r();
    if (q < 0.55) house(a, d, 16 + r() * 18, 12 + r() * 8, 7 + r() * 6);
    else if (q < 0.82) flats(a, d, 18 + r() * 16, 28 + Math.pow(r(), 2) * 50);
    else sawtooth(a, d, 40 + r() * 40, 16 + r() * 6);
  }
  for (let i = 0; i < 9; i++) stack(r() * Math.PI * 2, R + 60 + r() * 120, 55 + r() * 30, 4 + r() * 2);
  for (let i = 0; i < 6; i++) spire(r() * Math.PI * 2, R + 30 + r() * 120);
  stack(r() * Math.PI * 2, R + 40, 110, 8);   // (the printing works' stack)
}

// ---- the moving sky -------------------------------------------------------------------------------
// Where the sky's things are drawn: SKY_D metres out (inside the dome, past the skyline), the sun
// and the moon at least SKY_LOW degrees up and at most SKY_LOW + SKY_RISE, the clouds' bottoms
// CLOUD_LOW to CLOUD_LOW + CLOUD_RISE degrees up. All of it sits low, in the strip of sky over the
// horizon that a shot from the road or the street sees: higher, only a cloud's bottom showed at the
// top of the frame, bobbing with the camera.
const SKY_D = 2400, SKY_LOW = 4, SKY_RISE = 4, CLOUDS = 14, CLOUD_DRIFT = 0.004, CLOUD_LOW = 3, CLOUD_RISE = 3.5;   // (CLOUD_DRIFT: radians a second)
export class SketchSky {
  readonly group = new THREE.Group();
  private sun = new THREE.Group(); private moon = new THREE.Group();
  private stars: THREE.LineSegments; private clouds = new THREE.Group();
  private cloudList: THREE.Group[] = [];
  private paper: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    // (They fade in on the road in, ink and paper alike, by SK.fade: sketch.ts skSkyFadeInkMaterial.)
    const ink = skSkyFadeInkMaterial(), paper = this.paper = new THREE.MeshBasicMaterial({ color: SK_PAPER, fog: false, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
    // (Each is drawn facing the middle from out along +x at no height, in degrees across (u) and up
    // (v), then turned into place: by its azimuth about y and its height about z.)
    const pt = (u: number, v: number, d = SKY_D): [number, number, number] => [d * Math.cos(v * DEG) * Math.cos(u * DEG), d * Math.sin(v * DEG), d * Math.cos(v * DEG) * Math.sin(u * DEG)];
    for (const g of [this.sun, this.moon]) g.rotation.order = "YZX";
    // The sun: a ring, a second broken ring round it, and twelve rays, long and short by turns.
    {
      const k = new InkBatch(), ring = (rad: number, from: number, to: number, n: number) => {
        const p: number[][] = [];
        for (let i = 0; i <= n; i++) { const t = (from + (to - from) * i / n) * DEG; p.push(pt(Math.cos(t) * rad, Math.sin(t) * rad)); }
        k.poly(p, false, 0);
      };
      ring(2.2, 0, 372, 24); ring(2.75, 20, 160, 10); ring(2.75, 200, 330, 10);
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * Math.PI * 2 + 0.1, r0 = 3.4, r1 = i % 2 ? 4.6 : 5.6, w = 0.25 * (skHash(i, 3) - 0.5);
        const a = pt(Math.cos(t) * r0, Math.sin(t) * r0), m = pt(Math.cos(t + w) * (r0 + r1) / 2, Math.sin(t + w) * (r0 + r1) / 2), b = pt(Math.cos(t) * r1, Math.sin(t) * r1);
        k.seg(...a, ...m); k.seg(...m, ...b);
      }
      this.sun.add(k.build(ink)!);
    }
    // The moon: a crescent, its outer edge round the left of a circle and its inner edge the arc of
    // a circle beside it through the same two tips.
    {
      const k = new InkBatch(), outer: number[][] = [], inner: number[][] = [];
      for (let i = 0; i <= 16; i++) { const t = (60 + 240 * i / 16) * DEG; outer.push(pt(Math.cos(t) * 2.2, Math.sin(t) * 2.2)); }
      for (let i = 0; i <= 12; i++) { const t = (87.2 + 185.6 * i / 12) * DEG; inner.push(pt(1.007 + Math.cos(t) * 1.907, Math.sin(t) * 1.907)); }
      k.poly(outer, false, 0); k.poly(inner, false, 0);
      this.moon.add(k.build(ink)!);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(2.25 * DEG * SKY_D, 20), paper);
      disc.position.set(SKY_D * 1.002, 0, 0); disc.rotation.y = -Math.PI / 2; this.moon.add(disc);
    }
    // The stars: little crosses scattered over the low sky, a few with a longer ray.
    {
      const k = new InkBatch(), r = mulberrySky(0x5ca7);
      for (let i = 0; i < 90; i++) {
        const a = r() * 360, e = 4 + Math.pow(r(), 1.5) * 20, s = 0.18 + r() * 0.2;
        const d = (du: number, dv: number) => pt(a + du / Math.cos(e * DEG), e + dv, SKY_D * 1.05);
        k.seg(...d(-s, 0), ...d(s, 0)); k.seg(...d(0, -s), ...d(0, s));
        if (r() < 0.2) k.seg(...d(-s * 0.6, -s * 0.6), ...d(s * 0.6, s * 0.6));
      }
      this.stars = k.build(ink)!;
    }
    // The clouds: bumps along the top, a gently wavering flat bottom, a curl or two drawn inside;
    // each filled with paper so it hides the sun and the skyline behind it.
    {
      const r = mulberrySky(0xc10d);
      for (let i = 0; i < CLOUDS; i++) {
        const k = new InkBatch(), a0 = (i / CLOUDS) * 360 + r() * 18, e0 = CLOUD_LOW + r() * CLOUD_RISE, W = 7 + r() * 9, H = 1.4 + r() * 1.2, n = 3 + Math.floor(r() * 3);
        const top: number[][] = [], bottom: number[][] = [];
        // (The bumps: half circles of their own sizes along the top, the middle ones higher.)
        let u = -W / 2;
        const widths = Array.from({ length: n }, () => 0.6 + r()), sum = widths.reduce((s, x) => s + x, 0);
        for (let j = 0; j < n; j++) {
          const bw = (widths[j] / sum) * W, rise = H * (0.5 + 0.5 * Math.sin(Math.PI * (j + 0.5) / n)), c = u + bw / 2;
          for (let q = 0; q <= 6; q++) { const t = Math.PI * (1 - q / 6); top.push([c + Math.cos(t) * bw / 2, rise * 0.4 + Math.sin(t) * Math.min(bw / 2, rise)]); }
          u += bw;
        }
        for (let q = 0; q <= 8; q++) { const x = W / 2 - W * q / 8; bottom.push([x, -0.15 * Math.sin(q * 1.7 + i)]); }
        const outline = [...top, ...bottom];
        k.poly(outline.map(([x, y]) => pt(a0 + x, e0 + y, SKY_D * 0.9)), true, 0);
        for (let c = 0; c < 2; c++) {
          const cx = (r() - 0.5) * W * 0.5, cy = H * 0.3, curl: number[][] = [];
          for (let q = 0; q <= 6; q++) { const t = Math.PI * (0.2 + 0.9 * q / 6); curl.push(pt(a0 + cx + Math.cos(t) * H * 0.35, e0 + cy + Math.sin(t) * H * 0.3, SKY_D * 0.9)); }
          k.poly(curl, false, 0);
        }
        // (Its paper: a fan from its middle out to every point of its outline, a little behind the ink.)
        const pos: number[] = [], mid = pt(a0, e0 + H * 0.3, SKY_D * 0.905);
        for (let q = 0; q < outline.length; q++) {
          const A = outline[q], B = outline[(q + 1) % outline.length];
          pos.push(...mid, ...pt(a0 + A[0], e0 + A[1], SKY_D * 0.905), ...pt(a0 + B[0], e0 + B[1], SKY_D * 0.905));
        }
        const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        const cloud = new THREE.Group(); cloud.add(new THREE.Mesh(fg, paper), k.build(ink)!);
        this.cloudList.push(cloud); this.clouds.add(cloud);
      }
    }
    this.group.add(this.sun, this.moon, this.stars, this.clouds);
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.group.visible = false;
    scene.add(this.group);
  }

  // The sky at scene time t: shown once the sketch has begun (`weight`), fading in with it, the sun or the
  // moon towards `sunDir` (the engine's light: the sun's by day, the moon's after dark), lowered to
  // where a street shot sees it, at the sun's elevation `e` (a sine); clouds by `cloud`.
  update(t: number, weight: number, sunDir: THREE.Vector3, e: number, night: number, cloud: number, fog: number) {
    this.group.visible = weight > 0;
    if (!this.group.visible) return;
    this.paper.opacity = SK.fade.value;
    // (The engine's light is offset 20 m in z from where it points: atmosphere.ts.)
    const az = Math.atan2(sunDir.z - 20, sunDir.x), clear = 1 - cloud;
    const up = night > 0.5 ? 0.6 : Math.sqrt(Math.max(0, Math.min(1, e)));
    for (const g of [this.sun, this.moon]) g.rotation.set(0, -az, (SKY_LOW + SKY_RISE * up) * DEG);
    this.sun.visible = night < 0.5 && clear > 0.3 && fog < 0.5;
    this.moon.visible = this.stars.visible = night >= 0.5 && clear > 0.3 && fog < 0.5;
    // (Four clouds on a clear day, all of them under cloud: each its turn, by a stride through them
    // prime to their number, so those shown are spread round the sky.)
    const shown = Math.round(4 + (CLOUDS - 4) * cloud);
    this.cloudList.forEach((c, i) => { c.visible = (i * 5) % CLOUDS < shown; });
    this.clouds.rotation.y = -t * CLOUD_DRIFT;
  }
}
// A small seeded generator (the sky's own: no stream of the town's).
function mulberrySky(a: number): SkyRand {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

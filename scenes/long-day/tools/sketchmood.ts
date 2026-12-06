// A mood shot for a pencil-sketch city: a short street drawn for line, filmed from across the
// street as a truck drives down it. The world is paper-white fills with ink lines modelled into it
// by hand (edges that overshoot their corners, window glints, brick ticks, squiggle lettering),
// hatching laid on the shaded faces and the ground's shadows in world space, and a few solid
// blacks (tyres, doorways, cab glass). A post-pass adds only the silhouettes, heavier near the
// camera, the boil and the paper's grain. Everything is redrawn SM_DRAWINGS times a second with its lines nudged anew.
// Render it with
//   make tool TOOL=sketchmood    (stills), or tickr-scene render with an mp4 output (a clip)
import * as THREE from "three@0.187.0";
import { captureCanvasClass, makeCanvas } from "../src/canvas.ts";
import { mulberry32 } from "../src/rng.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const SM_SPEED = 8, SM_DRAWINGS = 12, SM_TRUCK_Z = 2.2, SM_FRONT = -9;
const SM_PAPER = new THREE.Color(0.80, 0.78, 0.71), SM_INK = new THREE.Color(0.12, 0.12, 0.15);
// (Towards the sun: high, from the left and a little behind, so the buildings' right sides are in
// shade and their shadows spill a little onto the pavement.)
const SM_SUN = new THREE.Vector3(-0.45, 0.85, -0.12).normalize();
const smV = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---- ink: line geometry, nudged per vertex each drawing --------------------------------------
const SM_LINE_VERT = `
attribute float aJit;
uniform float uSeed, uAmp;
uniform vec2 uRes;
varying float vDist;
float smh(float n) { return fract(sin(n * 91.345 + uSeed * 47.13) * 43758.5453); }
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
  gl_Position.xy += (vec2(smh(aJit), smh(aJit + 17.1)) - 0.5) * uAmp * 2.0 / uRes * gl_Position.w;
}`;
const SM_LINE_FRAG = `
uniform vec3 uCol, uPaper;
uniform float uNear, uFar;
varying float vDist;
void main() { gl_FragColor = vec4(mix(uCol, uPaper, smoothstep(uNear, uFar, vDist) * 0.85), 1.0); }`;
const smSeed = { value: 0 }, smRes = { value: new THREE.Vector2(256, 122) };
function smLineMat(col: THREE.Color, near: number, far: number) {
  return new THREE.ShaderMaterial({
    vertexShader: SM_LINE_VERT, fragmentShader: SM_LINE_FRAG,
    uniforms: { uSeed: smSeed, uRes: smRes, uAmp: { value: 1.1 }, uCol: { value: col }, uPaper: { value: SM_PAPER }, uNear: { value: near }, uFar: { value: far } },
  });
}

// An ink drawing in progress: segments, each end with its own nudge.
class SMInk {
  pos: number[] = []; jit: number[] = [];
  constructor(public rnd: () => number) {}
  seg(a: THREE.Vector3, b: THREE.Vector3, over = 0) {
    if (over) { const d = b.clone().sub(a).normalize(); a = a.clone().addScaledVector(d, -over * (0.4 + this.rnd())); b = b.clone().addScaledVector(d, over * (0.4 + this.rnd())); }
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z); this.jit.push(this.rnd() * 100, this.rnd() * 100);
  }
  // A long line in pieces, so it wanders a little.
  long(a: THREE.Vector3, b: THREE.Vector3, step = 4, over = 0) {
    const n = Math.max(1, Math.round(a.distanceTo(b) / step));
    for (let i = 0; i < n; i++) this.seg(a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 1) / n), i === 0 || i === n - 1 ? over / 2 : 0);
  }
  poly(p: THREE.Vector3[], closed = false, over = 0) {
    for (let i = 0; i + 1 < p.length; i++) this.seg(p[i], p[i + 1], over);
    if (closed) this.seg(p[p.length - 1], p[0], over);
  }
  // The four edges of the parallelogram o, o+U, o+U+V, o+V, overshooting their corners.
  quad(o: THREE.Vector3, U: THREE.Vector3, V: THREE.Vector3, over = 0.12) {
    const a = o, b = o.clone().add(U), c = b.clone().add(V), d = o.clone().add(V);
    this.seg(a, b, over); this.seg(b, c, over); this.seg(c, d, over); this.seg(d, a, over);
  }
  // A wobbly loop round c in the plane of u and w, `turns` times round (a scribble past 1).
  loop(c: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3, r: number, wob = 0.08, turns = 1, n = 18) {
    const ph = this.rnd() * 6.3, k = 2 + Math.floor(this.rnd() * 3), pts: THREE.Vector3[] = [], m = Math.round(n * turns);
    for (let i = 0; i <= m; i++) {
      const a = i / n * Math.PI * 2, rr = r * (1 + wob * Math.sin(k * a + ph) + wob * 0.6 * (this.rnd() - 0.5)) * (1 + 0.04 * i / n);
      pts.push(c.clone().addScaledVector(u, Math.cos(a) * rr).addScaledVector(w, Math.sin(a) * rr));
    }
    this.poly(pts);
  }
  // Hatching across the parallelogram o, U, V: strokes at 45 degrees (`s` 1 or -1) `gap` metres
  // apart, each trimmed a little at its ends, a few left out.
  hatch(o: THREE.Vector3, U: THREE.Vector3, V: THREE.Vector3, gap: number, s = 1, drop = 0.08) {
    const lu = U.length(), lv = V.length(), dc = gap * Math.SQRT2;
    const c0 = s > 0 ? -lv : 0, c1 = s > 0 ? lu : lu + lv;
    for (let c = c0 + dc * this.rnd(); c < c1; c += dc) {
      if (this.rnd() < drop) continue;
      let x0 = s > 0 ? Math.max(0, c) : Math.max(0, c - lv), x1 = s > 0 ? Math.min(lu, c + lv) : Math.min(lu, c);
      const L = x1 - x0; if (L < 0.15) continue;
      x0 += L * 0.12 * this.rnd(); x1 -= L * 0.12 * this.rnd();
      const at = (x: number) => { const y = s > 0 ? x - c : c - x; return o.clone().addScaledVector(U, x / lu).addScaledVector(V, y / lv); };
      this.seg(at(x0), at(x1));
    }
  }
  // Squiggle lettering along a line from a, `len` long in direction u, `h` tall (up v).
  squiggle(a: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, len: number, h: number) {
    const pts: THREE.Vector3[] = []; let x = 0;
    while (x < len) {
      const tall = this.rnd() < 0.3 ? 1 : 0.55, w = 0.12 + this.rnd() * 0.1;
      pts.push(a.clone().addScaledVector(u, x).addScaledVector(v, 0.05 * h));
      pts.push(a.clone().addScaledVector(u, x + w * 0.4).addScaledVector(v, tall * h));
      pts.push(a.clone().addScaledVector(u, x + w).addScaledVector(v, 0.1 * h));
      x += w; if (this.rnd() < 0.18) x += 0.25;   // (a space between words)
    }
    this.poly(pts);
  }
  build(mat: THREE.Material): THREE.LineSegments {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aJit", new THREE.Float32BufferAttribute(this.jit, 1));
    const l = new THREE.LineSegments(g, mat); l.frustumCulled = false; return l;
  }
}

// ---- fills ------------------------------------------------------------------------------------
const smFill = (col: THREE.Color) => new THREE.MeshBasicMaterial({ color: col, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide });
function smBox(parent: THREE.Object3D, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(m); return m;
}
// A flat polygon (convex, its points in order).
function smPoly(parent: THREE.Object3D, mat: THREE.Material, pts: THREE.Vector3[]) {
  const p: number[] = [];
  for (let i = 1; i + 1 < pts.length; i++) for (const q of [pts[0], pts[i], pts[i + 1]]) p.push(q.x, q.y, q.z);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  parent.add(new THREE.Mesh(g, mat));
}
// A box's twelve edges in ink.
function smBoxEdges(k: SMInk, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, over = 0.15) {
  for (const y of [y0, y1]) for (const z of [z0, z1]) k.seg(smV(x0, y, z), smV(x1, y, z), over);
  for (const x of [x0, x1]) for (const z of [z0, z1]) k.seg(smV(x, y0, z), smV(x, y1, z), over);
  for (const x of [x0, x1]) for (const y of [y0, y1]) k.seg(smV(x, y, z0), smV(x, y, z1), over);
}

// ---- the street -------------------------------------------------------------------------------
function smStreet(root: THREE.Object3D, ink: SMInk, chalk: SMInk, far: SMInk, X0: number, X1: number) {
  const rnd = ink.rnd, paper = smFill(SM_PAPER), black = smFill(SM_INK), F = SM_FRONT;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 400, 400), paper);
  ground.rotation.x = -Math.PI / 2; ground.position.set((X0 + X1) / 2, 0, 0); root.add(ground);
  // Kerbs, a dashed middle, the pavements' joints, a manhole now and then.
  for (const z of [-5, 5]) { ink.long(smV(X0, 0.15, z), smV(X1, 0.15, z), 5); ink.long(smV(X0, 0, z + Math.sign(z) * -0.12), smV(X1, 0, z + Math.sign(z) * -0.12), 7); }
  for (let x = X0; x < X1; x += 9) ink.seg(smV(x, 0.01, -0.05), smV(x + 3, 0.01, -0.05));
  for (let x = X0; x < X1; x += 3) { if (rnd() < 0.55) ink.seg(smV(x, 0.16, F + 0.1), smV(x, 0.16, -5.1)); if (rnd() < 0.4) ink.seg(smV(x, 0.16, 5.1), smV(x, 0.16, 8.5)); }
  for (let x = X0 + 10; x < X1; x += 23 + rnd() * 20) ink.loop(smV(x, 0.02, -2.6), smV(1, 0, 0), smV(0, 0, 1), 0.45, 0.04);
  // Near lampposts and the odd hydrant, which the camera passes close.
  for (let x = X0 + 6; x < X1; x += 22) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.6, 8), paper); pole.position.set(x, 2.3, 5.7); root.add(pole);
    ink.seg(smV(x - 0.1, 0.1, 5.75), smV(x - 0.08, 4.6, 5.75)); ink.seg(smV(x + 0.1, 0.1, 5.75), smV(x + 0.08, 4.6, 5.75));
    ink.poly([smV(x, 4.6, 5.7), smV(x, 5.0, 5.5), smV(x, 5.05, 4.6)]);
    smBox(root, black, x - 0.18, x + 0.18, 4.7, 4.95, 4.3, 4.8);
    if (rnd() < 0.5) { const hx = x + 9; smBox(root, paper, hx - 0.18, hx + 0.18, 0, 0.6, 6.1, 6.45); smBoxEdges(ink, hx - 0.18, hx + 0.18, 0.15, 0.6, 6.1, 6.45, 0.05); ink.loop(smV(hx, 0.7, 6.28), smV(1, 0, 0), smV(0, 0, 1), 0.16, 0.05); }
  }
  // The buildings along the far side, and trees between some of them.
  let x = X0;
  while (x < X1) {
    const w = 7 + rnd() * 5, kind = rnd(), floors = kind < 0.3 ? 2 : 2 + Math.floor(rnd() * 3.2), shop = kind >= 0.3 && rnd() < 0.6;
    const gf = shop ? 3.8 : 3.2, h = gf + (floors - 1) * 3.2, gable = kind < 0.3, x0 = x, x1 = x + w, D = 12;
    smBox(root, paper, x0, x1, 0, h, F - D, F);
    smBoxEdges(ink, x0, x1, 0, h, F - D, F, 0.25);
    // The right side is in shade: hatched.
    ink.hatch(smV(x1 + 0.01, 0, F), smV(0, 0, -D), smV(0, h, 0), 0.42, 1);
    // Its shadow, spilling over the pavement.
    const sh = smV(-SM_SUN.x / SM_SUN.y * h, 0, -SM_SUN.z / SM_SUN.y * h);
    ink.hatch(smV(x0, 0.17, F + 0.02), smV(w, 0, 0), sh, 0.38, -1, 0.15);
    const fz = F + 0.02;
    if (gable) {
      const ax = (x0 + x1) / 2, top = h + w * 0.38, ov = 0.4;
      smPoly(root, paper, [smV(x0, h, F), smV(x1, h, F), smV(ax, top, F)]);
      smPoly(root, paper, [smV(x0 - ov, h - 0.3, F + ov), smV(ax, top, F + ov), smV(ax, top, F - D), smV(x0 - ov, h - 0.3, F - D)]);
      smPoly(root, paper, [smV(x1 + ov, h - 0.3, F + ov), smV(ax, top, F + ov), smV(ax, top, F - D), smV(x1 + ov, h - 0.3, F - D)]);
      ink.poly([smV(x0 - ov, h - 0.3, F + ov), smV(ax, top, F + ov), smV(x1 + ov, h - 0.3, F + ov)], false, 0.2);
      ink.seg(smV(ax, top, F + ov), smV(ax, top, F - D), 0.2);
      ink.hatch(smV(ax, top, F + ov), smV(0, 0, -D - ov), smV(x1 + ov - ax, -0.3 - w * 0.38, 0), 0.4, -1);
      ink.loop(smV(ax, h + w * 0.15, fz), smV(1, 0, 0), smV(0, 1, 0), 0.4, 0.05);   // (a round attic window)
    } else {
      ink.seg(smV(x0 - 0.25, h - 0.45, fz), smV(x1 + 0.25, h - 0.45, fz), 0.1);   // (the cornice)
      for (let dx = x0 + 0.4; dx < x1 - 0.3; dx += 0.55) ink.seg(smV(dx, h - 0.45, fz), smV(dx, h - 0.7, fz));
      if (h > 10 && rnd() < 0.45) smWaterTower(root, ink, x0 + w * (0.3 + rnd() * 0.4), h, F - 6, paper);
    }
    // Windows on the upper floors: a frame, a sill, some with glints, a few dark.
    for (let f = 1; f < floors; f++) {
      const y = gf + (f - 1) * 3.2 + 0.85, n = Math.max(1, Math.floor((w - 1) / 2.3));
      for (let i = 0; i < n; i++) {
        const cx = x0 + (i + 0.5) * w / n, ww = 1.1, wh = 1.75;
        if (rnd() < 0.12) { smPoly(root, black, [smV(cx - ww / 2, y, fz), smV(cx + ww / 2, y, fz), smV(cx + ww / 2, y + wh, fz), smV(cx - ww / 2, y + wh, fz)]); chalk.seg(smV(cx + 0.1, y + wh - 0.25, fz + 0.01), smV(cx + 0.35, y + wh - 0.5, fz + 0.01)); }
        else {
          ink.quad(smV(cx - ww / 2, y, fz), smV(ww, 0, 0), smV(0, wh, 0), 0.08);
          if (rnd() < 0.5) { ink.seg(smV(cx + 0.05, y + wh - 0.2, fz), smV(cx + 0.35, y + wh - 0.5, fz)); ink.seg(smV(cx + 0.25, y + wh - 0.15, fz), smV(cx + 0.45, y + wh - 0.35, fz)); }
          else if (rnd() < 0.4) ink.seg(smV(cx, y, fz), smV(cx, y + wh, fz));
        }
        ink.seg(smV(cx - ww / 2 - 0.15, y - 0.08, fz), smV(cx + ww / 2 + 0.15, y - 0.08, fz));
      }
    }
    // A few clusters of brick ticks.
    for (let b = 0; b < 2 + Math.floor(rnd() * 3); b++) {
      const bx = x0 + 0.5 + rnd() * (w - 1.5), by = 0.6 + rnd() * (h - 1.5);
      for (let r = 0; r < 3; r++) { const ox = (r % 2) * 0.22; ink.seg(smV(bx + ox, by + r * 0.16, fz), smV(bx + ox + 0.32, by + r * 0.16, fz)); if (rnd() < 0.7) ink.seg(smV(bx + ox + 0.45, by + r * 0.16, fz), smV(bx + ox + 0.77, by + r * 0.16, fz)); }
    }
    if (shop) smShopfront(root, ink, chalk, x0, x1, paper, black);
    else {
      // A front door up a stoop.
      const dx = x0 + 0.9 + rnd() * (w - 2.8);
      ink.quad(smV(dx, 0.6, fz), smV(1.1, 0, 0), smV(0, 2.2, 0), 0.06); ink.quad(smV(dx + 0.2, 1.0, fz), smV(0.7, 0, 0), smV(0, 0.7, 0), 0); ink.quad(smV(dx + 0.2, 1.9, fz), smV(0.7, 0, 0), smV(0, 0.7, 0), 0);
      for (let st = 0; st < 3; st++) { smBox(root, paper, dx - 0.3, dx + 1.4, 0, 0.2 * (3 - st), F, F + 0.35 * (st + 1)); ink.seg(smV(dx - 0.3, 0.2 * (3 - st), F + 0.35 * (st + 1)), smV(dx + 1.4, 0.2 * (3 - st), F + 0.35 * (st + 1)), 0.05); }
      // Lower windows.
      for (const cx of [x0 + 0.9, x1 - 2.0]) if (Math.abs(cx - dx) > 1.6) ink.quad(smV(cx, 1.0, fz), smV(1.1, 0, 0), smV(0, 1.6, 0), 0.08);
    }
    x = x1;
    if (rnd() < 0.3) { smTree(root, ink, x + 1.6, paper); x += 3.2; }
  }
  // The skyline beyond, faint: tall blocks drawn as outlines with a few window bands.
  for (let sx = X0 - 60; sx < X1 + 120; sx += 14 + rnd() * 18) {
    const w = 9 + rnd() * 8, h = 22 + rnd() * 30, z = -55 - rnd() * 35;
    smBox(root, paper, sx, sx + w, 0, h, z - 10, z);
    smBoxEdges(far, sx, sx + w, 0, h, z - 10, z, 0.6);
    for (let y = h - 4; y > 8; y -= 3 + rnd() * 5) if (rnd() < 0.5) far.seg(smV(sx, y, z + 0.05), smV(sx + w, y, z + 0.05));
    far.hatch(smV(sx + w + 0.05, 0, z), smV(0, 0, -10), smV(0, h, 0), 1.6, 1, 0.3);
  }
}

function smWaterTower(root: THREE.Object3D, ink: SMInk, x: number, roof: number, z: number, paper: THREE.Material) {
  const leg = 2.2, r = 1.3, th = 2.4, y0 = roof + leg, y1 = y0 + th;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(r, r, th, 16), paper); tank.position.set(x, (y0 + y1) / 2, z); root.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 1.12, 1.1, 16), paper); cap.position.set(x, y1 + 0.55, z); root.add(cap);
  for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) ink.seg(smV(x + lx * r * 0.8, roof, z + lz * r * 0.8), smV(x + lx * r * 0.7, y0, z + lz * r * 0.7));
  ink.seg(smV(x - r * 0.75, roof + 1.0, z + r * 0.75), smV(x + r * 0.75, roof + 1.6, z + r * 0.75));
  for (const y of [y0 + 0.5, y1 - 0.5]) ink.loop(smV(x, y, z), smV(1, 0, 0), smV(0, 0, 1), r + 0.02, 0.01);
  for (const a of [-0.5, 0.1, 0.6]) ink.seg(smV(x + Math.sin(a) * r, y0, z + Math.cos(a) * r), smV(x + Math.sin(a) * r, y1, z + Math.cos(a) * r));
  ink.hatch(smV(x + r * 0.35, y0, z + r * 0.95), smV(r * 0.6, 0, -r * 0.5), smV(0, th, 0), 0.32, 1, 0.1);
}

function smShopfront(root: THREE.Object3D, ink: SMInk, chalk: SMInk, x0: number, x1: number, paper: THREE.Material, black: THREE.Material) {
  const F = SM_FRONT, fz = F + 0.02, w = x1 - x0, rnd = ink.rnd;
  // The display window and the dark doorway.
  ink.quad(smV(x0 + 0.7, 0.5, fz), smV(w - 3.2, 0, 0), smV(0, 2.1, 0), 0.1);
  ink.seg(smV(x0 + 0.7 + (w - 3.2) / 2, 0.5, fz), smV(x0 + 0.7 + (w - 3.2) / 2, 2.6, fz));
  ink.seg(smV(x0 + 1.2, 2.3, fz), smV(x0 + 1.7, 1.8, fz)); ink.seg(smV(x0 + 1.4, 2.4, fz), smV(x0 + 2.1, 1.7, fz));
  smPoly(root, black, [smV(x1 - 2.1, 0, fz), smV(x1 - 0.9, 0, fz), smV(x1 - 0.9, 2.5, fz), smV(x1 - 2.1, 2.5, fz)]);
  chalk.seg(smV(x1 - 1.85, 0.3, fz + 0.01), smV(x1 - 1.85, 2.2, fz + 0.01));
  // A striped awning with a scalloped edge, and its shadow on the wall under it.
  const ay = 3.05, by = 2.55, out = 1.5, az = F + out;
  smPoly(root, paper, [smV(x0 + 0.2, ay, F), smV(x1 - 0.2, ay, F), smV(x1 - 0.2, by, az), smV(x0 + 0.2, by, az)]);
  smPoly(root, paper, [smV(x0 + 0.2, by, az), smV(x1 - 0.2, by, az), smV(x1 - 0.2, by - 0.28, az), smV(x0 + 0.2, by - 0.28, az)]);
  ink.seg(smV(x0 + 0.2, ay, F + 0.01), smV(x1 - 0.2, ay, F + 0.01), 0.1); ink.seg(smV(x0 + 0.2, by, az), smV(x1 - 0.2, by, az), 0.1);
  for (const ex of [x0 + 0.2, x1 - 0.2]) ink.poly([smV(ex, ay, F), smV(ex, by, az), smV(ex, by - 0.28, az)]);
  for (let sx = x0 + 0.7; sx < x1 - 0.4; sx += 0.5) ink.seg(smV(sx, ay - 0.01, F + 0.02), smV(sx, by - 0.01, az + 0.01));
  const sc: THREE.Vector3[] = [];
  for (let sx = x0 + 0.2; sx <= x1 - 0.2 + 1e-6; sx += 0.1) { const ph = ((sx - x0 - 0.2) / 0.5) % 1; sc.push(smV(sx, by - 0.28 - 0.12 * Math.sin(ph * Math.PI), az + 0.01)); }
  ink.poly(sc);
  ink.hatch(smV(x0 + 0.25, 1.9, fz), smV(w - 0.5, 0, 0), smV(0, 0.62, 0), 0.26, 1, 0.1);
  // The sign board over it, lettered in squiggles.
  ink.quad(smV(x0 + 0.6, 3.25, fz), smV(w - 1.2, 0, 0), smV(0, 0.6, 0), 0.1);
  ink.squiggle(smV(x0 + 1.0 + rnd() * 0.5, 3.36, fz), smV(1, 0, 0), smV(0, 1, 0), w - 2.4 - rnd(), 0.36);
}

function smTree(root: THREE.Object3D, ink: SMInk, x: number, paper: THREE.Material) {
  const z = -6.4, top = 3.4, r = 1.7;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, top, 8), paper); trunk.position.set(x, top / 2, z); root.add(trunk);
  ink.seg(smV(x - 0.17, 0.15, z + 0.2), smV(x - 0.1, top, z + 0.2)); ink.seg(smV(x + 0.19, 0.15, z + 0.2), smV(x + 0.11, top, z + 0.2));
  ink.seg(smV(x, top - 0.4, z + 0.2), smV(x + 0.6, top + 0.3, z + 0.2));
  const c = smV(x, top + r * 0.9, z), crown = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 14, 10), paper); crown.position.copy(c); root.add(crown);
  ink.loop(c.clone().add(smV(0, 0, 0.3)), smV(1, 0, 0), smV(0, 1, 0), r, 0.12, 1.6, 22);
  // Leaf marks on its face, and shade hatched low on its right.
  for (let i = 0; i < 7; i++) { const a = ink.rnd() * 6.3, d = r * 0.55 * Math.sqrt(ink.rnd()), p = c.clone().add(smV(Math.cos(a) * d, Math.sin(a) * d, r * 0.85)); ink.poly([p, p.clone().add(smV(0.15, 0.12, 0)), p.clone().add(smV(0.3, 0, 0))]); }
  ink.hatch(c.clone().add(smV(0.1, -r * 0.8, r * 0.9)), smV(r * 0.75, 0, -0.3), smV(0.2, r * 0.75, -0.2), 0.22, -1, 0.1);
}

// ---- the truck: a cab-over box truck, its front at x 0, facing +x ------------------------------
function smTruck(ink: SMInk, chalk: SMInk) {
  const g = new THREE.Group(), paper = smFill(SM_PAPER), black = smFill(SM_INK), wheels: THREE.Object3D[] = [];
  const CZ = 1.15, BZ = 1.27;
  smBox(g, paper, -2.2, 0, 0.55, 2.85, -CZ, CZ); smBoxEdges(ink, -2.2, 0, 0.55, 2.85, -CZ, CZ, 0.1);
  smBox(g, paper, -8.4, -2.35, 0.8, 3.95, -BZ, BZ); smBoxEdges(ink, -8.4, -2.35, 0.8, 3.95, -BZ, BZ, 0.18);
  smBox(g, black, -8.0, -1.0, 0.45, 0.8, -1.0, 1.0);
  // Cab glass (solid black, with chalk glints), door, lamps, grille, bumper, mirror.
  smPoly(g, black, [smV(0.01, 1.75, -1.0), smV(0.01, 1.75, 1.0), smV(0.01, 2.6, 1.0), smV(0.01, 2.6, -1.0)]);
  chalk.seg(smV(0.03, 2.45, 0.6), smV(0.03, 2.0, 0.95)); chalk.seg(smV(0.03, 2.5, 0.3), smV(0.03, 1.9, 0.85));
  smPoly(g, black, [smV(-1.25, 1.75, CZ + 0.01), smV(-0.25, 1.75, CZ + 0.01), smV(-0.25, 2.55, CZ + 0.01), smV(-1.25, 2.55, CZ + 0.01)]);
  chalk.seg(smV(-0.85, 2.45, CZ + 0.02), smV(-0.5, 2.0, CZ + 0.02));
  ink.quad(smV(-1.4, 0.65, CZ + 0.01), smV(1.25, 0, 0), smV(0, 2.0, 0), 0.05); ink.seg(smV(-1.25, 1.5, CZ + 0.02), smV(-1.0, 1.5, CZ + 0.02));
  for (const z of [-0.78, 0.78]) ink.loop(smV(0.02, 1.0, z), smV(0, 0, 1), smV(0, 1, 0), 0.17, 0.03);
  for (let i = 0; i < 4; i++) ink.seg(smV(0.02, 0.9 + i * 0.13, -0.45), smV(0.02, 0.9 + i * 0.13, 0.45));
  smBox(g, paper, -0.1, 0.18, 0.5, 0.75, -CZ - 0.05, CZ + 0.05); smBoxEdges(ink, -0.1, 0.18, 0.5, 0.75, -CZ - 0.05, CZ + 0.05, 0.05);
  ink.poly([smV(-0.2, 2.2, CZ), smV(0.15, 2.35, CZ + 0.35)]); smBox(g, black, 0.08, 0.2, 1.95, 2.5, CZ + 0.3, CZ + 0.45);
  // The box: bands, panel seams, its name lettered on (on a plane painted at the first frame).
  for (const y of [1.05, 3.7]) ink.long(smV(-8.4, y, BZ + 0.01), smV(-2.35, y, BZ + 0.01), 3);
  for (let x = -7.2; x < -2.5; x += 1.2) { ink.seg(smV(x, 3.7, BZ + 0.01), smV(x, 3.95, BZ + 0.01)); ink.seg(smV(x, 0.8, BZ + 0.01), smV(x, 1.05, BZ + 0.01)); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.2), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, depthWrite: false }));
  sign.position.set(-5.4, 2.38, BZ + 0.02); g.add(sign);
  // Arches over the wheels and the wheels themselves: black tyres, a paper hub with spokes.
  for (const wx of [-1.15, -6.4, -7.45]) {
    const arch: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; arch.push(smV(wx + Math.cos(a) * 0.68, 0.5 + Math.sin(a) * 0.55, (wx > -2 ? CZ : BZ) + 0.01)); }
    ink.poly(arch);
    const wheel = new THREE.Group(); wheel.position.set(wx, 0.5, 0);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.3, 18), black); tyre.rotation.x = Math.PI / 2; wheel.add(tyre);
    const hub = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), paper); hub.position.z = 1.16; wheel.add(hub);
    const sp = new SMInk(chalk.rnd); for (let i = 0; i < 3; i++) { const a = i * 2.1; sp.seg(smV(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 1.17), smV(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 1.17)); }
    wheel.add(sp.build(smChalkMat!)); wheels.push(wheel); g.add(wheel);
  }
  // Its shadow on the road beneath, hatched.
  ink.hatch(smV(-8.2, 0.02, -1.0), smV(8.6, 0, 0), smV(0.6, 0, 2.6), 0.3, -1, 0.05);
  return { g, wheels, sign };
}

let smChalkMat: THREE.ShaderMaterial | null = null;

// ---- the post-pass: silhouettes, heavier near; the boil; the paper's grain ---------------------
const SM_POST_FRAG = `
precision highp float;
uniform sampler2D uColor, uDepth;
uniform vec2 uRes;
uniform float uSeed;
uniform vec3 uInk;
varying vec2 vUv;
uniform vec2 uNF;   // (the camera's near and far)
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.31) * 43758.5453); }
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float invZ(vec2 uv) { vec2 c = uNF; float d = texture2D(uDepth, uv).r; return (c.y - d * (c.y - c.x)) / (c.x * c.y); }
float sil(vec2 uv, vec2 o, float iz) { return max(iz - invZ(uv + o), 0.0) / iz; }
void main() {
  vec2 px = 1.0 / uRes, frag = vUv * uRes;
  vec2 wob = (vec2(vnoise(frag / 7.0), vnoise(frag / 7.0 + 31.7)) - 0.5) * 1.3 * px;
  vec2 uv = vUv + wob;
  vec3 col = texture2D(uColor, uv).rgb;
  float iz = invZ(uv), z = 1.0 / iz;
  float s = max(max(sil(uv, vec2(px.x, 0.0), iz), sil(uv, -vec2(px.x, 0.0), iz)), max(sil(uv, vec2(0.0, px.y), iz), sil(uv, -vec2(0.0, px.y), iz)));
  // (Near the camera, the truck included, the outline is two pixels thick.)
  if (z < 22.0) s = max(s, max(max(sil(uv, vec2(2.0 * px.x, 0.0), iz), sil(uv, -vec2(2.0 * px.x, 0.0), iz)), sil(uv, vec2(0.0, 2.0 * px.y), iz)));
  float line = smoothstep(0.12, 0.3, s) * mix(1.0, 0.25, smoothstep(30.0, 110.0, z)) * step(0.07, hash(floor(frag / 2.0)));
  col = mix(col, uInk, line);
  col *= 0.97 + 0.06 * grain(floor(frag));
  gl_FragColor = vec4(col, 1.0);
}`;

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  const W = sys.width, H = sys.height;
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera;
  let rt: THREE.WebGLRenderTarget, post: THREE.ShaderMaterial, quad: THREE.Mesh, qcam: THREE.OrthographicCamera;
  let truck: ReturnType<typeof smTruck>, speed: THREE.LineSegments | null = null, puffs: THREE.LineSegments | null = null, sky: THREE.Group;
  let inkMat: THREE.ShaderMaterial, skyMat: THREE.ShaderMaterial, painted = false, drawing = -1;
  const puffList: { x: number; t: number }[] = [];
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(W, H, false);
      scene = new THREE.Scene();
      cam = new THREE.PerspectiveCamera(26, W / H, 0.5, 400); smRes.value.set(W, H);
      inkMat = smLineMat(SM_INK, 28, 115); skyMat = smLineMat(SM_INK, 1e4, 2e4);
      smChalkMat = smLineMat(SM_PAPER, 1e4, 2e4);
      const farMat = smLineMat(SM_INK, 25, 160);
      const rnd = mulberry32(20261130), ink = new SMInk(rnd), chalk = new SMInk(rnd), far = new SMInk(rnd);
      smStreet(scene, ink, chalk, far, -60, 170);
      const tk = new SMInk(rnd), tc = new SMInk(rnd);
      truck = smTruck(tk, tc); truck.g.add(tk.build(inkMat), tc.build(smChalkMat)); truck.g.position.z = SM_TRUCK_Z; scene.add(truck.g);
      scene.add(ink.build(inkMat), chalk.build(smChalkMat), far.build(farMat));
      // The sky: a ringed sun, a few clouds, birds; it keeps its place on the wide panel's camera.
      sky = new THREE.Group(); const sk = new SMInk(rnd), X = smV(1, 0, 0), Y = smV(0, 1, 0);
      const sun = smV(62, 50, -200); sk.loop(sun, X, Y, 7, 0.03, 1.15);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.2; sk.seg(sun.clone().add(smV(Math.cos(a) * 10, Math.sin(a) * 10, 0)), sun.clone().add(smV(Math.cos(a) * 14, Math.sin(a) * 14, 0))); }
      for (const [cx, cy, s] of [[-50, 44, 1], [20, 52, 0.8], [120, 40, 1.2]]) {
        const pts: THREE.Vector3[] = [], n = 4;
        for (let b = 0; b < n; b++) for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8, bx = (b - (n - 1) / 2) * 7 * s, rr = (b === 1 || b === 2 ? 6 : 4.2) * s; pts.push(smV(cx + bx - Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.9, -200)); }
        sk.poly(pts); sk.long(smV(cx - 3.5 * 7 * s / 2 - 4 * s, cy, -200), smV(cx + 3.5 * 7 * s / 2 + 4 * s, cy, -200), 6);
      }
      sky.add(sk.build(skyMat)); scene.add(sky);
      // The post-pass.
      const depth = new THREE.DepthTexture(W, H, THREE.FloatType);
      rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthTexture: depth, depthBuffer: true });
      post = new THREE.ShaderMaterial({
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: SM_POST_FRAG,
        depthTest: false, depthWrite: false,
        uniforms: { uColor: { value: rt.texture }, uDepth: { value: depth }, uRes: { value: new THREE.Vector2(W, H) }, uSeed: { value: 0 }, uInk: { value: SM_INK },
          uNF: { value: new THREE.Vector2() } },
      });
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false; qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    },
    render(ctx, f) {
      const t = f.t;
      if (!painted) {
        captureCanvasClass(ctx); painted = true;
        const { canvas, g } = makeCanvas(540, 220);
        g.fillStyle = "#1f1f26"; g.textAlign = "center"; g.textBaseline = "middle";
        g.font = "bold 110px sans-serif"; g.fillText("LONG DAY", 270, 100);
        g.fillRect(60, 175, 420, 8);
        const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
        (truck.sign.material as THREE.MeshBasicMaterial).map = tex; (truck.sign.material as THREE.MeshBasicMaterial).needsUpdate = true;
      }
      const tx = -12 + SM_SPEED * t, d = Math.floor(t * SM_DRAWINGS);
      truck.g.position.set(tx, 0.035 * Math.sin(d * 1.7), SM_TRUCK_Z);
      for (const w of truck.wheels) w.rotation.z = -SM_SPEED * t / 0.5;
      if (d !== drawing) {
        drawing = d; smSeed.value = d % 89;
        // Speed lines behind the truck and puffs of dust off its back wheels, drawn anew.
        const rnd = mulberry32(d * 7919 + 3), k = new SMInk(rnd);
        for (let i = 0; i < 9; i++) { const y = 0.7 + rnd() * 3.1, x0 = -8.8 - rnd() * 1.2, L = 1.5 + rnd() * 5; k.seg(smV(x0, y, 1.3), smV(x0 - L, y + (rnd() - 0.5) * 0.1, 1.3)); }
        for (let i = 0; i < 3; i++) { const y = 0.9 + rnd() * 2.6; k.seg(smV(0.6 + rnd() * 0.5, y, 1.0), smV(1.4 + rnd(), y, 1.0)); }
        if (speed) { truck.g.remove(speed); speed.geometry.dispose(); }
        speed = k.build(inkMat); truck.g.add(speed);
        puffList.push({ x: tx - 7.9, t }); while (puffList.length && t - puffList[0].t > 0.7) puffList.shift();
        const pk = new SMInk(rnd);
        for (const p of puffList) { const a = t - p.t; pk.loop(smV(p.x - a * 1.5, 0.25 + a * 0.6, SM_TRUCK_Z + 1.4), smV(1, 0, 0), smV(0, 1, 0), 0.18 + a * 0.5, 0.2, 1, 10); }
        if (puffs) { scene.remove(puffs); puffs.geometry.dispose(); }
        puffs = pk.build(inkMat); scene.add(puffs);
      }
      // The camera stands across the street and tracks the truck, leaving room ahead of it.
      cam.position.set(tx - 6, 2.2, 22); cam.lookAt(tx - 1, 3.4, -4);
      sky.position.set(cam.position.x, 0, 0);
      r.setRenderTarget(rt); r.setClearColor(SM_PAPER, 1); r.clear(); r.render(scene, cam);
      post.uniforms.uNF.value.set(cam.near, cam.far); post.uniforms.uSeed.value = drawing % 89;
      r.setRenderTarget(null); r.render(quad, qcam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}

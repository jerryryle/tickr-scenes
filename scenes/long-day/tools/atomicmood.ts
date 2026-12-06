// Concept shots for an atomic-age city: four directions, each a short street with an atomic-age
// truck on it. Each direction gets three shots: the street by day from across the road, the
// skyline by day, and the same street at night. Nothing here is used by the game.
// Render it with
//   make tool TOOL=atomicmood SECS=12   -> build/tool/atomicmood/atomicmood.png
// The shots run in the order of AM_CONCEPTS, three a second each.
import * as THREE from "three@0.187.0";
import { captureCanvasClass, makeCanvas } from "../src/canvas.ts";
import { mulberry32 } from "../src/rng.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

type Rnd = () => number;
const PI = Math.PI, Y_UP = new THREE.Vector3(0, 1, 0);

// The toon ramp: three flat bands, as an illustration of the period would paint a face.
const AM_RAMP = (() => {
  const t = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

const AM_SKY_VERT = `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const AM_SKY_FRAG = `uniform vec3 uTop, uBot; varying vec3 vP;
void main() { float h = clamp(vP.y * 2.2, 0.0, 1.0); gl_FragColor = vec4(mix(uBot, uTop, pow(h, 0.7)), 1.0); }`;

interface Sign { m: THREE.MeshToonMaterial; text: string; fg: string; bg: string; w: number; h: number; font: string }

// AMKit holds one concept's world and the materials it shares, and builds its parts.
class AMKit {
  root = new THREE.Group();
  glows: { m: THREE.MeshToonMaterial; day: number; night: number }[] = [];
  signs: Sign[] = [];
  lamps: THREE.Vector3[] = [];
  private mats = new Map<string, THREE.MeshToonMaterial>();
  constructor(public rnd: Rnd) {}

  // m returns a flat toon material; one with a glow colour lights up at night (and by `day` in daylight).
  m(c: number, glow?: number, night = 1, day = 0): THREE.MeshToonMaterial {
    const key = `${c}/${glow}/${night}/${day}`;
    let mt = this.mats.get(key);
    if (!mt) {
      mt = new THREE.MeshToonMaterial({ color: c, gradientMap: AM_RAMP });
      if (glow !== undefined) { mt.emissive = new THREE.Color(glow); this.glows.push({ m: mt, day, night }); }
      this.mats.set(key, mt);
    }
    return mt;
  }
  add(o: THREE.Object3D, p: THREE.Object3D) { p.add(o); return o; }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D = this.root) {
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o;
  }
  // Each of these places a part by its base (box, cyl, lathe) or its centre (ball).
  box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0, p: THREE.Object3D = this.root) {
    const o = this.mesh(new THREE.BoxGeometry(w, h, d), m, p); o.position.set(x, y + h / 2, z); o.rotation.y = ry; return o;
  }
  cyl(rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 24, p: THREE.Object3D = this.root) {
    const o = this.mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, p); o.position.set(x, y + h / 2, z); return o;
  }
  ball(r: number, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, p: THREE.Object3D = this.root) {
    const o = this.mesh(new THREE.SphereGeometry(r, 24, 16), m, p); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o;
  }
  dome(r: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = this.root) {
    const o = this.mesh(new THREE.SphereGeometry(r, 32, 12, 0, PI * 2, 0, PI / 2), m, p); o.position.set(x, y, z); return o;
  }
  lathe(pts: [number, number][], m: THREE.Material, x: number, y: number, z: number, seg = 32, p: THREE.Object3D = this.root) {
    const o = this.mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), m, p); o.position.set(x, y, z); return o;
  }
  // ext extrudes a polygon drawn in the XY plane by `depth` along z, centred on z.
  ext(pts: [number, number][], depth: number, m: THREE.Material, x: number, y: number, z: number, ry = 0, p: THREE.Object3D = this.root) {
    const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2);
    const o = this.mesh(g, m, p); o.position.set(x, y, z); o.rotation.y = ry; return o;
  }
  // plan extrudes a floor plan drawn as (x, z) upwards by `h`.
  plan(pts: [number, number][], h: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = this.root) {
    const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, -b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 16 }); g.rotateX(-PI / 2);
    const o = this.mesh(g, m, p); o.position.set(x, y, z); return o;
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, p: THREE.Object3D = this.root) {
    const d = b.clone().sub(a), L = d.length();
    const o = this.mesh(new THREE.CylinderGeometry(r, r, L, 8), m, p);
    o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(Y_UP, d.normalize()); return o;
  }
  tube(pts: THREE.Vector3[], r: number, m: THREE.Material, p: THREE.Object3D = this.root) {
    return this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 8), m, p);
  }
  ring(R: number, r: number, m: THREE.Material, x: number, y: number, z: number, rx = PI / 2, ry = 0, p: THREE.Object3D = this.root) {
    const o = this.mesh(new THREE.TorusGeometry(R, r, 8, 48), m, p); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); return o;
  }
  // starburst: thin spokes out of a centre, each tipped with a bead.
  starburst(r: number, m: THREE.Material, x: number, y: number, z: number, n = 14, p: THREE.Object3D = this.root) {
    const c = new THREE.Vector3(x, y, z);
    for (let i = 0; i < n; i++) {
      const u = this.rnd() * 2 - 1, a = this.rnd() * PI * 2, s = Math.sqrt(1 - u * u);
      const d = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)), L = r * (0.6 + 0.4 * this.rnd());
      const tip = c.clone().addScaledVector(d, L);
      this.rod(c, tip, r * 0.035, m, p); this.ball(r * 0.09, m, tip.x, tip.y, tip.z, 1, 1, 1, p);
    }
    this.ball(r * 0.16, m, x, y, z, 1, 1, 1, p);
  }
  atom(r: number, nucleus: THREE.Material, orbit: THREE.Material, x: number, y: number, z: number) {
    this.ball(r * 0.3, nucleus, x, y, z);
    for (const a of [0, PI / 3, -PI / 3]) { const o = this.ring(r, r * 0.05, orbit, x, y, z, PI / 2, 0); o.rotation.set(PI / 2 + 0.2, a, 0, "YXZ"); }
  }
  // sign: a board with lettering painted on the first frame; the lettering glows at night.
  sign(text: string, w: number, h: number, fg: string, bg: string, x: number, y: number, z: number, ry = 0, font = "bold", p: THREE.Object3D = this.root) {
    const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: AM_RAMP, emissive: 0xffffff });
    this.glows.push({ m, day: 0, night: 0.85 }); this.signs.push({ m, text, fg, bg, w, h, font });
    const o = this.mesh(new THREE.PlaneGeometry(w, h), m, p); o.position.set(x, y, z); o.rotation.y = ry;
    const back = this.mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.12), this.m(0x30303a), p);
    back.position.set(x, y, z).addScaledVector(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), -0.07); back.rotation.y = ry;
    return o;
  }
  lamp(x: number, y: number, z: number) { this.lamps.push(new THREE.Vector3(x, y, z)); }
}

// ---- pieces every concept uses ------------------------------------------------------------------
interface StreetLook { ground: number; road: number; pave: number; dash: number; dashGlow?: number; kerb: number }
function amStreet(k: AMKit, s: StreetLook) {
  const g = k.mesh(new THREE.PlaneGeometry(2000, 2000), k.m(s.ground)); g.rotation.x = -PI / 2;
  k.box(400, 0.02, 8, k.m(s.road), 0, 0, 0);
  for (const z of [-6, 6]) { k.box(400, 0.15, 4, k.m(s.pave), 0, 0, z); k.box(400, 0.17, 0.25, k.m(s.kerb), 0, 0, z - Math.sign(z) * 2); }
  const dm = s.dashGlow !== undefined ? k.m(s.dash, s.dashGlow, 1, 0.3) : k.m(s.dash);
  for (let x = -100; x < 140; x += 6) k.box(3, 0.03, 0.18, dm, x, 0, 0);
}

interface TruckLook { cab: number; box: number; stripe: number; trim: number; hover?: boolean }
function amTruck(k: AMKit, t: TruckLook, x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, t.hover ? 0.55 : 0, z); k.root.add(g);
  const dark = k.m(0x26262c), chrome = k.m(0xe4e8ec), glass = k.m(0x86c9dc, 0xbfe8ff, 0.4), cab = k.m(t.cab), box = k.m(t.box), stripe = k.m(t.stripe), trim = k.m(t.trim);
  k.box(8.4, 0.45, 2.1, dark, -0.6, 0.5, 0, 0, g);
  if (t.hover) {
    k.box(8.6, 0.5, 2.4, trim, -0.6, 0.15, 0, 0, g);
    const gl = k.m(0x7ff6ff, 0x7ff6ff, 1.2, 0.8);
    for (const wx of [2.6, -1.0, -3.6]) { const o = k.cyl(0.85, 0.85, 0.08, gl, wx, 0.04, 0, 24, g); o.scale.z = 1.25; }
  } else {
    for (const wx of [2.6, -2.4, -3.5]) for (const wz of [-1.05, 1.05]) {
      const w = k.cyl(0.5, 0.5, 0.34, dark, wx, 0, wz, 20, g); w.rotation.x = PI / 2; w.position.y = 0.5;
      const ww = k.cyl(0.3, 0.3, 0.36, k.m(0xf4f0e6), wx, 0, wz, 20, g); ww.rotation.x = PI / 2; ww.position.y = 0.5;
      const hub = k.cyl(0.14, 0.14, 0.38, chrome, wx, 0, wz, 12, g); hub.rotation.x = PI / 2; hub.position.y = 0.5;
    }
  }
  // The cab: a rounded nose under a bubble windscreen.
  k.box(1.9, 1.6, 2.3, cab, 2.45, 0.95, 0, 0, g);
  k.ball(1.18, cab, 3.45, 1.6, 0, 0.85, 0.72, 0.98, g);
  k.ball(0.98, glass, 2.75, 2.55, 0, 1.0, 0.72, 1.06, g);
  const bump = k.cyl(0.16, 0.16, 2.4, chrome, 4.35, 0, 0, 12, g); bump.rotation.x = PI / 2; bump.position.y = 0.95;
  for (const z of [-0.75, 0.75]) k.ball(0.2, k.m(0xfff6d0, 0xfff3b0, 1.5), 4.38, 1.55, z, 1, 1, 1, g);
  k.box(0.4, 0.06, 2.32, chrome, 3.6, 2.02, 0, 0, g);
  // The box with a sweep of stripe and tail fins.
  k.box(5.7, 2.9, 2.5, box, -1.45, 0.9, 0, 0, g);
  k.ext([[-4.3, 1.95], [1.4, 1.95], [1.4, 2.25], [-4.3, 2.5]], 2.54, stripe, 0, 0, 0, 0, g);
  k.ext([[-4.3, 1.55], [0.6, 1.55], [0.6, 1.7], [-4.3, 1.85]], 2.54, trim, 0, 0, 0, 0, g);
  for (const z of [-1.1, 1.1]) k.ext([[-4.3, 3.8], [-2.6, 3.8], [-4.55, 5.0]], 0.12, trim, 0, 0, z, 0, g);
  for (const z of [-0.9, 0.9]) k.ball(0.2, k.m(0xe02a20, 0xff3020, 1.2), -4.32, 1.4, z, 0.5, 1, 1, g);
  k.starburst(0.55, chrome, -1.6, 3.2, 1.31, 10, g);
  return g;
}

function amCar(k: AMKit, col: number, x: number, z: number, ry: number, hover = false) {
  const g = new THREE.Group(); g.position.set(x, hover ? 0.6 : 0, z); g.rotation.y = ry; k.root.add(g);
  const body = k.m(col), dark = k.m(0x26262c), glass = k.m(0x8fd0e0, 0xbfe8ff, 0.4);
  k.ball(1, body, 0, 0.72, 0, 2.15, 0.5, 0.95, g);
  k.ball(0.68, glass, -0.15, 1.05, 0, 1.25, 0.72, 0.92, g);
  for (const z2 of [-0.55, 0.55]) k.ext([[-2.15, 0.7], [-1.0, 0.7], [-2.35, 1.35]], 0.08, body, 0, 0, z2, 0, g);
  k.box(4.3, 0.12, 2.0, k.m(0xe4e8ec), 0, 0.55, 0, 0, g);
  if (hover) { const o = k.cyl(1.4, 1.4, 0.06, k.m(0x7ff6ff, 0x7ff6ff, 1.2, 0.8), 0, 0.02, 0, 24, g); o.scale.x = 1.6; }
  else for (const wx of [-1.3, 1.3]) for (const wz of [-0.8, 0.8]) { const w = k.cyl(0.32, 0.32, 0.25, dark, wx, 0, wz, 14, g); w.rotation.x = PI / 2; w.position.y = 0.32; }
  return g;
}

function amPalm(k: AMKit, x: number, z: number, h: number, frond: number, trunk: number) {
  const lean = (k.rnd() - 0.5) * 0.25, top = new THREE.Vector3(x + lean * h, h, z);
  k.rod(new THREE.Vector3(x, 0, z), top, 0.18, k.m(trunk));
  const g = new THREE.Group(); g.position.copy(top); k.root.add(g);
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Group(); f.rotation.y = i / 8 * PI * 2 + k.rnd() * 0.3; g.add(f);
    const o = k.box(2.6, 0.05, 0.5, k.m(frond), 1.2, -0.1, 0, 0, f); o.rotation.z = -0.45;
  }
}
function amLolly(k: AMKit, x: number, z: number, h: number, crown: number, trunk: number) {
  k.cyl(0.12, 0.15, h, k.m(trunk), x, 0, z, 8); k.ball(h * 0.32, k.m(crown), x, h + h * 0.18, z);
}
// amLamp: a pole with a boomerang arm and a saucer shade that lights the street at night.
function amLamp(k: AMKit, x: number, z: number, pole: number, shade: number, light: number) {
  const pm = k.m(pole);
  k.cyl(0.08, 0.12, 5.5, pm, x, 0, z, 8);
  k.rod(new THREE.Vector3(x, 5.5, z), new THREE.Vector3(x + 0.9, 6.0, z + 1.2), 0.07, pm);
  k.lathe([[0, 0], [0.7, 0.05], [0.35, 0.25], [0, 0.3]], k.m(shade), x + 0.9, 5.75, z + 1.2, 20);
  k.cyl(0.4, 0.4, 0.04, k.m(0xfff4c8, light, 1.6), x + 0.9, 5.72, z + 1.2, 16);
  k.lamp(x + 0.9, 5.4, z + 1.2);
}
function amGantry(k: AMKit, x: number, z: number, h: number, steel: number, rocket: number, fin: number) {
  const sm = k.m(steel);
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) k.box(0.4, h, 0.4, sm, x + 5 + dx, 0, z + dz);
  for (let y = 3; y < h; y += 3.5) { k.box(4.4, 0.3, 0.3, sm, x + 5, y, z - 2); k.box(4.4, 0.3, 0.3, sm, x + 5, y, z + 2); k.box(0.3, 0.3, 4.4, sm, x + 3, y, z); k.box(0.3, 0.3, 4.4, sm, x + 7, y, z); }
  k.box(3, 0.4, 0.6, sm, x + 1.8, h * 0.7, z);
  const r = h * 0.07;
  k.lathe([[0, 0], [r, 0], [r * 1.05, h * 0.15], [r, h * 0.7], [r * 0.6, h * 0.86], [0, h * 0.98]], k.m(rocket), x, 0, z);
  k.cyl(r * 1.06, r * 1.06, h * 0.05, k.m(fin), x, h * 0.55, z, 32);
  for (let i = 0; i < 4; i++) k.ext([[r, 0], [r * 2.4, 0], [r, h * 0.22]], 0.25, k.m(fin), x, 0, z, i * PI / 2 + PI / 4);
}

// ---- the concepts -----------------------------------------------------------------------------
interface Concept {
  name: string; seed: number;
  skyDay: [number, number]; skyNight: [number, number]; fogDay: number; fogNight: number;
  sun: number; hemiSky: number; hemiGround: number;
  build(k: AMKit): void;
}

// A: the Googie strip. A roadside of diners, a gas station and a motel under the desert sun.
const AM_GOOGIE: Concept = {
  name: "googie", seed: 1962, skyDay: [0x4aa8e0, 0xf7e4c2], skyNight: [0x070b26, 0x2a2550], fogDay: 0xf2dfc0, fogNight: 0x1a1838,
  sun: 0xfff2dc, hemiSky: 0xbfe2ff, hemiGround: 0xc9a77a,
  build(k) {
    const cream = k.m(0xf7efdc), teal = k.m(0x2fb3a8), coral = k.m(0xf26b5b), mustard = k.m(0xf2b33d), white = k.m(0xffffff);
    const win = k.m(0x7fc8d8, 0xffd890, 0.9), chrome = k.m(0xd8dde2);
    const neonP = k.m(0xff6fae, 0xff4fa0, 1.4), neonC = k.m(0x7ff6ff, 0x5ff0ff, 1.4);
    amStreet(k, { ground: 0xe6cfa0, road: 0x4c4c54, pave: 0xece2cc, dash: 0xf6d65a, kerb: 0xf26b5b });
    // The diner: an upswept roof over a glass front, its sign on a leaning blade.
    k.box(10, 3, 7, cream, -17, 0.15, -12); k.box(10.06, 0.8, 7.06, teal, -17, 0.15, -12);
    k.box(9, 1.4, 0.1, win, -17, 1.2, -8.45);
    const roof = k.box(13, 0.3, 9.5, coral, -17, 3.3, -11.6); roof.rotation.x = -0.16;
    for (const x of [-22, -12]) k.rod(new THREE.Vector3(x, 0.15, -7.2), new THREE.Vector3(x + 0.5, 4.1, -7.0), 0.1, chrome);
    k.ext([[0, 0], [0.9, 0], [2.6, 10], [1.8, 10.3]], 0.3, teal, -10.4, 0.15, -8.3);
    k.sign("EATS", 3.2, 1.3, "#fff4dc", "#f26b5b", -8.2, 6.3, -8.05);
    k.ring(1.65, 0.06, neonP, -8.2, 6.3, -7.95, 0);
    k.starburst(1.6, mustard, -7.7, 10.6, -8.3);
    // The gas station: a flying-wing canopy on one tapered column.
    const l = k.box(7.4, 0.28, 6, cream, -4.2, 4.4, -11.5); l.rotation.z = 0.13;
    const r = k.box(7.4, 0.28, 6, cream, 3.0, 4.4, -11.5); r.rotation.z = -0.13;
    const le = k.box(7.4, 0.12, 6.08, coral, -4.2, 4.3, -11.5); le.rotation.z = 0.13;
    const re = k.box(7.4, 0.12, 6.08, coral, 3.0, 4.3, -11.5); re.rotation.z = -0.13;
    k.cyl(0.25, 0.55, 4.4, teal, -0.6, 0.15, -11.5, 16);
    for (const x of [-4, 2.8]) { k.box(0.7, 1.4, 0.5, coral, x, 0.15, -11.5); k.ball(0.35, white, x, 1.65, -11.5); }
    k.box(5, 3, 4, white, 1, 0.15, -17); k.box(4.6, 1.6, 0.1, win, 1, 1.1, -14.95); k.box(6, 0.25, 5, mustard, 1, 3.15, -16.6);
    k.sign("ATOMIC", 2.6, 0.9, "#1f6f6a", "#fff4dc", 5.4, 3.0, -8.4); k.cyl(0.07, 0.07, 2.5, chrome, 5.4, 0.15, -8.5, 8);
    amCar(k, 0xf2b33d, -6.5, -12.5, PI / 2);
    // The motel: two floors of coloured doors under a folded-plate roof, an atom on its pylon.
    k.box(20, 6, 6, cream, 19.5, 0.15, -14);
    const doorCols = [teal, coral, mustard];
    for (let i = 0; i < 8; i++) for (const y of [0.15, 3.1]) {
      k.box(1, 2.1, 0.1, doorCols[(i + (y > 1 ? 1 : 0)) % 3], 11 + i * 2.4, y, -10.95);
      k.box(1.1, 0.8, 0.08, win, 12.1 + i * 2.4, y + 1.0, -10.95);
    }
    k.box(20, 0.2, 1.4, white, 19.5, 2.95, -10.3); k.box(20, 0.08, 0.06, chrome, 19.5, 3.9, -9.65);
    for (let i = 0; i < 5; i++) k.ext([[0, 0], [4, 0], [2, 1.5]], 7, teal, 9.5 + i * 4, 6.15, -14);
    k.box(0.35, 9, 0.35, chrome, 8.6, 0.15, -8.2); k.box(0.35, 9, 0.35, chrome, 11.2, 0.15, -8.2);
    k.sign("ORBIT", 3.4, 1.2, "#f26b5b", "#fff4dc", 9.9, 7.6, -8.0);
    k.sign("MOTEL", 2.6, 0.8, "#fff4dc", "#2fb3a8", 9.9, 6.3, -8.0);
    k.ring(1.9, 0.06, neonC, 9.9, 7.6, -7.85, 0);
    k.atom(1.3, coral, mustard, 9.9, 10.8, -8.2);
    // A shop under parabolic arches.
    k.box(7, 3, 5, win, 33, 0.15, -13);
    for (const z of [-10.5, -15.5]) k.tube(Array.from({ length: 11 }, (_, i) => { const u = i / 5 - 1; return new THREE.Vector3(33 + u * 4.6, 0.15 + 7.5 * (1 - u * u), z); }), 0.22, coral);
    for (const x of [-25, -7.6, 6.4, 27]) amPalm(k, x, -5.3, 6 + k.rnd() * 2, 0x3f9f5a, 0x9a7a50);
    for (const x of [-30, -15, 0, 15, 30]) amLamp(k, x, -4.6, 0xd8dde2, 0xf26b5b, 0xfff0c0);
    amCar(k, 0x2fb3a8, 12, -2, PI); amCar(k, 0xff8fb0, -30, 2, 0);
    amTruck(k, { cab: 0x2fb3a8, box: 0xf7efdc, stripe: 0xf26b5b, trim: 0x2fb3a8 }, -2, 2.2);
    // Beyond: low roadside lots, desert mesas and the launch gantry that gives the town its name.
    for (let i = 0; i < 14; i++) {
      const x = -60 + i * 9 + k.rnd() * 3, z = -30 - k.rnd() * 30, w = 6 + k.rnd() * 4, h = 3 + k.rnd() * 3;
      k.box(w, h, 6, [cream, white, k.m(0xf4d9b0)][i % 3], x, 0, z);
      const rf = k.box(w + 2, 0.3, 7, [teal, coral, mustard][i % 3], x, h, z); rf.rotation.x = (k.rnd() - 0.5) * 0.3;
      if (i % 4 === 1) k.starburst(1.2, mustard, x, h + 4, z);
    }
    for (let i = 0; i < 7; i++) { const x = -260 + i * 90 + k.rnd() * 30, w = 40 + k.rnd() * 60; k.cyl(w * 0.4, w * 0.5, 18 + k.rnd() * 20, k.m(0xd98e62), x, 0, -260 - k.rnd() * 80, 7); }
    amGantry(k, 24, -85, 34, 0xd8342c, 0xffffff, 0xd8342c);
  },
};

// B: the World's Fair. White banded slabs, a domed pavilion, a monorail and tall saucer towers.
const AM_FAIR: Concept = {
  name: "fair", seed: 1964, skyDay: [0x6fbcf0, 0xe9f4f8], skyNight: [0x0a1238, 0x34407a], fogDay: 0xe4f0f4, fogNight: 0x1c2550,
  sun: 0xffffff, hemiSky: 0xd0ecff, hemiGround: 0x9cc48a,
  build(k) {
    const white = k.m(0xf8f6f0), aqua = k.m(0x9fd8d6), gold = k.m(0xe0b450), coral = k.m(0xf08a6e);
    const win = k.m(0x6aa6c8, 0xffe6a8, 0.9), green = 0x7cc06e;
    amStreet(k, { ground: 0x8cc47a, road: 0x66686e, pave: 0xeae6dc, dash: 0xffffff, kerb: 0xd8d4c8 });
    const stadium = (L: number, D: number): [number, number][] => {
      const p: [number, number][] = [], r = D / 2;
      for (let i = 0; i <= 12; i++) { const a = -PI / 2 + i / 12 * PI; p.push([L / 2 - r + Math.cos(a) * r, Math.sin(a) * r]); }
      for (let i = 0; i <= 12; i++) { const a = PI / 2 + i / 12 * PI; p.push([-L / 2 + r + Math.cos(a) * r, Math.sin(a) * r]); }
      return p;
    };
    // A banded slab with rounded ends.
    const banded = (L: number, D: number, floors: number, x: number, z: number, top: THREE.Material) => {
      let y = 0.15;
      for (let f = 0; f < floors; f++) { k.plan(stadium(L, D), 1.5, white, x, y, z); k.plan(stadium(L - 0.2, D - 0.2), 0.9, win, x, y + 1.5, z); y += 2.4; }
      k.plan(stadium(L + 0.6, D + 0.6), 0.4, top, x, y, z);
      return y;
    };
    banded(15, 6, 4, -17, -12, gold);
    // The domed pavilion in its ring of columns.
    k.cyl(5, 5, 1.6, aqua, -1, 0.15, -14, 40); k.dome(5, white, -1, 1.75, -14);
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; k.cyl(0.13, 0.13, 3.2, white, -1 + Math.cos(a) * 6, 0.15, -14 + Math.sin(a) * 6, 8); }
    k.ring(6, 0.3, gold, -1, 3.35, -14);
    k.cyl(0.02, 0.25, 3.5, gold, -1, 6.6, -14, 8); k.ball(0.35, gold, -1, 6.7, -14);
    // A round banded tower with a saucer crown.
    let y = 0.15;
    for (let f = 0; f < 8; f++) { k.cyl(4.2, 4.2, 1.6, white, 15, y, -15, 40); k.cyl(4.1, 4.1, 1.0, win, 15, y + 1.6, -15, 40); y += 2.6; }
    k.lathe([[0, 0], [3, 0], [7, 1.4], [6.6, 2.0], [2.5, 2.4], [0, 3.6]], white, 15, y, -15, 40);
    k.cyl(6.9, 6.9, 0.25, coral, 15, y + 1.3, -15, 40);
    k.cyl(0.03, 0.2, 6, gold, 15, y + 3.4, -15, 8);
    // The monorail: a beam on T-pylons over the far pavement and a three-car train.
    k.box(300, 0.7, 0.9, white, 0, 7.2, -5.4);
    for (let x = -64; x < 80; x += 16) { k.box(0.7, 7.2, 0.7, white, x, 0, -5.4); k.box(0.7, 0.4, 3, white, x, 6.8, -5.4); }
    for (let i = 0; i < 3; i++) {
      const cx = -16 + i * 6.2;
      const c = k.mesh(new THREE.CapsuleGeometry(1.15, 4.4, 8, 20), white); c.rotation.z = PI / 2; c.position.set(cx, 9.15, -5.4);
      const w = k.mesh(new THREE.CapsuleGeometry(1.17, 3.6, 8, 20), win); w.rotation.z = PI / 2; w.position.set(cx, 9.45, -5.4); w.scale.set(0.45, 1, 1);
      const s = k.mesh(new THREE.CapsuleGeometry(1.17, 4.4, 8, 20), aqua); s.rotation.z = PI / 2; s.position.set(cx, 8.6, -5.4); s.scale.set(0.25, 1, 1);
    }
    for (const x of [-27, -9, 7, 24]) { k.cyl(1.1, 0.9, 0.7, white, x, 0.15, -5.2, 16); amLolly(k, x, -5.2, 3.5, green, 0x8a6a4a); }
    for (const x of [-32, -4, 20]) amLamp(k, x, -4.4, 0xf8f6f0, 0xe0b450, 0xfff0c0);
    amCar(k, 0xf08a6e, 13, -2, PI); amCar(k, 0x9fd8d6, -30, 2, 0);
    amTruck(k, { cab: 0xf8f6f0, box: 0xf8f6f0, stripe: 0x6ec8c4, trim: 0xe0b450 }, -2, 2.2);
    // Beyond: the needle on its tripod, the lattice globe and more saucer towers.
    const top = new THREE.Vector3(-34, 44, -80);
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; k.rod(new THREE.Vector3(-34 + Math.cos(a) * 9, 0, -80 + Math.sin(a) * 9), top, 0.6, white); }
    k.lathe([[0, 0], [2, 0], [9, 1.6], [8.4, 2.4], [2, 3], [0, 3.2]], white, -34, 40, -80, 40);
    k.cyl(8.8, 8.8, 0.4, coral, -34, 41.4, -80, 40); k.cyl(0.1, 0.4, 10, white, -34, 43, -80, 8); k.ball(0.8, gold, -34, 53, -80);
    k.cyl(1.5, 3, 5, white, 36, 0, -64, 16);
    const globe = k.mesh(new THREE.SphereGeometry(11, 18, 12), new THREE.MeshToonMaterial({ color: 0xc0c8d0, gradientMap: AM_RAMP, wireframe: true })); globe.position.set(36, 17, -64);
    k.ring(13.5, 0.25, gold, 36, 17, -64, PI / 2 + 0.35, 0);
    for (let i = 0; i < 10; i++) {
      const x = -70 + i * 15 + k.rnd() * 5, z = -40 - k.rnd() * 40;
      if (i % 2) banded(10 + k.rnd() * 8, 6, 3 + Math.floor(k.rnd() * 6), x, z, i % 4 === 1 ? gold : coral);
      else { const h = 14 + k.rnd() * 18; k.cyl(2.5, 2.5, h, i % 4 ? white : aqua, x, 0, z, 24); k.lathe([[0, 0], [2.4, 0], [5, 1], [0, 2]], white, x, h, z, 32); }
    }
    for (let i = 0; i < 8; i++) amLolly(k, -60 + i * 17, -26, 4 + k.rnd() * 2, green, 0x8a6a4a);
  },
};

// C: the rocket city. Pulp-cover chrome towers with fins, ringed domes, tube bridges and hover cars.
const AM_ROCKET: Concept = {
  name: "rocket", seed: 1958, skyDay: [0x0f5770, 0x86d3c8], skyNight: [0x02060f, 0x10304a], fogDay: 0x9ad6cc, fogNight: 0x0a1c2c,
  sun: 0xfff4e0, hemiSky: 0xa8f0ff, hemiGround: 0x6a6070,
  build(k) {
    const chrome = k.m(0xdfe5ea), cream = k.m(0xf4ecd6), red = k.m(0xe0402f), yellow = k.m(0xf6c63a);
    const port = k.m(0x8fe3ff, 0x9ff0ff, 1.2), win = k.m(0x6fc8e0, 0xffe6a8, 0.9), dark = k.m(0x24303a);
    amStreet(k, { ground: 0x9aa4a8, road: 0x2a3038, pave: 0xc8ccd0, dash: 0x7ff6ff, dashGlow: 0x7ff6ff, kerb: 0xf6c63a });
    // The rocket tower, its portholes in rings, three fins at its foot.
    const rocket = (x: number, z: number, h: number, body: THREE.Material, fin: THREE.Material) => {
      const r = h * 0.1;
      k.lathe([[0, 0], [r, 0], [r * 1.08, h * 0.12], [r * 0.92, h * 0.56], [r * 0.58, h * 0.8], [r * 0.12, h * 0.96], [0, h]], body, x, 0, z, 40);
      for (let i = 0; i < 3; i++) k.ext([[r * 0.9, 0], [r * 2.3, 0], [r * 2.1, h * 0.06], [r * 0.9, h * 0.3]], 0.35, fin, x, 0, z, i * PI * 2 / 3 + PI / 2);
      k.cyl(r * 0.95, r * 0.93, h * 0.035, fin, x, h * 0.62, z, 40);
      for (const fy of [0.25, 0.38, 0.5]) for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.5, rr = r * (1.02 - fy * 0.14); k.ball(r * 0.13, port, x + Math.cos(a) * rr, h * fy, z + Math.sin(a) * rr); }
    };
    rocket(-19, -13, 26, chrome, red);
    // The ringed dome.
    k.cyl(4.6, 4.8, 1.2, dark, -5, 0.15, -13, 40); k.dome(4.5, cream, -5, 1.35, -13);
    k.ring(6.2, 0.28, yellow, -5, 3.2, -13, PI / 2 + 0.12, 0);
    k.box(2, 2.6, 0.2, port, -5, 0.15, -8.5);
    // The disc tower: saucer floors on a chrome column.
    k.cyl(1.2, 1.4, 22, chrome, 13, 0.15, -15, 24);
    for (const [fy, fr] of [[5, 4], [10, 4.6], [15, 4], [20, 3.2]]) {
      k.lathe([[0, 0], [fr * 0.5, 0], [fr, 0.7], [fr * 0.55, 1.6], [0, 1.8]], cream, 13, fy, -15, 40);
      k.cyl(fr * 0.86, fr * 0.86, 0.3, win, 13, fy + 0.85, -15, 40);
    }
    k.cyl(0.04, 0.12, 6, chrome, 13, 23.9, -15, 8); k.ball(0.35, red, 13, 30, -15);
    // A glass tube bridge from the rocket to the disc tower.
    const a = new THREE.Vector3(-17, 12, -13), b = new THREE.Vector3(11.5, 12.8, -15);
    k.rod(a, b, 0.9, k.m(0x9fe8ff, 0xffe6a8, 0.6));
    for (let i = 1; i < 7; i++) { const p = a.clone().lerp(b, i / 7); const o = k.ring(0.95, 0.1, red, p.x, p.y, p.z, 0, PI / 2 - 0.03); }
    // A saucer hanging over the street, lit round its rim.
    k.lathe([[0, 0], [2.5, 0.1], [5, 0.8], [2.4, 1.4], [0, 1.5]], chrome, 4, 14, -20, 40);
    k.dome(1.8, port, 4, 15.4, -20);
    for (let i = 0; i < 12; i++) { const an = i / 12 * PI * 2; k.ball(0.25, k.m(0xf6c63a, 0xffd040, 1.5, 0.5), 4 + Math.cos(an) * 4.9, 14.8, -20 + Math.sin(an) * 4.9); }
    // A radio mast strung with beads.
    k.cyl(0.12, 0.3, 20, chrome, 24, 0.15, -12, 8);
    for (const my of [6, 11, 15]) k.ball(0.6, red, 24, my, -12);
    k.ball(0.8, k.m(0xff6040, 0xff4020, 1.5, 0.5), 24, 20.6, -12);
    k.atom(1.6, red, yellow, 24, 24, -12);
    for (const x of [-32, -12, 6, 28]) { k.cyl(0.06, 0.1, 6, chrome, x, 0, -4.8, 8); k.ball(0.45, k.m(0xe8ffff, 0xbff8ff, 1.6), x, 6.3, -4.8); k.ring(0.6, 0.05, yellow, x, 6.3, -4.8); k.lamp(x, 5.8, -4.4); }
    amCar(k, 0xe0402f, 13, -2, PI, true); amCar(k, 0xf6c63a, -30, 2, 0, true); amCar(k, 0x6a4c93, 30, -2.2, PI, true);
    amTruck(k, { cab: 0xe0402f, box: 0xdfe5ea, stripe: 0xf6c63a, trim: 0xe0402f, hover: true }, -2, 2.2);
    // Beyond: more rockets and needles, a launch pad and a ringed planet low in the sky.
    for (let i = 0; i < 12; i++) {
      const x = -80 + i * 15 + k.rnd() * 6, z = -40 - k.rnd() * 50, h = 18 + k.rnd() * 30;
      if (i % 3 === 0) rocket(x, z, h, i % 2 ? cream : chrome, i % 2 ? red : yellow);
      else if (i % 3 === 1) { k.cyl(0.2, 2.5, h, chrome, x, 0, z, 16); k.ball(0.8, red, x, h, z); }
      else { k.dome(6, cream, x, 0, z); k.ring(8, 0.3, red, x, 3, z); }
    }
    amGantry(k, 30, -95, 40, 0xf6c63a, 0xdfe5ea, 0xe0402f);
    const pl = k.ball(55, k.m(0xc08ac8), -260, 150, -700); pl.castShadow = false;
    const ring = k.ring(95, 6, k.m(0xf0d8a8), -260, 150, -700, PI / 2 - 0.35, 0.3); ring.scale.z = 0.05;
    k.ball(14, k.m(0xe8e8f0), 140, 190, -650).castShadow = false;
  },
};

// D: the space-age suburb. Butterfly roofs, a pod house on its stalk, an A-frame and a saucer water tower.
const AM_SUBURB: Concept = {
  name: "suburb", seed: 1960, skyDay: [0x7cc6f0, 0xfbe8d4], skyNight: [0x080c28, 0x30285a], fogDay: 0xf4e6d8, fogNight: 0x1c1a3c,
  sun: 0xfff2e0, hemiSky: 0xcfeaff, hemiGround: 0x9fcf7a,
  build(k) {
    const pink = k.m(0xf4a3b5), mint = k.m(0x9fe0c4), butter = k.m(0xf7dc84), white = k.m(0xffffff), slate = k.m(0x5a6470);
    const brick = k.m(0xc8785a), win = k.m(0x7fc0d8, 0xffd890, 0.9), chrome = k.m(0xd8dde2), drive = k.m(0xd8d2c4);
    amStreet(k, { ground: 0x9fcf7a, road: 0x5e5e66, pave: 0xe8e2d4, dash: 0xffffff, kerb: 0xd8d2c4 });
    // The butterfly house with its carport.
    k.box(9, 3, 7, pink, -20, 0.05, -13.5); k.box(8, 1.8, 0.1, win, -20.5, 0.6, -9.95);
    for (let i = 0; i < 5; i++) k.box(0.08, 1.8, 0.12, white, -24.5 + i * 2, 0.6, -9.9);
    const bl = k.box(6, 0.25, 8.4, slate, -23, 3.2, -13.5); bl.rotation.z = -0.2;
    const br = k.box(6, 0.25, 8.4, slate, -17, 3.2, -13.5); br.rotation.z = 0.2;
    k.box(1.6, 5, 1.2, brick, -25.5, 0.05, -12);
    k.box(6, 0.2, 5, white, -11.5, 2.9, -12); k.rod(new THREE.Vector3(-9, 0.05, -10), new THREE.Vector3(-9.6, 2.9, -10.2), 0.1, chrome); k.rod(new THREE.Vector3(-9, 0.05, -10), new THREE.Vector3(-8.4, 2.9, -10.2), 0.1, chrome);
    k.box(5, 0.04, 9, drive, -11.5, 0.02, -11.5);
    amCar(k, 0xf7dc84, -11.5, -12, PI / 2 + 0.05);
    k.ext([[0, 0], [0.12, 0], [0.12, 2.3], [0, 2.3]], 0.12, white, -18, 0, -6.7); k.ext([[-0.5, 2.3], [0.6, 2.3], [0.6, 3.6], [-0.5, 3.6]], 0.4, butter, -18, 0, -6.7);
    // The pod house on its stalk.
    k.cyl(0.9, 1.2, 5, white, -1, 0.05, -14, 16);
    k.cyl(4.3, 4.0, 2.8, mint, -1, 5, -14, 8); k.cyl(4.35, 4.1, 1.2, win, -1, 5.8, -14, 8);
    k.cyl(4.7, 4.5, 0.3, white, -1, 7.8, -14, 8); k.lathe([[0, 0], [4.4, 0], [0, 1.3]], white, -1, 8.1, -14, 8);
    k.rod(new THREE.Vector3(-1, 9.4, -14), new THREE.Vector3(-1, 12.4, -14), 0.05, chrome);
    for (const yy of [11.2, 12]) k.rod(new THREE.Vector3(-2.2, yy, -14), new THREE.Vector3(0.2, yy, -14), 0.04, chrome);
    // The A-frame.
    k.ext([[-4.2, 0], [4.2, 0], [0, 7.5]], 8, butter, 12, 0.05, -14.5, PI / 2);
    k.ext([[-3.4, 0], [3.4, 0], [0, 6.1]], 0.1, win, 12, 0.05, -10.45);
    k.ext([[-4.4, 0], [-3.8, 0], [0, 7.2], [0, 7.9]], 0.3, white, 12, 0.05, -10.4); k.ext([[4.4, 0], [3.8, 0], [0, 7.2], [0, 7.9]], 0.3, white, 12, 0.05, -10.4);
    k.box(3, 0.04, 7, drive, 18, 0.02, -11);
    amCar(k, 0xf4a3b5, 18, -12, PI / 2 - 0.05);
    // Lawns, a starburst on a mailbox, boomerang trees.
    for (const x of [-15.5, 4.5, 20]) { k.cyl(0.05, 0.05, 1.1, white, x, 0, -7, 6); k.box(0.6, 0.4, 0.3, chrome, x, 1.1, -7); k.starburst(0.4, butter, x, 1.85, -7, 8); }
    for (const x of [-28, -6, 7, 26]) amPalm(k, x, -8.5, 5 + k.rnd() * 2, 0x4f9f4a, 0x8a6a4a);
    for (const x of [-30, -2, 26]) amLamp(k, x, -4.6, 0xffffff, 0xf4a3b5, 0xfff0c0);
    amCar(k, 0x9fe0c4, 12, -2, PI); amCar(k, 0xffffff, -32, 2, 0);
    amTruck(k, { cab: 0x9fe0c4, box: 0xffffff, stripe: 0xf4a3b5, trim: 0x5aa58a }, -2, 2.2);
    // Beyond: the saucer water tower, more houses, green hills and the gantry far off.
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) k.rod(new THREE.Vector3(26 + dx * 1.6, 0, -40 + dz * 1.6), new THREE.Vector3(26 + dx * 0.5, 16, -40 + dz * 0.5), 0.3, white);
    k.lathe([[0, 0], [2, 0], [8, 2.5], [7.5, 3.4], [2, 4.6], [0, 5]], white, 26, 16, -40, 40);
    k.cyl(7.9, 7.9, 0.5, k.m(0xf4a3b5), 26, 18.3, -40, 40);
    const hc = [pink, mint, butter, white];
    for (let i = 0; i < 18; i++) {
      const x = -80 + i * 9.5 + k.rnd() * 3, z = -30 - k.rnd() * 30, m = hc[i % 4];
      k.box(7, 3, 6, m, x, 0, z);
      if (i % 3 === 0) k.ext([[-4, 0], [4, 0], [0, 5]], 6, butter, x, 0, z);
      else { const a = k.box(4.2, 0.2, 7, slate, x - 2, 3.1, z); a.rotation.z = -0.18; const b = k.box(4.2, 0.2, 7, slate, x + 2, 3.1, z); b.rotation.z = 0.18; }
    }
    for (let i = 0; i < 6; i++) { const o = k.ball(60, k.m(0x88c070), -250 + i * 100, -30, -260 - k.rnd() * 60, 1.2, 0.8, 1); o.castShadow = false; }
    amGantry(k, -40, -150, 34, 0xd8342c, 0xffffff, 0xd8342c);
  },
};

const AM_CONCEPTS = [AM_GOOGIE, AM_FAIR, AM_ROCKET, AM_SUBURB];

interface Built { c: Concept; scene: THREE.Scene; k: AMKit; sky: THREE.ShaderMaterial; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; points: THREE.PointLight[] }

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  const W = sys.width, H = sys.height;
  let r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, painted = false;
  const built: Built[] = [];
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(W, H, false);
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
      cam = new THREE.PerspectiveCamera(26, W / H, 0.5, 2000);
      for (const c of AM_CONCEPTS) {
        const scene = new THREE.Scene(), k = new AMKit(mulberry32(c.seed));
        c.build(k); scene.add(k.root);
        const sky = new THREE.ShaderMaterial({ vertexShader: AM_SKY_VERT, fragmentShader: AM_SKY_FRAG, side: THREE.BackSide, depthWrite: false,
          uniforms: { uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() } } });
        scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), sky));
        const hemi = new THREE.HemisphereLight(c.hemiSky, c.hemiGround, 1.6), sun = new THREE.DirectionalLight(c.sun, 2.6);
        sun.position.set(-35, 60, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 40, bottom: -40, near: 1, far: 200 }); sun.shadow.camera.updateProjectionMatrix();
        sun.shadow.bias = -0.0005; scene.add(hemi, sun, sun.target);
        const points = k.lamps.slice(0, 6).map((p) => { const l = new THREE.PointLight(0xffe2a0, 0, 20, 1.6); l.position.copy(p); scene.add(l); return l; });
        built.push({ c, scene, k, sky, sun, hemi, points });
      }
    },
    render(ctx, f) {
      if (!painted) {
        captureCanvasClass(ctx); painted = true;
        for (const b of built) for (const s of b.k.signs) {
          const px = 64, { canvas, g } = makeCanvas(Math.round(s.w * px), Math.round(s.h * px));
          g.fillStyle = s.bg; g.fillRect(0, 0, canvas.width, canvas.height);
          g.fillStyle = s.fg; g.textAlign = "center"; g.textBaseline = "middle";
          g.font = `${s.font} ${Math.round(s.h * px * 0.72)}px sans-serif`; g.fillText(s.text, canvas.width / 2, canvas.height / 2 + 2, canvas.width * 0.92);
          const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
          s.m.map = tex; s.m.emissiveMap = tex; s.m.needsUpdate = true;
        }
      }
      const shot = Math.floor(f.t + 1e-6) % (AM_CONCEPTS.length * 3), b = built[Math.floor(shot / 3)], view = shot % 3, night = view === 2;
      b.sky.uniforms.uTop.value.set(night ? b.c.skyNight[0] : b.c.skyDay[0]); b.sky.uniforms.uBot.value.set(night ? b.c.skyNight[1] : b.c.skyDay[1]);
      b.scene.fog = new THREE.Fog(night ? b.c.fogNight : b.c.fogDay, 90, 520);
      b.hemi.intensity = night ? 0.1 : 1.6; b.sun.intensity = night ? 0.12 : 2.6; b.sun.color.set(night ? 0x8aa0ff : b.c.sun);
      for (const g of b.k.glows) g.m.emissiveIntensity = night ? g.night : g.day;
      for (const p of b.points) p.intensity = night ? 45 : 0;
      if (view === 1) { cam.fov = 32; cam.position.set(30, 11, 40); cam.lookAt(0, 9, -30); }
      else { cam.fov = 28; cam.position.set(-9, 2.6, 34); cam.lookAt(-2.5, 5.2, -6); }
      cam.updateProjectionMatrix();
      r.render(b.scene, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}

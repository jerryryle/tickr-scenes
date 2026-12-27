// Storybrook's streets as a kindergarten collage (popup-collage.ts): what city.ts and signals.ts
// draw there in place of a real town's street furniture, and its sky.
//
// 1. The street's paper (KG_STREET, laid over city.ts C): a black road with yellow dashes, cream
//    pavements, bright green grass. It is plain paper, with no asphalt or concrete pattern.
// 2. A street tree is a lollipop (kgLolly); a street light a lolly stick with a yellow paper circle on
//    top; a signal a lolly stick holding a black card with three paper circles for its lamps; a stop
//    sign a red paper octagon on a stick. The town has no bins, benches or other street furniture.
// 3. The sky (KgSky) has a big round yellow paper sun with a crayon face and triangle rays, and white
//    paper clouds. The sun stays low in the upper left of whatever way the camera looks, as a child
//    draws it in the corner of every picture; the clouds stand round the horizon and drift. At night
//    a yellow paper crescent moon with a sleeping face takes the sun's place, and yellow paper stars
//    stand round the sky, which is dark blue paper (atmosphere.ts Atmosphere.collage). In rain a grey
//    paper cloud hung with blue drops takes the sun's place and the clouds go grey; in snow or fog
//    the sun stays away and the clouds stay white.
//
// What the scene does not need as code is a design, in src_world/designs/themes/popup-street.ts.
import * as THREE from "three@0.187.0";
import { makeCanvas } from "../canvas.ts";
import type { PpCards } from "./popup-cards.ts";
import { PP_TAB, ppFlapAngle } from "./popup-cards.ts";
import { kgLolly } from "./popup-collage.ts";
import type { WeatherMix } from "../climate.ts";
import { speck } from "../geom.ts";
import { mulberry32 } from "../rng.ts";

// ---- On tabs ---------------------------------------------------------------------------------------
// In the city the street's things stand on tabs of their own (popup-blocks.ts extras), drawn into
// the chunk's cards (popup-cards.ts) instead of the street's batch: each is a piece on its own slot,
// each of its cards on a flap hinged along its foot, so it lies flat on the pavement until the truck
// comes. city.ts sets KG_TABS.tab, which gives the chunk's cards and the slot for a thing standing
// at a tile point, its rise `slow` times a tab's. A street tree rises KG_TREE_SLOW times slower, so
// its two crossed cards are seen coming together.
export const KG_TABS = { tab: null as ((x: number, z: number, slow?: number) => [PpCards, number]) | null };
// A card's print tags for the card material (signallamps.ts applyCardSignals): at or below PP_SIG_TAG
// a signal lamp, PP_GLOW_TAG a street lamp's head, which glows after dark.
export const PP_SIG_TAG = -100, PP_GLOW_TAG = -50;
export type KgV = [number, number, number];
// What is drawn next on cards c turns on a tab hinged along the foot of a card in the plane of U at
// (x, y, z), lying down towards `flat`.
export function kgHinge(c: PpCards, x: number, y: number, z: number, U: KgV, flat: KgV) {
  const axis = Math.atan2(-U[2], U[0]);
  c.flap({ x, y, z, axis, fold: ppFlapAngle(axis, [0, 1, 0], flat), kind: PP_TAB });
}
// A street tree on a tab: its two crossed cards each lie down their own way.
export function kgTabTree(c: PpCards, slot: number, x: number, y: number, z: number, h: number, rnd: () => number) {
  c.piece({ block: { x, z, y0: y, slot }, mech: ["extra", "extra"] });
  kgLolly(c.b, x, z, y, Math.max(4.2, Math.min(h, 6.5)), rnd, true, (i) => kgHinge(c, x, y, z, i === 0 ? [1, 0, 0] : [0, 0, 1], i === 0 ? [0, 0, 1] : [1, 0, 0]));
  c.flap(null);
}

// ---- The sky ---------------------------------------------------------------------------------------
// Where the sky's things are drawn in the backdrop's scene (m out, and degrees): the sun KGS_SUN_AZ
// to the left of the camera's heading and KGS_SUN_EL up, KGS_SUN_R across; the clouds round the
// horizon, their middles KGS_CLOUD_EL up.
const KGS_D = 1800, KGS_SUN_AZ = 31, KGS_SUN_EL = 9.5, KGS_SUN_R = 3.6, KGS_CLOUDS = 12, KGS_CLOUD_EL = 6.5, KGS_DRIFT = 0.006;
const KGS_DEG = Math.PI / 180;
// The sun: a yellow paper circle with an orange crayon rim, a ring of triangle rays, two dot eyes,
// pink cheeks and a crayon smile.
function kgSunCanvas() {
  const c = makeCanvas(256, 256), g = c.g;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = "#ff9d1e";
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + 0.13, a0 = a - 0.13, a1 = a + 0.13, r0 = 80, r1 = i % 2 ? 118 : 126;
    g.beginPath(); g.moveTo(128 + r0 * Math.cos(a0), 128 + r0 * Math.sin(a0)); g.lineTo(128 + r1 * Math.cos(a), 128 + r1 * Math.sin(a)); g.lineTo(128 + r0 * Math.cos(a1), 128 + r0 * Math.sin(a1)); g.closePath(); g.fill();
  }
  g.fillStyle = "#ffd42a"; g.beginPath(); g.arc(128, 128, 86, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#f7901e"; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 84, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#2a2630";
  for (const x of [100, 156]) { g.beginPath(); g.ellipse(x, 110, 10, 13, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#f47eb8";
  for (const x of [84, 172]) { g.beginPath(); g.arc(x, 146, 13, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = "#2a2630"; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.arc(128, 132, 40, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  return c.canvas;
}
// A cloud: white paper puffs cut as one shape, a pale grey crayon line along its bottom.
function kgCloudCanvas() {
  const c = makeCanvas(256, 128), g = c.g;
  g.clearRect(0, 0, 256, 128);
  g.fillStyle = "#ffffff";
  for (const [x, y, r] of [[60, 84, 36], [110, 62, 46], [160, 70, 40], [200, 88, 30], [128, 96, 32]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillRect(40, 84, 180, 34);
  g.strokeStyle = "#bfd8ea"; g.lineWidth = 6; g.beginPath(); g.moveTo(44, 116); g.lineTo(214, 116); g.stroke();
  return c.canvas;
}
// The moon: a yellow paper crescent with an orange crayon rim, a closed crayon eye and a smile.
function kgMoonCanvas() {
  const c = makeCanvas(256, 256), g = c.g;
  g.clearRect(0, 0, 256, 256);
  const crescent = () => { g.beginPath(); g.arc(128, 128, 104, 0.5 * Math.PI, 1.5 * Math.PI, true); g.arc(70, 128, 92, 1.38 * Math.PI, 0.62 * Math.PI, false); g.closePath(); };
  g.fillStyle = "#ffd42a"; crescent(); g.fill();
  g.strokeStyle = "#f7901e"; g.lineWidth = 9; g.lineJoin = "round"; crescent(); g.stroke();
  g.strokeStyle = "#2a2630"; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath(); g.arc(186, 104, 14, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  g.beginPath(); g.arc(184, 150, 22, 0.1 * Math.PI, 0.6 * Math.PI); g.stroke();
  g.fillStyle = "#f47eb8"; g.beginPath(); g.arc(204, 132, 10, 0, Math.PI * 2); g.fill();
  return c.canvas;
}
// A star: a fat yellow five-pointed paper star with an orange crayon rim.
function kgStarCanvas() {
  const c = makeCanvas(128, 128), g = c.g;
  g.clearRect(0, 0, 128, 128);
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 58; g.lineTo(64 + r * Math.cos(a), 68 + r * Math.sin(a)); }
  g.closePath(); g.fillStyle = "#ffd42a"; g.fill(); g.strokeStyle = "#f7901e"; g.lineWidth = 7; g.lineJoin = "round"; g.stroke();
  return c.canvas;
}
// A rain cloud: a grey paper cloud with three blue paper drops hanging under it.
function kgRainCanvas() {
  const c = makeCanvas(256, 256), g = c.g;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = "#3d8bff";
  for (const [x, y] of [[80, 196], [130, 220], [180, 192]]) { g.beginPath(); g.moveTo(x, y - 34); g.quadraticCurveTo(x + 18, y - 2, x, y + 8); g.quadraticCurveTo(x - 18, y - 2, x, y - 34); g.fill(); }
  g.fillStyle = "#9aa6b8";
  for (const [x, y, r] of [[70, 120, 40], [124, 92, 54], [184, 106, 46], [214, 134, 32], [130, 138, 40]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillRect(44, 124, 186, 34);
  g.strokeStyle = "#6c7688"; g.lineWidth = 7; g.beginPath(); g.moveTo(48, 158); g.lineTo(226, 158); g.stroke();
  return c.canvas;
}
// How many stars, and their elevations (degrees) and size across (degrees).
const KGS_STARS = 64, KGS_STAR_EL = [3.5, 15], KGS_STAR_R = 1.3;
// The clouds' colour in rain, multiplying their white paper.
const KGS_RAIN_GREY = 0x9aa4b4;
// kgsMerge copies `base` n times into one geometry, each copy where `place` poses an object (its
// position, rotation and scale) for piece i.
function kgsMerge(base: THREE.BufferGeometry, n: number, place: (o: THREE.Object3D, i: number) => void) {
  const o = new THREE.Object3D(), v = new THREE.Vector3(), P = base.getAttribute("position"), U = base.getAttribute("uv"), I = base.index!;
  const pos = new Float32Array(n * P.count * 3), uv = new Float32Array(n * P.count * 2), idx: number[] = [];
  for (let i = 0; i < n; i++) {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    place(o, i); o.updateMatrix();
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(o.matrix).toArray(pos, (i * P.count + k) * 3);
      uv[(i * P.count + k) * 2] = U.getX(k); uv[(i * P.count + k) * 2 + 1] = U.getY(k);
    }
    for (let k = 0; k < I.count; k++) idx.push(i * P.count + I.getX(k));
  }
  base.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
export class KgSky {
  readonly group = new THREE.Group();
  private sun: THREE.Mesh | null = null;
  private moon: THREE.Mesh | null = null;
  private rain: THREE.Mesh | null = null;
  private stars = new THREE.Group();
  private clouds = new THREE.Group();
  private cloudMat: THREE.MeshBasicMaterial | null = null;
  private fwd = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    this.group.add(this.clouds, this.stars);
    scene.add(this.group);
  }
  // A speck of its material (popup-theme.ts samples): one program serves all its pieces.
  samples() { if (!this.sun) this.make(); return [speck(this.sun!.geometry, this.sun!.material as THREE.Material)]; }
  // (Made the first time it is shown or sampled, once the board's canvas class is known: canvas.ts.)
  private make() {
    const tex = (cv: any) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
    // (Single-sided passes: each piece faces the backdrop's camera, so a double-sided material's back pass would draw nothing.)
    const mat = (t: THREE.Texture) => { const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false, side: THREE.DoubleSide }); m.forceSinglePass = true; return m; };
    const S = 2 * KGS_D * Math.tan(KGS_SUN_R * KGS_DEG) * (256 / 172);
    const disc = new THREE.PlaneGeometry(S, S);
    this.sun = new THREE.Mesh(disc, mat(tex(kgSunCanvas())));
    this.moon = new THREE.Mesh(disc, mat(tex(kgMoonCanvas())));
    this.rain = new THREE.Mesh(new THREE.PlaneGeometry(S * 1.3, S * 1.3), mat(tex(kgRainCanvas())));
    for (const m of [this.sun, this.moon, this.rain]) { m.renderOrder = 2; this.group.add(m); }
    // The stars and the clouds are each one mesh, every piece placed in its geometry. (They draw
    // before the hills' backlight, which is nearer: renderOrder -1.)
    const rs = mulberry32(0x57a3);
    const stars = new THREE.Mesh(kgsMerge(new THREE.PlaneGeometry(1, 1), KGS_STARS, (o, i) => {
      const a = (i / KGS_STARS + rs() * 0.02) * Math.PI * 2, e = (KGS_STAR_EL[0] + rs() * (KGS_STAR_EL[1] - KGS_STAR_EL[0])) * KGS_DEG, d = KGS_D * 1.1;
      const w = 2 * d * Math.tan(KGS_STAR_R * (0.7 + rs() * 0.6) * KGS_DEG / 2);
      o.scale.set(w, w, 1); o.position.set(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d); o.lookAt(0, 0, 0); o.rotateZ((rs() - 0.5) * 0.8);
    }), mat(tex(kgStarCanvas())));
    const cm = this.cloudMat = mat(tex(kgCloudCanvas())), r = mulberry32(0xc10d);
    const clouds = new THREE.Mesh(kgsMerge(new THREE.PlaneGeometry(1, 0.5), KGS_CLOUDS, (o, i) => {
      const a = (i / KGS_CLOUDS + r() * 0.05) * Math.PI * 2, e = (KGS_CLOUD_EL + (r() - 0.5) * 4) * KGS_DEG, d = KGS_D * 1.05, w = d * (0.1 + r() * 0.06);
      o.scale.set(w, w, 1); o.position.set(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d); o.lookAt(0, 0, 0);
    }), cm);
    stars.renderOrder = clouds.renderOrder = -1;
    this.stars.add(stars); this.clouds.add(clouds);
    this.group.traverse((o) => { o.frustumCulled = false; });
  }
  // Shown in Storybrook (`on`): the sun, the moon or the rain cloud placed for the camera's heading
  // by how far it is night (`night`, 0..1: atmosphere.ts Atmosphere.night) and the weather, the stars
  // out at night, the clouds drifting by time t.
  update(on: boolean, camera: THREE.Camera, t: number, night: number, weather: WeatherMix) {
    this.group.visible = on;
    if (!on) return;
    if (!this.sun) this.make();
    const dark = night >= 0.5, wet = weather.rain >= 0.5, hidden = weather.snow >= 0.5 || weather.fog >= 0.5;
    const disc = wet ? this.rain! : dark ? this.moon! : this.sun!;
    for (const m of [this.sun!, this.moon!, this.rain!]) m.visible = m === disc && (wet || !hidden);
    this.stars.visible = dark && !wet && !hidden && weather.cloud < 0.5;
    this.clouds.visible = !dark || weather.cloud >= 0.5;
    this.cloudMat!.color.setHex(wet || (dark && weather.cloud >= 0.5) ? KGS_RAIN_GREY : 0xffffff);
    camera.getWorldDirection(this.fwd);
    const yaw = Math.atan2(this.fwd.z, this.fwd.x) - KGS_SUN_AZ * KGS_DEG, e = KGS_SUN_EL * KGS_DEG;
    disc.position.set(Math.cos(yaw) * Math.cos(e) * KGS_D, Math.sin(e) * KGS_D, Math.sin(yaw) * Math.cos(e) * KGS_D);
    disc.lookAt(0, 0, 0);
    this.clouds.rotation.y = -t * KGS_DRIFT;
  }
}

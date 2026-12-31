// `plain`: the town is pressed together on the left and the right as by a lens, and bends away behind the truck. A bare plain with elephants on stilts lies
// where it was, for some 12 s. The next quarter then bends in from the horizon, and the elephants swing round behind the camera.
//
// The stage (PlainStage) is what the plain has in `sun` too (marvel-sun.ts): the street that leaves and returns, the sand, the sky, and all who stand on it.
import * as THREE from "three@0.187.0";
import type { ElephantWalk, PlainTenant } from "./marvel-elephants.ts";
import type { LensLook, LensPress, LensStreet } from "./marvel-lens.ts";
import type { MarvelLook, MarvelMaker, MarvelMats, MarvelSky, MarvelTown } from "./marvel-show.ts";
import type { MarvelPose, MarvelWay } from "./marvels.ts";
import { ELEPHANT_SPEED, ElephantHerd, elephantAcross, PLAIN_ROAD, PLAIN_SAND, PLAIN_TAR, PlainCast, plainTenants } from "./marvel-elephants.ts";
import { LENS_REACH, Lens, LensDome, LensLight, lensAir, lensEase, lensLeave, lensLeft, lensLightTo, lensPlots, lensReturn, lensShade, lensSoft, lensStreet, lensStreetGone, lensUnit } from "./marvel-lens.ts";
import { PLAIN_OPEN, PLAIN_SHUT, plainDrive, plainWay } from "./marvel-plain-way.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";

const PLAIN_LEAVE = 0.9, PLAIN_RETURN = 1.26;   // s
const PLAIN_SWEEP = [-0.1, 0.6], PLAIN_EXIT = [0.38, 0.385, 0.35], PLAIN_WHEEL = 74;   // of the return: when the elephants swing, when each passes the picture's edge; m from the camera that they swing at
const PLAIN_EL = 15 * Math.PI / 180, PLAIN_AZ = -28 * Math.PI / 180;
export const PLAIN_SUN = new THREE.Vector3(Math.cos(PLAIN_EL) * Math.cos(PLAIN_AZ), Math.sin(PLAIN_EL), Math.cos(PLAIN_EL) * Math.sin(PLAIN_AZ));
const PLAIN_OPENS = 5;   // how many times as far off the haze is as in the town
const PLAIN_DAY: LensLook = { low: 0xf3dcae, high: 0x86aeb4, haze: 0xf0d9ac, sun: 0xffdfae, sunK: 3.9, sky: 0xcfdde6, ground: 0x9c8a68, skyK: 2.15 };
export const PLAIN_NIGHT: LensLook = { low: 0x304165, high: 0x161f3b, haze: 0x2a3858, sun: 0x9db4e0, sunK: 0.5, sky: 0x6f8ac8, ground: 0x2a3048, skyK: 0.62 };
const PLAIN_RAIN: LensLook = { low: 0xc3c2b4, high: 0x7f8b90, haze: 0xbbbaad, sun: 0xe6dcc4, sunK: 1.6, sky: 0xc0c8cc, ground: 0x8a8474, skyK: 2.1 };
const PLAIN_SNOW: LensLook = { low: 0xe9e4d8, high: 0xa4b4be, haze: 0xe4e1d8, sun: 0xfff0d8, sunK: 2.6, sky: 0xdce6ee, ground: 0xb4b2ac, skyK: 2.2 };
// The plain's light under this sky.
export function plainLight(to: LensLight, s: MarvelSky) { return to.set(PLAIN_DAY).mix(PLAIN_RAIN, 0.8 * s.wet).mix(PLAIN_SNOW, 0.8 * s.snow).mix(PLAIN_NIGHT, s.night); }

// A crossing of the plain: when the town is half gone and when the next is half back (s), how far the truck has driven
// at t (m; marvel-plain-way.ts), and how much farther left the elephants stand who wait for the next (m).
export interface PlainPass { open: number; shut: number; drive(t: number): number; aside: number }
export interface PlainNow { move: "" | "leave" | "away" | "return"; u: number; k: number; view: number }   // the lens's move and how far through it, how far the plain is open, and how far the camera has gone to its place there
export function plainNow(p: PlainPass, t: number): PlainNow {
  const out = (t - p.open) / PLAIN_LEAVE + 0.5, back = (t - p.shut) / PLAIN_RETURN + 0.5, view = lensEase((t - p.open + 1.1) / 1.8) - lensEase((t - p.shut + 0.2 - PLAIN_RETURN / 2) / 2);
  return out <= 0 || back >= 1 ? { move: "", u: 0, k: 0, view } : out < 1 ? { move: "leave", u: out, k: out, view } : back <= 0 ? { move: "away", u: back, k: 1, view } : { move: "return", u: back, k: 1 - back, view };
}
export const plainTown = (p: PlainPass, t: number): MarvelTown => ({ shown: plainNow(p, t).move === "", past: t > (p.open + p.shut) / 2 });
// The camera on the plain, behind the truck at x and low, and its share of the picture.
export function plainCamera(n: PlainNow, x: number, L: MarvelLook) {
  L.eye.set(x - 24.8, 7.5, MARVEL_LANE); L.aim.set(x + 40, 14.5, MARVEL_LANE * 0.7); L.fov = 50; L.fog = n.view > 0 ? Math.pow(PLAIN_OPENS, Math.min(4, n.k / n.view)) : 1; return n.view;
}

// The elephants of a crossing: [x from where the truck is at the time, z at that time, the way it goes, its load, 0 as the town leaves or 1 as the next returns].
const PLAIN_ELEPHANTS = [[50, -52, 1, 0, 0], [70, 60, -1, 2, 0], [48, -8, 1, 1, 1], [93, 12, -1, 0, 1], [65, 39, -1, 2, 1]] as const;
export interface PlainScene {
  sky: MarvelSky; look: LensLight; sun: THREE.Vector3;   // (`sun` is the direction its light comes from)
  disc: THREE.Vector3; discK: number; stars: number; tone: number;   // where the sun is seen and how strongly, how bright the stars are, and how light the things are against it
  deep: number;   // how dark the shadows are
  also: THREE.Color; truckShade: boolean;   // light on the ground that they do not stop; whether the truck has one
}
export class PlainStage {
  // The street and the sky are in the marvel's frame. What stands on the plain is in `far`, whose x is the drive's, and which slides back as the drive outruns the street.
  readonly root = new THREE.Group(); readonly far = new THREE.Group(); readonly dome = new LensDome(this.root); readonly cast: PlainCast;
  readonly sandInk = new THREE.Color(); readonly tarInk = new THREE.Color(); readonly herd: ElephantHerd; readonly ground: THREE.Mesh[];
  private readonly sand: THREE.MeshLambertMaterial; private readonly tar: THREE.MeshLambertMaterial; private readonly edge: THREE.MeshLambertMaterial;
  private readonly tenants: PlainTenant[]; private readonly shades: number[]; private readonly M = new THREE.Matrix4(); private readonly N = new THREE.Matrix4(); private readonly ink = new THREE.Color(); private now: PlainNow; private readonly eye = new THREE.Vector3();
  private constructor(mats: MarvelMats, seed: number, readonly way: MarvelWay, readonly pass: PlainPass, readonly lens: Lens, readonly street: LensStreet, places: readonly (readonly [number, number])[]) {
    const { root, cast } = { root: this.root, cast: this.cast = new PlainCast(mats.solid) }; this.now = plainNow(pass, 0); root.add(street.root, this.far);
    street.root.userData.lampLit = () => this.now.k === 0;
    const lay = (z: number[][], mat: THREE.Material, y: number) => {
      const pos: number[] = [], nrm: number[] = []; for (let x = -420; x < 1500; x += 60) for (const [a, b] of z) { pos.push(x, 0, a, x, 0, b, x + 60, 0, b, x, 0, a, x + 60, 0, b, x + 60, 0, a); for (let i = 0; i < 6; i++) nrm.push(0, 1, 0); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); const m = new THREE.Mesh(g, mat); m.position.y = y; m.frustumCulled = false; this.far.add(m); return m;
    };
    // (The plain's road is a sheet that comes in over the street's and goes again.)
    const over = { transparent: true, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }; this.sand = new THREE.MeshLambertMaterial(); this.tar = new THREE.MeshLambertMaterial(over); this.edge = new THREE.MeshLambertMaterial(over);
    this.ground = [lay([[-900, -250], [-250, -60], [-60, -6], [6, 60], [60, 250], [250, 900]], this.sand, -0.04), lay([[-PLAIN_ROAD, PLAIN_ROAD]], this.tar, 0.03), lay([[-7, -PLAIN_ROAD], [PLAIN_ROAD, 7]], this.edge, 0.03)];
    const walks: ElephantWalk[] = PLAIN_ELEPHANTS.map(([x, z, dir, kind, late]) => ({ x: pass.drive(late ? pass.shut : pass.open) + x, dir, kind: (kind + seed) % 3, z0: z - (late && dir > 0 ? pass.aside : 0) - dir * ELEPHANT_SPEED * (late ? pass.shut : pass.open) }));
    this.herd = new ElephantHerd(cast, walks); this.tenants = plainTenants(cast, seed, places);
    this.shades = [0, 1].map(() => cast.add("truckbox", (b) => b.box(0, 0.5, 0, 1, 1, 1, 0), "shadow")); cast.build(this.far);
  }
  static *make(mats: MarvelMats, seed: number, way: MarvelWay, pass: PlainPass, places: readonly (readonly [number, number])[]): Generator<void, PlainStage, void> {
    const lens = new Lens(mats), street = yield* lensStreet(lens, seed, { x0: MARVEL_MOUTH, x1: way.length - MARVEL_MOUTH });
    return new PlainStage(mats, seed, way, pass, lens, street, places);
  }
  // Everything at time t, with the truck and the camera (`from`) in the marvel's frame.
  frame(t: number, pose: MarvelPose, from: THREE.Vector3, P: PlainScene) {
    const gone = pose.rolled + this.way.from - pose.x, eye = this.eye.copy(from); eye.x += gone; this.far.position.x = -gone;   // (from here on `eye` is the drive's)
    const n = this.now = plainNow(this.pass, t), { cast, lens, street, herd, M, N } = this, { move, u, k } = n, bent = move === "leave" || move === "return";
    let press: LensPress | null = null; lens.rest(); lens.shade.value = lensShade(P.sky);
    if (move === "leave") lens.leave(press = lensLeave(u), from.x); else if (move === "return") lens.come(press = lensReturn(u), from.x);
    if (move === "leave") lensPlots(street, from.x - 10, from.x + LENS_REACH, true); else if (move === "return") lensPlots(street, from.x - LENS_REACH, from.x + LENS_REACH, true); else lensPlots(street, move ? 1 : -1e4, move ? 0 : 1e4, false);
    street.road.visible = move !== "away"; street.road.frustumCulled = !bent;
    const open = k > 0, air = open ? lensAir(this.root) : null; for (const m of this.ground) m.visible = open; this.ground[0].position.y = move === "away" ? 0.03 : -0.04;   // (the sand is as high as the road once no street stands on it)
    this.dome.frame(from, P.look, k, P.stars); cast.live.visible = cast.dark.visible = k > 0.02;
    if (!open) return;
    this.dome.disc.value.set(P.disc.x, P.disc.y, P.disc.z, P.discK);
    if (air) lensLightTo(air, P.look, P.sun, k);
    const { snow, wet } = P.sky, c = this.ink, sand = this.sandInk.setHex(PLAIN_SAND).lerp(c.setHex(0xeef1f3), 0.72 * snow).multiplyScalar(1 - 0.16 * wet), tar = this.tarInk.setHex(PLAIN_TAR).lerp(c.setHex(0xb9bdc0), 0.5 * snow).multiplyScalar(1 - 0.14 * wet);
    this.sand.color.copy(sand); this.edge.color.copy(sand); this.tar.color.copy(tar); this.tar.opacity = this.edge.opacity = k; cast.tint.setScalar(P.tone);
    if (k <= 0.02) return;
    if (air) cast.light(air.sun, air.hemi, P.deep * (move === "leave" ? lensUnit((k - 0.55) / 0.45) : move === "return" ? 1 - lensUnit((u - 0.8) / 0.18) : 1), sand, tar, P.also); cast.dark.visible = P.look.sunK > 0.004;
    // A thing is drawn only as far as the upright line through the end of the nearer row, as if the row's end wall reached up into the sky.
    let left = 1e9, right = 1e9;
    if (press && move === "leave") for (let a = 0; a <= LENS_REACH; a += 2) { const [x, z] = lensLeft(press, a, 9.4); if (x > 0.1) { left = Math.min(left, Math.abs(-z - eye.z) / x); right = Math.min(right, Math.abs(z - eye.z) / x); } }
    cast.clip(eye.x, eye.z, left, right);
    const back = move === "away" || move === "return" ? Math.max(-0.5, u) : -1;
    herd.walks.forEach((w, i) => {
      // (The two near ones are gone once the truck has passed them, or a longer crossing would bring them on to the road beside it.)
      if (i < 2 ? back >= 0 || t > this.pass.open + 10 : back > PLAIN_SWEEP[1]) { herd.hide(i); return; }
      const across = elephantAcross(w, t); if (i < 2 || back <= PLAIN_SWEEP[0]) { herd.frame(i, t, eye, null); return; }
      // As the town returns they swing round the camera until they are behind it.
      const a = w.x - eye.x, wide = across - eye.z, off = Math.atan2(Math.abs(wide), a), side = Math.sign(wide), v = (back - PLAIN_SWEEP[0]) / (PLAIN_SWEEP[1] - PLAIN_SWEEP[0]), rim = 55 * Math.PI / 180, end = 125 * Math.PI / 180;
      const out = (PLAIN_EXIT[i - 2] - PLAIN_SWEEP[0]) / (PLAIN_SWEEP[1] - PLAIN_SWEEP[0]), turn = (end - off) * Math.pow(v, Math.log((rim - off) / (end - off)) / Math.log(out)), far = Math.hypot(a, wide), nearer = (PLAIN_WHEEL - far) * lensSoft(v / out);
      herd.frame(i, t, eye, M.makeTranslation(eye.x, 0, eye.z).multiply(N.makeRotationY(-side * turn)).multiply(N.makeTranslation(a / far * nearer - eye.x, 0, wide / far * nearer - eye.z)));
    });
    // (A tenant is gone once the front of the returning rows has passed it.)
    for (const q of this.tenants) { const on = q.x > eye.x - 40 && !(press && move === "return" && q.x > eye.x + press.near - 6); for (const id of q.ids) cast.show(id, on); if (on) q.frame(t); }
    this.shades.forEach((id, i) => { cast.show(id, P.truckShade); cast.put(id, i ? M.makeScale(1.8, 2.3, 2.1).setPosition(pose.x + gone + 4.2, 0.45, pose.z) : M.makeScale(4.9, 2.4, 2.3).setPosition(pose.x + gone + 0.75, 0.85, pose.z)); });
  }
  dispose() { lensStreetGone(this.street); this.lens.dispose(); this.dome.dispose(); this.cast.dispose(); for (const m of this.ground) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}

const PLAIN_PASS: PlainPass = { open: PLAIN_OPEN, shut: PLAIN_SHUT, drive: plainDrive, aside: 0 };
export const plainShow: MarvelMaker = function* (mats, seed) {
  const s = seed % 2 ? 1 : -1, stage = yield* PlainStage.make(mats, seed, plainWay, PLAIN_PASS, [[152, -27 * s], [216, 33 * s], [352, -50 * s]]);
  const scene: PlainScene = { sky: { night: 0, wet: 0, snow: 0 }, look: new LensLight(), sun: PLAIN_SUN, disc: PLAIN_SUN, discK: 1, stars: 0, tone: 1, deep: 1, also: new THREE.Color(0), truckShade: true };
  return {
    way: plainWay, root: stage.root,
    // (By night the moon stands where the sun does by day. Neither shows through rain or snow.)
    frame(t, truck, eye, sky) { const cloud = Math.max(sky.wet, sky.snow); scene.sky = sky; plainLight(scene.look, sky); scene.discK = 1 - 0.85 * cloud; scene.stars = sky.night * (1 - cloud); scene.deep = 1 - 0.55 * cloud; stage.frame(t, truck, eye, scene); },
    town: (t) => plainTown(PLAIN_PASS, t),
    camera: (t, look) => plainCamera(plainNow(PLAIN_PASS, t), plainWay.along(t), look),
    dispose() { stage.dispose(); },
  };
};

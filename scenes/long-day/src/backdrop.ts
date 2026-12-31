// The skyline backdrop: distant silhouettes for the city's style (a suspension bridge across the
// bay, a far skyline, a World's Fair city, mesas, smokestacks, farm hills, evergreen hills under a snowy peak). It is
// drawn in its own pass before the world, from a camera at the origin that shares the main
// camera's rotation, so it never moves with the truck and sits beyond the fogged edge of the
// streamed city. Colours are hazed towards the sky; it is unlit (MeshBasic).
import { puttySkyline } from "./city-putty/putty-sky.ts";
import * as THREE from "three@0.187.0";
import { mulberry32 } from "./rng.ts";
import { whCurve, whTube } from "./city-whimsy/whimsy-buildings-town.ts";
import { Batch, keepMaterialWarm } from "./geom.ts";
import type { CityStyle } from "./styles.ts";
import { shade } from "./colour.ts";
import { InkBatch, skSkyInkMaterial } from "./sketch.ts";
import { SK_PAPER } from "./city-sketch/sketch-style.ts";
import { skSkyline } from "./city-sketch/sketch-sky.ts";
import { pbkTunnel, pbkGlowMat, pbkFog } from "./city-popup/popup-backdrop.ts";
import { KG } from "./city-popup/popup-palette.ts";
import { cityDress } from "./citydress.ts";
import { scifiSkyline } from "./city-scifi/scifi-skyline.ts";

const BACKDROP_R = 900;
// Horizon haze for a sky colour: the fog colour, the backdrop's ground and what distant
// silhouettes fade towards.
export function hazeColor(sky: number) { return new THREE.Color(sky).lerp(new THREE.Color(0xa8c2ec), 0.3); }

// The fog that takes a city's own skyline (BackdropKit.fog), as thick as the weather's: 0 to 1.
const ownFog = new THREE.Fog(0xffffff, 1400, 2400);
export function fogSkyline(color: THREE.Color, k: number) { ownFog.color.copy(color); ownFog.near = 1400 - 1500 * k; ownFog.far = ownFog.near + 1000; }

// What a city's own skyline glow (BackdropKit.glow) is multiplied by once the dusk is over: white leaves it as it is.
export const skylineGlowNight = new THREE.Color(1, 1, 1);

export class Backdrop {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 3, 10, 4000);
  // The atmosphere tints this material. It is fogged only where this pass has fog: Storybrook's tunnel
  // book (city-popup/popup-backdrop.ts pbkFog), and a city's own skyline that asks for it (ownFog).
  readonly mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private mesh: THREE.Mesh | null = null;
  private ink: THREE.LineSegments | null = null;   // (the sketch city's outlines: city-sketch/sketch-sky.ts skSkyline)
  private extra: THREE.Mesh[] = [];   // (Storybrook's backlight: city-popup/popup-backdrop.ts)

  // (A speck of a skyline's lights, for the setup to compile them by: longday.ts.)
  constructor() { keepMaterialWarm(this.scene, pbkGlowMat); }

  // `snow`: whether snow lies in the city's visit. (Asked again for the skyline that already stands, it does nothing.)
  build(style: CityStyle, seed: number, snow = false) {
    const name = `${style.id}/${seed}/${snow}`;
    if (name === this.built) return;
    this.built = name;
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    if (this.ink) { this.scene.remove(this.ink); this.ink.geometry.dispose(); this.ink = null; }
    for (const m of this.extra) { this.scene.remove(m); m.geometry.dispose(); }
    this.extra = []; skylineGlowNight.setRGB(1, 1, 1);
    this.scene.fog = style.backdrop === "tunnel" ? pbkFog : null;
    const b = new Batch(), r = mulberry32(seed ^ 0xbac4d);
    // (The sketch city's is drawn on its paper: its ground is the paper's colour.)
    const sky = style.backdrop === "sketch" ? new THREE.Color(SK_PAPER) : hazeColor(style.sky), tmp = new THREE.Color();
    // Ground out to the horizon in the haze colour, under everything.
    // (Storybrook's is its green paper.)
    b.cyl(0, -0.5, 0, 4000, 1, style.backdrop === "tunnel" ? KG.grass : sky.getHex(), 24);
    const haze = (c: number, k = 0.4) => tmp.set(c).lerp(sky, k).getHex();
    const at = (ang: number, dist = BACKDROP_R) => [Math.cos(ang) * dist, Math.sin(ang) * dist] as const;
    const col = style.backdropColor;
    // A low ridge all the way round, so the horizon is never bare.
    const ridge = (h0: number, h1: number, c: number, dist = BACKDROP_R + 150, n = 90) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, [x, z] = at(a, dist), h = h0 + (h1 - h0) * (0.5 + 0.5 * Math.sin(a * 5 + seed) * Math.sin(a * 3.3));
        b.box(x, h / 2, z, 2 * Math.PI * dist / n * 1.08, h, 20, haze(c, 0.5), -a + Math.PI / 2);
      }
    };
    // (A city with a skyline of its own draws it in place of its style's: citydress.ts.)
    const own = cityDress(style.city)?.backdrop;
    if (own) {
      const glow = new Batch();
      own(b, { rnd: r, R: BACKDROP_R, haze, at, ridge, snow, glow, fog: () => { this.scene.fog = ownFog; }, glowNight: (r, g, b) => { skylineGlowNight.setRGB(r, g, b); } });
      const g = glow.build(pbkGlowMat);
      if (g) { g.renderOrder = 1; this.extra.push(g); }
    }
    else switch (style.backdrop) {
      case "bridge": {
        ridge(20, 70, col);
        // A long suspension bridge across part of the horizon.
        const a0 = r() * Math.PI * 2, span = 0.55, steps = 60;
        const red = haze(0xc0442a, 0.3);
        for (let i = 0; i <= steps; i++) {
          const a = a0 + (i / steps - 0.5) * span, [x, z] = at(a);
          b.box(x, 22, z, 2 * BACKDROP_R * span / steps * 1.1, 3, 8, haze(0x4a4f57, 0.35), -a + Math.PI / 2);   // deck
          // Main cable: up from the anchorages to the tower tops, sagging across the main span.
          const u = i / steps;
          const cable = u < 0.3 ? 25 + 73 * (u / 0.3) : u > 0.7 ? 25 + 73 * ((1 - u) / 0.3) : 40 + 58 * Math.pow((u - 0.5) / 0.2, 2);
          b.box(x, cable, z, 2 * BACKDROP_R * span / steps * 1.1, 1.6, 2, red, -a + Math.PI / 2);
          if (i % 3 === 0) b.box(x, (22 + cable) / 2, z, 0.8, cable - 22, 0.8, red);
        }
        for (const u of [0.3, 0.7]) {
          const a = a0 + (u - 0.5) * span, [x, z] = at(a);
          for (const k of [-6, 6]) b.box(x + Math.sin(a) * k, 50, z - Math.cos(a) * k, 5, 100, 5, red, -a);
          b.box(x, 92, z, 5, 4, 16, red, -a); b.box(x, 60, z, 5, 3, 16, red, -a);
        }
        break;
      }
      case "skyline": {
        ridge(10, 30, col, BACKDROP_R + 250);
        for (let i = 0; i < 150; i++) {
          const a = r() * Math.PI * 2, d = BACKDROP_R + r() * 200, [x, z] = at(a, d), h = 30 + Math.pow(r(), 2) * 190, w = 16 + r() * 30;
          b.box(x, h / 2, z, w, h, w, haze(shade(col, 0.8 + r() * 0.4), 0.3 + (d - BACKDROP_R) / 600), -a);
          if (h > 150) b.box(x, h + 15, z, 1.5, 30, 1.5, haze(0x3a4050, 0.3));
        }
        break;
      }
      case "scifi": {   // (city-scifi/scifi-skyline.ts)
        const glow = new Batch(); ridge(12, 34, col, BACKDROP_R + 250); scifiSkyline(b, glow, r, BACKDROP_R, (k, far) => haze(shade(col, k), 0.12 + 0.45 * far));
        const g = glow.build(pbkGlowMat)!; g.renderOrder = 1; this.extra.push(g);
        break;
      }
      case "putty": puttySkyline(b, { rnd: r, R: BACKDROP_R, snow, haze, at }); break;   // (city-putty/putty-sky.ts)
      case "fair": {
        // Futura's is a far World's Fair city: low white blocks along the horizon, and over them
        // slender white and aqua towers under saucers, some with a needle on top.
        ridge(8, 22, col, BACKDROP_R + 250);
        for (let i = 0; i < 90; i++) {
          const a = r() * Math.PI * 2, d = BACKDROP_R + r() * 200, [x, z] = at(a, d), h = 14 + r() * 30, w = 30 + r() * 50, k = 0.25 + (d - BACKDROP_R) / 700;
          b.box(x, h / 2, z, w, h, w * 0.5, haze(r() < 0.75 ? 0xf8f6f0 : 0x9fd8d6, k), -a);
        }
        for (let i = 0; i < 34; i++) {
          const a = r() * Math.PI * 2, d = BACKDROP_R + r() * 180, [x, z] = at(a, d), h = 60 + r() * 140, rad = 4 + r() * 6, k = 0.2 + (d - BACKDROP_R) / 700;
          b.cyl(x, h / 2, z, rad, h, haze(r() < 0.6 ? 0xf8f6f0 : 0x9fd8d6, k), 10);
          b.cyl(x, h + 3, z, rad * 3.2, 6, haze(0xf8f6f0, k), 14);
          b.cyl(x, h + 1.4, z, rad * 3.25, 1.4, haze([0xe0b450, 0xf08a6e, 0x4fb8c0][i % 3], k), 14);
          if (r() < 0.5) b.cone(x, h + 6 + 20, z, 1.6, 40, haze(0xe0b450, k), 6);
        }
        break;
      }
      case "plain": {
        // Otherwise's is the plain itself, which runs out to a low rim of sand and rock, with a few thin things very far off on it.
        // (The rim is nearly the haze's own colour: from a roof's height the haze lies under it, and a strong one is a line across the sky.)
        ridge(5, 16, haze(col, 0.8), BACKDROP_R + 320); ridge(3, 9, haze(shade(col, 0.94), 0.8), BACKDROP_R + 170, 70);
        for (let i = 0; i < 9; i++) {
          const a = (i + 0.2 + 0.6 * r()) / 9 * Math.PI * 2, d = BACKDROP_R + r() * 120, [x, z] = at(a, d), dark = haze(0x6b5a4c, 0.45), h = 34 + r() * 26;
          if (i % 3 === 0) {   // a water tower on its legs
            for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) b.box(x + dx, h / 2, z + dz, 1.2, h, 1.2, dark);
            b.cyl(x, h + 7, z, 9, 14, haze(0x93553a, 0.42), 12); b.cone(x, h + 17, z, 10, 6, dark, 12);
          } else if (i % 3 === 1) {   // a crag
            for (let k = 0; k < 4; k++) b.box(x + (r() - 0.5) * 50, h * (0.15 + 0.1 * k), z + (r() - 0.5) * 50, 40 - 7 * k, h * (0.3 + 0.2 * k), 36 - 7 * k, haze(shade(col, 0.7 + 0.08 * k), 0.4), r() * 3);
          } else b.cone(x, h * 0.6, z, 2.2, h * 1.2, dark, 6);   // a spire
        }
        break;
      }
      case "mesas": {
        ridge(25, 60, shade(col, 0.85), BACKDROP_R + 300);
        for (let i = 0; i < 26; i++) {
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + r() * 150), h = 40 + r() * 70, w = 80 + r() * 160;
          b.box(x, h / 2, z, w, h, w * 0.5, haze(col, 0.35), -a);
          b.box(x, h + 2, z, w * 0.98, 4, w * 0.48, haze(0xd9a070, 0.35), -a);           // lit cap rock
          b.box(x, h * 0.25, z, w * 1.35, h * 0.5, w * 0.7, haze(shade(col, 0.85), 0.35), -a); // talus
        }
        break;
      }
      case "spires": {
        // The Victorian city's is a smoky town round the horizon in its true proportions, though half as
        // tall again as life so it reads from the streets: rows of brick terraces under steep slate
        // roofs, some end-on with their gables out, with stacks on their ridges; mills, each with its
        // chimney; church towers and their spires; a domed hall; and gasholders in their iron frames.
        // A row's roof rises half as high as its walls, as a terrace's does, so from the road in the
        // town reads as roofs, gables and stacks; walls much taller than that read as tower blocks.
        ridge(8, 18, col, BACKDROP_R + 220);   // (only filling the gaps)
        const roofC = (k: number) => haze(shade(0x3a3f46, 0.85 + k * 0.3), 0.3), brick = (k: number) => haze(shade(0x6e4636, 0.8 + k * 0.35), 0.36);
        const smoke = haze(0x8e8a84, 0.12), along = (a: number, x: number, z: number, u: number) => [x - Math.sin(a) * u, z + Math.cos(a) * u] as const;
        for (let i = 0; i < 170; i++) {   // the town's terraces, in rows round the horizon
          const a = (i / 170) * Math.PI * 2 + r() * 0.02, [x, z] = at(a, BACKDROP_R + 30 + r() * 170), w = 26 + r() * 30, h = 14 + r() * 8, dd = 14 + r() * 6, rise = dd * 0.5, c = brick(r());
          if (r() < 0.35) {
            // (A row end-on, its gable to the town's edge: the roof's ends are a brick parapet a
            // little proud of the slates.)
            b.box(x, h / 2, z, w, h, dd, c, -a);
            b.prism(x, h + rise / 2, z, w, rise, dd + 1, roofC(r()), -a);
            b.prism(x, h + (rise - 0.4) / 2, z, w + 1.2, rise - 0.4, dd - 0.2, c, -a);
            continue;
          }
          b.box(x, h / 2, z, w, h, dd, c, -a + Math.PI / 2);
          b.prism(x, h + rise / 2, z, w, rise, dd + 1, roofC(r()), -a + Math.PI / 2);
          for (const u of [-0.3, 0.05, 0.38]) { const [sx, sz] = along(a, x, z, w * u); b.box(sx, h + rise + 1, sz, 2.2, 4, 1.4, brick(0.2), -a + Math.PI / 2); }
        }
        for (let i = 0; i < 14; i++) {   // church towers and their spires
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + 20 + r() * 120), th = 34 + r() * 16, tw = 9 + r() * 4, sh = 38 + r() * 28, c = haze(shade(0x8a8070, 0.85 + r() * 0.3), 0.34);
          b.box(x, th / 2, z, tw, th, tw, c, -a);
          if (r() < 0.75) b.cone(x, th + sh / 2, z, tw * 0.6, sh, roofC(0.4), 8, 0, -a + Math.PI / 8);
          else for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.cone(x + px * tw * 0.4, th + 4.5, z + pz * tw * 0.4, 1.4, 9, c, 4);   // a tower with pinnacles
        }
        for (let i = 0; i < 2; i++) {   // a hall under its dome, on a drum, with its lantern
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + 60 + r() * 60), R = 13 + r() * 4, H = 28, c = haze(0x9a9080, 0.34), lead = haze(0x6a7a78, 0.3);
          b.box(x, H / 2, z, R * 5, H, R * 3, c, -a + Math.PI / 2);
          b.prism(x, H + 4, z, R * 5, 8, R * 3 + 1, roofC(0.5), -a + Math.PI / 2);
          b.cyl(x, H + R * 0.5, z, R, R, c, 14);
          b.lathe("bdDome", [[1, 0], [0.92, 0.4], [0.7, 0.72], [0.36, 0.94], [0.14, 1]], x, H + R, z, R * 1.04, R * 1.1, lead, 14);
          b.cyl(x, H + R * 2.1 + 3, z, 2.2, 6, c, 8); b.cone(x, H + R * 2.1 + 8.5, z, 2.5, 5, lead, 8);
        }
        for (let i = 0; i < 18; i++) {   // mills, each with its chimney at one end, smoke drifting off most
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + r() * 150), L = 60 + r() * 45, H = 25 + r() * 8, k = r() < 0.5 ? -1 : 1;
          b.box(x, H / 2, z, L, H, 22, brick(r() * 0.6), -a + Math.PI / 2);
          b.prism(x, H + 2.5, z, L, 5, 23, roofC(0.3), -a + Math.PI / 2);
          const [cx, cz] = along(a, x, z, k * (L / 2 + 6)), h = 65 + r() * 40;
          b.lathe("bdChimney", [[1, 0], [0.6, 1], [0, 1]], cx, 0, cz, 3.6 + r() * 1.1, h, haze(0x6a3e30, 0.32), 6);
          if (r() < 0.7) for (let j = 0; j < 4; j++) b.ico(cx - Math.sin(a) * j * 14 + Math.cos(a) * j * 4, h + 7 + j * 5, cz + Math.cos(a) * j * 14 + Math.sin(a) * j * 4, 8 + j * 3.5, smoke, 0.55, j);
        }
        for (let i = 0; i < 3; i++) {   // gasholders: the bell, the iron frame of columns round it, its rings
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + 30 + r() * 80), R = 24 + r() * 10, H = 30 + r() * 16, iron = haze(0x4a3028, 0.32);
          b.cyl(x, H * 0.45, z, R, H * 0.9, haze(0x5e625a, 0.32), 14);
          for (let k = 0; k < 10; k++) { const t = (k / 10) * Math.PI * 2; b.box(x + Math.cos(t) * (R + 2), H / 2 + 3, z + Math.sin(t) * (R + 2), 2.2, H + 6, 2.2, iron); }
          for (const y of [H * 0.55, H + 5]) b.tubeSeg(x, y, z, R + 2.3, 2, iron, 14);
        }
        break;
      }
      case "stacks": {
        ridge(15, 35, col);
        for (let i = 0; i < 60; i++) {
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + r() * 100), w = 30 + r() * 60, h = 15 + r() * 25;
          b.box(x, h / 2, z, w, h, w * 0.6, haze(shade(col, 0.9 + r() * 0.2), 0.35), -a);
          if (r() < 0.5) b.cyl(x, h + 30, z, 3, 60 + r() * 30, haze(0x7a4a3a, 0.35), 6);
        }
        break;
      }
      case "farmhills": {
        for (let i = 0; i < 70; i++) {
          const a = (i / 70) * Math.PI * 2 + r() * 0.05, [x, z] = at(a, BACKDROP_R + r() * 200), rad = 90 + r() * 120;
          b.ico(x, -rad * 0.6, z, rad, haze(shade(col, 0.85 + r() * 0.3), 0.4), 0.55);
        }
        for (let i = 0; i < 6; i++) {   // a few silos and a farm water tower on the hills
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R - 50);
          b.cyl(x, 14, z, 4, 28, haze(0xb8bcc0, 0.4), 8); b.cone(x, 30, z, 4.4, 5, haze(0x8a9096, 0.4), 8);
        }
        break;
      }
      case "whimsyhills": {
        // The whimsy city's are round hills banded in contour stripes (each is a stack of domes, each
        // smaller and higher than the last, so their rims show as stripes), and tall bent spires
        // striped up their length, leaning over.
        const bands = [0xa6e05a, 0x5fcf8a, 0xf3e07a, 0x5fcf8a, 0xff9fc0];
        for (let i = 0; i < 46; i++) {
          const a = (i / 46) * Math.PI * 2 + r() * 0.06, [x, z] = at(a, BACKDROP_R + r() * 220), rad = 80 + r() * 110, k0 = Math.floor(r() * 5);
          for (let k = 0; k < 4; k++) { const f = 1 - k * 0.2; b.ico(x, -rad * 0.55 + rad * k * 0.16, z, rad * f, haze(bands[(k0 + k) % bands.length], 0.35), 0.55, a + k * 1.12); }
        }
        for (let i = 0; i < 14; i++) {
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R + 60 + r() * 120), H = 70 + r() * 90, bend = (r() - 0.5) * 50, tx = -Math.sin(a), tz = Math.cos(a);
          const seg = 7, cols = [haze(0x1fb5b0, 0.35), haze(r() < 0.5 ? 0xff7fb5 : 0xfbe58a, 0.35)];
          for (let k = 0; k < seg; k++) {
            const u = (k + 0.5) / seg, off = bend * u * u, rad = 9 * (1 - u) + 1.2;
            b.cyl(x + tx * off, H * u, z + tz * off, rad, H / seg + 0.5, cols[k % 2], 8, 0, 0, a + k);
          }
          b.ico(x + tx * bend, H + 2, z + tz * bend, 3.5, haze(0xf2c230, 0.3));
        }
        // Curly clouds are heaps of puffs, each with a curl of cloud at its end.
        for (let i = 0; i < 12; i++) {
          const a = r() * Math.PI * 2, [x, z] = at(a, BACKDROP_R - 100 + r() * 150), y = 150 + r() * 110, ex = -Math.sin(a), ez = Math.cos(a), w = haze(0xfffaf0, 0.12);
          for (let k = 0; k < 4; k++) b.ico(x + ex * (k - 1.5) * 16, y + Math.sin(k * 1.7 + i) * 6, z + ez * (k - 1.5) * 16, 13 + Math.sin(k * 2.1 + i) * 4, w, 0.65, a + k);
          whTube(b, whCurve(7, (t) => [x + ex * (34 + Math.cos(t * 7) * 9 * (1 - t)), y + Math.sin(t * 7) * 9 * (1 - t), z + ez * (34 + Math.cos(t * 7) * 9 * (1 - t))]), () => 3.2, () => w, 6, a);
        }
        break;
      }
      case "sketch": {
        const k = new InkBatch();
        skSkyline(b, k, r, BACKDROP_R);
        this.ink = k.build(skSkyInkMaterial());
        break;
      }
      case "tunnel": {
        const glow = new Batch();
        pbkTunnel(b, glow, r, haze);
        const g = glow.build(pbkGlowMat)!;
        g.renderOrder = 1;
        this.extra.push(g);
        break;
      }
      case "evergreens": {
        // A big snowy peak over dark forested hills.
        const a0 = r() * Math.PI * 2, [px, pz] = at(a0, BACKDROP_R + 500);
        b.cone(px, 160, pz, 420, 320, haze(0x6a7a8a, 0.35), 10);
        b.cone(px, 270, pz, 150, 100, haze(0xf2f4f8, 0.25), 10);
        for (let i = 0; i < 80; i++) {
          const a = (i / 80) * Math.PI * 2, [x, z] = at(a, BACKDROP_R + r() * 120), rad = 70 + r() * 80;
          b.ico(x, -rad * 0.55, z, rad, haze(col, 0.35), 0.6);
          for (let k = 0; k < 3; k++) { const [tx, tz] = at(a + (r() - 0.5) * 0.06, BACKDROP_R - 20 + r() * 40); b.cone(tx, 18 + r() * 25, tz, 7, 30, haze(shade(col, 0.8), 0.3), 6); }
        }
        break;
      }
    }
    this.mesh = b.build(this.mat);
    for (const m of [this.mesh, this.ink, ...this.extra]) if (m) { m.scale.y = Math.max(0.001, this.presence); this.scene.add(m); }
  }
  private built = "";
  // How far the silhouettes stand above the horizon (1: the city's own; they sink away on the road
  // out of town and the next city's rise on the road in).
  private presence = 1;
  setPresence(p: number) { this.presence = p; for (const m of [this.mesh, this.ink, ...this.extra]) if (m) m.scale.y = Math.max(0.001, p); }

  // Match the main camera's direction and lens; the backdrop has no parallax.
  sync(main: THREE.PerspectiveCamera) {
    this.camera.position.set(0, main.position.y, 0);
    this.camera.quaternion.copy(main.quaternion);
    if (this.camera.fov !== main.fov || this.camera.aspect !== main.aspect) {
      this.camera.fov = main.fov; this.camera.aspect = main.aspect; this.camera.updateProjectionMatrix();
    }
  }
}

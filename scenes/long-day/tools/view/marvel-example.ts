// A tiny marvel, for the viewer alone (tools/view/marvel.ts): the street heaves in one long wave, and the truck drives over it. A marvel of the town
// has its way in a module of its own, marvel-<id>-way.ts, which this one only marks off.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "../../src/city-surreal/marvel-show.ts";
import type { MarvelWay } from "../../src/city-surreal/marvels.ts";
import { MARVEL_LANE } from "../../src/city-surreal/marvels.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";

// ---- marvel-<id>-way.ts ----
const VWE_LEN = 120, VWE_FROM = 15, VWE_TO = 105, VWE_V = 9;
const vweUp = (x: number) => { const u = Math.min(1, Math.max(0, (x - 25) / 70)); return 7 * Math.sin(Math.PI * u) ** 2; };
const vweWay: MarvelWay = {
  id: "plain", length: VWE_LEN, from: VWE_FROM, to: VWE_TO, secs: (VWE_TO - VWE_FROM) / VWE_V,
  along: (t) => VWE_FROM + VWE_V * t,
  pose(t, out) {
    const x = VWE_FROM + VWE_V * t;
    out.x = x; out.y = vweUp(x); out.z = MARVEL_LANE; out.yaw = out.roll = 0; out.pitch = Math.atan2(vweUp(x + 3.8) - out.y, 3.8); out.scale = 1; out.rolled = VWE_V * t; out.speed = VWE_V;
    return out;
  },
};

// ---- marvel-<id>.ts ----
const vweEase = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
export const marvelExample: MarvelMaker = function* (mats) {
  const root = new THREE.Group(), b = new Batch(), up = [0, 1, 0] as const, G = CURB_H;
  for (let x = 0; x < VWE_LEN; x += 2) {
    const y0 = vweUp(x), y1 = vweUp(x + 2), strip = (z0: number, z1: number, h: number, color: number) => { b.tri(x, y0 + h, z0, x + 2, y1 + h, z0, x + 2, y1 + h, z1, color, up); b.tri(x, y0 + h, z0, x + 2, y1 + h, z1, x, y0 + h, z1, color, up); };
    strip(-6, 6, 0, (x / 2) % 2 ? 0x6b6b69 : 0x73736f); for (const k of [-1, 1]) strip(Math.min(k * 6, k * 9), Math.max(k * 6, k * 9), G, 0xb0ab9b);
    for (const k of [-1, 1]) b.tri(x, y0, k * 6, x + 2, y1, k * 6, x + 2, y1 + G, k * 6, 0xc0baa9, [0, 0, -k]), b.tri(x, y0, k * 6, x + 2, y1 + G, k * 6, x, y0 + G, k * 6, 0xc0baa9, [0, 0, -k]);
  }
  for (const k of [-1, 1]) b.span(0, -0.3, Math.min(k * 9, k * 60), VWE_LEN, CURB_H - 0.02, Math.max(k * 9, k * 60), 0x6a7558);
  yield;   // (a part ends where a few milliseconds of building have gone by)
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const x = 8 + i * 13, y = vweUp(x); b.box(x, y + 3, k * 13, 9, 7, 6, i % 2 ? 0x8f5444 : 0xb09a78); }
  const street = b.build(mats.solid)!; root.add(street);
  return {
    way: vweWay, root,
    frame() {},
    town: () => ({ shown: true, past: false }),
    // It swings out to the side while the truck is on the wave.
    camera(t, look) {
      const x = VWE_FROM + VWE_V * t; look.eye.set(x - 8, vweUp(x) + 17, 22); look.aim.set(x + 5, vweUp(x) + 2, MARVEL_LANE); look.fov = 45;
      return vweEase((t - 0.5) / 2.5) * (1 - vweEase((t - vweWay.secs + 3) / 2.5));
    },
    dispose() { street.geometry.dispose(); },
  };
};

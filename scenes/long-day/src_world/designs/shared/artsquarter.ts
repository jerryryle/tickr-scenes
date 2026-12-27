// A canal-side arts quarter's dressing, as a city's contents list it (Foundry Falls' east quay): lights
// strung along the quay (`festoon`), a café barge moored at the quay (`cafeBarge`) and a gate over the
// street with the quarter's name in neon (`artsGate`). Its murals are yards.ts `mural`. Each is drawn
// into its chunk's own mesh, and the bulbs and the barge's windows glow after dark through the city
// material's lamp tags (facade.ts), so none adds a draw call or a light.
import { PK } from "../../../src/cityprobes.ts";
import type { Drawer } from "../../../src/contents.ts";
import { DC, neonWord, pavementObstacle } from "../../../src/decor.ts";
import { CURB_H } from "../../../src/grid.ts";
import { NEON_STEADY } from "../../../src/signallamps.ts";

const IRON = 0x2b2e33, WIRE = 0x1e1f22;
const BULBS = [0xffd890, 0xffc070, 0xfff0c8];
const WATER_Y = -1.5;   // m: a flat city's river surface (city.ts buildBoats)
// A canal-side arts quarter's dressing, by their kinds of recipe (contents.ts DRAW).
export const ARTS_SET: Record<string, Drawer> = {
  // A festoon: a pole at each of `pts` ([x, z], on the pavement), `y` m tall, and between each pair a
  // wire sagging `sag` m at its middle with a bulb every 1.25 m or so. The bulbs glow in their own colour
  // after dark (aux.z -6).
  festoon: (R, _g, s) => {
    const P = R.pts as [number, number][], y = CURB_H + (R.y as number), sag = R.sag as number;
    for (const [x, z] of P) {
      s.cyl(x, CURB_H + (y - CURB_H) / 2, z, 0.06, y - CURB_H, IRON, 5);
      pavementObstacle(x, z, 0.2, PK.lamp);
    }
    let b = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(4, Math.round(L / 1.25));
      const at = (t: number): [number, number, number] => [ax + (bx - ax) * t, y - 4 * sag * t * (1 - t), az + (bz - az) * t];
      for (let k = 0; k < 6; k++) {
        const p = at(k / 6), q = at((k + 1) / 6), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
        s.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.hypot(d, q[1] - p[1]), 0.03, 0.03, WIRE, 0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), Math.atan2(q[1] - p[1], d));
      }
      s.aux.set(0, 0, -6);
      for (let k = 1; k < n; k++) { const [x, yy, z] = at(k / n); s.box(x, yy - 0.12, z, 0.14, 0.18, 0.14, BULBS[b++ % BULBS.length]); }
      s.aux.set(0, 0, -1);
    }
  },
  // A café barge moored with its side to a quay: a hull `len` m long centred on (x, z) along `yaw`, a
  // wheelhouse at its stern with windows lit after dark, and tables under parasols on its deck, the
  // parasols in the colours of `cols`.
  cafeBarge: (R, _g, s) => {
    const x = R.x as number, z = R.z as number, len = R.len as number, yaw = R.yaw as number, cols = R.cols as number[], hullC = R.hull as number;
    const ux = Math.cos(yaw), uz = -Math.sin(yaw), vx = -uz, vz = ux, W = 4.4;
    const at = (a: number, c: number): [number, number] => [x + ux * a + vx * c, z + uz * a + vz * c];
    // The hull and its gunwale, the deck and a band of colour at the waterline.
    s.box(x, WATER_Y + 0.55, z, len, 1.3, W, hullC, yaw);
    s.box(x, WATER_Y + 0.05, z, len + 0.04, 0.2, W + 0.04, 0x8a2a20, yaw);
    s.box(x, WATER_Y + 1.25, z, len, 0.1, W, 0xb08a5a, yaw);
    for (const c of [-W / 2 + 0.05, W / 2 - 0.05]) { const [px, pz] = at(0, c); s.box(px, WATER_Y + 1.55, pz, len - 0.4, 0.05, 0.06, 0xe8e2d0, yaw); }
    // The wheelhouse, its windows a lamp's warm light after dark (aux.z -2).
    const [hx, hz] = at(-len / 2 + 2.2, 0);
    s.box(hx, WATER_Y + 2.4, hz, 3.6, 2.2, W - 0.8, 0xe8e2d0, yaw);
    s.box(hx, WATER_Y + 3.55, hz, 4.0, 0.12, W - 0.4, hullC, yaw);
    s.aux.set(0, 0, -2);
    for (const c of [-(W - 0.8) / 2 - 0.02, (W - 0.8) / 2 + 0.02]) { const [wx, wz] = at(-len / 2 + 2.2, c); s.box(wx, WATER_Y + 2.7, wz, 2.6, 0.7, 0.04, 0xf2d79a, yaw); }
    s.aux.set(0, 0, -1);
    // The tables down the deck, each a parasol over a table and two chairs.
    const n = Math.max(1, Math.floor((len - 5.5) / 3.2));
    for (let i = 0; i < n; i++) {
      const a = -len / 2 + 5 + (i + 0.5) * (len - 5.5) / n, [tx, tz] = at(a, 0), top = WATER_Y + 1.3;
      s.cyl(tx, top + 0.37, tz, 0.4, 0.05, 0xf0ece4, 8);
      s.cyl(tx, top + 0.18, tz, 0.05, 0.36, IRON, 4);
      for (const c of [-0.75, 0.75]) { const [cx, cz] = at(a, c); s.box(cx, top + 0.23, cz, 0.42, 0.06, 0.42, 0x3a6a4a, yaw); const [bx, bz] = at(a, c * 1.27); s.box(bx, top + 0.45, bz, 0.42, 0.45, 0.05, 0x3a6a4a, yaw); }
      s.cyl(tx, top + 1.3, tz, 0.03, 2.2, 0xd8d0c0, 4);
      s.cone(tx, top + 2.35, tz, 1.35, 0.5, cols[i % cols.length], 6, 0, yaw);
    }
  },
  // A gate over a street: brick piers at (x0, z0) and (x1, z1) on the pavements, a steel beam between
  // them 6.4 m up, clear of every truck, and `word` in neon on a dark plate on both its faces.
  artsGate: (R, _g, s) => {
    const x0 = R.x0 as number, z0 = R.z0 as number, x1 = R.x1 as number, z1 = R.z1 as number, word = R.word as string, col = R.c as number;
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, yaw = Math.atan2(-dz, dx), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    for (const [x, z] of [[x0, z0], [x1, z1]]) {
      s.box(x, CURB_H + 3.6, z, 0.9, 7.2, 0.9, 0x8a3b2a, yaw);
      s.box(x, CURB_H + 7.3, z, 1.1, 0.2, 1.1, 0x6e2e22, yaw);
      pavementObstacle(x, z, 0.7, PK.lamp);
    }
    s.box(mx, CURB_H + 6.75, mz, L, 0.5, 0.35, IRON, yaw);
    for (const side of [1, -1]) {
      const nx = -dz * side, nz = dx * side;
      neonWord(DC.lamps, s, mx + nx * 0.2, CURB_H + 6.95, mz + nz * 0.2, dx * side, dz * side, nx, nz, word, 1.1, col, NEON_STEADY, 3.7);
    }
  },
};

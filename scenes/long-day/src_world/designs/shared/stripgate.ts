// A neon strip's gateway (Sun Mesa's 42nd St, at each end): a parabolic steel arch over the street,
// its feet on the two pavements, carrying an enamel sign that spells the strip's name in neon, and
// on its crown a sun with blinking rays and on each of the sun's faces a neon atom whose orbits
// chase. Chasing bulbs run up both faces of the arch and round the sign.
// Every tube and bulb is in the chunk's lamp batch and every solid part in its solid batch, so a
// gateway adds no draw call, object or light.
import { PK } from "../../../src/cityprobes.ts";
import type { Drawer } from "../../../src/contents.ts";
import { DC, NEON_FONT, neonStroke, neonWord, pavementObstacle } from "../../../src/decor.ts";
import type { Batch } from "../../../src/geom.ts";
import { CURB_H } from "../../../src/grid.ts";
import { NEON_BLINK, NEON_CHASE, NEON_STEADY } from "../../../src/signallamps.ts";

const G_TUBE = 0x3af2ff, G_SUN = 0xffc832, G_ARCH = 0xe0603e, G_INNER = 0x2f9e95, G_PLINTH = 0xd7b98a, G_PANEL = 0xf3ead2, G_TRIM = 0xc8302c, G_BULB = 0xfff0c0;
const G_CROWN = 16.5;   // m: the arch's crown over the pavement
const G_DROP = 1.4;   // m: how far the inner arch sits inside the outer one
const G_SEGS = 22;   // straight pieces in each arch
const G_DEPTH = 0.7;   // m: the arch's thickness along the street
// Points along a gateParabola from foot (-w, 0) over (0, h) to foot (w, 0), spaced evenly by length.
function gateParabola(w: number, h: number, n: number): [number, number][] {
  const fine: [number, number][] = [], len: number[] = [0];
  for (let i = 0; i <= 400; i++) {
    const u = -w + (2 * w * i) / 400;
    fine.push([u, h * (1 - (u / w) ** 2)]);
    if (i) len.push(len[i - 1] + Math.hypot(u - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  }
  const out: [number, number][] = [];
  for (let k = 0, j = 0; k <= n; k++) {
    const want = (len[400] * k) / n;
    while (j < 399 && len[j + 1] < want) j++;
    const f = (want - len[j]) / (len[j + 1] - len[j] || 1);
    out.push([fine[j][0] + f * (fine[j + 1][0] - fine[j][0]), fine[j][1] + f * (fine[j + 1][1] - fine[j][1])]);
  }
  return out;
}
// A word in fat neon tubes, `t` thick, centred at (x, y, z) and reading along (dx, dz), letters h
// tall (decor.ts neonWord draws the same font in thin tubes): by day it reads as painted channel
// letters on the sign's enamel.
function fatWord(L: Batch, x: number, y: number, z: number, dx: number, dz: number, word: string, h: number, color: number, t: number) {
  const k = h / 4, lw = 2 * k, gap = 0.9 * k, yaw = Math.atan2(-dz, dx);
  let u = -(word.length * lw + (word.length - 1) * gap) / 2;
  for (const ch of word) {
    for (const [a, b, c, d] of NEON_FONT[ch] ?? []) {
      const um = u + ((a + c) / 2) * k, len = Math.hypot(c - a, d - b) * k;
      L.boxR(x + dx * um, y + ((b + d) / 2) * k, z + dz * um, len + t, t, t, color, 0, yaw, Math.atan2(d - b, c - a));
    }
    u += lw + gap;
  }
}
// The strip's gateways, by their kinds of recipe (contents.ts DRAW).
export const GATE_SET: Record<string, Drawer> = {
  // The gateway across the street at (x, z), which runs along (sx, sz); its feet stand hw either side
  // of the centreline. `word` is the sign's name in neon of colour c.
  stripGate: (R, _g, s) => {
    const x = R.x as number, z = R.z as number, sx = R.sx as number, sz = R.sz as number, hw = R.hw as number, word = R.word as string, c = R.c as number;
    const L = DC.lamps, ax = -sz, az = sx, yaw = Math.atan2(-az, ax), y0 = CURB_H;
    // (u across the street, y up, v along it) to world.
    const P = (u: number, v: number): [number, number] => [x + ax * u + sx * v, z + az * u + sz * v];
    // A straight member in the arch's plane from (u0, y0) to (u1, y1), `t` thick in the plane and `d` along the street.
    const member = (B: Batch, u0: number, ya: number, u1: number, yb: number, t: number, d: number, col: number, v = 0) => {
      const [mx, mz] = P((u0 + u1) / 2, v);
      B.boxR(mx, (ya + yb) / 2, mz, Math.hypot(u1 - u0, yb - ya) + t * 0.6, t, d, col, 0, yaw, Math.atan2(yb - ya, u1 - u0));
    };
    const outer = gateParabola(hw, G_CROWN, G_SEGS), inner = gateParabola(hw - 0.5, G_CROWN - G_DROP, G_SEGS);
    for (let i = 0; i < G_SEGS; i++) {
      member(s, outer[i][0], y0 + outer[i][1], outer[i + 1][0], y0 + outer[i + 1][1], 0.85, G_DEPTH, G_ARCH);
      member(s, inner[i][0], y0 + inner[i][1], inner[i + 1][0], y0 + inner[i + 1][1], 0.3, G_DEPTH * 0.6, G_INNER);
    }
    // Lacing between the two arches, leaning in towards the crown, above the pavement's head height.
    for (let i = 2; i < G_SEGS - 1; i += 2) {
      const o = outer[i], n = inner[o[0] < 0 ? i + 1 : i - 1];
      member(s, o[0], y0 + o[1], n[0], y0 + n[1], 0.12, 0.12, G_INNER);
    }
    // The feet: a sandstone plinth with a cap on each pavement.
    for (const f of [-1, 1]) {
      const [px, pz] = P(f * hw, 0);
      s.box(px, y0 + 0.6, pz, 1.3, 1.2, 1.3, G_PLINTH, yaw);
      s.box(px, y0 + 1.25, pz, 1.5, 0.15, 1.5, G_TRIM, yaw);
      pavementObstacle(px, pz, 0.95, PK.lamp);
    }
    // Bulbs on both faces of the outer arch, chasing up from each foot to the crown.
    const NB = 32, bulbs = gateParabola(hw, G_CROWN, NB);
    for (const f of [1, -1]) for (let j = 2; j <= NB - 2; j++) {
      const [bx, bz] = P(bulbs[j][0], f * (G_DEPTH / 2 + 0.06));
      L.aux.set(Math.min(j, NB - j) % 4, NEON_CHASE, 4);
      L.box(bx, y0 + bulbs[j][1], bz, 0.2, 0.2, 0.12, G_BULB, yaw);
    }
    // A neon tube along the inner arch's underside.
    L.aux.set(x * 0.37, NEON_STEADY, 0);
    for (let i = 1; i < G_SEGS - 1; i++) {
      const [ua, ya] = inner[i], [ub, yb] = inner[i + 1], l = Math.hypot(ub - ua, yb - ya), nu = (0.24 * (yb - ya)) / l, ny = (-0.24 * (ub - ua)) / l;
      member(L, ua + nu, y0 + ya + ny, ub + nu, y0 + yb + ny, 0.08, 0.08, G_TUBE);
    }
    L.aux.set(0, 0, -1);
    // The sign: an enamel panel hung from the inner arch, the word in neon on both faces and chasing
    // bulbs round its edge, and a plaque over it reading THE.
    const lh = 1.9, k = lh / 4, pw = word.length * 2 * k + (word.length - 1) * 0.9 * k + 1.2, pb = y0 + 7.0, ph = lh + 1.4;
    const panel = (u: number, y: number, w: number, h: number, col: number, d: number) => {
      const [cx, cz] = P(u, 0);
      s.boxR(cx, y, cz, w, h, d, col, 0, yaw, 0);
    };
    panel(0, pb + ph / 2, pw, ph - 0.1, G_PANEL, 0.3);   // (its top and foot inside the trim's, which cover them: shared planes flicker)
    panel(0, pb + 0.1, pw + 0.4, 0.2, G_TRIM, 0.42);
    panel(0, pb + ph - 0.1, pw + 0.4, 0.2, G_TRIM, 0.42);
    for (const f of [-1, 1]) panel(f * (pw / 2 + 0.1), pb + ph / 2, 0.2, ph, G_TRIM, 0.42);
    const qw = 3.0, qb = pb + ph + 0.45, qh = 1.3;
    panel(0, qb + qh / 2, qw, qh, G_INNER, 0.26);
    // Hangers from the arch to the panel and plaque.
    for (const f of [-1, 1]) {
      const u = f * (pw / 2 - 0.4), top = y0 + (G_CROWN - G_DROP) * (1 - (u / (hw - 0.5)) ** 2);
      member(s, u, pb + ph, u, top, 0.08, 0.08, 0x3a3a3a);
      member(s, f * 1.1, qb + qh, f * 1.1, y0 + G_CROWN - G_DROP, 0.08, 0.08, 0x3a3a3a);
    }
    // Each face reads left to right from its own side: (-ax, -az) seen from +s, (ax, az) from -s.
    for (const f of [1, -1]) {
      const [wx, wz] = P(0, f * 0.2), [tx, tz] = P(0, f * 0.14), dx = -ax * f, dz = -az * f;
      L.aux.set(x, NEON_STEADY, 0);
      fatWord(L, wx, pb + 0.7, wz, dx, dz, word, lh, c, 0.16);
      neonWord(L, s, tx, qb + 0.3, tz, dx, dz, sx * f, sz * f, "THE", 0.7, 0xfff4e0, NEON_STEADY, x + 1, false);
      // Marquee bulbs on the trim, chasing round the panel.
      const hu = pw / 2 + 0.1, nu = Math.round((2 * hu) / 0.75), nv = Math.round(ph / 0.75);
      const ring: [number, number][] = [];
      for (let i = 0; i < nu; i++) ring.push([-hu + (2 * hu * i) / nu, pb + ph - 0.1]);
      for (let i = 0; i < nv; i++) ring.push([hu, pb + ph - 0.1 - ((ph - 0.2) * i) / nv]);
      for (let i = 0; i < nu; i++) ring.push([hu - (2 * hu * i) / nu, pb + 0.1]);
      for (let i = 0; i < nv; i++) ring.push([-hu, pb + 0.1 + ((ph - 0.2) * i) / nv]);
      ring.forEach(([u, y], i) => {
        const [bx, bz] = P(u, f * 0.24);
        L.aux.set(i % 3, NEON_CHASE, 3);
        L.box(bx, y, bz, 0.16, 0.16, 0.08, G_BULB, yaw);
      });
    }
    // On the crown, a sun: a disc whose short rays shine steadily and long rays blink, and on both its
    // faces an atom, its three orbits chasing. The sun is neon too, so by day it is painted yellow.
    const cy = y0 + G_CROWN + 2.4;
    s.cyl(x, y0 + G_CROWN + 0.6, z, 0.12, 1.2, 0x3a3a3a, 6);
    L.aux.set(x, NEON_STEADY, 0);
    L.cyl(x, cy, z, 1.25, 0.2, G_SUN, 12, 0, Math.PI / 2, Math.atan2(-sz, sx));
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, r = i % 2 ? 2.0 : 2.9, b = 0.3, ca = Math.cos(a), sa = Math.sin(a);
      if (i % 2 === 0) L.aux.set(x % 1.3, NEON_BLINK, 0); else L.aux.set(x, NEON_STEADY, 0);
      for (const f of [1, -1]) {
        const [px, pz] = P(0, f * 0.08), [qx, qz] = P(ca * 1.1 - sa * b, 0), [rx, rz] = P(ca * 1.1 + sa * b, 0), [tx, tz] = P(ca * r, 0);
        L.tri(qx + px - x, L.dy + cy + sa * 1.1 + ca * b, qz + pz - z, rx + px - x, L.dy + cy + sa * 1.1 - ca * b, rz + pz - z, tx + px - x, L.dy + cy + sa * r, tz + pz - z, i % 2 ? G_BULB : G_SUN, [sx * f, 0, sz * f], true);
      }
    }
    const G_ORBIT = 10;
    for (let o = 0; o < 3; o++) {
      const tilt = (o * Math.PI) / 3 + Math.PI / 2, col = [0x3af2ff, 0xff3a8c, 0x7dff5a][o];
      const pt = (j: number): [number, number] => {
        const a = (j * 2 * Math.PI) / G_ORBIT, eu = 1.9 * Math.cos(a), ev = 0.7 * Math.sin(a);
        return [eu * Math.cos(tilt) - ev * Math.sin(tilt), eu * Math.sin(tilt) + ev * Math.cos(tilt)];
      };
      for (const f of [1, -1]) for (let j = 0; j < G_ORBIT; j++) {
        const [ua, va] = pt(j), [ub, vb] = pt(j + 1), [px, pz] = P(0, f * 0.16);
        L.aux.set((j + o * 3) % 5, NEON_CHASE, 5);
        neonStroke(L, px, cy, pz, ax, az, ua, va, ub, vb, col);
      }
    }
    L.aux.set(0, NEON_STEADY, 0);
    L.ico(x, cy, z, 0.42, 0xff4030, 1);
    L.aux.set(0, 0, -1);
  },
};

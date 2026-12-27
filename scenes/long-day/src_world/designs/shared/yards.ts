// What dresses an industrial block that its buildings leave bare, as a city's contents list it:
// murals on blank walls (`mural`), worn and painted ground (`yardPaint`) and the stock and clutter
// standing about (`yardProps`). Each is drawn into the block's own mesh, so none adds a draw call.
// The contents place every piece clear of the trucks' ways, the docks and the doors.
import { seasonGround } from "../../../src/climate.ts";
import { shade } from "../../../src/colour.ts";
import type { Drawer } from "../../../src/contents.ts";
import { DC } from "../../../src/decor.ts";
import { MURALS, MURAL_BASE, MURAL_LAMPS } from "../../../src/facadetiles.ts";
import type { Batch } from "../../../src/geom.ts";
import { LOT_TOP } from "../../../src/grid.ts";
import { frontPt } from "../../../src/shapes.ts";

// ---- murals ---------------------------------------------------------------------------------
// A mural is a painting from the facade atlas (src/facadetiles.ts MURALS, painted in
// src_world/art/) on one wall quad, square to the block from (a0, n0) to (a1, n1) in side `side`'s
// frame, left to right for someone facing it, between heights y0 and y1. Gooseneck lamps over its
// top edge floodlight it after dark (facade.ts), each lens a streetlight's glow (aux.z -2).
const MURAL_OUT = 0.06;   // m: a mural stands this far proud of its wall

// ---- the ground -------------------------------------------------------------------------------
// `items` lists pieces as [kind, x, z, w, d], flat on the ground at height `y`. A "patch" is newer
// or older asphalt, a "stain" is oil or rust, and "weeds" are a run of them in a crack. A patch or
// a stain lies PAINT_STEP over every earlier one it overlaps, since shared planes flicker. All of them
// stay under a dock yard's bay lines (docksite.ts), whose tops are 1 cm up.
const PAINT_STEP = 0.0015;
type PaintItem = [kind: string, x: number, z: number, w: number, d: number];

// ---- the stock -------------------------------------------------------------------------------
// `items` lists pieces as [kind, x, z, turn], the turn in quarter turns. Most pieces are about 2 m
// across. Before its turn, a "skip" runs 3.6 m along x, and "pipes", "coils", "beams", "heap" and
// "box20" (a 20 ft container) run about 6 m.
const YARD_PROPS: Record<string, (s: Batch, box: (x: number, y: number, z: number, w: number, h: number, d: number, c: number) => void, rod: (x: number, y: number, z: number, r: number, l: number, c: number, along: "x" | "y" | "z", seg?: number) => void, rnd: () => number) => void> = {
  pallets: (_s, box, _r, rnd) => { const n = 3 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const j = (rnd() - 0.5) * 0.12; box(j, 0.12 + k * 0.28, -j, 1.2, 0.21, 1.1, k % 2 ? 0xa47a4a : 0x8c6a42); } },
  drums: (_s, _b, rod, rnd) => { const C = [0x2d5f9a, 0xc0392b, 0x2e7d5a, 0xe0a020]; const c = C[Math.floor(rnd() * 4)]; for (const [x, z] of [[-0.62, -0.32], [0, -0.32], [0.62, -0.32], [-0.31, 0.32], [0.31, 0.32]]) { const k = rnd() < 0.75 ? c : C[Math.floor(rnd() * 4)]; rod(x, 0.45, z, 0.3, 0.9, k, "y", 5); } },
  totes: (_s, box, _r, rnd) => { for (let k = 0, n = 1 + Math.floor(rnd() * 2); k < n; k++) { box(0, 0.1 + k * 1.2, 0, 1.2, 0.16, 1.05, 0x55585c); box(0, 0.65 + k * 1.2, 0, 1.06, 0.94, 0.92, 0xe4ebee); } },
  reels: (_s, _b, rod) => { for (const [x, r, c] of [[-0.75, 0.8, 0x1f1f22], [0.75, 0.62, 0xd2492a]] as const) { for (const z of [-0.45, 0.45]) rod(x, r, z, r, 0.1, 0x9a7446, "z"); rod(x, r, 0, r * 0.66, 0.82, c, "z"); } },
  tyres: (_s, _b, rod, rnd) => { for (const x of [-0.6, 0.6]) for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) rod(x, 0.2 + k * 0.4, 0, 0.54, 0.34, 0x26272a, "y", 6); },
  skip: (_s, box, _r, rnd) => { const c = [0xe0a020, 0x2d5f9a, 0x2e7d5a][Math.floor(rnd() * 3)]; box(0, 0.7, 0, 3.4, 1.2, 1.7, c); box(0, 1.32, 0, 3.6, 0.1, 1.85, shade(c, 0.7)); box(-0.4, 1.45, 0.1, 1.9, 0.35, 1.2, 0x6d5a4a); box(0.8, 1.5, -0.2, 0.9, 0.4, 0.9, 0x8f8a7e); for (const x of [-1.1, 1.1]) box(x, 0.7, 0, 0.1, 1.1, 1.76, shade(c, 0.8)); },
  gas: (_s, box, rod) => { box(0, 0.05, 0, 1.9, 0.1, 1, 0x55585c); for (const [x, c] of [[-0.66, 0xc0392b], [-0.22, 0x2d5f9a], [0.22, 0xe8e4dc], [0.66, 0xc0392b]] as const) { rod(x, 0.8, 0, 0.17, 1.5, c, "y", 5); } for (const x of [-0.93, 0.93]) box(x, 0.95, -0.4, 0.05, 1.8, 0.05, 0xe0a020); box(0, 1.8, -0.4, 1.9, 0.05, 0.05, 0xe0a020); },
  coils: (_s, box, rod, rnd) => { const C = [0x8fa0ae, 0xa9b4bd, 0x9a6a4a]; box(0, 0.08, 0, 5.6, 0.16, 1.4, 0x6a4c30); for (const x of [-2, 0, 2]) { rod(x, 1.0, 0, 0.88, 1.3, C[Math.floor(rnd() * 3)], "z", 10); rod(x, 1.0, 0, 0.36, 1.34, 0x2a2b2e, "z", 10); } for (const x of [-1, 1]) if (rnd() < 0.75) { rod(x, 2.5, 0, 0.86, 1.3, C[Math.floor(rnd() * 3)], "z", 10); rod(x, 2.5, 0, 0.36, 1.34, 0x2a2b2e, "z", 10); } },
  pipes: (_s, box, rod, rnd) => { const c = [0x9a5a3a, 0x7d8890, 0x2f8f8a][Math.floor(rnd() * 3)]; for (const x of [-1.9, 1.9]) { box(x, 0.1, 0, 0.2, 0.2, 2.2, 0x6a4c30); for (const z of [-1.1, 1.1]) box(x, 0.9, z, 0.14, 1.7, 0.1, 0xe0a020); } for (let k = 0; k < 3; k++) for (let j = 0; j < 4 - k; j++) rod(0, 0.45 + k * 0.45, (j - (3 - k) / 2) * 0.52, 0.25, 5.6, (j + k) % 3 ? c : shade(c, 0.82), "x", 8); },
  beams: (_s, box, _r, rnd) => { const c = rnd() < 0.6 ? 0xb0482e : 0x6f7a84; for (const x of [-1.8, 1.8]) box(x, 0.1, 0, 0.2, 0.2, 2, 0x6a4c30); for (let k = 0; k < 3; k++) for (let j = 0; j < 4 - k; j++) { const z = (j - (3 - k) / 2) * 0.5, y = 0.42 + k * 0.44; box(0, y - 0.18, z, 5.8, 0.05, 0.36, c); box(0, y + 0.18, z, 5.8, 0.05, 0.36, c); box(0, y, z, 5.8, 0.34, 0.07, shade(c, 0.75)); } },
  heap: (s) => { s.cone(0, 1.25, 0, 2.6, 2.5, 0x5a4d46, 9); s.cone(1.5, 0.75, 0.7, 1.7, 1.5, 0x6d5a4e, 8); },
  box20: (_s, box, _r, rnd) => { const C = [0xc0392b, 0x1f6fb2, 0x2e8b57, 0xe0a020, 0x1c6f78], n = 1 + Math.floor(rnd() * 2); for (let k = 0; k < n; k++) { const c = C[Math.floor(rnd() * 5)]; box(0, 1.3 + k * 2.6, 0, 6.06, 2.56, 2.44, c); for (let x = -2.7; x < 2.8; x += 1.35) box(x, 1.3 + k * 2.6, 0, 0.12, 2.2, 2.5, shade(c, 0.85)); } },
  silo: (_s, box, rod) => { for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(x, 1.6, z, 0.2, 3.2, 0.2, 0x55585c); rod(0, 6.4, 0, 1.7, 7, 0xd2d6d8, "y", 12); rod(0, 9.0, 0, 1.73, 0.8, 0x2d6f9a, "y", 12); rod(0, 2.6, 0, 0.7, 1.2, 0xb8bcc0, "y", 10); rod(0, 10.1, 0, 1.2, 0.5, 0xb8bcc0, "y", 12); },
  mast: (s, box, rod) => { rod(0, 6.5, 0, 0.14, 13, 0x6f767d, "y", 6); box(0, 13, 0, 2.2, 0.12, 0.16, 0x55585c); s.aux.set(0, 0, -2); for (const x of [-0.85, 0, 0.85]) box(x, 12.75, 0.1, 0.55, 0.35, 0.3, 0xf4efdc); s.aux.set(0, 0, -1); },
};
// The industrial blocks' dressing, by their kinds of recipe (contents.ts DRAW).
export const YARD_SET: Record<string, Drawer> = {
  mural: (R, _g, s) => {
    const side = R.side as number, [px, pz] = frontPt(side, R.a0 as number, R.n0 as number), [qx, qz] = frontPt(side, R.a1 as number, R.n1 as number);
    const y0 = R.y0 as number, y1 = R.y1 as number, w = Math.hypot(qx - px, qz - pz), ux = (qx - px) / w, uz = (qz - pz) / w, nx = -uz, nz = ux;
    s.wall(px + nx * MURAL_OUT, pz + nz * MURAL_OUT, qx + nx * MURAL_OUT, qz + nz * MURAL_OUT, y0, y1, 0xffffff, MURAL_BASE + (MURALS as readonly string[]).indexOf(R.art as string), 0, 1, 0, 1);
    const yaw = Math.atan2(-nz, nx), top = y1 + 0.3;
    for (let i = 0; i < MURAL_LAMPS; i++) {
      const u = w * (i + 0.5) / MURAL_LAMPS, x = px + ux * u, z = pz + uz * u;
      s.box(x + nx * 0.45, top, z + nz * 0.45, 0.9, 0.06, 0.06, 0x2a2d30, yaw);
      s.box(x + nx * 0.95, top - 0.05, z + nz * 0.95, 0.3, 0.16, 0.34, 0x2a2d30, yaw);
      s.aux.set(0, 0, -2);
      s.box(x + nx * 0.95, top - 0.14, z + nz * 0.95, 0.24, 0.03, 0.28, 0xfff0d0, yaw);
      s.aux.set(0, 0, -1);
    }
  },
  yardPaint: (R, g, s, rnd) => {
    const y = R.y as number, laid: { x: number; z: number; hw: number; hd: number; top: number }[] = [];
    for (const [k, x, z, w, d] of R.items as PaintItem[]) {
      if (k === "weeds") {
        const K = DC.plan.climate;
        for (let j = 0, n = Math.round(Math.max(w, d) / 0.55); j < n; j++) {
          const u = (j + rnd()) / n - 0.5, h = 0.25 + rnd() * 0.4, width = 0.16 + rnd() * 0.14, green = [0x6f8a3c, 0x8a9a4a, 0x557a35][Math.floor(rnd() * 3)];
          s.cone(x + u * w, y + h / 2, z + u * d, width, h, K ? seasonGround(green, K) : green, 4, 0, rnd() * 3);
        }
        continue;
      }
      const hw = w / 2, hd = (k === "stain" ? w : d) / 2;
      let top = y + 0.003;
      for (const p of laid) if (Math.abs(p.x - x) < p.hw + hw && Math.abs(p.z - z) < p.hd + hd) top = Math.max(top, p.top + PAINT_STEP);
      laid.push({ x, z, hw, hd, top });
      if (k === "patch") g.box(x, (y + top) / 2, z, w, top - y, d, rnd() < 0.5 ? 0x4b4b49 : 0x777468);
      else g.cyl(x, (y + top) / 2, z, hw, top - y, rnd() < 0.7 ? 0x45433f : 0x6d4f3c, 9);
    }
  },
  yardProps: (R, _g, s, rnd) => {
    for (const [k, x, z, turn] of R.items as [string, number, number, number][]) {
      const draw = YARD_PROPS[k], c = Math.round(Math.cos(turn * Math.PI / 2)), q = Math.round(Math.sin(turn * Math.PI / 2)), odd = q !== 0;
      const box = (bx: number, y: number, bz: number, w: number, h: number, d: number, col: number) => s.box(x + bx * c + bz * q, LOT_TOP + y, z - bx * q + bz * c, odd ? d : w, h, odd ? w : d, col);
      const rod = (bx: number, y: number, bz: number, r: number, l: number, col: number, along: "x" | "y" | "z", seg = 8) => {
        const wx = along === "y" ? 0 : (along === "x") !== odd ? 1 : 2;   // (1: it lies along the world's x, 2: along its z)
        s.cyl(x + bx * c + bz * q, LOT_TOP + y, z - bx * q + bz * c, r, l, col, seg, wx === 2 ? Math.PI / 2 : 0, wx === 1 ? Math.PI / 2 : 0);
      };
      if (k === "heap") { const n0 = s.mark(); draw(s, box, rod, rnd); s.transformFrom(n0, { ox: x, oz: z, rot: 0 }); } else draw(s, box, rod, rnd);
    }
  },
};

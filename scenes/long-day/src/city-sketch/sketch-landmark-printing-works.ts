// What the scene keeps as code of src_world/designs/themes/sketch-landmark-printing-works.ts, which
// says what it draws: what is drawn most often, what other modules use, and what the design tables
// have no form for.
import * as THREE from "three@0.187.0";
import type { SkPen } from "./sketch-buildings-town.ts";
import { SK_PAPER } from "./sketch-style.ts";
import type { CityPlan } from "../cityplan.ts";
import type { DockLayout } from "../facilities.ts";
import { worksSite } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { InkBatch, SK_DRAWINGS, skFillMaterial, skHash, skInkMaterial } from "../sketch.ts";

export type PwP3 = [number, number, number];
// A frame to draw in (as the knitting works' WorksFrame): P maps (a, n) to (x, z).
export interface PwFrame { P: (a: number, n: number) => [number, number]; al: [number, number]; inn: [number, number] }
export function pwFrameOf(P: (a: number, n: number) => [number, number]): PwFrame {
  const [x0, z0] = P(30, 20), [x1, z1] = P(31, 20), [x2, z2] = P(30, 21);
  return { P, al: [x1 - x0, z1 - z0], inn: [x2 - x0, z2 - z0] };
}
// PRINTING_WORKS holds the layout, in the site frame. The hall spans the dock building's frontage
// (L.a0 to L.a1) from its wall back to n = back.
export const PRINTING_WORKS = {
  y0: 0.13,                          // the block's raised base under the site (grid.ts LOT_TOP)
  hallTop: 11, gable: 4.6, back: 39.5,
  room: { a0: 32.8, a1: 50.5, n0: 15, n1: 30, top: 7.5 },
  rollers: [[36.5, 2.4], [39.2, 4.4], [41.9, 2.4], [44.6, 4.4], [47.3, 2.4]] as const, rollerR: 0.85, pressN: [19.4, 24.4] as const,
  feed: { a: 33.9, y: 1.75, r: 1.3 },
  pile: { a0: 48.8, a1: 50.2, y: 1.0 },
  lines: { a0: 32.6, a1: 50.7, n: 12.6, y: 3.3 },
  rolls: { a0: 34, n: 5.4, len: 1.1, r: 0.6, rows: [5, 4, 3] },
  chimney: { a: 46, n: 34, half: 1.0, h: 22 },
};
export const PW = PRINTING_WORKS;
export const pwAt = (F: PwFrame, a: number, n: number, y: number): PwP3 => { const [x, z] = F.P(a, n); return [x, y, z]; };
export function pwSeg(k: InkBatch, F: PwFrame, a0: number, y0: number, n0: number, a1: number, y1: number, n1: number, over = 0) {
  const p = pwAt(F, a0, n0, y0), q = pwAt(F, a1, n1, y1); k.seg(p[0], p[1], p[2], q[0], q[1], q[2], over);
}
// A circle in the plane of the front (a, y) at n, its centre (a, y), radius r.
export function pwCircle(k: InkBatch, F: PwFrame, a: number, y: number, n: number, r: number, seg = 14) {
  const pts: number[][] = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2; pts.push(pwAt(F, a + Math.cos(t) * r, n, y + Math.sin(t) * r)); }
  k.poly(pts);
}
// A paper cylinder lying along n from n0 to n1, centred at (a, y), radius r: its near end's circle
// and its top and bottom lines inked.
export function pwRoll(s: Batch, k: InkBatch, F: PwFrame, a: number, y: number, n0: number, n1: number, r: number, spiral = false) {
  const [x, z] = F.P(a, (n0 + n1) / 2), yaw = Math.atan2(F.inn[0], F.inn[1]);
  s.cyl(x, y, z, r, n1 - n0, SK_PAPER, 12, Math.PI / 2, 0, yaw);
  pwCircle(k, F, a, y, n0 - 0.01, r);
  pwSeg(k, F, a, y + r, n0, a, y + r, n1); pwSeg(k, F, a, y - r, n0, a, y - r, n1);
  if (spiral) { const pts: number[][] = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * Math.PI * 5, rr = r * (0.2 + 0.75 * i / 30); pts.push(pwAt(F, a + Math.cos(t) * rr, n0 - 0.02, y + Math.sin(t) * rr)); } k.poly(pts); }
}

// ---- the moving parts --------------------------------------------------------------------------
const PW_PRESS_RATE = 2.2;   // the cylinders' turn, radians a second (the feed roll's slower by its size)
const PW_WEB_SPEED = PW_PRESS_RATE * 0.85;   // the paper's speed along the web, metres a second
export class PrintingWorksFx {
  private group = new THREE.Group();
  private rollers: THREE.Object3D[] = [];
  private feed: THREE.Object3D | null = null;
  private sheets: { o: THREE.Object3D; ph: number }[] = [];
  private slide: THREE.Object3D[] = [];
  private live: THREE.LineSegments | null = null;   // (the web's printed panels and the chimney's smoke, drawn anew each drawing)
  private drawing = -1;
  private F: PwFrame | null = null;
  private axisN = new THREE.Vector3(); private axisA = new THREE.Vector3();

  constructor(private readonly world: THREE.Object3D) { world.add(this.group); }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.traverse((c) => { if (c instanceof THREE.Mesh || c instanceof THREE.LineSegments) c.geometry.dispose(); }); }
    this.rollers = []; this.feed = null; this.sheets = []; this.slide = []; this.live = null; this.F = null; this.drawing = -1;
  }

  build(plan: CityPlan, layout: (bx: number, bz: number) => DockLayout | null) {
    this.clear();
    const site = worksSite(plan, "sketch", layout); if (!site) return;
    this.buildAt(pwFrameOf(site.P));
  }

  // buildAt builds the moving parts in frame F (a tool scene builds them here directly).
  buildAt(F: PwFrame) {
    this.F = F;
    this.axisN.set(F.inn[0], 0, F.inn[1]).normalize(); this.axisA.set(F.al[0], 0, F.al[1]).normalize();
    // A piece: its fills and lines made about pivot (the frame's points), moved to stand there.
    const piece = (make: (s: Batch, k: InkBatch) => void, pivot: PwP3) => {
      const s = new Batch(), k = new InkBatch(); make(s, k);
      const o = new THREE.Object3D(), m = s.build(skFillMaterial()), l = k.build(skInkMaterial());
      for (const c of [m, l]) if (c) { c.geometry.translate(-pivot[0], -pivot[1], -pivot[2]); c.frustumCulled = false; o.add(c); }
      o.position.set(pivot[0], pivot[1], pivot[2]); this.group.add(o); return o;
    };
    const [pn0, pn1] = PW.pressN;
    // The cylinders: paper, their near ends drawn with three spokes that show their turning.
    for (const [ra, ry] of PW.rollers) {
      const c = pwAt(F, ra, (pn0 + pn1) / 2, ry), r = PW.rollerR;
      this.rollers.push(piece((s, k) => {
        pwRoll(s, k, F, ra, ry, pn0, pn1, r);
        for (let i = 0; i < 3; i++) { const t = i * 2.094; pwSeg(k, F, ra + Math.cos(t) * 0.2, ry + Math.sin(t) * 0.2, pn0 - 0.02, ra + Math.cos(t) * r * 0.85, ry + Math.sin(t) * r * 0.85, pn0 - 0.02); }
        pwCircle(k, F, ra, ry, pn0 - 0.02, 0.2, 8);
      }, c));
    }
    const Fd = PW.feed;
    this.feed = piece((s, k) => { pwRoll(s, k, F, Fd.a, Fd.y, pn0 + 0.2, pn1 - 0.2, Fd.r, true); }, pwAt(F, Fd.a, (pn0 + pn1) / 2, Fd.y));
    // The web's edges, still, over and under the cylinders from the feed roll to the delivery.
    piece((s, k) => { const pts = this.web(); for (const n of [pn0 + 0.25, pn1 - 0.25]) k.poly(pts.map(([a, y]) => pwAt(F, a, n, y))); void s; }, pwAt(F, 40, 20, 3));
    // The sheets on the drying lines: each a printed page of comic panels, hung from its top edge.
    const D = PW.lines;
    for (let a = D.a0 + 0.9, i = 0; a < D.a1 - 0.6; a += 0.95, i++) {
      const t = (a - D.a0) / (D.a1 - D.a0), y = D.y - 0.25 * Math.sin(Math.PI * t), w = 0.7, h = 0.95;
      const o = piece((s, k) => {
        const A = pwAt(F, a - w / 2, D.n, y), B = pwAt(F, a + w / 2, D.n, y), C = pwAt(F, a + w / 2, D.n, y - h), E2 = pwAt(F, a - w / 2, D.n, y - h);
        s.tri(...A, ...B, ...C, SK_PAPER); s.tri(...A, ...C, ...E2, SK_PAPER); s.tri(...A, ...C, ...B, SK_PAPER); s.tri(...A, ...E2, ...C, SK_PAPER);
        k.poly([A, B, C, E2], true, 0.01);
        for (const [u0, v0] of [[0.08, 0.08], [0.52, 0.08], [0.08, 0.52], [0.52, 0.52]]) {
          const q = (u: number, v: number) => pwAt(F, a - w / 2 + u * w, D.n - 0.01, y - v * h);
          k.poly([q(u0, v0), q(u0 + 0.4, v0), q(u0 + 0.4, v0 + 0.4), q(u0, v0 + 0.4)], true);
        }
        const cA = pwAt(F, a - 0.05, D.n, y + 0.08), cB = pwAt(F, a + 0.05, D.n, y + 0.08); k.seg(cA[0], cA[1] - 0.12, cA[2], cB[0], cB[1] - 0.12, cB[2]);   // (its peg)
      }, pwAt(F, a, D.n, y));
      this.sheets.push({ o, ph: i * 1.7 });
    }
    // The sheets that slide out of the press onto the pile.
    for (let i = 0; i < 3; i++) this.slide.push(piece((s, k) => {
      const q = (u: number, v: number) => pwAt(F, PW.pile.a0 + 0.1 + u, pn0 + 0.4 + v, 0);
      const A = q(0, 0), B = q(1.2, 0), C = q(1.2, 4.2), E2 = q(0, 4.2);
      s.tri(...A, ...C, ...B, SK_PAPER); s.tri(...A, ...E2, ...C, SK_PAPER); k.poly([A, B, C, E2], true);
    }, pwAt(F, PW.pile.a0 + 0.1, pn0 + 0.4, 0)));
  }

  // The web's path in the frame's (a, y): from the feed roll over the first cylinder, under the
  // next, and so on, out to the delivery.
  private web(): [number, number][] {
    const r = PW.rollerR, pts: [number, number][] = [[PW.feed.a + 0.4, PW.feed.y + PW.feed.r]];
    PW.rollers.forEach(([a, y], i) => pts.push([a, i % 2 ? y - r : y + r]));
    pts.push([PW.pile.a0 + 0.2, PW.pile.y + 0.6]);
    return pts;
  }

  update(t: number) {
    const F = this.F; if (!F) return;
    // The cylinders turn about their axes along n, each the other way from its neighbour, as the
    // web runs over one and under the next; the feed roll slower, by its size.
    this.rollers.forEach((o, i) => o.quaternion.setFromAxisAngle(this.axisN, (i % 2 ? 1 : -1) * t * PW_PRESS_RATE));
    this.feed?.quaternion.setFromAxisAngle(this.axisN, -t * PW_PRESS_RATE * PW.rollerR / PW.feed.r);
    // The drying sheets swing about their lines in the air, each its own way.
    for (const { o, ph } of this.sheets) o.quaternion.setFromAxisAngle(this.axisA, 0.28 * Math.sin(t * 1.3 + ph) + 0.1 * Math.sin(t * 3.1 + ph * 2));
    // A sheet slides out every 0.6 s and drops onto the pile.
    this.slide.forEach((o, i) => {
      const u = ((t / 0.6 + i / 3) % 1 + 1) % 1, d = u < 0.7 ? (1 - u / 0.7) * 1.3 : 0, y = PW.pile.y + 0.4 + (u < 0.7 ? 0.25 * (1 - u / 0.7) : 0);
      const [x, z] = F.P(PW.pile.a0 + 0.1 - d, PW.pressN[0] + 0.4); o.position.set(x, y, z); o.visible = u < 0.85;
    });
    // Each drawing, the printed panels along the web (moving with the paper) and the chimney's
    // smoke (rising and spreading) are drawn anew.
    const dr = Math.floor(t * SK_DRAWINGS);
    if (dr === this.drawing) return;
    this.drawing = dr;
    const k = new InkBatch(), pts = this.web(), [pn0, pn1] = PW.pressN, nm = (pn0 + pn1) / 2;
    const seg: number[] = []; let tot = 0;
    for (let i = 0; i + 1 < pts.length; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(L); tot += L; }
    const at = (d: number): [number, number, number, number] => {
      let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const f = Math.min(1, d / seg[i]), [a0, y0] = pts[i], [a1, y1] = pts[i + 1];
      return [a0 + (a1 - a0) * f, y0 + (y1 - y0) * f, (a1 - a0) / seg[i], (y1 - y0) / seg[i]];
    };
    for (let d = (t * PW_WEB_SPEED) % 1.1; d < tot - 0.6; d += 1.1) {
      const [a, y, ua, uy] = at(d), w = 0.5;
      for (const [n0, n1] of [[pn0 + 0.6, nm - 0.2], [nm + 0.2, pn1 - 0.6]]) {
        const P = (u: number, n: number) => pwAt(F, a + ua * u, n, y + uy * u + 0.03);
        k.poly([P(0, n0), P(w, n0), P(w, n1), P(0, n1)], true);
      }
    }
    const Ch = PW.chimney;
    for (let i = 0; i < 6; i++) {
      const u = ((t * 0.35 + i / 6) % 1 + 1) % 1, r = 0.5 + 1.8 * u, c = pwAt(F, Ch.a + 3.5 * u * u, Ch.n, Ch.h + 1 + 7 * u), pts2: number[][] = [], n = 16, ph = i * 2.1 + dr * 0.37;
      if (u > 0.92) continue;
      for (let j = 0; j <= n; j++) { const th = j / n * Math.PI * 2, rr = r * (1 + 0.15 * Math.sin(3 * th + ph) + 0.08 * (skHash(j + dr, i) - 0.5)); pts2.push([c[0] + this.axisA.x * Math.cos(th) * rr, c[1] + Math.sin(th) * rr * 0.75, c[2] + this.axisA.z * Math.cos(th) * rr]); }
      k.poly(pts2);
    }
    if (this.live) { this.group.remove(this.live); this.live.geometry.dispose(); }
    this.live = k.build(skInkMaterial());
    if (this.live) { this.live.frustumCulled = false; this.group.add(this.live); }
  }
}
// What the works' block draws of it (docksite.ts buildDockSite): what stands still over the dock, and the dock itself.
export interface PrintingWorksDesign { still(p: SkPen, F: PwFrame, L: DockLayout): number; dock(s: Batch, k: InkBatch, F: PwFrame, L: DockLayout, P: number, doorH: number, open: boolean[], flights: number[], lamps: number[]): void }

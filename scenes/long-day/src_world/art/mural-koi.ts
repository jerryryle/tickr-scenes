// The mural "koi": three great koi circling in dark water among lily pads, after a woodblock print.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
type P = [number, number];
const W = 512, H = 160, INK = "#0e1418";

function r1(v: number) { return Math.round(v * 10) / 10; }
function poly(g: G, pts: P[]) {
  g.beginPath(); g.moveTo(r1(pts[0][0]), r1(pts[0][1]));
  for (const q of pts.slice(1)) g.lineTo(r1(q[0]), r1(q[1]));
  g.closePath();
}

// A koi seen from above: its spine a cubic from nose (t = 0) to the root of the tail (t = 1), w its
// greatest width. at(t, f) is the point a fraction f of the local width off the spine (f = ±0.5 at
// the flanks), with the local tail-ward direction d and the normal n.
type Koi = { spine: P[]; w: number; base: string; patches: [number, number, number, number, string][]; fins: string; finBase?: string };
function bez(p: P[], t: number): P {
  const u = 1 - t;
  return [
    u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
    u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
  ];
}
function frame(k: Koi, t: number) {
  const a = bez(k.spine, Math.max(0, t - 0.01)), b = bez(k.spine, Math.min(1, t + 0.01)), c = bez(k.spine, t);
  const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d: P = [(b[0] - a[0]) / dl, (b[1] - a[1]) / dl];
  return { c, d, n: [-d[1], d[0]] as P };
}
// The body's width at t as a fraction of w: a blunt head, the broadest point a third of the way
// back, and a slim peduncle before the tail.
function girth(t: number) {
  if (t < 0.32) return 0.66 + 0.34 * Math.sin((t / 0.32) * Math.PI / 2);
  return 0.24 + 0.76 * Math.pow(1 - Math.min(1, (t - 0.32) / 0.64), 1.25);
}
function at(k: Koi, t: number, f: number): P {
  const { c, n } = frame(k, t), w = k.w * girth(t);
  return [c[0] + n[0] * w * f, c[1] + n[1] * w * f];
}
function bodyPath(k: Koi, g: G) {
  const L: P[] = [], R: P[] = [], N = 22;
  for (let i = 0; i <= N; i++) { const t = i / N; L.push(at(k, t, 0.5)); R.push(at(k, t, -0.5)); }
  const { c, d } = frame(k, 0), nose: P = [c[0] - d[0] * k.w * 0.36, c[1] - d[1] * k.w * 0.36];
  g.beginPath(); g.moveTo(r1(R[0][0]), r1(R[0][1]));
  g.quadraticCurveTo(r1(nose[0] + (R[0][0] - c[0]) * 0.9), r1(nose[1] + (R[0][1] - c[1]) * 0.9), r1(nose[0]), r1(nose[1]));
  g.quadraticCurveTo(r1(nose[0] + (L[0][0] - c[0]) * 0.9), r1(nose[1] + (L[0][1] - c[1]) * 0.9), r1(L[0][0]), r1(L[0][1]));
  for (const q of L.slice(1)) g.lineTo(r1(q[0]), r1(q[1]));
  for (const q of R.reverse()) g.lineTo(r1(q[0]), r1(q[1]));
  g.closePath();
}
// A flowing fin from base point b: out along u, its tip swept along v, as a closed path.
function finPath(g: G, b0: P, b1: P, tip: P, bulge: P) {
  // (A rounded fan: out along the bulge from the front of its base, round the tip, back to the rear.)
  const back: P = [tip[0] - (b0[0] + bulge[0]), tip[1] - (b0[1] + bulge[1])];
  g.beginPath(); g.moveTo(r1(b0[0]), r1(b0[1]));
  g.bezierCurveTo(r1(b0[0] + bulge[0] * 1.3), r1(b0[1] + bulge[1] * 1.3), r1(tip[0] + bulge[0] * 0.5 - back[0] * 0.2), r1(tip[1] + bulge[1] * 0.5 - back[1] * 0.2), r1(tip[0]), r1(tip[1]));
  g.bezierCurveTo(r1(tip[0] + back[0] * 0.25 - bulge[0] * 0.2), r1(tip[1] + back[1] * 0.25 - bulge[1] * 0.2), r1(b1[0] + bulge[0] * 0.3), r1(b1[1] + bulge[1] * 0.3), r1(b1[0]), r1(b1[1]));
  g.closePath();
}
function rays(g: G, from: P, to: P[], col: string) {
  g.strokeStyle = col; g.lineWidth = 0.7;
  for (const q of to) { g.beginPath(); g.moveTo(r1(from[0]), r1(from[1])); g.lineTo(r1(q[0]), r1(q[1])); g.stroke(); }
}

// A fin's colour: the fish's fin tint, with its own colour at the root where it has one (a Showa's
// fins are black at the base).
function finFill(g: G, k: Koi, root: P, len: number) {
  if (!k.finBase) return k.fins;
  const gr = g.createRadialGradient(r1(root[0]), r1(root[1]), 0, r1(root[0]), r1(root[1]), r1(len));
  gr.addColorStop(0, k.finBase); gr.addColorStop(0.4, k.finBase); gr.addColorStop(0.75, k.fins); gr.addColorStop(1, k.fins);
  return gr;
}
function paintFins(g: G, k: Koi) {
  const fin = k.fins, w = k.w;
  g.lineWidth = 1.8; g.strokeStyle = INK;
  // Pectoral fins, flared to each side just behind the head.
  for (const s of [1, -1]) {
    const { d, n } = frame(k, 0.2), b0 = at(k, 0.16, 0.45 * s), b1 = at(k, 0.3, 0.42 * s);
    const tip: P = [b0[0] + n[0] * s * w * 0.62 + d[0] * w * 0.55, b0[1] + n[1] * s * w * 0.62 + d[1] * w * 0.55];
    const bulge: P = [n[0] * s * w * 0.35 - d[0] * w * 0.15, n[1] * s * w * 0.35 - d[1] * w * 0.15];
    finPath(g, b0, b1, tip, bulge); g.fillStyle = finFill(g, k, b0, w * 0.9); g.fill(); g.stroke();
    const fr: P[] = [];
    for (let i = 1; i < 5; i++) { const u = i / 5; fr.push([tip[0] * (1 - u) + (b0[0] + bulge[0] * 0.7) * u, tip[1] * (1 - u) + (b0[1] + bulge[1] * 0.7) * u]); }
    rays(g, [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2], [tip, ...fr], "rgba(14,20,24,0.45)");
    g.lineWidth = 1.8; g.strokeStyle = INK;
  }
  // Pelvic fins, small, halfway back.
  for (const s of [1, -1]) {
    const { d, n } = frame(k, 0.55), b0 = at(k, 0.52, 0.42 * s), b1 = at(k, 0.6, 0.4 * s);
    const tip: P = [b0[0] + n[0] * s * w * 0.3 + d[0] * w * 0.35, b0[1] + n[1] * s * w * 0.3 + d[1] * w * 0.35];
    finPath(g, b0, b1, tip, [n[0] * s * w * 0.16, n[1] * s * w * 0.16]); g.fillStyle = fin; g.fill(); g.stroke();
  }
  // The tail: two long, soft lobes streaming behind, ink rays fanning through them.
  // The tail carries on the body's curve: its axis is the spine's last direction turned on by as
  // much again as the spine turns over its last fifth.
  const f1 = frame(k, 1), f0 = frame(k, 0.8), c = f1.c, half = w * girth(1) * 0.5, L = w * 1.15;
  const tx = f1.d[0] * 2 - f0.d[0], ty = f1.d[1] * 2 - f0.d[1], tl = Math.hypot(tx, ty);
  const d: P = [tx / tl, ty / tl], n: P = [-d[1], d[0]];
  const e0: P = [c[0] + n[0] * half, c[1] + n[1] * half], e1: P = [c[0] - n[0] * half, c[1] - n[1] * half];
  const sw = Math.max(-0.3 * w, Math.min(0.3 * w, ((f1.d[0] - f0.d[0]) * n[0] + (f1.d[1] - f0.d[1]) * n[1]) * w * 3));
  const go = (u: number, v: number): P => [c[0] + d[0] * u + n[0] * v, c[1] + d[1] * u + n[1] * v];
  const tipA = go(L, w * 0.8 + sw), tipB = go(L * 1.1, -w * 0.7 + sw), notch = go(L * 0.42, sw * 0.4);
  const q = (pt: P) => [r1(pt[0]), r1(pt[1])] as const;
  const tailPath = () => {
    g.beginPath(); g.moveTo(...q(e0));
    g.bezierCurveTo(...q(go(w * 0.2, half + w * 0.45)), ...q(go(L - w * 0.55, w * 0.85 + sw)), ...q(tipA));
    g.quadraticCurveTo(...q(go(L * 0.72, w * 0.25 + sw * 0.7)), ...q(notch));
    g.quadraticCurveTo(...q(go(L * 0.78, -w * 0.2 + sw * 0.7)), ...q(tipB));
    g.bezierCurveTo(...q(go(L * 1.1 - w * 0.55, -w * 0.78 + sw)), ...q(go(w * 0.2, -half - w * 0.45)), ...q(e1));
    g.closePath();
  };
  tailPath();
  g.fillStyle = finFill(g, k, c, L); g.fill();
  g.save(); g.clip();
  const ends: P[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, m: P = u < 0.5 ? [tipA[0] + (notch[0] - tipA[0]) * u * 2, tipA[1] + (notch[1] - tipA[1]) * u * 2] : [notch[0] + (tipB[0] - notch[0]) * (u - 0.5) * 2, notch[1] + (tipB[1] - notch[1]) * (u - 0.5) * 2];
    ends.push([m[0] + d[0] * 6, m[1] + d[1] * 6]);
  }
  rays(g, [c[0] - d[0] * 4, c[1] - d[1] * 4], ends, "rgba(14,20,24,0.4)");
  g.restore();
  tailPath(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke();
}

function paintKoiBody(g: G, k: Koi, rnd: () => number) {
  bodyPath(k, g); g.fillStyle = k.base; g.fill();
  g.save(); bodyPath(k, g); g.clip();
  // Pattern patches: blobs laid out along the body, spilling over the flanks.
  for (const [t0, f0, rt, rf, col] of k.patches) {
    const pts: P[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, wob = 0.8 + rnd() * 0.35;
      pts.push(at(k, Math.min(1, Math.max(0, t0 + Math.cos(a) * rt * wob)), f0 + Math.sin(a) * rf * wob));
    }
    g.fillStyle = col; g.beginPath(); g.moveTo(r1(pts[0][0]), r1(pts[0][1]));
    for (let i = 0; i < 14; i++) {
      const p = pts[(i + 1) % 14], m: P = [(pts[(i + 1) % 14][0] + pts[(i + 2) % 14][0]) / 2, (pts[(i + 1) % 14][1] + pts[(i + 2) % 14][1]) / 2];
      g.quadraticCurveTo(r1(p[0]), r1(p[1]), r1(m[0]), r1(m[1]));
    }
    g.closePath(); g.fill();
  }
  // Scales: rows of crescents, their open side to the head, from behind the head to the tail.
  g.lineWidth = 0.8;
  const len = Math.hypot(k.spine[3][0] - k.spine[0][0], k.spine[3][1] - k.spine[0][1]) * 1.15;
  const step = 6.5 / len;
  let row = 0;
  for (let t = 0.2; t < 0.97; t += step, row++) {
    const { d } = frame(k, t), wl = k.w * girth(t), nf = Math.max(2, Math.round(wl / 6.5)), ang = Math.atan2(d[1], d[0]);
    for (let j = 0; j < nf; j++) {
      const f = -0.5 + (j + (row % 2 ? 0.5 : 0.25)) / nf;
      const p = at(k, t, f), s = Math.min(3.6, wl / nf * 0.62);
      g.strokeStyle = j % 2 ? "rgba(40,16,10,0.32)" : "rgba(40,16,10,0.26)";
      g.beginPath(); g.arc(r1(p[0]), r1(p[1]), r1(s), ang - 1.25, ang + 1.25); g.stroke();
    }
  }
  // Shading: the flanks darker, a pale sheen down the back.
  g.lineJoin = "round";
  bodyPath(k, g); g.strokeStyle = "rgba(10,30,50,0.32)"; g.lineWidth = k.w * 0.32; g.stroke();
  g.strokeStyle = "rgba(10,30,50,0.25)"; g.lineWidth = k.w * 0.12; g.stroke();
  g.strokeStyle = "rgba(255,255,240,0.28)"; g.lineWidth = k.w * 0.14;
  g.beginPath(); const s0 = at(k, 0.08, -0.08); g.moveTo(r1(s0[0]), r1(s0[1]));
  for (let t = 0.14; t <= 0.8; t += 0.06) { const q = at(k, t, -0.08); g.lineTo(r1(q[0]), r1(q[1])); }
  g.stroke();
  g.restore();
  // The dorsal fin seen edge-on: a dark ridge down the back.
  g.strokeStyle = "rgba(14,20,24,0.55)"; g.lineWidth = 1.6;
  g.beginPath(); const d0 = at(k, 0.34, 0); g.moveTo(r1(d0[0]), r1(d0[1]));
  for (let t = 0.4; t <= 0.8; t += 0.06) { const q = at(k, t, 0); g.lineTo(r1(q[0]), r1(q[1])); }
  g.stroke();
  bodyPath(k, g); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke();
  // Head: gill covers, eyes to each side, barbels at the lips.
  for (const s of [1, -1]) {
    const o0 = at(k, 0.19, 0.47 * s), o1 = at(k, 0.15, 0.36 * s), o2 = at(k, 0.12, 0.18 * s);
    g.strokeStyle = "rgba(14,20,24,0.6)"; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(r1(o0[0]), r1(o0[1])); g.quadraticCurveTo(r1(o1[0]), r1(o1[1]), r1(o2[0]), r1(o2[1])); g.stroke();
    const e = at(k, 0.06, 0.36 * s);
    g.fillStyle = INK; g.beginPath(); g.arc(r1(e[0]), r1(e[1]), k.w * 0.075, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f4e6c8"; g.beginPath(); g.arc(r1(e[0] - 0.5), r1(e[1] - 0.5), k.w * 0.025, 0, Math.PI * 2); g.fill();
    const { c, d, n } = frame(k, 0), b0: P = [c[0] - d[0] * k.w * 0.3 + n[0] * s * k.w * 0.12, c[1] - d[1] * k.w * 0.3 + n[1] * s * k.w * 0.12];
    g.strokeStyle = INK; g.lineWidth = 1;
    g.beginPath(); g.moveTo(r1(b0[0]), r1(b0[1]));
    g.quadraticCurveTo(r1(b0[0] - d[0] * 5 + n[0] * s * 3), r1(b0[1] - d[1] * 5 + n[1] * s * 3), r1(b0[0] - d[0] * 4 + n[0] * s * 8), r1(b0[1] - d[1] * 4 + n[1] * s * 8)); g.stroke();
  }
}

// A curl of water in the woodblock manner: three nested lines sweep along and wind into a spiral
// whose centre is (x, y), heading right (dir = 1) or left (dir = -1).
function curl(g: G, x: number, y: number, len: number, r: number, dir: number, col: string, w: number) {
  g.strokeStyle = col;
  for (let k = 0; k < 3; k++) {
    const rk = r - k * (r / 3.2), lk = len - k * len * 0.18, top = y - rk;
    g.lineWidth = w - k * 0.4;
    g.beginPath(); g.moveTo(r1(x - dir * lk), r1(y + r * 0.7 + k * 1.5));
    g.bezierCurveTo(r1(x - dir * lk * 0.6), r1(y + r * 0.7 + k * 1.5), r1(x - dir * lk * 0.4), r1(top), r1(x), r1(top));
    for (let i = 1; i <= 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * Math.PI * 1.4, rr = rk * (1 - i / 26);
      g.lineTo(r1(x + Math.cos(a) * rr * dir), r1(y + Math.sin(a) * rr));
    }
    g.stroke();
  }
}

function lilyPad(g: G, x: number, y: number, rx: number, ry: number, notch: number, rnd: () => number) {
  const pad = (dx: number, dy: number) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.ellipse(x + dx, y + dy, rx, ry, 0, notch + 0.22, notch - 0.22 + Math.PI * 2); g.closePath(); };
  pad(1.5, 2.5); g.fillStyle = "rgba(4,10,20,0.45)"; g.fill();
  const gr = g.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 1, x, y, Math.max(rx, ry));
  gr.addColorStop(0, "#7fb35a"); gr.addColorStop(0.6, "#3f8a4a"); gr.addColorStop(1, "#24603e");
  pad(0, 0); g.fillStyle = gr; g.fill();
  g.strokeStyle = "rgba(200,230,150,0.55)"; g.lineWidth = 0.8;
  for (let i = 1; i < 10; i++) {
    const a = notch + (i / 10) * Math.PI * 2;
    g.beginPath(); g.moveTo(r1(x), r1(y)); g.quadraticCurveTo(r1(x + Math.cos(a + 0.1) * rx * 0.5), r1(y + Math.sin(a + 0.1) * ry * 0.5), r1(x + Math.cos(a) * rx * 0.9), r1(y + Math.sin(a) * ry * 0.9)); g.stroke();
  }
  // A dew bead or two.
  if (rnd() < 0.6) { g.fillStyle = "rgba(230,250,255,0.8)"; g.beginPath(); g.arc(r1(x + rx * 0.3), r1(y + ry * 0.2), 1.2, 0, Math.PI * 2); g.fill(); }
  pad(0, 0); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
}

function lotus(g: G, x: number, y: number, s: number) {
  g.strokeStyle = INK; g.lineWidth = 1.4;
  const petal = (a: number, len: number, wid: number, col: string) => {
    const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len * 0.8, px = -Math.sin(a) * wid, py = Math.cos(a) * wid;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(r1(x + Math.cos(a) * len * 0.5 + px), r1(y + Math.sin(a) * len * 0.4 + py), r1(tx), r1(ty));
    g.quadraticCurveTo(r1(x + Math.cos(a) * len * 0.5 - px), r1(y + Math.sin(a) * len * 0.4 - py), x, y);
    g.closePath(); g.fillStyle = col; g.fill(); g.stroke();
  };
  for (let i = 0; i < 8; i++) petal((i / 8) * Math.PI * 2 + 0.2, s, s * 0.42, "#e9a7b8");
  for (let i = 0; i < 6; i++) petal((i / 6) * Math.PI * 2 + 0.5, s * 0.72, s * 0.34, "#f6d2da");
  g.fillStyle = "#f2c440"; g.beginPath(); g.arc(x, y, s * 0.22, 0, Math.PI * 2); g.fill(); g.stroke();
}

export function paintKoi(g: CanvasRenderingContext2D) {
  const rnd = mulberry32(0x6b01);
  g.lineCap = "round"; g.lineJoin = "round";

  // Water: deep indigo, lifting to teal where the fish circle, darker at the edges like a print's
  // bokashi.
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, "#0b1832"); sea.addColorStop(0.5, "#123a52"); sea.addColorStop(1, "#0a1a34");
  g.fillStyle = sea; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(250, 80, 10, 250, 80, 230);
  glow.addColorStop(0, "rgba(40,130,140,0.75)"); glow.addColorStop(0.55, "rgba(24,90,110,0.35)"); glow.addColorStop(1, "rgba(10,30,60,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);

  // The pair's path: an ellipse round (255, 80), tilted a little, as a cubic from angle d0 to d1 in
// degrees (screen angles, y down, so increasing angles run clockwise).
function orbit(d0: number, d1: number): P[] {
  const cx = 255, cy = 80, a = 112, b = 56, tilt = -0.1, t0 = (d0 * Math.PI) / 180, t1 = (d1 * Math.PI) / 180;
  const k = (4 / 3) * Math.tan((t1 - t0) / 4);
  const pts: P[] = [
    [a * Math.cos(t0), b * Math.sin(t0)], [a * Math.cos(t0) - k * a * Math.sin(t0), b * Math.sin(t0) + k * b * Math.cos(t0)],
    [a * Math.cos(t1) + k * a * Math.sin(t1), b * Math.sin(t1) - k * b * Math.cos(t1)], [a * Math.cos(t1), b * Math.sin(t1)],
  ];
  return pts.map(([x, y]) => [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)] as P);
}

// The swirl the fish make: broken rings round the pair, and curling wave lines across the pond.
  for (let i = 0; i < 9; i++) {
    const rx = 92 + i * 16, ry = 62 + i * 9, a0 = rnd() * Math.PI * 2, span = 0.9 + rnd() * 1.4;
    g.strokeStyle = i % 3 ? "rgba(90,180,190,0.35)" : "rgba(170,230,230,0.4)"; g.lineWidth = 1.4 + (i % 2);
    g.beginPath(); g.ellipse(255, 80, rx, ry, -0.12, a0, a0 + span); g.stroke();
    g.beginPath(); g.ellipse(255, 80, rx, ry, -0.12, a0 + Math.PI, a0 + Math.PI + span * 0.7); g.stroke();
  }
  for (const [x, y, len, r, dir] of [[50, 22, 46, 10, 1], [74, 140, 50, 11, 1], [170, 20, 40, 9, -1], [360, 16, 40, 9, 1], [150, 138, 36, 8, -1], [478, 18, 40, 9, -1]]) {
    curl(g, x, y, len, r, dir, "rgba(130,205,210,0.55)", 1.8);
  }
  // Ripple rings spreading from the pads and a rising bubble or two.
  for (const [x, y, n] of [[455, 80, 4], [28, 60, 3], [300, 152, 3]]) {
    for (let i = 1; i <= n; i++) {
      g.strokeStyle = `rgba(150,215,215,${0.45 - i * 0.08})`; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(x, y, 30 + i * 11, 15 + i * 5.5, 0, 0, Math.PI * 2); g.stroke();
    }
  }

  // The koi. Kohaku (white and red) and Showa (black, red and white) chase round each other in the
  // middle; a golden Yamabuki swims in from the left.
  const fish: Koi[] = [
    { spine: orbit(210, 322), w: 43, base: "#f6efe2", fins: "rgba(250,242,232,0.9)",
      patches: [[0.04, 0, 0.09, 0.36, "#e0441f"], [0.36, 0.08, 0.12, 0.5, "#e8501e"], [0.6, -0.15, 0.08, 0.4, "#e0441f"], [0.82, 0.1, 0.06, 0.4, "#e0441f"]] },
    { spine: orbit(30, 142), w: 43, base: "#121418", fins: "rgba(240,232,224,0.9)", finBase: "#16181e",
      patches: [[0.05, 0, 0.12, 0.45, "#f2ede4"], [0.3, -0.2, 0.1, 0.4, "#e8501e"], [0.55, 0.25, 0.1, 0.35, "#f2ede4"], [0.62, -0.2, 0.08, 0.3, "#e8501e"], [0.85, 0.1, 0.07, 0.3, "#f2ede4"]] },
    { spine: [[116, 72], [88, 52], [64, 108], [26, 100]], w: 29, base: "#f0a020", fins: "rgba(252,210,120,0.9)",
      patches: [[0.1, 0, 0.18, 0.6, "#f8c040"], [0.5, -0.1, 0.25, 0.25, "#ffd46a"]] },
  ];

  // Lily pads under the fish at the left; the rest go on top.
  lilyPad(g, 30, 58, 26, 17, 0.6, rnd);
  for (const k of fish) {
    // Each fish casts a soft shadow on the water below it.
    g.save(); g.translate(4, 6); bodyPath(k, g); g.fillStyle = "rgba(4,10,24,0.35)"; g.fill(); g.restore();
  }
  // Every fish's fins go under every body, so a tail trailing past the other fish passes beneath it.
  for (const k of fish) paintFins(g, k);
  for (const k of fish) paintKoiBody(g, k, rnd);

  lilyPad(g, 455, 78, 36, 22, 2.4, rnd);
  lilyPad(g, 405, 128, 26, 15, -0.8, rnd);
  lilyPad(g, 492, 135, 22, 13, 3.6, rnd);
  lilyPad(g, 404, 34, 20, 12, 1.2, rnd);
  lilyPad(g, 330, 148, 20, 11, 4.2, rnd);
  lotus(g, 446, 72, 18);
  // Fallen petals drifting on the surface.
  for (const [x, y, a] of [[396, 104, 0.4], [118, 18, 1.2], [160, 150, -0.3], [496, 40, 2.1], [338, 150, 1.6]]) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = "#f0b6c4"; g.strokeStyle = INK; g.lineWidth = 1;
    g.beginPath(); g.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
  }
}

// The mural "oreTrain": a diesel hauls hoppers of red ore along an autumn river valley to the mill, as a railway poster.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
type V = number[];
const TAU = Math.PI * 2;

// The camera stands H above the valley floor looking level; a point (X right, Y up, Z away) lands at
// (px, py), with the horizon at HY and straight ahead at VX.
const VX = 250, HY = 58, F = 128, H = 7.5;
const px = (X: number, Z: number) => VX + X * F / Z;
const py = (Y: number, Z: number) => HY + (H - Y) * F / Z;
const P = (p: V) => [px(p[0], p[2]), py(p[1], p[2])];

// The track: from the loco's nose at s = 0, back along the train as s grows. heading(s) is the
// direction of travel in the (X, Z) plane; the train curves away to the left and out up the valley.
const S0 = [6.0, 0, 10.0];
const heading = (s: number) => -0.3 - 1.25 * (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, s - 14) / 70))) / 2 - (s < 0 ? s * 0.01 : 0);
// Positions along the track, integrated once in half-metre steps (s from -30 to 260).
const TRACK: V[] = [];
{
  let x = S0[0], z = S0[2];
  const back: V[] = [];
  for (let s = 0; s <= 260; s += 0.5) { back.push([x, z]); const a = heading(s); x -= Math.cos(a) * 0.5; z -= Math.sin(a) * 0.5; }
  x = S0[0]; z = S0[2];
  const ahead: V[] = [];
  for (let s = 0; s >= -30; s -= 0.5) { ahead.push([x, z]); const a = heading(s); x += Math.cos(a) * 0.5; z += Math.sin(a) * 0.5; }
  for (let i = ahead.length - 1; i > 0; i--) TRACK.push(ahead[i]);
  for (const p of back) TRACK.push(p);
}
const at = (s: number) => {
  const f = (s + 30) * 2, i = Math.max(0, Math.min(TRACK.length - 2, Math.floor(f))), t = f - i;
  return [TRACK[i][0] + (TRACK[i + 1][0] - TRACK[i][0]) * t, TRACK[i][1] + (TRACK[i + 1][1] - TRACK[i][1]) * t];
};

// A closed path through projected world points.
function poly3(g: G, pts: V[]) {
  g.beginPath();
  pts.forEach((p, i) => { const [x, y] = P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.closePath();
}
function poly(g: G, p: number[]) {
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
}

// A frame for a straight vehicle between track positions s0 (front) and s1 (back): its centre, its
// forward unit vector U and its lateral unit vector W, and which lateral side faces the camera.
function frame(s0: number, s1: number) {
  const a = at(s0), b = at(s1), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
  const l = Math.hypot(a[0] - b[0], a[1] - b[1]), U = [(a[0] - b[0]) / l, (a[1] - b[1]) / l], W = [-U[1], U[0]];
  const side = W[0] * -cx + W[1] * -cz > 0 ? 1 : -1;
  const front = U[0] * -a[0] + U[1] * -a[1] > 0;
  const pt = (u: number, w: number, y: number): V => [cx + U[0] * u + W[0] * w, y, cz + U[1] * u + W[1] * w];
  return { pt, side, front, half: l / 2, z: cz };
}

// The sun is high to the right and in front: faces turned to +X catch it, faces to the camera are half lit.
const LIGHT = [0.75, 0.55, -0.35];
function shade(nx: number, ny: number, nz: number, lit: string, mid: string, dark: string) {
  const d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
  return d > 0.45 ? lit : d > 0.05 ? mid : dark;
}

// Bogie wheels: dark discs along the visible side at height of the axles.
function wheels(g: G, f: ReturnType<typeof frame>, us: number[]) {
  g.fillStyle = "#1c1418";
  for (const u of us) {
    const [x, y] = P(f.pt(u, f.side * 1.25, 0.45)), r = 0.48 * F / f.z;
    g.beginPath(); g.ellipse(x, y, r * 0.85, r, 0, 0, TAU); g.fill();
  }
}

// One hopper car of ore between s0 and s1.
function hopper(g: G, s0: number, s1: number) {
  const f = frame(s0, s1), L = f.half - 0.4, w = 1.5 * f.side, sd = f.side;
  const n = (u: number, wv: number) => { const a = f.pt(0, 0, 0), b = f.pt(u, wv, 0); return [b[0] - a[0], b[2] - a[2]]; };
  const [snx, snz] = n(0, sd), [fnx, fnz] = n(1, 0);
  // Underframe and the hopper chutes.
  g.fillStyle = "#2a1c1e";
  poly3(g, [f.pt(L, w, 1.1), f.pt(-L, w, 1.1), f.pt(-L, w, 0.8), f.pt(L, w, 0.8)]); g.fill();
  for (const c of [-L * 0.55, 0, L * 0.55]) {
    poly3(g, [f.pt(c + 1.4, w * 0.9, 1.0), f.pt(c - 1.4, w * 0.9, 1.0), f.pt(c - 0.5, w * 0.6, 0.35), f.pt(c + 0.5, w * 0.6, 0.35)]); g.fill();
  }
  wheels(g, f, [L - 1.2, L - 2.9, -L + 2.9, -L + 1.2]);
  // The end facing the camera, then the side, in the car's brown-black.
  if (f.front) {
    g.fillStyle = shade(fnx, 0, fnz, "#5a4a48", "#3a3032", "#2a2224");
    poly3(g, [f.pt(L, -w, 1.1), f.pt(L, w, 1.1), f.pt(L, w, 3.3), f.pt(L, -w, 3.3)]); g.fill();
  } else {
    g.fillStyle = shade(-fnx, 0, -fnz, "#5a4a48", "#3a3032", "#2a2224");
    poly3(g, [f.pt(-L, -w, 1.1), f.pt(-L, w, 1.1), f.pt(-L, w, 3.3), f.pt(-L, -w, 3.3)]); g.fill();
  }
  g.fillStyle = shade(snx, 0, snz, "#4a3a3a", "#2e2628", "#221c1e");
  poly3(g, [f.pt(L, w, 1.1), f.pt(-L, w, 1.1), f.pt(-L, w, 3.3), f.pt(L, w, 3.3)]); g.fill();
  // Ribs along the side, and a lit top rail.
  const rib = 2 * L / 6;
  if (f.z < 40) {
    g.strokeStyle = "rgba(20,10,12,0.5)"; g.lineWidth = Math.max(0.6, 8 / f.z); g.beginPath();
    for (let k = 1; k < 6; k++) { const [x0, y0] = P(f.pt(-L + k * rib, w, 1.2)), [x1, y1] = P(f.pt(-L + k * rib, w, 3.3)); g.moveTo(x0, y0); g.lineTo(x1, y1); }
    g.stroke();
  }
  g.strokeStyle = "#b07a5a"; g.lineWidth = Math.max(0.6, 5 / f.z); g.beginPath();
  { const [x0, y0] = P(f.pt(L, w, 3.3)), [x1, y1] = P(f.pt(-L, w, 3.3)); g.moveTo(x0, y0); g.lineTo(x1, y1); }
  g.stroke();
  // The ore, heaped in three mounds over the three bays: the far slope in shadow, the near slope, and
  // a lit crest along the top.
  const nr = f.z < 40 ? 12 : 6, ridge: V[] = [], crest: V[] = [];
  for (let k = 0; k <= nr; k++) {
    const t = k / nr, u = L - 0.3 - t * (2 * L - 0.6), y = 3.55 + 0.85 * Math.abs(Math.sin(Math.PI * t * 3)) ** 0.7;
    ridge.push(f.pt(u, 0, y)); crest.push(f.pt(u, w * 0.45, 3.4 + (y - 3.4) * 0.55));
  }
  g.fillStyle = "#6a2018";
  poly3(g, [f.pt(L, -w, 3.3), f.pt(-L, -w, 3.3), ...ridge.slice().reverse()]); g.fill();
  g.fillStyle = "#b8402a";
  poly3(g, [f.pt(L, w, 3.3), f.pt(-L, w, 3.3), ...ridge.slice().reverse()]); g.fill();
  g.fillStyle = "#e0663e";
  poly3(g, [...crest, ...ridge.slice().reverse()]); g.fill();
}

// The locomotive: an F-unit diesel in Steelton green and cream, nose forward at s = 0. Its body is
// lofted through cross sections [u, top y, half width] from the cab back to the tail.
function loco(g: G) {
  const f = frame(0, 17.5), w0 = f.half;
  const nose = f.half; // u of the nose tip
  const prof: V[] = [[-w0 + 0.3, 4.4, 1.55], [nose - 2.6, 4.4, 1.55], [nose - 1.7, 3.6, 1.5], [nose - 0.9, 2.95, 1.38],
    [nose - 0.4, 2.45, 1.28], [nose - 0.1, 2.15, 1.12], [nose, 1.9, 0.95]];
  const sd = f.side, YB = 1.15;
  // Trucks and fuel tank under the body.
  g.fillStyle = "#1e1a1c";
  poly3(g, [f.pt(nose - 2, sd * 1.4, YB), f.pt(-w0 + 0.6, sd * 1.4, YB), f.pt(-w0 + 0.6, sd * 1.4, 0.4), f.pt(nose - 2, sd * 1.4, 0.4)]); g.fill();
  g.fillStyle = "#38302e";
  poly3(g, [f.pt(nose - 6.5, sd * 1.3, 1.1), f.pt(-w0 + 6.5, sd * 1.3, 1.1), f.pt(-w0 + 7.2, sd * 1.1, 0.55), f.pt(nose - 7.2, sd * 1.1, 0.55)]); g.fill();
  wheels(g, f, [nose - 2.8, nose - 4.6, -w0 + 4.4, -w0 + 2.6]);
  // The roof between each pair of sections, then the side, banded in the livery.
  for (let i = 0; i < prof.length - 1; i++) {
    const [ua, ta, ha] = prof[i], [ub, tb, hb] = prof[i + 1];
    const slope = (ta - tb) / Math.max(0.01, ub - ua);
    g.fillStyle = slope > 0.3 ? "#e9dcb8" : "#c9d0b0";
    poly3(g, [f.pt(ua, -ha * 0.8, ta), f.pt(ub, -hb * 0.8, tb), f.pt(ub, hb * 0.8, tb), f.pt(ua, ha * 0.8, ta)]); g.fill();
    // The bevel between roof and side.
    g.fillStyle = "#8aa08a";
    poly3(g, [f.pt(ua, sd * ha * 0.8, ta), f.pt(ub, sd * hb * 0.8, tb), f.pt(ub, sd * hb, tb - 0.35), f.pt(ua, sd * ha, ta - 0.35)]); g.fill();
    // Side bands: dark green skirt, a cream belt, deep green body, a gold stripe.
    const bands: [number, number, string][] = [[YB, 1.75, "#16372e"], [1.75, 2.15, "#efe2bc"], [2.15, 2.3, "#d8a23a"], [2.3, 9, "#24584a"]];
    for (const [y0, y1, c] of bands) {
      const a0 = Math.min(y0, ta - 0.35), a1 = Math.min(y1, ta - 0.35), b0 = Math.min(y0, tb - 0.35), b1 = Math.min(y1, tb - 0.35);
      if (a1 <= a0 && b1 <= b0) continue;
      g.fillStyle = c;
      poly3(g, [f.pt(ua, sd * ha, a0), f.pt(ub, sd * hb, b0), f.pt(ub, sd * hb, b1), f.pt(ua, sd * ha, a1)]); g.fill();
    }
  }
  // The nose's front face, lit by the sun: the cream bulldog face and a gold wing stripe.
  const [ue, te, he] = prof[prof.length - 1];
  g.fillStyle = "#f4e8c4";
  poly3(g, [f.pt(ue, -he, YB), f.pt(ue, he, YB), f.pt(ue, he, te), f.pt(ue, -he, te)]); g.fill();
  // The nose's lit side between the last sections, over the bands: a sweep of cream wings.
  g.fillStyle = "#efe2bc";
  poly3(g, [f.pt(nose - 0.35, sd * 1.12, 1.75), f.pt(nose, sd * 0.7, 1.75), f.pt(nose, sd * 0.7, 1.95), f.pt(nose - 2.4, sd * 1.5, 2.75), f.pt(nose - 2.4, sd * 1.5, 2.3)]); g.fill();
  g.fillStyle = "#d8a23a";
  poly3(g, [f.pt(nose - 0.35, sd * 1.12, 2.0), f.pt(nose - 2.6, sd * 1.52, 2.95), f.pt(nose - 2.6, sd * 1.52, 3.1), f.pt(nose - 0.4, sd * 1.12, 2.2)]); g.fill();
  // Windscreen on the sloped cab front, and the cab's side window.
  g.fillStyle = "#1a2a3a";
  poly3(g, [f.pt(nose - 2.45, -1.2, 4.25), f.pt(nose - 2.45, 1.2, 4.25), f.pt(nose - 1.85, 1.3, 3.75), f.pt(nose - 1.85, -1.3, 3.75)]); g.fill();
  g.fillStyle = "rgba(220,235,240,0.5)";
  poly3(g, [f.pt(nose - 2.4, -0.2, 4.2), f.pt(nose - 2.4, 0.5, 4.2), f.pt(nose - 1.9, 0.2, 3.8), f.pt(nose - 1.9, -0.5, 3.8)]); g.fill();
  g.fillStyle = "#1a2a3a";
  poly3(g, [f.pt(nose - 3.0, sd * 1.56, 3.4), f.pt(nose - 4.4, sd * 1.56, 3.4), f.pt(nose - 4.4, sd * 1.56, 4.0), f.pt(nose - 3.2, sd * 1.56, 4.0)]); g.fill();
  // Louvres along the engine room: a row of dark slots.
  g.fillStyle = "#183e34";
  for (let k = 0; k < 6; k++) {
    const u = nose - 6.5 - k * 1.6;
    poly3(g, [f.pt(u, sd * 1.56, 3.4), f.pt(u - 1.0, sd * 1.56, 3.4), f.pt(u - 1.0, sd * 1.56, 3.9), f.pt(u, sd * 1.56, 3.9)]); g.fill();
  }
  // The headlight and its beam reaching ahead down the line.
  const hl = f.pt(ue + 0.02, 0, 2.95 - 0.5);
  const [hx, hy] = P(hl), hr = 0.3 * F / f.z;
  g.save(); g.globalCompositeOperation = "lighter";
  const hb = g.createRadialGradient(hx, hy, 0, hx, hy, hr * 7);
  hb.addColorStop(0, "rgba(255,250,220,0.9)"); hb.addColorStop(0.25, "rgba(255,230,160,0.3)"); hb.addColorStop(1, "rgba(255,220,140,0)");
  g.fillStyle = hb; g.beginPath(); g.arc(hx, hy, hr * 7, 0, TAU); g.fill();
  g.restore();
  g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(hx, hy, hr, 0, TAU); g.fill();
}

export function paintOreTrain(g: G) {
  const rnd = mulberry32(1949);

  // The airbrushed sky: deep blue overhead to a warm haze over the horizon.
  const sky = g.createLinearGradient(0, 0, 0, HY + 4);
  sky.addColorStop(0, "#2f6a8a"); sky.addColorStop(0.45, "#7fb0b8"); sky.addColorStop(0.8, "#f0d8a8"); sky.addColorStop(1, "#f6c98a");
  g.fillStyle = sky; g.fillRect(0, 0, 512, HY + 10);
  const sun = g.createRadialGradient(400, HY - 6, 2, 400, HY - 6, 120);
  sun.addColorStop(0, "rgba(255,240,200,0.9)"); sun.addColorStop(0.3, "rgba(255,210,150,0.35)"); sun.addColorStop(1, "rgba(255,200,140,0)");
  g.fillStyle = sun; g.fillRect(280, 0, 232, HY + 10);
  // Long streamlined clouds.
  g.fillStyle = "rgba(255,244,220,0.75)";
  for (const [x, y, l, h] of [[30, 14, 120, 4], [90, 22, 150, 3], [300, 10, 160, 4], [360, 19, 110, 3], [210, 30, 80, 2.5]] as number[][]) {
    g.beginPath(); g.ellipse(x + l / 2, y, l / 2, h, 0, 0, TAU); g.fill();
  }

  // Far hills in hazy violet, rising either side of the valley the river comes down.
  const ridge = (y0: number, amp: number, k: number, ph: number, col: string, vx: number, rise: number) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 170);
    for (let x = 0; x <= 512; x += 8) {
      const v = (x - vx) / 256;
      g.lineTo(x, y0 - rise * v * v - amp * (0.55 * Math.sin(x * k + ph) + 0.3 * Math.sin(x * k * 2.3 + ph * 1.7) + 0.15 * Math.sin(x * k * 5.1)));
    }
    g.lineTo(512, 170); g.closePath(); g.fill();
  };
  ridge(HY - 4, 5, 0.014, 0.4, "#a994b4", 380, 40);

  // The mill on the horizon, where the valley opens: stacks and a blast furnace in blue-violet,
  // their smoke streaming off in long cream bands.
  const MX = 352, BASE = HY + 2;
  g.fillStyle = "rgba(250,236,220,0.7)";
  for (const [x, top] of [[MX + 8, 10], [MX + 24, 4], [MX + 40, 12], [MX + 104, 16]] as number[][]) {
    g.beginPath(); g.moveTo(x + 2, top);
    g.bezierCurveTo(x - 20, top - 9, x - 70, top - 3, x - 130, top - 12);
    g.bezierCurveTo(x - 70, top + 4, x - 20, top + 4, x + 3, top + 3); g.closePath(); g.fill();
  }
  g.fillStyle = "#6e5f88";
  for (const [x, top, w] of [[MX + 6, 10, 3.6], [MX + 22, 4, 4.2], [MX + 38, 12, 3.4], [MX + 102, 16, 3.4]] as number[][]) {
    g.fillRect(x, top, w, BASE - top);
  }
  // The blast furnace: a tapering shell under its downcomer, with stoves beside it.
  poly(g, [MX + 60, BASE, MX + 62, 28, MX + 66, 22, MX + 76, 22, MX + 80, 28, MX + 82, BASE]); g.fill();
  g.fillRect(MX + 69, 12, 4, 10);
  g.lineWidth = 2; g.strokeStyle = "#6e5f88"; g.beginPath(); g.moveTo(MX + 71, 14); g.lineTo(MX + 90, 30); g.stroke();
  for (const x of [MX + 86, MX + 93]) { g.beginPath(); g.moveTo(x, BASE); g.lineTo(x, 32); g.arc(x + 3, 32, 3, Math.PI, 0); g.lineTo(x + 6, BASE); g.fill(); }
  g.fillRect(MX - 14, 40, 76, BASE - 40); g.fillRect(MX + 100, 42, 50, BASE - 42);
  poly(g, [MX - 14, 40, MX + 12, 34, MX + 38, 40]); g.fill();
  g.fillStyle = "#857496"; g.fillRect(MX - 40, 46, 30, BASE - 46); g.fillRect(MX + 150, 46, 40, BASE - 46);
  // The furnace's warm glow and a row of lit windows.
  const fg = g.createRadialGradient(MX + 71, 40, 1, MX + 71, 40, 26);
  fg.addColorStop(0, "rgba(255,190,110,0.7)"); fg.addColorStop(1, "rgba(255,170,100,0)");
  g.fillStyle = fg; g.fillRect(MX + 45, 14, 52, 52);
  g.fillStyle = "#f6c878";
  for (let k = 0; k < 8; k++) g.fillRect(MX - 10 + k * 8, 46, 3, 2);

  // Nearer ridges in the autumn colours, each a flat plane, lower towards the valley.
  ridge(HY + 2, 4, 0.018, 2.0, "#9c7c98", 400, 46);
  ridge(HY + 5, 6, 0.016, 4.1, "#b2644e", 330, 52);
  ridge(HY + 7, 4, 0.022, 1.2, "#c4844a", 300, 30);

  // The valley floor: a warm gold plane darkening towards the viewer.
  const floor = g.createLinearGradient(0, HY, 0, 160);
  floor.addColorStop(0, "#c89a5a"); floor.addColorStop(0.5, "#a8763e"); floor.addColorStop(1, "#6a4428");
  g.fillStyle = floor; g.fillRect(0, HY + 6, 512, 160);
  

  // The river: it winds out of the foreground and up the valley to the mill, catching the sky.
  const rx = (Z: number) => 22 - 1.0 * Z * 0.1 + 7 * Math.sin(Z * 0.045 + 1.2) + (Z > 60 ? (Z - 60) * 0.07 : 0);
  const rw = (Z: number) => 5 + Z * 0.02;
  {
    const l: number[] = [], r: number[] = [];
    for (let i = 0; i <= 50; i++) {
      const Z = 7 * Math.pow(600 / 7, i / 50), x = rx(Z), w = rw(Z);
      l.push(px(x - w, Z), py(0, Z)); r.push(px(x + w, Z), py(0, Z));
    }
    for (let i = r.length - 2; i >= 0; i -= 2) l.push(r[i], r[i + 1]);
    const rg = g.createLinearGradient(0, HY, 0, 160);
    rg.addColorStop(0, "#f6e2b8"); rg.addColorStop(0.2, "#a8cccc"); rg.addColorStop(1, "#3a7a8a");
    g.fillStyle = rg; poly(g, l); g.fill();
    // Glints on the water.
    g.strokeStyle = "rgba(255,250,230,0.7)"; g.lineWidth = 1; g.beginPath();
    for (let k = 0; k < 18; k++) {
      const Z = 8 + Math.pow(rnd(), 1.6) * 120, x = rx(Z) + (rnd() - 0.5) * rw(Z) * 1.4, len = 0.8 * F / Z + 1;
      g.moveTo(px(x, Z) - len, py(0, Z)); g.lineTo(px(x, Z) + len, py(0, Z));
    }
    g.stroke();
  }

  // Autumn trees dotted along the valley: round crowns in rust, amber and ochre.
  const crowns = ["#c85a2a", "#e08a32", "#b8402a", "#d8a03a", "#8a4a2a"];
  const trees: V[] = [];
  for (let k = 0; k < 70; k++) {
    const Z = 28 + Math.pow(rnd(), 1.4) * 140, X = -70 + rnd() * 140;
    const t = Math.abs(X - rx(Z)) < rw(Z) + 2 ? null : [X, Z, Math.floor(rnd() * crowns.length), 2.5 + rnd() * 2];
    if (t) trees.push(t);
  }
  trees.sort((a, b) => b[1] - a[1]);
  const drawTrees = (zMin: number, zMax: number) => {
    for (const [X, Z, c, r] of trees) {
      if (Z < zMin || Z >= zMax) continue;
      const x = px(X, Z), y = py(0, Z), s = F / Z;
      g.fillStyle = "#4a2a22"; g.fillRect(x - 0.2 * s, y - r * 1.1 * s, 0.4 * s, r * 1.1 * s);
      g.fillStyle = crowns[c]; g.beginPath(); g.ellipse(x, y - r * 1.4 * s, r * 0.75 * s, r * s, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,230,170,0.35)"; g.beginPath(); g.ellipse(x + r * 0.25 * s, y - r * 1.65 * s, r * 0.35 * s, r * 0.55 * s, 0, 0, TAU); g.fill();
    }
  };

  // The track bed: a pale ballast band and two rails, from off the right edge back up the valley.
  const bed = (half: number) => {
    const l: number[] = [], r: number[] = [];
    for (let s = -30; s <= 250; s += 3) {
      const [x, z] = at(s), a = heading(s), wx = Math.sin(a) * half, wz = -Math.cos(a) * half;
      l.push(px(x - wx, z - wz), py(0, z - wz)); r.push(px(x + wx, z + wz), py(0, z + wz));
    }
    for (let i = r.length - 2; i >= 0; i -= 2) l.push(r[i], r[i + 1]);
    return l;
  };
  drawTrees(60, 1000);
  g.fillStyle = "#8a6a52"; poly(g, bed(3.2)); g.fill();
  g.fillStyle = "#b8a088"; poly(g, bed(2.0)); g.fill();
  // Sleepers and the two rails, catching the light.
  g.strokeStyle = "#6a5244"; g.lineWidth = 1; g.beginPath();
  for (let s = -30; s <= 60; s += 1.6) {
    const [x, z] = at(s), a = heading(s), wx = Math.sin(a) * 1.3, wz = -Math.cos(a) * 1.3;
    g.moveTo(px(x - wx, z - wz), py(0, z - wz)); g.lineTo(px(x + wx, z + wz), py(0, z + wz));
  }
  g.stroke();
  g.strokeStyle = "#e8dcc8"; g.lineWidth = 1.2;
  for (const o of [-0.75, 0.75]) {
    g.beginPath();
    for (let s = -30; s <= 250; s += 3) {
      const [x, z] = at(s), a = heading(s), X = x - Math.sin(a) * o, Z = z + Math.cos(a) * o;
      if (s > -30) g.lineTo(px(X, Z), py(0.15, Z)); else g.moveTo(px(X, Z), py(0.15, Z));
    }
    g.stroke();
  }
  drawTrees(30, 60);

  // The train, from the tail forward so nearer cars cover farther ones.
  const CAR = 12.6;
  for (let k = 13; k >= 0; k--) hopper(g, 18 + k * CAR, 18 + (k + 1) * CAR);
  drawTrees(0, 30);
  loco(g);

  // Foreground framing: a big autumn maple at the left edge and a dark bank of brush along the bottom.
  g.fillStyle = "#3a2418";
  poly(g, [0, 160, 0, 128, 60, 138, 130, 150, 210, 160]); g.fill();
  // The near bank of the river at the right, with a few bushes in their autumn colours.
  g.fillStyle = "#4a2e1c";
  g.beginPath(); g.moveTo(360, 160); g.quadraticCurveTo(430, 146, 512, 136); g.lineTo(512, 160); g.closePath(); g.fill();
  for (const [x, y, r, c] of [[468, 136, 12, "#a83a22"], [492, 130, 14, "#d07a30"], [446, 144, 8, "#c45a2a"], [512, 140, 12, "#8a2e1e"]] as [number, number, number, string][]) {
    g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.2, r, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,220,150,0.35)"; g.beginPath(); g.ellipse(x + r * 0.3, y - r * 0.35, r * 0.5, r * 0.4, 0, 0, TAU); g.fill();
  }
  g.fillStyle = "#4a2a1a"; g.fillRect(22, 30, 7, 130);
  const leaves: [number, number, number, string][] = [[10, 20, 34, "#9a3420"], [40, 8, 30, "#c0502a"], [64, 30, 24, "#d87a30"],
    [18, 52, 26, "#b8442a"], [44, 46, 22, "#e09a3a"], [-6, 44, 22, "#8a2e1e"], [72, 4, 18, "#e8a840"]];
  for (const [x, y, r, c] of leaves) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.fillStyle = "rgba(255,220,150,0.4)";
  for (const [x, y, r] of leaves) { g.beginPath(); g.arc(x + r * 0.3, y - r * 0.35, r * 0.4, 0, TAU); g.fill(); }
}

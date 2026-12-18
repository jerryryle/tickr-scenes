// The mural "rollingMill": red-hot strip racing through the roll stands of a mill, in sweeping ribbons of heat.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

// The mill is drawn in oblique projection: the line runs left to right across the wall, and depth into
// the wall shifts a point by DX, DY per unit of depth. The strip is one unit wide.
const DX = 22, DY = -19;
// The stands, left to right: x of the stand and the height of the pass line there.
const STANDS: [number, number][] = [[92, 112], [262, 102], [432, 92]];
const RW = 12, RB = 19; // work and backup roll radii

// The front edge of the strip: through each stand's pass line, sagging into a loop between stands.
function stripY(x: number) {
  if (x <= STANDS[0][0]) return STANDS[0][1] + (STANDS[0][0] - x) * 0.34;
  for (let i = 0; i < STANDS.length - 1; i++) {
    const [x0, y0] = STANDS[i], [x1, y1] = STANDS[i + 1];
    if (x <= x1) { const f = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * f + 24 * Math.sin(Math.PI * f) ** 1.6; }
  }
  const [xl, yl] = STANDS[STANDS.length - 1];
  return yl + (x - xl) * 0.12;
}

// A closed path through flat [x, y, ...] points.
function poly(g: G, p: number[]) {
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
}

// A roll at (x, y) of radius r, its barrel running back from depth d0 to d1: the far end, the barrel
// shaded as a cylinder, and the near end face with its neck.
function roll(g: G, x: number, y: number, r: number, d0: number, d1: number, glow: number) {
  const ax = x + DX * d0, ay = y + DY * d0, bx = x + DX * d1, by = y + DY * d1;
  const l = Math.hypot(DX, DY), nx = -DY / l * r, ny = DX / l * r;
  const tube = g.createLinearGradient(ax + nx, ay + ny, ax - nx, ay - ny);
  tube.addColorStop(0, "#101a2e"); tube.addColorStop(0.4, "#3a5272"); tube.addColorStop(0.72, "#a9c0d6");
  tube.addColorStop(0.85, "#6c86a4"); tube.addColorStop(1, "#22324c");
  g.fillStyle = tube; g.beginPath();
  g.arc(bx, by, r, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
  g.lineTo(ax - nx, ay - ny); g.lineTo(ax + nx, ay + ny); g.closePath(); g.fill();
  // The strip's heat reflected along the barrel on the side that faces it.
  if (glow) {
    const gx = glow * nx, gy = glow * ny, hg = g.createLinearGradient(ax + gx, ay + gy, ax + gx * 0.3, ay + gy * 0.3);
    hg.addColorStop(0, "rgba(255,150,60,0.9)"); hg.addColorStop(1, "rgba(255,110,40,0)");
    g.fillStyle = hg; poly(g, [ax + gx, ay + gy, bx + gx, by + gy, bx + gx * 0.2, by + gy * 0.2, ax + gx * 0.2, ay + gy * 0.2]); g.fill();
  }
  // The near end face: a darker steel disc with a bright chamfer ring and the neck.
  const face = g.createLinearGradient(ax - r, ay - r, ax + r, ay + r);
  face.addColorStop(0, "#5a7494"); face.addColorStop(1, "#1a2640");
  g.fillStyle = face; g.beginPath(); g.arc(ax, ay, r, 0, TAU); g.fill();
  g.strokeStyle = "#b8cce0"; g.lineWidth = 1.2; g.beginPath(); g.arc(ax, ay, r - 0.8, Math.PI * 0.9, Math.PI * 1.6); g.stroke();
  g.fillStyle = "#0e1628"; g.beginPath(); g.arc(ax, ay, r * 0.42, 0, TAU); g.fill();
}

// A housing post: a slab from the floor up, w wide, at depth d, with a cool lit edge and a warm inner face.
function post(g: G, x: number, w: number, top: number, d: number, warm: number) {
  const ox = DX * d, oy = DY * d, k = 0.45;
  // Its side, running back into the wall.
  const sg = g.createLinearGradient(0, top, 0, 160);
  if (warm) { sg.addColorStop(0, "#1a2742"); sg.addColorStop(0.5, "#a0421e"); sg.addColorStop(0.62, "#5a2a26"); sg.addColorStop(1, "#141c32"); }
  else { sg.addColorStop(0, "#22324e"); sg.addColorStop(1, "#0e1628"); }
  g.fillStyle = sg;
  poly(g, [x + w + ox, top + oy, x + w + ox + DX * k, top + oy + DY * k, x + w + ox + DX * k, 170 + oy, x + w + ox, 170 + oy]); g.fill();
  // Its top.
  g.fillStyle = "#5d7a9c"; poly(g, [x + ox, top + oy, x + w + ox, top + oy, x + w + ox + DX * k, top + oy + DY * k, x + ox + DX * k, top + oy + DY * k]); g.fill();
  // Its face.
  const fg = g.createLinearGradient(x + ox, 0, x + w + ox, 0);
  fg.addColorStop(0, "#3a5678"); fg.addColorStop(0.25, "#26395a"); fg.addColorStop(1, "#131d34");
  g.fillStyle = fg; g.fillRect(x + ox, top + oy, w, 170 - top);
  g.fillStyle = "rgba(190,215,240,0.75)"; g.fillRect(x + ox, top + oy, 1.2, 170 - top);
}

// A twisting ribbon of heat along a cubic Bezier, w wide across the depth axis, twisting `turns` half
// turns: each segment is filled bright where its face is turned towards us and dark where it is turned away.
// A colour on a ramp of [offset, r, g, b] stops, as an rgb() string.
function ramp(stops: number[][], t: number) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [a, b] = [stops[i], stops[i + 1]], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  return `rgb(${[1, 2, 3].map((k) => Math.round(a[k] + (b[k] - a[k]) * f)).join(",")})`;
}

function twist(g: G, p: number[], w: number, turns: number, phase: number, n: number, hot: number[][], cold: number[][]) {
  const at = (t: number) => {
    const u = 1 - t;
    return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
      u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]];
  };
  const l = Math.hypot(DX, DY), ux = DX / l, uy = DY / l;
  let prev: number[] | null = null;
  g.lineWidth = 0.8; g.lineJoin = "round";
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = at(t), c = Math.cos(phase + t * turns * Math.PI), h = w * (0.35 + 0.65 * Math.sin(t * Math.PI)) * c / 2;
    const cur = [x - ux * h, y - uy * h, x + ux * h, y + uy * h, c];
    if (prev) {
      const m = (prev[4] + c) / 2;
      const col = ramp(m > 0 ? hot : cold, Math.abs(m));
      g.fillStyle = col; g.strokeStyle = col;
      poly(g, [prev[0], prev[1], prev[2], prev[3], cur[2], cur[3], cur[0], cur[1]]); g.fill(); g.stroke();
    }
    prev = cur;
  }
}

export function paintRollingMill(g: G) {
  const rnd = mulberry32(1954);

  // The hall: deep navy at the floor, a cool blue-grey under the roof lights.
  const bg = g.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, "#34506f"); bg.addColorStop(0.4, "#1a2b4c"); bg.addColorStop(1, "#091124");
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
  // Bold diagonal planes of cooler grey, and shafts of daylight falling through them.
  const planes: [number, number, string][] = [[-30, 80, "rgba(120,150,185,0.18)"], [150, 50, "rgba(150,180,210,0.13)"],
    [300, 90, "rgba(110,140,175,0.16)"], [470, 60, "rgba(150,180,210,0.12)"]];
  for (const [a, w, c] of planes) { g.fillStyle = c; poly(g, [a + 60, 0, a + 60 + w, 0, a + w, 160, a, 160]); g.fill(); }
  // A rhythm of roof trusses along the top.
  g.strokeStyle = "rgba(170,200,230,0.32)"; g.lineWidth = 1; g.beginPath();
  for (let x = -10; x < 530; x += 31) { g.moveTo(x, 18); g.lineTo(x + 15.5, 4); g.lineTo(x + 31, 18); g.moveTo(x + 15.5, 4); g.lineTo(x + 15.5, 18); }
  g.moveTo(0, 18); g.lineTo(512, 18); g.moveTo(0, 4); g.lineTo(512, 4);
  g.stroke();

  // A long heat bloom over the line.
  g.save(); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 96, y = stripY(x) - 6, r = 120;
    const hb = g.createRadialGradient(x, y, 2, x, y, r);
    hb.addColorStop(0, "rgba(240,100,35,0.4)"); hb.addColorStop(0.45, "rgba(150,45,50,0.16)"); hb.addColorStop(1, "rgba(80,20,50,0)");
    g.fillStyle = hb; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.restore();

  // Big twisting ribbons of heat sweeping across the upper wall, the strip's motion writ large.
  const hot = [[0, 120, 34, 40], [0.45, 226, 84, 32], [0.8, 255, 160, 64], [1, 255, 232, 170]];
  const cold = [[0, 110, 40, 56], [1, 34, 26, 52]];
  twist(g, [-30, 70, 110, 150, 300, -40, 545, 60], 60, 3, 0.3, 70, hot, cold);
  twist(g, [-30, 30, 170, -10, 330, 110, 545, 20], 30, 4, 1.2, 60, hot, cold);

  // The far housings, set back behind the rolls.
  for (const [x] of STANDS) {
    post(g, x - 36, 11, 24, 1.6, 0); post(g, x + 25, 11, 24, 1.6, 0);
    g.fillStyle = "#24385a"; g.fillRect(x - 36 + DX * 1.6, 24 + DY * 1.6, 72, 9);
    g.fillStyle = "rgba(190,215,240,0.6)"; g.fillRect(x - 36 + DX * 1.6, 24 + DY * 1.6, 72, 1.2);
  }

  // The lower rolls, under the strip.
  for (const [x] of STANDS) {
    const y = stripY(x);
    roll(g, x, y + 1.5 + RW * 2 + RB, RB, -0.15, 1.35, 0);
    roll(g, x, y + 1.5 + RW, RW, -0.25, 1.25, -1);
  }

  // The strip: glow, then its front edge (its thickness), then its top face running back into the wall.
  const N = 110, front: number[] = [], back: number[] = [];
  for (let i = 0; i <= N; i++) { const x = -40 + i * 592 / N, y = stripY(x); front.push(x, y); back.push(x + DX, y + DY); }
  const faceP = front.slice(); for (let i = back.length - 2; i >= 0; i -= 2) faceP.push(back[i], back[i + 1]);
  g.save(); g.globalCompositeOperation = "lighter"; g.lineJoin = "round";
  poly(g, faceP); g.strokeStyle = "rgba(255,110,40,0.22)"; g.lineWidth = 26; g.stroke();
  g.lineWidth = 12; g.strokeStyle = "rgba(255,150,60,0.3)"; g.stroke();
  g.restore();
  const edge = front.slice(); for (let i = front.length - 2; i >= 0; i -= 2) edge.push(front[i], front[i + 1] + 3.5);
  g.fillStyle = "#9a2a16"; poly(g, edge); g.fill();
  const face = g.createLinearGradient(0, 0, 512, 0);
  face.addColorStop(0, "#e2481a"); face.addColorStop(0.25, "#ff7e26"); face.addColorStop(0.55, "#ffb448");
  face.addColorStop(0.85, "#ffe294"); face.addColorStop(1, "#fff4d0");
  g.fillStyle = face; poly(g, faceP); g.fill();
  // The white-hot heart of the strip, and dark streaks of scale riding on it.
  const core = front.map((v, i) => v + (i % 2 ? DY : DX) * 0.35);
  for (let i = back.length - 2; i >= 0; i -= 2) core.push(front[i] + DX * 0.62, front[i + 1] + DY * 0.62);
  g.fillStyle = "rgba(255,250,228,0.7)"; poly(g, core); g.fill();
  g.strokeStyle = "rgba(110,28,18,0.5)"; g.lineWidth = 1; g.beginPath();
  for (let k = 0; k < 30; k++) {
    const x = rnd() * 400, d = 0.1 + rnd() * 0.8, l = 6 + rnd() * 18;
    g.moveTo(x + DX * d, stripY(x) + DY * d); g.lineTo(x + l + DX * d, stripY(x + l) + DY * d);
  }
  g.stroke();

  // The upper rolls, biting on the strip, then the near housings framing each stand.
  for (const [x] of STANDS) {
    const y = stripY(x);
    roll(g, x, y - 1.5 - RW * 2 - RB, RB, -0.15, 1.35, 0);
    roll(g, x, y - 1.5 - RW, RW, -0.25, 1.25, 1);
  }

  // The bite: a hot flare where each pair of work rolls pinches the strip.
  g.save(); g.globalCompositeOperation = "lighter";
  for (const [x] of STANDS) {
    const bx = x + DX * 0.5, by = stripY(x) + DY * 0.5, r = 26;
    const b = g.createRadialGradient(bx, by, 0, bx, by, r);
    b.addColorStop(0, "rgba(255,245,200,0.95)"); b.addColorStop(0.3, "rgba(255,150,60,0.45)"); b.addColorStop(1, "rgba(255,90,30,0)");
    g.fillStyle = b; g.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  g.restore();

  // Heat shimmer: wavy pale lines rising off the strip between the stands.
  g.strokeStyle = "rgba(255,170,110,0.4)"; g.lineWidth = 1.4; g.beginPath();
  for (let k = 0; k < 14; k++) {
    const x0 = 100 + (k % 4) * 124 + rnd() * 50 - 25, y0 = stripY(x0) + DY * 0.6 - 4;
    g.moveTo(x0, y0);
    for (let s = 1; s <= 6; s++) g.lineTo(x0 + Math.sin(s * 1.5 + k) * 2.6, y0 - s * 4.5);
  }
  g.stroke();

  // Sparks thrown off the exit of each stand in the direction of travel, and flakes of scale with them.
  g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  for (let k = 0; k < 110; k++) {
    const [x] = STANDS[Math.floor(rnd() * STANDS.length)], ox = x + DX * (0.2 + rnd() * 0.6) + 10, oy = stripY(x) + DY * 0.5;
    const a = -0.15 - rnd() * 0.9 + (rnd() < 0.35 ? 0.9 : 0), d = 4 + Math.pow(rnd(), 0.8) * 70, l = 3 + rnd() * 9;
    const sx = ox + Math.cos(a) * d, sy = oy + Math.sin(a) * d + d * d * 0.006;
    g.strokeStyle = rnd() < 0.55 ? "rgba(255,238,170,0.95)" : "rgba(255,150,60,0.85)";
    g.lineWidth = 0.8 + rnd() * 1.2;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - Math.cos(a) * l, sy - Math.sin(a) * l); g.stroke();
  }
  g.restore();
  for (let k = 0; k < 34; k++) {
    const [x] = STANDS[Math.floor(rnd() * STANDS.length)], sx = x + 20 + rnd() * 70, sy = stripY(x) - 20 + rnd() * 40;
    const s = 1.2 + rnd() * 2, a = rnd() * TAU;
    g.fillStyle = rnd() < 0.6 ? "#20141c" : "#b0441e";
    poly(g, [sx + Math.cos(a) * s, sy + Math.sin(a) * s, sx + Math.cos(a + 2.2) * s * 0.6, sy + Math.sin(a + 2.2) * s * 0.6,
      sx + Math.cos(a + 4.1) * s, sy + Math.sin(a + 4.1) * s]);
    g.fill();
  }

  // Cool speed streaks running with the strip along the floor.
  g.strokeStyle = "rgba(160,200,235,0.35)"; g.lineWidth = 1; g.beginPath();
  for (let k = 0; k < 14; k++) { const x = rnd() * 512, y = 140 + rnd() * 18, l = 20 + rnd() * 50; g.moveTo(x, y); g.lineTo(x + l, y - l * 0.06); }
  g.stroke();
}

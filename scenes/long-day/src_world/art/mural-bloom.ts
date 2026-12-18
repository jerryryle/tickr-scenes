// The mural "bloom": sunflowers, dahlias and poppies spilling across a dark wall, with bees and a butterfly.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

// A point at local (u along the direction a, v across it) from (cx, cy).
function at(cx: number, cy: number, a: number, u: number, v: number): [number, number] {
  const c = Math.cos(a), s = Math.sin(a);
  return [cx + u * c - v * s, cy + u * s + v * c];
}

// One petal or leaf outline from radius r0 to r0 + len along a, half-width w. round > 0 swells the tip.
function petalPath(g: G, cx: number, cy: number, a: number, r0: number, len: number, w: number, round: number, half = 0) {
  const p = (u: number, v: number) => at(cx, cy, a, u, v);
  const b = p(r0, 0), t = p(r0 + len, 0);
  const c1 = p(r0 + len * 0.25, -w), c2 = p(r0 + len * (0.9 + round * 0.2), -w * (0.7 + round * 0.4));
  g.moveTo(b[0], b[1]);
  g.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], t[0], t[1]);
  if (half) { g.lineTo(b[0], b[1]); return; }
  const d2 = p(r0 + len * (0.9 + round * 0.2), w * (0.7 + round * 0.4)), d1 = p(r0 + len * 0.25, w);
  g.bezierCurveTo(d2[0], d2[1], d1[0], d1[1], b[0], b[1]);
}

// A ring of petals sharing one radial gradient (dark at the heart, light at the tips), each with a shaded
// half and a light midrib so it reads as folded.
function ring(g: G, cx: number, cy: number, n: number, a0: number, r0: number, len: number, w: number, round: number,
  stops: string[], shade: number, rnd: () => number, jitter = 0.08) {
  const gr = g.createRadialGradient(cx, cy, r0, cx, cy, r0 + len);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  // Petals first, then every petal's shaded half and midrib as one path each, so a ring costs three fills.
  const as: number[] = [], ls: number[] = [];
  g.fillStyle = gr;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (rnd() - 0.5) * jitter * 2, l = len * (0.9 + rnd() * 0.2);
    as.push(a); ls.push(l);
    g.beginPath(); petalPath(g, cx, cy, a, r0, l, w, round); g.fill();
  }
  g.fillStyle = `rgba(20,0,20,${shade})`; g.beginPath();
  for (let i = 0; i < n; i++) petalPath(g, cx, cy, as[i], r0, ls[i], w, round, 1);
  g.fill();
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const m0 = at(cx, cy, as[i], r0 + ls[i] * 0.15, 0), m1 = at(cx, cy, as[i], r0 + ls[i] * 0.8, 0);
    g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]);
  }
  g.stroke();
}

function leaf(g: G, x: number, y: number, a: number, len: number, w: number, dark: string, mid: string, light: string) {
  const t = at(x, y, a, len, 0), s0 = at(x, y, a, len * 0.45, -w), s1 = at(x, y, a, len * 0.45, w);
  const gr = g.createLinearGradient(s0[0], s0[1], s1[0], s1[1]);
  gr.addColorStop(0, light); gr.addColorStop(0.5, mid); gr.addColorStop(0.52, dark); gr.addColorStop(1, mid);
  g.fillStyle = gr;
  g.beginPath(); petalPath(g, x, y, a, 0, len, w, 0.1); g.fill();
  g.strokeStyle = "rgba(200,255,170,0.35)"; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x, y); g.lineTo(t[0], t[1]);
  for (let k = 1; k < 5; k++) {
    const u = len * k / 5.5, m = at(x, y, a, u, 0);
    for (const sd of [-1, 1]) {
      const e = at(x, y, a, u + len * 0.12, sd * w * 0.55 * (1 - k / 6));
      g.moveTo(m[0], m[1]); g.lineTo(e[0], e[1]);
    }
  }
  g.stroke();
}

function sunflower(g: G, cx: number, cy: number, R: number, rnd: () => number) {
  // Outer glow so the flower lifts off the dark wall.
  const glow = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.25);
  glow.addColorStop(0, "rgba(255,170,40,0.35)"); glow.addColorStop(1, "rgba(255,170,40,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.25, 0, TAU); g.fill();
  g.strokeStyle = "rgba(255,240,170,0.45)"; g.lineWidth = 1;
  ring(g, cx, cy, 21, 0.15, R * 0.3, R * 0.68, R * 0.11, 0, ["#7a2a06", "#d8700e", "#f7b21c", "#ffe27a"], 0.32, rnd);
  ring(g, cx, cy, 21, 0.15 + TAU / 42, R * 0.3, R * 0.6, R * 0.1, 0, ["#9a3c08", "#ec8c12", "#ffc42a", "#fff0a0"], 0.22, rnd);
  const rc = R * 0.4;
  const disk = g.createRadialGradient(cx - rc * 0.25, cy - rc * 0.3, rc * 0.1, cx, cy, rc);
  disk.addColorStop(0, "#6a3a12"); disk.addColorStop(0.6, "#3a1a06"); disk.addColorStop(0.9, "#241004"); disk.addColorStop(1, "#5a2a08");
  g.fillStyle = disk; g.beginPath(); g.arc(cx, cy, rc, 0, TAU); g.fill();
  // Seeds on a golden-angle spiral, light and dark interleaved.
  const golden = Math.PI * (3 - Math.sqrt(5)), n = Math.round(rc * 3.6);
  for (const [col, par] of [["#1a0802", 0], ["#a8621c", 1]] as [string, number][]) {
    g.fillStyle = col; g.beginPath();
    for (let i = par; i < n; i += 2) {
      const r = rc * 0.92 * Math.sqrt(i / n), a = i * golden, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      const s = 0.6 + 1.1 * (r / rc);
      g.moveTo(x + s, y); g.arc(x, y, s, 0, TAU);
    }
    g.fill();
  }
  // A ring of gold florets at the rim of the disk.
  g.fillStyle = "#ffcc33"; g.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU, x = cx + rc * 0.97 * Math.cos(a), y = cy + rc * 0.97 * Math.sin(a), s = R * 0.022;
    g.moveTo(x + s, y); g.arc(x, y, s, 0, TAU);
  }
  g.fill();
  const sh = g.createRadialGradient(cx - rc * 0.35, cy - rc * 0.4, 0, cx - rc * 0.35, cy - rc * 0.4, rc * 0.7);
  sh.addColorStop(0, "rgba(255,220,150,0.35)"); sh.addColorStop(1, "rgba(255,220,150,0)");
  g.fillStyle = sh; g.beginPath(); g.arc(cx, cy, rc, 0, TAU); g.fill();
}

function dahlia(g: G, cx: number, cy: number, R: number, rnd: () => number, pal: string[][], heart: string) {
  const glow = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.25);
  glow.addColorStop(0, pal[0][2].replace(")", ",0.3)").replace("rgb", "rgba")); glow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.25, 0, TAU); g.fill();
  const rings = [[14, 1.0], [13, 0.84], [12, 0.68], [10, 0.53], [8, 0.39], [6, 0.26]];
  rings.forEach(([n, f], k) => {
    const stops = pal[Math.min(k, pal.length - 1)];
    g.strokeStyle = "rgba(255,235,240,0.4)"; g.lineWidth = 1;
    ring(g, cx, cy, n, k * 0.37, R * f * 0.05, R * f * 0.95, R * f * 0.24, 1, stops, 0.3, rnd, 0.05);
  });
  const h = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.12);
  h.addColorStop(0, heart); h.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = h; g.beginPath(); g.arc(cx, cy, R * 0.12, 0, TAU); g.fill();
}

function poppy(g: G, cx: number, cy: number, R: number, a0: number, rnd: () => number) {
  const glow = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.2);
  glow.addColorStop(0, "rgba(255,60,30,0.3)"); glow.addColorStop(1, "rgba(255,60,30,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.2, 0, TAU); g.fill();
  g.strokeStyle = "rgba(255,190,150,0.25)"; g.lineWidth = 1;
  ring(g, cx, cy, 4, a0, 0, R, R * 0.62, 1, ["#3a0206", "#a80c10", "#e8301a", "#ff6a3a"], 0.28, rnd, 0.1);
  ring(g, cx, cy, 4, a0 + TAU / 8, 0, R * 0.78, R * 0.5, 1, ["#40040a", "#c01814", "#f2442a", "#ff8a5a"], 0.22, rnd, 0.1);
  // Crinkles in the petals.
  g.strokeStyle = "rgba(90,0,10,0.35)"; g.lineWidth = 0.8; g.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, r0 = R * (0.3 + rnd() * 0.2), r1 = R * (0.6 + rnd() * 0.3);
    const p0 = at(cx, cy, a, r0, 0), p1 = at(cx, cy, a + (rnd() - 0.5) * 0.3, r1, 0);
    g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]);
  }
  g.stroke();
  // Black blotch, stamens and the seed pod.
  const bl = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.34);
  bl.addColorStop(0, "#08020a"); bl.addColorStop(0.7, "rgba(10,2,10,0.9)"); bl.addColorStop(1, "rgba(10,2,10,0)");
  g.fillStyle = bl; g.beginPath(); g.arc(cx, cy, R * 0.34, 0, TAU); g.fill();
  g.strokeStyle = "#120612"; g.lineWidth = 1; g.beginPath();
  g.fillStyle = "#2a1630";
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU, p0 = at(cx, cy, a, R * 0.12, 0), p1 = at(cx, cy, a, R * (0.25 + rnd() * 0.06), 0);
    g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]);
  }
  g.stroke();
  const pod = g.createRadialGradient(cx - R * 0.04, cy - R * 0.04, 0, cx, cy, R * 0.13);
  pod.addColorStop(0, "#c8d8a0"); pod.addColorStop(1, "#4a6a3a");
  g.fillStyle = pod; g.beginPath(); g.arc(cx, cy, R * 0.12, 0, TAU); g.fill();
  g.strokeStyle = "#2a3a20"; g.lineWidth = 0.8; g.beginPath();
  for (let i = 0; i < 8; i++) {
    const p1 = at(cx, cy, (i / 8) * TAU, R * 0.11, 0);
    g.moveTo(cx, cy); g.lineTo(p1[0], p1[1]);
  }
  g.stroke();
}

function bee(g: G, x: number, y: number, a: number, s: number) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  g.fillStyle = "rgba(220,240,255,0.55)"; g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 0.5;
  g.beginPath(); g.ellipse(-1, -6, 6, 3.2, -0.5, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(3, -5.5, 4.5, 2.6, -0.2, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0, 0, 7, 4.5, 0, 0, TAU);
  const b = g.createLinearGradient(0, -4.5, 0, 4.5);
  b.addColorStop(0, "#ffe070"); b.addColorStop(1, "#c07a08");
  g.fillStyle = b; g.fill();
  g.save(); g.clip();
  g.fillStyle = "#1a1008"; g.fillRect(-5, -5, 2.2, 10); g.fillRect(-0.6, -5, 2.2, 10); g.fillRect(-9, -5, 2, 10);
  g.restore();
  g.fillStyle = "#1a1008"; g.beginPath(); g.arc(7.5, 0, 3, 0, TAU); g.fill();
  g.strokeStyle = "#1a1008"; g.lineWidth = 0.8; g.beginPath();
  g.moveTo(9, -1.5); g.quadraticCurveTo(12, -5, 13, -4); g.moveTo(9, 1.5); g.quadraticCurveTo(12, -2, 13.5, -1);
  g.stroke();
  g.restore();
}

function butterfly(g: G, x: number, y: number, a: number, s: number) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  for (const sd of [-1, 1]) {
    // Forewing and hindwing, cyan to deep blue with black borders and white spots.
    const fw = g.createLinearGradient(0, 0, sd * 16, -14);
    fw.addColorStop(0, "#0a2a8a"); fw.addColorStop(0.55, "#22a8f0"); fw.addColorStop(0.8, "#8ff0ff"); fw.addColorStop(0.86, "#0a0a18");
    g.fillStyle = fw; g.strokeStyle = "#0a0a18"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(sd * 6, -16, sd * 18, -20, sd * 20, -12);
    g.bezierCurveTo(sd * 20, -6, sd * 10, -2, 0, 1); g.fill(); g.stroke();
    const hw = g.createLinearGradient(0, 0, sd * 12, 12);
    hw.addColorStop(0, "#0a2a8a"); hw.addColorStop(0.6, "#2ab8f4"); hw.addColorStop(0.82, "#0a0a18");
    g.fillStyle = hw;
    g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(sd * 12, 0, sd * 16, 8, sd * 11, 13);
    g.bezierCurveTo(sd * 6, 16, sd * 2, 10, 0, 3); g.fill(); g.stroke();
    g.fillStyle = "#ffffff"; g.beginPath();
    for (const [u, v, r] of [[17, -14, 1.1], [18.5, -10.5, 0.9], [14, -16.5, 0.9], [11, 11, 0.8], [13, 8, 0.7]]) {
      g.moveTo(sd * u + r, v); g.arc(sd * u, v, r, 0, TAU);
    }
    g.fill();
  }
  g.fillStyle = "#0a0a18"; g.beginPath(); g.ellipse(0, 1, 1.4, 7, 0, 0, TAU); g.fill();
  g.strokeStyle = "#0a0a18"; g.lineWidth = 0.7; g.beginPath();
  g.moveTo(0, -5); g.quadraticCurveTo(-2, -10, -4, -12); g.moveTo(0, -5); g.quadraticCurveTo(2, -10, 4, -12); g.stroke();
  g.restore();
}

export function paintBloom(g: CanvasRenderingContext2D) {
  const rnd = mulberry32(0x6b100);
  // The dark ground: deep indigo, a little warmer in the middle.
  const bg = g.createLinearGradient(0, 0, 512, 160);
  bg.addColorStop(0, "#0b1030"); bg.addColorStop(0.5, "#1a1240"); bg.addColorStop(1, "#0a1a2e");
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
  // Faint far foliage silhouettes.
  for (let i = 0; i < 10; i++) {
    const x = rnd() * 512, y = rnd() * 160, a = rnd() * TAU, l = 40 + rnd() * 40;
    g.fillStyle = i % 2 ? "rgba(30,90,90,0.35)" : "rgba(40,70,120,0.3)";
    g.beginPath(); petalPath(g, x, y, a, 0, l, l * 0.28, 0.1); g.fill();
  }
  // Leaves behind the flowers.
  const leaves: [number, number, number, number][] = [
    [150, 95, -2.6, 120], [150, 95, -0.4, 115], [150, 95, 2.2, 95], [345, 70, 0.5, 110], [345, 70, 2.7, 105],
    [345, 70, -1.2, 90], [60, 40, 0.9, 80], [250, 128, -1.9, 80], [470, 115, -2.4, 90], [470, 115, -0.9, 75],
    [455, 22, 2.1, 70], [30, 140, -0.6, 70], [250, 30, 1.3, 60], [250, 30, -2.0, 55],
  ];
  leaves.forEach(([x, y, a, l], i) => {
    const teal = i % 3 === 1;
    leaf(g, x, y, a, l, l * 0.24, teal ? "#0a3a3e" : "#0c3a1c", teal ? "#1f7a74" : "#2c8a3a", teal ? "#6fd0b4" : "#9ad65a");
  });
  // Small blue cornflowers as filler in the gaps.
  for (const [x, y, r] of [[250, 30, 15], [410, 140, 13], [90, 140, 11], [505, 70, 12]]) {
    g.strokeStyle = "rgba(220,230,255,0.4)"; g.lineWidth = 0.8;
    ring(g, x, y, 9, rnd() * TAU, r * 0.15, r, r * 0.22, 0.8, ["#1a1a6a", "#3a5ae0", "#7aa0ff", "#c0d4ff"], 0.25, rnd);
    g.fillStyle = "#1a0e3a"; g.beginPath(); g.arc(x, y, r * 0.22, 0, TAU); g.fill();
  }
  const pink = [
    ["#3a0428", "#8a0e4e", "#d8307a", "#ff86b4"], ["#4a0630", "#a01a5a", "#e84a8a", "#ff9cc4"],
    ["#5a0a34", "#b82a66", "#f06a9a", "#ffb4cc"], ["#6a1236", "#c84070", "#ff8aa4", "#ffd0d8"],
    ["#7a2a2a", "#e07070", "#ffb09a", "#ffe4c8"], ["#8a3a20", "#f09060", "#ffd0a0", "#fff0d8"],
  ];
  const orange = [
    ["#4a1004", "#a8380a", "#f07a1a", "#ffb460"], ["#5a1604", "#c04a0c", "#ff8c28", "#ffc87a"],
    ["#6a2008", "#d06018", "#ffa040", "#ffd89a"], ["#7a3010", "#e07a2a", "#ffbc6a", "#ffe8c0"],
  ];
  poppy(g, 60, 40, 44, 0.3, rnd);
  poppy(g, 455, 22, 32, 1.1, rnd);
  dahlia(g, 30, 140, 30, rnd, orange, "#ffe8a0");
  sunflower(g, 470, 115, 50, rnd);
  poppy(g, 250, 128, 38, 0.7, rnd);
  dahlia(g, 345, 70, 68, rnd, pink, "#ffe0b0");
  sunflower(g, 150, 92, 80, rnd);
  bee(g, 252, 78, -0.3, 1.3);
  bee(g, 72, 102, 0.4, 1.1);
  butterfly(g, 420, 62, 0.35, 1.25);
  // A soft vignette pulls the eye to the middle.
  const v = g.createRadialGradient(256, 80, 120, 256, 80, 300);
  v.addColorStop(0, "rgba(5,5,20,0)"); v.addColorStop(1, "rgba(5,5,20,0.45)");
  g.fillStyle = v; g.fillRect(0, 0, 512, 160);
}

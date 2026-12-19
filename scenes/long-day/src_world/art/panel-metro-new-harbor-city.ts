// New Harbor City's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: twelve pictures of what
// grows and lives in its glasshouses, four to a row, each in a white frame of its own. The city shows each
// by itself (src/city-metro/new-harbor-city-dress.ts NhcWall.pic).
// (Plain Node: pack.ts imports this as it is.)
import { PANEL_H, PANEL_W } from "../../src/facadetiles.ts";

type G = CanvasRenderingContext2D;
const W = PANEL_W / 4, H = PANEL_H / 3, INK = "#12303c", WHITE = "#f6fbf6";
const poly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, a0, a1); g.fill(); };
const oval = (g: G, c: string, x: number, y: number, rx: number, ry: number, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill(); };
const line = (g: G, c: string, w: number, p: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };

// Each picture's ground, and what is painted on it, in a box W by H.
const PICTURES: [ground: string, paint: (g: G) => void][] = [
  ["#ff7d6b", (g) => {   // a monstera leaf
    const L = [[32, 47], [10, 34], [7, 18], [20, 6], [32, 10], [44, 6], [57, 18], [54, 34]];
    poly(g, "#0f7a4c", L.flat());
    for (const k of [-1, 1]) for (const [y, e] of [[17, 24], [26, 25], [35, 21]]) poly(g, "#ff7d6b", [32 + k * 8, y + 2, 32 + k * e, y - 3, 32 + k * e, y + 2]);
    line(g, "#9be36a", 2.5, [32, 49, 32, 12]);
  }],
  ["#0d8f9c", (g) => {   // an orange tree in a pot
    disc(g, "#1f9a4a", 32, 19, 15); disc(g, "#1f9a4a", 20, 23, 9); disc(g, "#1f9a4a", 44, 23, 9);
    for (const [x, y] of [[22, 20], [32, 10], [42, 18], [32, 24], [17, 28], [47, 28]]) disc(g, "#ff9a1f", x, y, 4.2);
    poly(g, "#7a4a24", [30, 30, 34, 30, 34, 39, 30, 39]); poly(g, WHITE, [22, 37, 42, 37, 39, 48, 25, 48]);
  }],
  ["#ffe27a", (g) => {   // a hummingbird at a red bell of a flower
    poly(g, "#e02f4f", [4, 8, 20, 14, 22, 26, 4, 31]); disc(g, "#ffb3c0", 21, 20, 5); line(g, INK, 1.8, [23, 20, 37, 21]);
    disc(g, "#0fa083", 40, 20, 5.5); oval(g, "#0fa083", 47, 28, 5, 10, -0.7); poly(g, "#e02f4f", [37, 24, 44, 23, 46, 31]);
    poly(g, "#1c6fd0", [45, 24, 59, 4, 54, 28]); poly(g, "#0a6a86", [50, 34, 60, 44, 52, 46]); disc(g, WHITE, 39, 19, 1.5);
  }],
  ["#6a3fb8", (g) => {   // a cactus in flower, under a moon
    disc(g, "#ffe9a8", 51, 13, 7);
    g.fillStyle = "#37c26a"; for (const [x, y, w, h] of [[26, 13, 12, 35], [12, 22, 7, 14], [12, 31, 18, 6], [45, 18, 7, 13], [36, 26, 16, 6]]) g.fillRect(x, y, w, h);
    disc(g, "#37c26a", 32, 13, 6); disc(g, "#ff6fae", 32, 7, 4.5); disc(g, "#ff6fae", 15.5, 21, 4); disc(g, "#ff6fae", 48.5, 17, 4); g.fillStyle = "#f0c060"; g.fillRect(0, 45, W, 6);
  }],
  ["#0b4f94", (g) => {   // a koi among lily pads
    for (const [x, y, r] of [[12, 12, 9], [53, 39, 10], [10, 43, 7]]) { disc(g, "#3fbf7a", x, y, r); poly(g, "#0b4f94", [x, y, x + r + 2, y - 4, x + r + 2, y + 3]); }
    poly(g, "#ff7a2a", [12, 25, 4, 17, 7, 27, 5, 36]); oval(g, "#ff7a2a", 33, 25, 21, 9, -0.12); oval(g, WHITE, 29, 24, 7, 6); poly(g, "#ff7a2a", [33, 17, 42, 8, 44, 17]); disc(g, INK, 48, 21, 1.7); disc(g, "#ff9fc4", 54, 37, 4);
  }],
  ["#38c6cf", (g) => {   // a butterfly
    for (const k of [-1, 1]) {
      const p = (c: string, q: number[]) => poly(g, c, q.map((v, i) => (i % 2 ? v : 32 + k * v)));
      p(INK, [1, 22, 12, 4, 28, 5, 26, 22, 6, 28]); p("#ff9a1f", [4, 21, 13, 7, 25, 8, 23, 20, 7, 25]); p(INK, [1, 26, 22, 27, 20, 43, 8, 45]); p("#ffd23c", [4, 29, 18, 30, 17, 40, 9, 41]); disc(g, WHITE, 32 + k * 21, 12, 2.6);
    }
    oval(g, INK, 32, 26, 2.6, 13); line(g, INK, 1.5, [31, 14, 25, 5]); line(g, INK, 1.5, [33, 14, 39, 5]);
  }],
  ["#132a6b", (g) => {   // a bird of paradise flower
    line(g, "#58c070", 4, [14, 50, 26, 30]); poly(g, "#58c070", [22, 27, 60, 29, 28, 37]);
    for (const [x, y] of [[18, 4], [30, 2], [42, 6]]) poly(g, "#ff9a1f", [26, 29, x, y, x + 8, y + 7, 33, 29]);
    poly(g, "#4aa0ff", [31, 28, 54, 12, 57, 18, 38, 30]);
  }],
  ["#8ee05a", (g) => {   // a toucan
    poly(g, INK, [12, 24, 22, 8, 36, 10, 38, 28, 30, 44, 18, 50, 8, 50]); disc(g, WHITE, 29, 20, 8); disc(g, "#1c8fd0", 29, 16, 4); disc(g, INK, 29, 16, 2);
    poly(g, "#ff8a1f", [35, 10, 52, 11, 60, 21, 58, 28, 50, 22, 36, 22]); poly(g, "#e02f4f", [51, 11, 60, 21, 58, 28, 53, 20]); g.fillStyle = "#7a4a24"; g.fillRect(0, 44, W, 4);
  }],
  ["#0f6f5a", (g) => {   // a sunflower
    for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7, b = 0.2; poly(g, i % 2 ? "#ffc21f" : "#ffe04a", [32 + Math.cos(a - b) * 9, 25 + Math.sin(a - b) * 9, 32 + Math.cos(a) * 23, 25 + Math.sin(a) * 23, 32 + Math.cos(a + b) * 9, 25 + Math.sin(a + b) * 9]); }
    disc(g, "#6a3414", 32, 25, 10); disc(g, "#a8602a", 32, 25, 5);
  }],
  ["#ff9ec2", (g) => {   // a gondola cabin over the glass domes
    poly(g, "#14808c", [0, 51, 0, 42, 64, 34, 64, 51]); disc(g, "#c8f4ee", 13, 47, 12, Math.PI, 0); disc(g, "#8ee0d8", 50, 47, 16, Math.PI, 0);
    line(g, WHITE, 2, [0, 13, 64, 4]); line(g, INK, 2, [31, 9, 31, 16]); g.fillStyle = INK; g.fillRect(18, 15, 27, 18); g.fillStyle = "#ffe27a"; g.fillRect(20.5, 18, 10, 9); g.fillRect(32.5, 18, 10, 9); g.fillStyle = "#e02f4f"; g.fillRect(18, 28, 27, 5);
  }],
  ["#c22a86", (g) => {   // a dragonfly
    for (const k of [-1, 1]) { oval(g, "#8ef0f4", 32 + k * 14, 15, 14, 4.5, k * 0.28); oval(g, "#d8fbf6", 32 + k * 12, 25, 12, 4, -k * 0.2); }
    disc(g, "#ffe04a", 32, 9, 5); poly(g, "#37d08a", [29, 12, 35, 12, 33.5, 48, 30.5, 48]);
  }],
  ["#ff9440", (g) => {   // a chameleon on a twig
    g.fillStyle = "#7a3a1c"; g.fillRect(0, 36, W, 4); oval(g, "#17a65a", 32, 24, 15, 11); poly(g, "#17a65a", [40, 14, 52, 11, 60, 24, 44, 30]);
    g.strokeStyle = "#17a65a"; g.lineWidth = 4.5; g.beginPath(); g.arc(14, 35, 8, -Math.PI / 2, Math.PI * 1.1); g.stroke();
    for (const x of [24, 40]) line(g, "#0f7a4c", 4, [x, 30, x + 2, 38]); for (const x of [23, 32, 41]) poly(g, "#e8f25a", [x - 2, 16, x + 2, 16, x + 1, 33, x - 1, 33]); disc(g, WHITE, 51, 18, 4); disc(g, INK, 52, 18, 2);
  }],
];
export function paintNhcPanel(g: CanvasRenderingContext2D) {
  PICTURES.forEach(([ground, paint], i) => {
    g.save(); g.translate((i % 4) * W, Math.floor(i / 4) * H);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.fillStyle = ground; g.fillRect(0, 0, W, H); paint(g);
    g.fillStyle = WHITE; for (const [x, y, w, h] of [[0, 0, W, 2], [0, H - 2, W, 2], [0, 0, 2, H], [W - 2, 0, 2, H]]) g.fillRect(x, y, w, h);
    g.restore();
  });
}

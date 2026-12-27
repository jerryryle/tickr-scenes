// Puget Point's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: its signs and pictures,
// four to a row in three rows (src_world/designs/dress/port-puget-point.ts pugPic). They are the town's name, a
// leaping salmon, a bear's face, a round saw; a cabin under the moon, a rowing boat, a mug, a lantern;
// crossed axes, firs, a toadstool and a campfire. Each has a brown frame, so that nothing shows of its neighbours.
// (Plain Node: pack.ts imports this as it is.)
import { PANEL_H, PANEL_W } from "../../src/facadetiles.ts";
import { panelText } from "./panelkit.ts";

type PugG = CanvasRenderingContext2D;
const PUG_W = PANEL_W / 4, PUG_H = PANEL_H / 3;   // (64 by 50 and two thirds)
function pugPoly(g: PugG, c: string, pts: number[]) {
  g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fill();
}
function pugRect(g: PugG, c: string, x: number, y: number, w: number, h: number) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function pugDisc(g: PugG, c: string, x: number, y: number, rx: number, ry = rx, turn = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill(); }
function pugPaintFir(g: PugG, c: string, x: number, y: number, h: number) { for (let k = 0; k < 3; k++) { const w = h * (0.2 + k * 0.08), t = y - h + k * h * 0.26; pugPoly(g, c, [x, t, x + w, t + h * 0.42, x - w, t + h * 0.42]); } }

const PUG_PAINTINGS: [ground: string, paint: (g: PugG) => void][] = [
  ["#1f6a4c", (g) => {
    for (const [x, h] of [[9, 30], [55, 30]]) pugPaintFir(g, "#7fd08a", x, 47, h);
    panelText(g, "PUGET", 32, 17, 50, 19, "#fff2cc", "#0d3a28");
    panelText(g, "POINT", 32, 34, 50, 19, "#ffd257", "#0d3a28");
  }],
  ["#2a9db0", (g) => {
    for (let i = 0; i < 4; i++) pugDisc(g, "#e9fbff", 8 + i * 16, 47, 10, 6);
    pugPoly(g, "#e8583c", [11, 36, 5, 26, 8, 43, 17, 39]);
    pugDisc(g, "#f2704c", 32, 25, 22, 8.5, -0.4); pugDisc(g, "#ffe3c8", 34, 28, 17, 4, -0.4);
    pugPoly(g, "#c9432e", [27, 18, 33, 8, 38, 15]); pugDisc(g, "#1a1a1a", 46, 17, 2);
  }],
  ["#f0b03c", (g) => {
    for (const x of [18, 46]) { pugDisc(g, "#6b3a1c", x, 14, 7.5); pugDisc(g, "#c98a54", x, 14.5, 4); }
    pugDisc(g, "#6b3a1c", 32, 28, 20, 17.5); pugDisc(g, "#dda56c", 32, 35, 10, 7.5); pugDisc(g, "#20120a", 32, 31, 4.5, 3);
    for (const x of [23.5, 40.5]) { pugDisc(g, "#fff6e0", x, 23, 3); pugDisc(g, "#20120a", x, 23, 1.9); }
  }],
  ["#b8382a", (g) => {
    const tooth: number[] = [];
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 15.5 : 20; tooth.push(32 + Math.cos(a) * r, 25.3 + Math.sin(a) * r); }
    for (const x of [8, 56]) pugPaintFir(g, "#f0c070", x, 46, 26);
    pugPoly(g, "#eef2f2", tooth); pugDisc(g, "#b4c0c4", 32, 25.3, 12); pugDisc(g, "#eef2f2", 32, 25.3, 9); pugDisc(g, "#b8382a", 32, 25.3, 4);
  }],
  ["#24407c", (g) => {
    pugDisc(g, "#ffe9a8", 48, 14, 7); pugDisc(g, "#24407c", 45, 12, 6);
    pugRect(g, "#4c9a6a", 3, 40, 58, 8);
    for (const [x, h] of [[10, 34], [56, 26]]) pugPaintFir(g, "#58c080", x, 43, h);
    pugRect(g, "#d0743c", 20, 26, 26, 16); pugPoly(g, "#f0e0c0", [16, 27, 33, 14, 50, 27]);
    pugRect(g, "#ffd860", 24, 30, 7, 7); pugRect(g, "#5a2c18", 36, 30, 6, 12);
  }],
  ["#f29a4c", (g) => {
    pugDisc(g, "#ffe08a", 32, 26, 12); pugPoly(g, "#7a5a8c", [3, 28, 14, 17, 25, 28]); pugPoly(g, "#7a5a8c", [40, 28, 52, 15, 61, 28]);
    pugRect(g, "#2f7fb0", 3, 28, 58, 20); pugRect(g, "#ffe08a", 24, 43, 16, 1.6); pugRect(g, "#ffe08a", 28, 46, 8, 1.4);
    pugPoly(g, "#d23c2c", [10, 29, 54, 29, 46, 40, 18, 40]); pugPoly(g, "#fff2d8", [9, 28, 55, 28, 53, 31.5, 11, 31.5]);
    pugPoly(g, "#f6d090", [26, 28, 38, 11, 41, 13, 30, 28]);
  }],
  ["#1f7478", (g) => {
    pugDisc(g, "#f6f0e0", 44, 30, 9); pugDisc(g, "#1f7478", 44, 30, 5);
    pugPoly(g, "#f6f0e0", [15, 19, 43, 19, 40, 43, 18, 43]); pugDisc(g, "#6a3a1c", 29, 19, 14, 3);
    pugPoly(g, "#e0503a", [16, 26, 42.3, 26, 41.2, 34, 17, 34]);
    for (const x of [23, 30, 37]) pugPoly(g, "#c8ece8", [x, 14, x + 2, 10, x, 6, x + 2, 6, x + 4, 10, x + 2, 14]);
  }],
  ["#5a2f6c", (g) => {
    pugDisc(g, "#a0503c", 32, 28, 21, 19); pugDisc(g, "#e08a3c", 32, 28, 15, 15);
    pugRect(g, "#20282c", 30.5, 5, 3, 6); pugPoly(g, "#20282c", [21, 17, 32, 8, 43, 17]); pugRect(g, "#20282c", 21, 39, 22, 4);
    pugRect(g, "#ffe890", 23.5, 17, 17, 22); for (const x of [23, 31, 39]) pugRect(g, "#20282c", x, 17, 2, 22);
    pugPoly(g, "#ff8a2c", [27, 36, 29, 28, 28.5, 36]); pugPoly(g, "#ff8a2c", [34, 36, 36.5, 26, 39, 36]);
  }],
  ["#d89a34", (g) => {
    for (const k of [-1, 1]) {
      const X = (x: number) => 32 + k * x;
      pugPoly(g, "#6b3a1c", [X(-18), 42, X(-15), 45, X(13), 10, X(10), 8]);
      pugPoly(g, "#eef4f4", [X(4), 10, X(12), 5, X(22), 12, X(20), 22, X(13), 17]); pugPoly(g, "#c03428", [X(5), 11, X(11), 6, X(15), 10, X(10), 15]);
    }
  }],
  ["#8fd0dc", (g) => {
    pugDisc(g, "#fff4c0", 47, 15, 6); pugPoly(g, "#f4fafa", [3, 36, 20, 16, 32, 30, 44, 20, 61, 36]);
    pugRect(g, "#3c8c54", 3, 36, 58, 12);
    for (const [x, h, c] of [[14, 30, "#2f7a4c"], [50, 28, "#2f7a4c"], [32, 40, "#1f6a40"]] as const) { pugRect(g, "#7a4a28", x - 1.5, 40, 3, 6); pugPaintFir(g, c, x, 45, h); }
  }],
  ["#3f8f5c", (g) => {
    pugDisc(g, "#8fd070", 32, 47, 26, 6); pugPoly(g, "#fff2dc", [27, 24, 37, 24, 39, 45, 25, 45]);
    pugPoly(g, "#e0402c", [10, 27, 14, 15, 24, 8, 40, 8, 50, 15, 54, 27]);
    for (const [x, y, r] of [[20, 19, 3], [32, 14, 3.5], [44, 20, 3]]) pugDisc(g, "#fff2dc", x, y, r);
  }],
  ["#1c3050", (g) => {
    pugDisc(g, "#3c3a58", 32, 31, 24, 16); pugDisc(g, "#8a4a3c", 32, 31, 16, 14);
    pugPoly(g, "#ff6a24", [20, 40, 22, 22, 27, 27, 32, 8, 38, 24, 42, 19, 45, 40]); pugPoly(g, "#ffd84c", [25, 40, 28, 29, 33, 18, 37, 30, 40, 40]);
    for (const k of [-1, 1]) pugPoly(g, "#9a5c30", [32 - k * 19, 45, 32 - k * 17, 40, 32 + k * 19, 43, 32 + k * 17, 47]);
  }],
];
export function paintPugPanel(g: PugG) {
  PUG_PAINTINGS.forEach(([ground, paint], i) => {
    g.save();
    g.translate((i % 4) * PUG_W, Math.floor(i / 4) * PUG_H);
    g.beginPath(); g.rect(0, 0, PUG_W, PUG_H); g.clip();
    pugRect(g, "#6b3f1f", 0, 0, PUG_W, PUG_H);
    g.beginPath(); g.rect(3, 3, PUG_W - 6, PUG_H - 6); g.clip();
    pugRect(g, ground, 3, 3, PUG_W - 6, PUG_H - 6);
    paint(g);
    g.restore();
  });
}

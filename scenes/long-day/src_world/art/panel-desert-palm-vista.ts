// Palm Vista's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: a window into a pool
// in the first frame, and two posters side by side in each of the others. (Plain Node: pack.ts imports
// this as it is.)
import { FRAME_H, FRAME_W, panelFrame } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const pvpRect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const pvpOval = (g: G, c: string, x: number, y: number, rx: number, ry: number, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const pvpPoly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
// A line of `w` px through points, with round joints.
function pvpLine(g: G, c: string, w: number, p: number[]) {
  g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke();
  for (let i = 0; i < p.length; i += 2) pvpOval(g, c, p[i], p[i + 1], w / 2, w / 2);
}
// A swimmer seen from the side under water, its middle at the origin, going right.
function pvpSwimmer(g: G, x: number, y: number, rot: number, suit: string, cap: string, skin: string) {
  g.save(); g.translate(x, y); g.rotate(rot);
  pvpLine(g, skin, 6, [-12, 1, -24, 5, -36, 1]); pvpLine(g, skin, 5, [-12, -1, -25, -4, -35, -10]);
  pvpOval(g, suit, -1, 0, 15, 7); pvpLine(g, skin, 5, [10, -2, 22, -8, 35, -9]); pvpLine(g, skin, 5, [8, 3, 12, 13, 4, 20]);
  pvpOval(g, skin, 19, 1, 7, 7); pvpOval(g, cap, 18, -2, 8, 5.5, -0.3);
  g.restore();
}
const pvpHalf = (g: G, x: number, c: string, paint: (g: G) => void) => { g.save(); g.translate(x, 0); g.beginPath(); g.rect(0, 0, FRAME_W / 2, FRAME_H); g.clip(); pvpRect(g, c, 0, 0, FRAME_W / 2, FRAME_H); paint(g); g.restore(); };

export function paintPviPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {
    pvpRect(g, "#12b4cc", 0, 0, FRAME_W, FRAME_H); pvpRect(g, "#0a8fb4", 0, 50, FRAME_W, 26); pvpRect(g, "#5fe6ea", 0, 0, FRAME_W, 8);
    for (let i = 0; i < 4; i++) pvpPoly(g, "#2cc8da", [8 + i * 34, 8, 20 + i * 34, 8, 6 + i * 34, 76, -14 + i * 34, 76]);
    for (let i = 0; i < 6; i++) pvpRect(g, i % 2 ? "#ffffff" : "#ff5a3c", i * 22, 5, 22, 4);
    pvpSwimmer(g, 44, 31, -0.12, "#ff4a36", "#ffd02c", "#f0b088"); pvpSwimmer(g, 92, 55, 0.1, "#ffd02c", "#ff6f9c", "#a86c48");
    for (const [x, y, r] of [[86, 18, 2.5], [92, 24, 1.8], [80, 25, 1.6], [118, 38, 2.4], [112, 30, 1.6], [14, 62, 2.6], [20, 54, 1.8]]) pvpOval(g, "#d8ffff", x, y, r, r);
  });
  panelFrame(g, 1, (g) => {
    pvpHalf(g, 0, "#10a3a6", (g) => {   // a flamingo before the sun
      pvpOval(g, "#ffd84a", 34, 30, 24, 24); pvpRect(g, "#0b7f8c", 0, 62, 64, 14); pvpLine(g, "#e23a5c", 2.6, [34, 46, 34, 70]); pvpLine(g, "#e23a5c", 2.6, [39, 46, 46, 56, 35, 58]);
      pvpOval(g, "#ff6f9c", 38, 42, 15, 9, -0.15); pvpPoly(g, "#ff4a7c", [40, 36, 60, 34, 46, 47]); pvpLine(g, "#ff6f9c", 6, [27, 40, 19, 33, 26, 24, 28, 15, 22, 10]); pvpPoly(g, "#1f3038", [20, 7, 10, 14, 13, 19, 22, 13]);
    });
    pvpHalf(g, 64, "#ff7f9f", (g) => {   // a pineapple in dark glasses
      for (const [x, y] of [[8, 16], [20, 6], [32, 2], [44, 6], [56, 16]]) pvpPoly(g, "#1f8f48", [26, 30, 38, 30, x, y]); pvpPoly(g, "#78c040", [27, 30, 37, 30, 32, 8]);
      pvpOval(g, "#ffc72c", 32, 50, 18, 23); for (const k of [-1, 1]) for (let i = -2; i < 4; i++) pvpLine(g, "#e8861e", 1.6, [32 - 15, 44 + i * 9 + k * 6, 32 + 15, 44 + i * 9 - k * 6]);
      pvpRect(g, "#1f3038", 12, 41, 40, 4); pvpRect(g, "#1f3038", 15, 42, 15, 10); pvpRect(g, "#1f3038", 34, 42, 15, 10); pvpLine(g, "#ffffff", 2, [18, 44, 21, 49]); pvpLine(g, "#e23a34", 3, [25, 61, 32, 64, 39, 61]);
    });
  });
  panelFrame(g, 2, (g) => {
    pvpHalf(g, 0, "#f0502e", (g) => {   // a drink with its umbrella
      pvpLine(g, "#ffffff", 3.4, [32, 42, 32, 68]); pvpLine(g, "#ffffff", 4, [20, 69, 44, 69]); pvpPoly(g, "#ffffff", [6, 18, 58, 18, 32, 48]); pvpPoly(g, "#ffd02c", [13, 23, 51, 23, 32, 44]);
      pvpLine(g, "#7a3a18", 2, [36, 34, 50, 6]); pvpPoly(g, "#18b4b4", [34, 7, 62, 18, 54, 2]); pvpPoly(g, "#ffffff", [44, 11, 52, 14, 54, 2]); pvpOval(g, "#e2203a", 18, 18, 6, 6); pvpLine(g, "#1f8f48", 2, [18, 12, 23, 6]);
    });
    pvpHalf(g, 64, "#2f9be4", (g) => {   // the sun in dark glasses
      for (let i = 0; i < 12; i++) { const a = i * 0.5236, P = (d: number, r: number) => [32 + Math.cos(a + d) * r, 38 + Math.sin(a + d) * r]; pvpPoly(g, i % 2 ? "#ff9a2c" : "#ffffff", [...P(-0.17, 21), ...P(0, 31), ...P(0.17, 21)]); }
      pvpOval(g, "#ffd02c", 32, 38, 21, 21); pvpOval(g, "#ff9a7a", 19, 46, 4, 3); pvpOval(g, "#ff9a7a", 45, 46, 4, 3); pvpRect(g, "#1f3038", 12, 30, 40, 4); pvpOval(g, "#1f3038", 22, 35, 8, 7); pvpOval(g, "#1f3038", 42, 35, 8, 7); pvpLine(g, "#ffffff", 2, [18, 33, 21, 37]); pvpLine(g, "#d8302c", 3, [23, 47, 32, 52, 41, 47]);
    });
  });
  panelFrame(g, 3, (g) => {
    pvpHalf(g, 0, "#ffd02c", (g) => {   // a beach ball on the waves
      for (let i = 0; i < 6; i++) { g.fillStyle = ["#e23a34", "#ffffff", "#2f9be4", "#ffffff", "#18b48c", "#ffffff"][i]; g.beginPath(); g.moveTo(26, 22); g.arc(32, 30, 23, i * 1.047, i * 1.047 + 1.06); g.closePath(); g.fill(); } pvpOval(g, "#ffffff", 26, 22, 4, 4);
      pvpRect(g, "#12b4cc", 0, 58, 64, 18); for (let i = 0; i < 4; i++) pvpOval(g, "#12b4cc", 8 + i * 16, 58, 9, 6); for (let i = 0; i < 4; i++) pvpOval(g, "#ffffff", 8 + i * 16, 66, 5, 1.6);
    });
    pvpHalf(g, 64, "#fbf4e6", (g) => {   // a diver
      pvpRect(g, "#ff7f9f", 0, 0, 64, 30); pvpOval(g, "#ffd02c", 48, 16, 10, 10); pvpRect(g, "#10a3a6", 0, 60, 64, 16); pvpOval(g, "#5fe6ea", 46, 62, 15, 3);
      pvpLine(g, "#c87848", 5, [7, 8, 24, 22]); pvpLine(g, "#f0502e", 11, [24, 22, 33, 32]); pvpLine(g, "#c87848", 4.4, [34, 33, 41, 43, 46, 57]); pvpLine(g, "#c87848", 4, [34, 32, 45, 40, 47, 56]); pvpOval(g, "#10a3a6", 40, 39, 5, 5);
    });
  });
}

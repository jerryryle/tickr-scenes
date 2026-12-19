// Pleasantville's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: the four pictures that
// the Starlite drive-in's screen shows in turn. (Plain Node: pack.ts imports this as it is.)
import { FRAME_H, FRAME_W, panelFrame, panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const plpRect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const plpBall = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const plpOval = (g: G, c: string, x: number, y: number, rx: number, ry: number) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
const plpPoly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
function plpStars(g: G, n: number) { for (let i = 0; i < n; i++) plpRect(g, i % 3 ? "#ffffff" : "#ffe48a", (i * 47) % FRAME_W, (i * 29) % FRAME_H, 2, 2); }

export function paintPlePanel(g: CanvasRenderingContext2D) {
  // A rocket climbing away from a ringed planet.
  panelFrame(g, 0, (g) => {
    plpRect(g, "#12206a", 0, 0, FRAME_W, FRAME_H); plpStars(g, 26);
    plpOval(g, "#ffd24a", 26, 54, 32, 6); plpBall(g, "#ff7a3a", 26, 54, 19); plpOval(g, "#ffe9a0", 20, 48, 7, 4); plpPoly(g, "#ffd24a", [-6, 55, 58, 52, 58, 56, -6, 59]);
    g.save(); g.translate(82, 38); g.rotate(0.85);
    plpPoly(g, "#ffd24a", [-9, 22, 9, 22, 0, 52]); plpPoly(g, "#ff5a2a", [-5, 22, 5, 22, 0, 40]);
    plpPoly(g, "#e8302a", [-9, 6, -21, 26, -8, 21]); plpPoly(g, "#e8302a", [9, 6, 21, 26, 8, 21]);
    plpOval(g, "#f4f4ee", 0, 0, 11, 26); plpPoly(g, "#e8302a", [-9, -12, 9, -12, 0, -30]); plpBall(g, "#2ab8d8", 0, -2, 5);
    g.restore();
  });
  // A flying saucer over a little town, its beam on a cow.
  panelFrame(g, 1, (g) => {
    plpRect(g, "#3a1464", 0, 0, FRAME_W, FRAME_H); plpStars(g, 18); plpBall(g, "#ffe9b0", 108, 16, 10);
    plpPoly(g, "#d8ff7a", [52, 26, 76, 26, 96, 70, 32, 70]);
    plpOval(g, "#8ff0ff", 64, 17, 13, 11); plpOval(g, "#e4ecf2", 64, 24, 36, 8); for (let i = 0; i < 6; i++) plpBall(g, i % 2 ? "#ff4a3a" : "#ffd24a", 38 + i * 10.4, 25, 2.6);
    plpRect(g, "#1a0a30", 0, 68, FRAME_W, 8); for (const [x, w, h] of [[2, 14, 16], [18, 10, 24], [100, 12, 20], [114, 12, 13]]) { plpRect(g, "#1a0a30", x, 70 - h, w, h); plpRect(g, "#ffd24a", x + 3, 73 - h, 3, 4); }
    plpOval(g, "#ffffff", 64, 52, 11, 6); plpBall(g, "#ffffff", 76, 48, 4); plpRect(g, "#241a20", 58, 48, 6, 6); for (const x of [56, 61, 67, 72]) plpRect(g, "#ffffff", x, 56, 2, 7);
  });
  // A dancing popcorn box and a dancing soda: the interval.
  panelFrame(g, 2, (g) => {
    plpRect(g, "#ffcf3a", 0, 0, FRAME_W, FRAME_H); for (let i = 0; i < 12; i += 2) plpPoly(g, "#ffb02a", [64, 44, 64 + 130 * Math.cos(i * 0.5236), 44 + 130 * Math.sin(i * 0.5236), 64 + 130 * Math.cos((i + 1) * 0.5236), 44 + 130 * Math.sin((i + 1) * 0.5236)]);
    g.save(); g.translate(38, 44); g.rotate(-0.14); plpPoly(g, "#ffffff", [-16, -12, 16, -12, 12, 20, -12, 20]); for (const k of [-12, -2, 8]) plpPoly(g, "#e0302a", [k, -12, k + 5, -12, k + 4, 20, k + 1, 20]);
    for (const [x, y] of [[-12, -15], [-4, -20], [5, -19], [12, -14], [0, -13]]) plpBall(g, "#fff6d0", x, y, 7); plpBall(g, "#24262c", -5, 1, 2.6); plpBall(g, "#24262c", 5, 1, 2.6); plpRect(g, "#24262c", -5, 8, 10, 3); plpRect(g, "#24262c", -9, 20, 3, 10); plpRect(g, "#24262c", 5, 20, 12, 3); g.restore();
    g.save(); g.translate(92, 44); g.rotate(0.14); plpPoly(g, "#19aaa4", [-13, -14, 13, -14, 9, 20, -9, 20]); plpRect(g, "#ffffff", -15, -18, 30, 5); plpRect(g, "#e0302a", 3, -34, 4, 17); plpBall(g, "#ffffff", -5, 0, 3.2); plpBall(g, "#ffffff", 5, 0, 3.2); plpRect(g, "#ffffff", -5, 8, 10, 3); plpRect(g, "#24262c", 4, 20, 3, 10); plpRect(g, "#24262c", -16, 20, 12, 3); g.restore();
  });
  // The title of tonight's picture.
  panelFrame(g, 3, (g) => {
    plpRect(g, "#b81e2c", 0, 0, FRAME_W, FRAME_H); for (let i = 0; i < 16; i += 2) plpPoly(g, "#d83a2e", [64, 38, 64 + 130 * Math.cos(i * 0.3927), 38 + 130 * Math.sin(i * 0.3927), 64 + 130 * Math.cos((i + 1) * 0.3927), 38 + 130 * Math.sin((i + 1) * 0.3927)]);
    panelText(g, "MOON", 64, 22, 112, 32, "#ffe04a", "#3a0a18"); panelText(g, "PICNIC", 64, 52, 118, 32, "#ffffff", "#3a0a18");
  });
}

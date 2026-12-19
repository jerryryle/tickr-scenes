// Rainier Bay's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: four painted signs, each a
// frame of its own. They are seen a few tens of pixels wide, so they are flat shapes and few.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H as H, FRAME_W as W, panelFrame } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const CREAM = "#fbeed2", NAVY = "#17395c", TEAL = "#1f9a98", CORAL = "#ef5a3c", PINK = "#f59ab4", GOLD = "#f7b733", SKY = "#58b4e0", GREEN = "#2f7a52";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, pts: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const oval = (g: G, c: string, x: number, y: number, a: number, b: number, t = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, Math.PI * 2); g.fill(); };
const frame = (g: G, c: string) => { rect(g, c, 0, 0, W, 5); rect(g, c, 0, H - 5, W, 5); rect(g, c, 0, 0, 5, H); rect(g, c, W - 5, 0, 5, H); };

export function paintRaiPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {   // a red seaplane before the mountain
    rect(g, SKY, 0, 0, W, H); poly(g, "#3f78a8", [4, 62, 64, 8, 124, 62]); poly(g, CREAM, [38, 31, 64, 8, 90, 31, 78, 27, 68, 34, 58, 27, 48, 34]);
    rect(g, GREEN, 0, 60, W, 16);
    poly(g, CORAL, [22, 38, 88, 32, 106, 40, 90, 48, 34, 48]); poly(g, CORAL, [18, 22, 30, 22, 38, 40, 22, 42]); rect(g, CREAM, 40, 39, 46, 4);
    rect(g, CREAM, 42, 25, 48, 6); rect(g, NAVY, 60, 31, 3, 6); rect(g, NAVY, 78, 31, 3, 5); rect(g, NAVY, 107, 28, 3, 24);
    oval(g, NAVY, 66, 59, 32, 5); rect(g, NAVY, 52, 47, 3, 9); rect(g, NAVY, 78, 47, 3, 9); frame(g, CREAM);
  });
  panelFrame(g, 1, (g) => {   // an octopus in a top hat
    rect(g, TEAL, 0, 0, W, H);
    g.strokeStyle = CORAL; g.lineWidth = 8; g.lineCap = "round";
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const x = W / 2 + k * (7 + i * 6), e = W / 2 + k * (14 + i * 14); g.beginPath(); g.moveTo(x, 42); g.quadraticCurveTo(x + k * 8, 66 - i * 3, e, 64 - i * 9); g.stroke(); }
    oval(g, CORAL, W / 2, 34, 23, 18); rect(g, NAVY, W / 2 - 22, 17, 44, 4); rect(g, NAVY, W / 2 - 13, 4, 26, 14); rect(g, GOLD, W / 2 - 13, 13, 26, 4);
    for (const k of [-1, 1]) { oval(g, CREAM, W / 2 + k * 9, 34, 6, 7); oval(g, NAVY, W / 2 + k * 8, 35, 3, 4); }
    frame(g, CREAM);
  });
  panelFrame(g, 2, (g) => {   // a blossom branch across the moon
    rect(g, NAVY, 0, 0, W, H); oval(g, GOLD, 84, 34, 26, 26);
    poly(g, "#8a5a44", [0, 62, 60, 42, 118, 18, 120, 22, 64, 49, 0, 72]); poly(g, "#8a5a44", [50, 46, 76, 60, 102, 60, 76, 64, 44, 50]);
    for (const [x, y, r] of [[22, 52, 11], [48, 34, 12], [70, 50, 10], [94, 22, 12], [98, 58, 11], [30, 26, 7]]) {
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 - 0.3; oval(g, PINK, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.5); }
      oval(g, CREAM, x, y, r * 0.3, r * 0.3);
    }
    frame(g, PINK);
  });
  panelFrame(g, 3, (g) => {   // a houseboat and its reflection at sunset
    rect(g, GOLD, 0, 0, W, 48); oval(g, CORAL, 100, 46, 18, 18); rect(g, TEAL, 0, 46, W, 30);
    for (let i = 0; i < 4; i++) rect(g, i % 2 ? GOLD : CREAM, 78 + i * 4, 52 + i * 6, 34 - i * 6, 2);
    rect(g, NAVY, 14, 46, 64, 8); rect(g, CORAL, 22, 24, 46, 22); poly(g, NAVY, [16, 26, 45, 8, 74, 26]);
    for (const x of [27, 54]) rect(g, CREAM, x, 30, 9, 9); rect(g, CREAM, 41, 30, 8, 16); rect(g, TEAL, 43, 32, 4, 14);
    frame(g, NAVY);
  });
}

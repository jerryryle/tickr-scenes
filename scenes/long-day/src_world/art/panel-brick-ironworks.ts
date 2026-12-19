// Ironworks's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: four painted iron signs, each a
// frame of its own. They are seen a few tens of pixels wide, so they are flat shapes and few.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H as H, FRAME_W as W, panelFrame } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const CREAM = "#f0dfb4", INK = "#1c1a20", GREEN = "#2f7a5a", RED = "#c8341e", HOT = "#ff7a1a", GOLD = "#ffc83a", PALE = "#fff0a8", STEEL = "#7d8c94";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, pts: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r, 0, 0, Math.PI * 2); g.fill(); };
const frame = (g: G, c: string) => { rect(g, c, 0, 0, W, 6); rect(g, c, 0, H - 6, W, 6); rect(g, c, 0, 0, 6, H); rect(g, c, W - 6, 0, 6, H); };

export function paintIroPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {   // a ladle pours into a mould
    rect(g, "#33242c", 0, 0, W, H); poly(g, "#5a2a24", [60, H, 92, 18, 124, H]);
    poly(g, STEEL, [16, 16, 58, 8, 64, 36, 30, 44]); poly(g, HOT, [20, 15, 57, 8, 61, 15, 24, 23]); poly(g, GOLD, [54, 9, 61, 8, 80, 24, 84, 60, 74, 60, 70, 28]); poly(g, PALE, [60, 12, 74, 26, 79, 60, 76, 60, 71, 29]);
    rect(g, STEEL, 56, 58, 46, 12); rect(g, GOLD, 60, 56, 38, 5);
    for (const [x, y, r] of [[96, 46, 3], [106, 36, 3], [100, 26, 2.5], [112, 50, 3], [58, 48, 3], [48, 54, 2.5], [90, 34, 2.5], [114, 22, 2.5], [50, 64, 2.5]]) disc(g, GOLD, x, y, r);
    frame(g, RED);
  });
  panelFrame(g, 1, (g) => {   // a furnace mouth
    rect(g, "#7a4030", 0, 0, W, H);
    for (let y = 8; y < H; y += 12) { rect(g, "#4a2a26", 0, y, W, 2); for (let x = (y / 12 | 0) % 2 * 10; x < W; x += 20) rect(g, "#4a2a26", x, y, 2, 12); }
    disc(g, INK, 64, 40, 34); rect(g, INK, 30, 40, 68, 36); disc(g, HOT, 64, 42, 27); rect(g, HOT, 37, 42, 54, 34);
    poly(g, GOLD, [38, 72, 44, 40, 54, 56, 64, 22, 74, 56, 84, 38, 90, 72]); poly(g, PALE, [48, 72, 54, 56, 60, 62, 65, 42, 71, 62, 77, 56, 80, 72]);
    for (const x of [46, 62, 78]) rect(g, INK, x, 12, 4, 60); frame(g, GREEN);
  });
  panelFrame(g, 2, (g) => {   // a locomotive, head on
    rect(g, "#4f8fb8", 0, 0, W, H); poly(g, CREAM, [58, 8, 84, 4, 118, 10, 120, 22, 92, 20, 70, 18]);
    rect(g, INK, 57, 6, 14, 16); disc(g, GREEN, 64, 36, 23); disc(g, INK, 64, 36, 18); disc(g, GOLD, 64, 30, 8); disc(g, PALE, 64, 30, 5);
    rect(g, RED, 22, 54, 84, 10); for (const x of [32, 96]) { disc(g, STEEL, x, 59, 6); disc(g, INK, x, 59, 3); }
    rect(g, INK, 30, 64, 68, 8); frame(g, CREAM);
  });
  panelFrame(g, 3, (g) => {   // an anvil struck
    rect(g, RED, 0, 0, W, H);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1.04 + i * 0.115), d = a + 0.2; poly(g, i % 2 ? GOLD : HOT, [66, 40, 66 + Math.cos(a) * 80, 40 + Math.sin(a) * 60, 66 + Math.cos(d) * 80, 40 + Math.sin(d) * 60]); }
    poly(g, INK, [22, 36, 40, 34, 102, 34, 102, 46, 80, 48, 78, 58, 92, 68, 40, 68, 54, 58, 52, 48, 36, 44]);
    poly(g, PALE, [50, 30, 92, 30, 92, 34, 50, 34]); poly(g, CREAM, [74, 26, 104, 6, 108, 12, 79, 31]); poly(g, STEEL, [62, 16, 72, 10, 86, 28, 76, 34]);
    frame(g, GOLD);
  });
}

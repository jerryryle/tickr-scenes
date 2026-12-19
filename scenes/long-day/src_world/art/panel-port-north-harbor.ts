// North Harbor's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: four harbour pictures, each a
// frame of its own. They are seen a few tens of pixels wide, so they are flat shapes and few.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H as H, FRAME_W as W, panelFrame } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const RED = "#d8402a", BLUE = "#1f6fc0", YELLOW = "#f6bc28", WHITE = "#f4f6f4", NAVY = "#12304e", GREEN = "#2a9a62", ORANGE = "#ee7a2c";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, pts: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
function edge(g: G, c: string) { rect(g, c, 0, 0, W, 4); rect(g, c, 0, H - 4, W, 4); rect(g, c, 0, 0, 4, H); rect(g, c, W - 4, 0, 4, H); }

export function paintNorPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {   // a great crane against a low sun
    rect(g, ORANGE, 0, 0, W, H); disc(g, YELLOW, 92, 44, 25); rect(g, NAVY, 0, 62, W, H);
    for (const x of [26, 52]) rect(g, NAVY, x, 24, 6, 40);
    rect(g, NAVY, 10, 20, 108, 6); rect(g, NAVY, 26, 40, 32, 4); poly(g, NAVY, [52, 20, 58, 20, 46, 5, 42, 5]); poly(g, NAVY, [44, 5, 46, 5, 112, 20, 106, 20]);
    rect(g, NAVY, 91, 24, 2, 12); rect(g, RED, 79, 36, 27, 13); edge(g, WHITE);
  });
  panelFrame(g, 1, (g) => {   // a ship bow on, its boxes stacked over it
    rect(g, "#58b8e8", 0, 0, W, H);
    const C = [RED, YELLOW, WHITE, GREEN, ORANGE, BLUE];
    for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) rect(g, C[(i * 2 + k * 3) % 6], 25 + i * 16, 8 + k * 12, 15, 11);
    poly(g, RED, [18, 32, 110, 32, 78, H, 50, H]); poly(g, "#a82c1c", [64, 32, 110, 32, 78, H, 64, H]);
    for (const k of [-1, 1]) { disc(g, WHITE, 64 + k * 20, 44, 5); disc(g, NAVY, 64 + k * 20, 44, 2.5); }
    rect(g, WHITE, 18, 31, 92, 4); rect(g, NAVY, 0, 66, W, 10); for (let i = 0; i < 6; i++) poly(g, WHITE, [i * 22, 68, i * 22 + 11, 62, i * 22 + 22, 68]); edge(g, NAVY);
  });
  panelFrame(g, 2, (g) => {   // a tug with a smoking funnel
    rect(g, YELLOW, 0, 0, W, H);
    for (const [x, y, r] of [[52, 14, 8], [38, 10, 7], [26, 12, 5]]) disc(g, WHITE, x, y, r);
    poly(g, NAVY, [14, 46, 116, 40, 104, 66, 26, 66]); rect(g, RED, 24, 60, 82, 6); rect(g, WHITE, 50, 28, 42, 17); rect(g, RED, 58, 18, 11, 12); rect(g, NAVY, 58, 17, 11, 4);
    for (const x of [56, 67, 78]) rect(g, "#58b8e8", x, 32, 8, 7);
    rect(g, BLUE, 0, 64, W, 12); for (let i = 0; i < 6; i++) poly(g, WHITE, [i * 22 - 4, 66, i * 22 + 7, 60, i * 22 + 18, 66]); edge(g, RED);
  });
  panelFrame(g, 3, (g) => {   // a box on the hook
    rect(g, BLUE, 0, 0, W, H); for (let i = 0; i < 4; i++) poly(g, "#2f86d8", [i * 36 - 10, H, i * 36 + 8, H, i * 36 + 48, 0, i * 36 + 30, 0]);
    rect(g, WHITE, 62, 0, 4, 12); rect(g, YELLOW, 54, 10, 20, 9); poly(g, WHITE, [62, 19, 66, 19, 100, 34, 94, 34]); poly(g, WHITE, [62, 19, 66, 19, 34, 34, 28, 34]);
    rect(g, RED, 18, 34, 92, 32); for (let i = 0; i < 8; i++) rect(g, "#a82c1c", 22 + i * 11, 38, 4, 24); rect(g, WHITE, 44, 42, 40, 16); rect(g, NAVY, 48, 46, 32, 3); rect(g, NAVY, 48, 52, 22, 3); edge(g, YELLOW);
  });
}

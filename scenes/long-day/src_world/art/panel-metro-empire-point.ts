// Empire Point's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: four Art Deco reliefs,
// each a frame of its own. They are seen a few tens of pixels wide, so they are flat shapes and few.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H as H, FRAME_W as W, panelFrame } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const IVORY = "#f6ecd2", DARK = "#1f2a33", GOLD = "#f0b53a", JADE = "#1f9a8c", CORAL = "#e8623f", DEEP = "#12595a";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, pts: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
// Rays from (x, y), `n` of them over the half turn above it, every other one drawn.
function rays(g: G, c: string, x: number, y: number, r: number, n: number) {
  for (let i = 0; i < n; i += 2) { const a = Math.PI + Math.PI * i / n, b = Math.PI + Math.PI * (i + 1) / n; poly(g, c, [x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r]); }
}
function frame(g: G, c: string) { rect(g, c, 0, 0, W, 5); rect(g, c, 0, H - 5, W, 5); rect(g, c, 0, 0, 5, H); rect(g, c, W - 5, 0, 5, H); }

export function paintEmpPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {   // a rising sun
    rect(g, DEEP, 0, 0, W, H); rays(g, GOLD, W / 2, H - 5, 110, 13);
    disc(g, IVORY, W / 2, H - 5, 27); disc(g, CORAL, W / 2, H - 5, 19); frame(g, IVORY);
  });
  panelFrame(g, 1, (g) => {   // the spire in its rays
    rect(g, CORAL, 0, 0, W, H); rays(g, "#f58f5c", W / 2, H - 5, 110, 15);
    for (const [w, y] of [[46, 52], [32, 36], [20, 22], [9, 10]]) rect(g, IVORY, W / 2 - w / 2, y, w, H - y);
    for (const x of [-12, -4, 4, 12]) rect(g, DARK, W / 2 + x - 1.5, 40, 3, H);
    rect(g, GOLD, W / 2 - 2, 3, 4, 12);
    for (const k of [-1, 1]) { rect(g, DARK, W / 2 + k * 44 - 9, 44, 18, H); rect(g, DARK, W / 2 + k * 44 - 5, 35, 10, H); }
    frame(g, DARK);
  });
  panelFrame(g, 2, (g) => {   // a fountain in tiers of scallops
    rect(g, IVORY, 0, 0, W, H);
    for (let row = 0; row < 3; row++) for (let i = -1; i < 4; i++) {
      const x = 20 + i * 44 + (row % 2) * 22, y = 34 + row * 22;
      disc(g, row % 2 ? DEEP : JADE, x, y, 23); disc(g, IVORY, x, y, 16); disc(g, GOLD, x, y, 10); disc(g, DARK, x, y, 5); rect(g, row % 2 ? IVORY : JADE, x - 23, y, 46, 2);
    }
    frame(g, DARK);
  });
  panelFrame(g, 3, (g) => {   // a winged wheel over speed lines
    rect(g, DARK, 0, 0, W, H);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) poly(g, [GOLD, IVORY, JADE, IVORY][i], [W / 2, 22 + i * 10, W / 2 + k * (56 - i * 9), 14 + i * 11, W / 2 + k * (50 - i * 9), 22 + i * 11, W / 2, 31 + i * 10]);
    disc(g, CORAL, W / 2, 38, 20); disc(g, IVORY, W / 2, 38, 13); disc(g, DARK, W / 2, 38, 6);
    frame(g, GOLD);
  });
}

// Ironworks's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: nine painted iron signs, three
// to a row (src_world/designs/dress/brick-ironworks.ts iroPanel). They are seen a few tens of pixels wide, so they are flat shapes and few.
// (Plain Node: pack.ts imports this as it is.)
import { PANEL_H, PANEL_W } from "../../src/facadetiles.ts";

type G = CanvasRenderingContext2D;
const W = 128, H = 76, K = PANEL_W / 3 / W, J = PANEL_H / 3 / H;   // (a sign is drawn on 128 by 76, and K and J bring that to its third of the cell)
const CREAM = "#f0dfb4", INK = "#1c1a20", GREEN = "#2f7a5a", RED = "#c8341e", HOT = "#ff7a1a", GOLD = "#ffc83a", PALE = "#fff0a8", STEEL = "#7d8c94";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x * K, y * J, w * K, h * J); };
const poly = (g: G, c: string, pts: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0] * K, pts[1] * J); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] * K, pts[i + 1] * J); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * K, y * J, r * K, r * J, 0, 0, Math.PI * 2); g.fill(); };
const frame = (g: G, c: string) => { rect(g, c, 0, 0, W, 6); rect(g, c, 0, H - 6, W, 6); rect(g, c, 0, 0, 6, H); rect(g, c, W - 6, 0, 6, H); };

const iroSign = (g: G, i: number, paint: (g: G) => void) => { g.save(); g.translate((i % 3) * W * K, Math.floor(i / 3) * H * J); g.beginPath(); g.rect(0, 0, W * K, H * J); g.clip(); paint(g); g.restore(); };
const sparks = (g: G, at: number[]) => { for (let i = 0; i < at.length; i += 2) disc(g, i % 4 ? GOLD : PALE, at[i], at[i + 1], 3); };

export function paintIroPanel(g: CanvasRenderingContext2D) {
  iroSign(g, 0, (g) => {   // a ladle pours into a mould
    rect(g, "#33242c", 0, 0, W, H); poly(g, "#5a2a24", [60, H, 92, 18, 124, H]);
    poly(g, STEEL, [16, 16, 58, 8, 64, 36, 30, 44]); poly(g, HOT, [20, 15, 57, 8, 61, 15, 24, 23]); poly(g, GOLD, [54, 9, 61, 8, 80, 24, 84, 60, 74, 60, 70, 28]); poly(g, PALE, [60, 12, 74, 26, 79, 60, 76, 60, 71, 29]);
    rect(g, STEEL, 56, 58, 46, 12); rect(g, GOLD, 60, 56, 38, 5);
    for (const [x, y, r] of [[96, 46, 3], [106, 36, 3], [100, 26, 2.5], [112, 50, 3], [58, 48, 3], [48, 54, 2.5], [90, 34, 2.5], [114, 22, 2.5], [50, 64, 2.5]]) disc(g, GOLD, x, y, r);
    frame(g, RED);
  });
  iroSign(g, 1, (g) => {   // a furnace mouth
    rect(g, "#7a4030", 0, 0, W, H);
    for (let y = 8; y < H; y += 12) { rect(g, "#4a2a26", 0, y, W, 2); for (let x = (y / 12 | 0) % 2 * 10; x < W; x += 20) rect(g, "#4a2a26", x, y, 2, 12); }
    disc(g, INK, 64, 40, 34); rect(g, INK, 30, 40, 68, 36); disc(g, HOT, 64, 42, 27); rect(g, HOT, 37, 42, 54, 34);
    poly(g, GOLD, [38, 72, 44, 40, 54, 56, 64, 22, 74, 56, 84, 38, 90, 72]); poly(g, PALE, [48, 72, 54, 56, 60, 62, 65, 42, 71, 62, 77, 56, 80, 72]);
    for (const x of [46, 62, 78]) rect(g, INK, x, 12, 4, 60); frame(g, GREEN);
  });
  iroSign(g, 2, (g) => {   // a locomotive, head on
    rect(g, "#4f8fb8", 0, 0, W, H); poly(g, CREAM, [58, 8, 84, 4, 118, 10, 120, 22, 92, 20, 70, 18]);
    rect(g, INK, 57, 6, 14, 16); disc(g, GREEN, 64, 36, 23); disc(g, INK, 64, 36, 18); disc(g, GOLD, 64, 30, 8); disc(g, PALE, 64, 30, 5);
    rect(g, RED, 22, 54, 84, 10); for (const x of [32, 96]) { disc(g, STEEL, x, 59, 6); disc(g, INK, x, 59, 3); }
    rect(g, INK, 30, 64, 68, 8); frame(g, CREAM);
  });
  iroSign(g, 3, (g) => {   // an anvil struck
    rect(g, RED, 0, 0, W, H);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1.04 + i * 0.115), d = a + 0.2; poly(g, i % 2 ? GOLD : HOT, [66, 40, 66 + Math.cos(a) * 80, 40 + Math.sin(a) * 60, 66 + Math.cos(d) * 80, 40 + Math.sin(d) * 60]); }
    poly(g, INK, [22, 36, 40, 34, 102, 34, 102, 46, 80, 48, 78, 58, 92, 68, 40, 68, 54, 58, 52, 48, 36, 44]);
    poly(g, PALE, [50, 30, 92, 30, 92, 34, 50, 34]); poly(g, CREAM, [74, 26, 104, 6, 108, 12, 79, 31]); poly(g, STEEL, [62, 16, 72, 10, 86, 28, 76, 34]);
    frame(g, GOLD);
  });
  iroSign(g, 4, (g) => {   // a hot strip through the rollers
    rect(g, "#24343e", 0, 0, W, H); for (const x of [20, 98]) rect(g, GREEN, x, 4, 12, 68);
    poly(g, HOT, [0, 34, W, 30, W, 46, 0, 42]); poly(g, PALE, [0, 36, W, 34, W, 41, 0, 40]);
    for (const [x, y] of [[40, 18], [40, 58], [88, 16], [88, 60]]) { disc(g, STEEL, x, y, 16); disc(g, INK, x, y, 11); disc(g, RED, x, y, 5); }
    sparks(g, [64, 20, 70, 12, 62, 54, 72, 62, 66, 26]); frame(g, GOLD);
  });
  iroSign(g, 5, (g) => {   // a crane's hook with an ingot
    rect(g, "#3f7a94", 0, 0, W, H); rect(g, INK, 0, 10, W, 9); rect(g, INK, 60, 18, 8, 16); disc(g, INK, 64, 36, 10); disc(g, "#3f7a94", 64, 35, 5);
    poly(g, INK, [62, 40, 66, 40, 96, 54, 32, 54]); poly(g, "#3f7a94", [64, 45, 80, 52, 48, 52]);
    poly(g, HOT, [26, 52, 102, 52, 110, 70, 18, 70]); poly(g, PALE, [32, 55, 96, 55, 99, 62, 29, 62]); frame(g, RED);
  });
  iroSign(g, 6, (g) => {   // a bell, new cast
    rect(g, GREEN, 0, 0, W, H); for (const x of [14, 100]) poly(g, "#4a8f6e", [64, 34, x, 0, x + 18, 0]);
    disc(g, GOLD, 64, 16, 9); disc(g, GREEN, 64, 15, 4); poly(g, GOLD, [50, 24, 78, 24, 86, 52, 98, 62, 30, 62, 42, 52]); poly(g, PALE, [52, 26, 60, 26, 54, 54, 44, 58]);
    rect(g, HOT, 30, 58, 68, 6); disc(g, RED, 64, 66, 6); frame(g, CREAM);
  });
  iroSign(g, 7, (g) => {   // a masked founder in sparks
    rect(g, "#4a1f1c", 0, 0, W, H); for (let i = 0; i < 7; i++) poly(g, i % 2 ? HOT : RED, [100, 58, 60 + i * 12, 0, 68 + i * 12, 0]);
    poly(g, STEEL, [8, H, 16, 48, 34, 40, 58, 40, 74, 50, 78, H]); disc(g, INK, 46, 26, 19); rect(g, INK, 28, 26, 36, 18); rect(g, GOLD, 40, 20, 24, 10); rect(g, PALE, 44, 23, 18, 4);
    poly(g, CREAM, [64, 56, 96, 56, 96, 62, 64, 64]); sparks(g, [100, 58, 108, 44, 92, 40, 114, 56, 104, 30, 86, 50, 116, 34, 96, 24]); frame(g, GOLD);
  });
  iroSign(g, 8, (g) => {   // two gears that mesh
    rect(g, CREAM, 0, 0, W, H);
    for (const [x, y, r, c, n] of [[46, 40, 25, "#c8341e", 10], [94, 34, 17, "#2f7a5a", 7]] as [number, number, number, string, number][]) {
      for (let i = 0; i < n; i++) { const a = (i + 0.2) * 2 * Math.PI / n; poly(g, c, [x + Math.cos(a - 0.2) * r * 0.8, y + Math.sin(a - 0.2) * r * 0.8, x + Math.cos(a - 0.14) * r * 1.22, y + Math.sin(a - 0.14) * r * 1.22, x + Math.cos(a + 0.14) * r * 1.22, y + Math.sin(a + 0.14) * r * 1.22, x + Math.cos(a + 0.2) * r * 0.8, y + Math.sin(a + 0.2) * r * 0.8]); }
      disc(g, c, x, y, r); disc(g, INK, x, y, r * 0.55); disc(g, GOLD, x, y, r * 0.35);
    }
    frame(g, GREEN);
  });
}

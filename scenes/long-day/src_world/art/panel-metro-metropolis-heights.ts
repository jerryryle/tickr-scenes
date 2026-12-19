// Metropolis Heights's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: 24 small pictures,
// six to a row, which the city shows one at a time (src/city-metro/metropolis-heights-dress.ts mhePic). The
// first two rows are the trades' signs, the third is what stands in its homes' windows, and the fourth is
// the painted walls' pictures. (Plain Node: pack.ts imports this as it is.)
import { PANEL_H, PANEL_W } from "../../src/facadetiles.ts";
import { panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const CREAM = "#fff0cc", INK = "#241c1c", GOLD = "#f6b92e", RED = "#d8302a", JADE = "#1f8f70", BLUE = "#1f4f9a", ORANGE = "#f0801e", PINK = "#f58aa8", BROWN = "#8a4a26", NIGHT = "#1b2350", SKY = "#58b4e0", WOOD = "#b9743a";
const W = PANEL_W / 6, H = PANEL_H / 4;
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, a0, a1); g.fill(); };
const ring = (g: G, c: string, x: number, y: number, r: number, hole: string, k: number) => { disc(g, c, x, y, r); disc(g, hole, x, y, k); };
const word = (g: G, t: string, ground: string, ink: string) => { rect(g, ground, 0, H - 10, W, 10); panelText(g, t, W / 2, H - 4.6, W - 5, 10, ink); };
// A home's window: warm light behind a sill and two curtains.
const room = (g: G, curtain: string, wall = "#ffd98a") => { rect(g, wall, 0, 0, W, H); poly(g, curtain, [0, 0, 11, 0, 5, 20, 0, 24]); poly(g, curtain, [W, 0, W - 11, 0, W - 5, 20, W, 24]); rect(g, WOOD, 0, H - 4, W, 4); };

const PAINT: ((g: G) => void)[] = [
  // The trades.
  (g) => { rect(g, JADE, 0, 0, W, H); ring(g, CREAM, 32, 16, 6, JADE, 3.5); disc(g, CREAM, 21, 18, 9); poly(g, CREAM, [13, 18, 3, 9, 7, 8, 15, 14]); rect(g, GOLD, 17, 8, 8, 2.5); disc(g, GOLD, 21, 6.5, 2); rect(g, RED, 13, 18, 16, 3); word(g, "TEA", CREAM, INK); },
  (g) => { rect(g, RED, 0, 0, W, H); disc(g, CREAM, 21, 15, 12, 0, Math.PI); rect(g, BLUE, 10, 17, 22, 2.5); for (let i = 0; i < 4; i++) rect(g, GOLD, 12 + i * 5, 11 - (i % 2) * 2, 4, 5); poly(g, INK, [25, 14, 37, 1, 39, 2, 27, 15]); poly(g, INK, [21, 14, 32, 0, 34, 0, 23, 15]); word(g, "NOODLES", GOLD, INK); },
  (g) => { rect(g, GOLD, 0, 0, W, H); disc(g, BROWN, 12, 16, 9); disc(g, BROWN, 30, 16, 9); rect(g, BROWN, 10, 7, 22, 18); for (const x of [12, 20, 28]) poly(g, CREAM, [x - 2, 20, x + 3, 9, x + 5, 10, x, 21]); word(g, "BAKERY", RED, CREAM); },
  (g) => { rect(g, BLUE, 0, 0, W, H); rect(g, RED, 11, 6, 16, 17); for (const y of [10, 14, 18]) rect(g, PINK, 11, y, 16, 1.5); rect(g, GOLD, 8, 3, 22, 4); rect(g, GOLD, 8, 22, 22, 4); poly(g, CREAM, [33, 2, 36, 3, 34, 26, 33, 26]); word(g, "SILK", PINK, INK); },
  (g) => { rect(g, "#bfe6ea", 0, 0, W, H); poly(g, ORANGE, [5, 14, 14, 6, 25, 7, 31, 13, 39, 5, 38, 23, 31, 16, 25, 22, 14, 22]); disc(g, CREAM, 12, 12, 3); disc(g, INK, 12, 12, 1.6); poly(g, RED, [18, 7, 23, 2, 25, 8]); word(g, "FISH", BLUE, CREAM); },
  (g) => { rect(g, INK, 0, 0, W, H); disc(g, GOLD, 21, 14, 13); disc(g, CREAM, 21, 14, 10.5); rect(g, INK, 20, 6, 2.4, 9); rect(g, INK, 20, 13, 8, 2.4); for (const [x, y] of [[21, 5], [21, 23], [12, 14], [30, 14]]) disc(g, RED, x, y, 1.3); word(g, "CLOCKS", GOLD, INK); },
  (g) => { rect(g, "#f2d9a0", 0, 0, W, H); poly(g, BROWN, [12, 2, 24, 2, 24, 14, 36, 18, 37, 24, 12, 24]); rect(g, INK, 11, 23, 27, 3.5); for (const y of [5, 9, 13]) rect(g, GOLD, 19, y, 6, 1.6); word(g, "BOOTS", JADE, CREAM); },
  (g) => { rect(g, "#6a2f7a", 0, 0, W, H); ring(g, GOLD, 11, 14, 8, "#6a2f7a", 3.6); rect(g, GOLD, 18, 12.3, 21, 3.6); rect(g, GOLD, 31, 14, 3, 8); rect(g, GOLD, 36, 14, 3, 6); word(g, "KEYS", CREAM, INK); },
  (g) => { rect(g, SKY, 0, 0, W, H); disc(g, RED, 21, 17, 14, Math.PI, 0); for (const x of [11.5, 21, 30.5]) disc(g, x === 21 ? CREAM : SKY, x, 18, 4.6, Math.PI, 0); rect(g, INK, 20.2, 4, 2, 20); disc(g, INK, 24, 23.5, 3, 0, Math.PI); word(g, "UMBRELLAS", INK, GOLD); },
  (g) => { rect(g, "#f7e3b0", 0, 0, W, H); for (const [y, c] of [[17, WOOD], [10, "#cf8d4c"]] as const) { rect(g, c, 7, y, 28, 7); rect(g, BROWN, 6, y - 1, 30, 1.6); } for (const x of [13, 21, 29]) { disc(g, "#ffffff", x, 8, 4.4, Math.PI, 0); rect(g, RED, x - 0.8, 3.5, 1.8, 1.8); } word(g, "DUMPLINGS", RED, CREAM); },
  (g) => { rect(g, "#244a36", 0, 0, W, H); poly(g, ORANGE, [13, 14, 29, 14, 26, 26, 16, 26]); for (const [x, y, c] of [[12, 9, PINK], [21, 6, RED], [30, 9, GOLD]] as const) { rect(g, "#6fc04a", x - 0.8, y, 1.8, 8); for (let i = 0; i < 5; i++) disc(g, c, x + Math.cos(i * 1.257) * 3, y + Math.sin(i * 1.257) * 3, 2.4); disc(g, CREAM, x, y, 1.8); } word(g, "FLOWERS", PINK, INK); },
  (g) => { rect(g, ORANGE, 0, 0, W, H); poly(g, BLUE, [4, 22, 20, 18, 20, 4, 5, 8]); poly(g, CREAM, [21, 18, 37, 22, 36, 8, 21, 4]); poly(g, INK, [4, 24, 20, 20, 37, 24, 20, 23]); for (const y of [10, 14]) rect(g, INK, 25, y, 8, 1.4); disc(g, GOLD, 12, 13, 3); word(g, "BOOKS", INK, GOLD); },
  // The homes' windows.
  (g) => { room(g, RED); disc(g, INK, 21, 15, 5.5); poly(g, INK, [16, 14, 15, 6, 20, 10]); poly(g, INK, [26, 14, 27, 6, 22, 10]); poly(g, INK, [15, 34, 17, 18, 26, 18, 29, 34]); poly(g, INK, [28, 34, 37, 30, 36, 22, 34, 22, 33, 29, 27, 31]); for (const x of [19, 23.4]) disc(g, GOLD, x, 14.5, 1.3); },
  (g) => { room(g, JADE); disc(g, "#8fd8ee", 21, 22, 11); rect(g, "#ffd98a", 10, 8, 22, 6); rect(g, CREAM, 14, 12.5, 14, 2); poly(g, ORANGE, [14, 22, 19, 18, 25, 20, 29, 17, 29, 26, 25, 23, 19, 26]); disc(g, INK, 18, 21, 1); },
  (g) => { room(g, BLUE); poly(g, RED, [15, 24, 28, 24, 26, 34, 17, 34]); for (const [x, y] of [[21, 10], [14, 15], [28, 15], [17, 20], [26, 20]]) disc(g, "#2f9a4a", x, y, 5); for (const [x, y] of [[21, 9], [13, 15], [29, 14]]) disc(g, PINK, x, y, 2.4); },
  (g) => { room(g, "#7a3a8a"); disc(g, INK, 19, 9, 4.5); poly(g, INK, [13, 34, 14, 15, 24, 15, 26, 34]); poly(g, BROWN, [22, 14, 34, 9, 36, 14, 24, 20]); poly(g, CREAM, [20, 8, 34, 24, 35, 23, 21, 7]); },
  (g) => { room(g, ORANGE); for (const [x, c, h] of [[9, RED, 18], [13, BLUE, 21], [17, JADE, 16], [21, GOLD, 20]] as const) rect(g, c, x, H - 4 - h, 3.6, h); disc(g, CREAM, 31, 13, 7, Math.PI, 0); rect(g, INK, 30, 13, 2, 18); rect(g, INK, 26, 31, 10, 3); rect(g, GOLD, 24, 12.5, 14, 2); },
  (g) => { room(g, PINK, "#ffcf78"); poly(g, BROWN, [10, 25, 32, 25, 30, 33, 12, 33]); disc(g, "#e8a24a", 21, 25, 11, Math.PI, 0); rect(g, CREAM, 9, 24, 24, 2); for (const x of [15, 21, 27]) poly(g, "#fff8e8", [x - 1, 13, x + 1, 13, x + 2.5, 7, x, 4, x + 0.5, 8]); },
  // The painted walls.
  (g) => { rect(g, NIGHT, 0, 0, W, H); poly(g, RED, [21, 3, 34, 16, 21, 29, 8, 16]); poly(g, GOLD, [21, 3, 34, 16, 21, 16]); poly(g, GOLD, [8, 16, 21, 16, 21, 29]); for (const [x, y] of [[23, 31], [27, 34], [32, 35]]) poly(g, CREAM, [x - 2, y - 2, x + 2, y + 1, x - 2, y + 2, x + 2, y - 2]); },
  (g) => { rect(g, "#f2c84a", 0, 0, W, H); ring(g, INK, 11, 26, 8.5, "#f2c84a", 6.5); ring(g, INK, 31, 26, 8.5, "#f2c84a", 6.5); for (const p of [[11, 26, 17, 14, 19, 15, 13, 27], [17, 14, 29, 14, 29, 16, 17, 16], [29, 12, 32, 26, 30, 26, 27, 12], [18, 15, 22, 26, 20, 26, 16, 15], [20, 25, 29, 14, 31, 15, 22, 27]]) poly(g, RED, p); rect(g, INK, 14, 11, 7, 2.4); rect(g, INK, 25, 9, 7, 2.2); },
  (g) => { rect(g, JADE, 0, 0, W, H); poly(g, "#e6eaf2", [5, 24, 14, 12, 27, 13, 39, 27, 24, 28, 14, 27]); disc(g, "#e6eaf2", 11, 11, 6); poly(g, ORANGE, [5, 10, 0.5, 12.5, 6, 13]); disc(g, INK, 10, 10, 1.4); poly(g, "#7c8cb0", [16, 14, 28, 15, 36, 23, 20, 23]); for (const x of [17, 23]) rect(g, RED, x, 27, 1.6, 7); },
  (g) => { rect(g, "#3f8fc8", 0, 0, W, H); disc(g, GOLD, 34, 8, 5); rect(g, BROWN, 12, 9, 18, 15); for (const x of [16, 21, 26]) rect(g, INK, x, 9, 0.8, 15); poly(g, RED, [10, 9, 32, 9, 21, 2]); for (const x of [13, 20, 27]) rect(g, INK, x, 24, 2, 11); rect(g, GOLD, 12, 15, 18, 3); poly(g, "#5a3a38", [0, 35, W, 33, W, H, 0, H]); },
  (g) => { rect(g, CREAM, 0, 0, W, H); poly(g, RED, [10, 12, 14, 7, 28, 7, 32, 12, 32, 22, 28, 27, 14, 27, 10, 22]); rect(g, GOLD, 14, 4, 14, 3.4); rect(g, GOLD, 14, 27, 14, 3.4); for (const x of [16, 21, 26]) rect(g, "#ff8a50", x - 0.8, 8, 1.8, 18); for (const x of [18, 21, 24]) rect(g, RED, x - 0.6, 30, 1.4, 6); rect(g, INK, 20.4, 0, 1.4, 4); },
  (g) => { rect(g, "#e8603a", 0, 0, W, H); disc(g, "#ffd65a", 21, 18, 10); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a); poly(g, i % 2 ? CREAM : "#ffd65a", [21 + c * 11 - s * 2.6, 18 + s * 11 + c * 2.6, 21 + c * 11 + s * 2.6, 18 + s * 11 - c * 2.6, 21 + c * 18, 18 + s * 18]); } for (const x of [17.5, 24.5]) disc(g, INK, x, 16, 1.6); disc(g, RED, 21, 20, 5, 0, Math.PI); },
];

export function paintMhePanel(g: CanvasRenderingContext2D) {
  PAINT.forEach((paint, i) => {
    g.save(); g.translate((i % 6) * W, Math.floor(i / 6) * H);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    paint(g);
    g.restore();
  });
}

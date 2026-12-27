// Seacliff's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels. It is one sheet that
// src_world/designs/dress/coastal-seacliff.ts sclPic cuts its pieces from by SCL_PICS, which holds each piece's place: windows
// between blue shutters, arched windows and doors, the shops' arches with their goods, hanging signs, a
// painted sea with boats, and the town's name.
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const BLUE = "#1f5fae", DEEP = "#164a8c", SKY = "#2f86c8", TEAL = "#1c8a8a", WHITE = "#f8f4ea", STONE = "#dccdaa", GOLD = "#ffc95c", AMBER = "#f0a040", PINK = "#e0407e", ROSE = "#f08ab0", LEAF = "#5f8a4a", CLAY = "#c8683f", DARK = "#5a3a2a";
const rect = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const poly = (g: G, p: [number, number][], c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) g.lineTo(...q); g.closePath(); g.fill(); };
const arch = (g: G, x: number, y: number, w: number, h: number, c: string) => { disc(g, x + w / 2, y + w / 2, w / 2, c); rect(g, x, y + w / 2, w, h - w / 2, c); };
// A warm room behind glass, with a paler lamp in it.
function room(g: G, x: number, y: number, w: number, h: number) { rect(g, x, y, w, h, "#e8a048"); rect(g, x, y, w, h * 0.45, GOLD); rect(g, x, y + h * 0.8, w, h * 0.2, "#b0703a"); }
// A window between open shutters, with a box of flowers on its sill.
function shutters(g: G, x: number, y: number, c: string, d: string) {
  rect(g, x, y, 44, 52, WHITE); rect(g, x + 13, y + 3, 18, 36, c); room(g, x + 15, y + 5, 14, 32); rect(g, x + 21, y + 5, 2, 32, WHITE); rect(g, x + 15, y + 19, 14, 2, WHITE);
  for (const k of [0, 32]) { rect(g, x + k, y + 2, 12, 38, c); for (let i = 0; i < 8; i++) rect(g, x + k + 2, y + 5 + i * 4, 8, 1, d); }
  rect(g, x + 10, y + 42, 24, 7, CLAY); for (let i = 0; i < 8; i++) disc(g, x + 11 + i * 3.2, y + 40 + (i % 2) * 2, 2.6, i % 3 === 2 ? LEAF : i % 2 ? PINK : ROSE);
}
// An arched double door in a stone surround.
function door(g: G, x: number, y: number, c: string, d: string) {
  rect(g, x, y, 34, 56, STONE); arch(g, x + 4, y + 3, 26, 53, WHITE); arch(g, x + 6, y + 5, 22, 51, c);
  disc(g, x + 17, y + 16, 8, GOLD); rect(g, x + 8, y + 17, 18, 8, c); rect(g, x + 16, y + 8, 2, 48, d);
  for (const k of [9, 19]) { rect(g, x + k, y + 23, 6, 12, d); rect(g, x + k, y + 39, 6, 12, d); }
  disc(g, x + 20, y + 37, 1.5, GOLD);
}
// A shop's arch, 60 by 54: its shelves, and a blue stall riser with a half door.
function shop(g: G, x: number, goods: (g: G, x: number, y: number) => void) {
  const y = 57; room(g, x, y, 60, 54); goods(g, x, y);
  for (const k of [0, 28, 56]) rect(g, x + k, y, 4, 54, BLUE); rect(g, x, y + 17, 60, 3, BLUE); rect(g, x, y + 44, 60, 10, DEEP); rect(g, x + 3, y + 47, 24, 4, SKY); rect(g, x + 33, y + 47, 24, 4, SKY);
}
function pot(g: G, x: number, y: number, k: number, c: string) { poly(g, [[x - 3 * k, y], [x + 3 * k, y], [x + 5 * k, y - 7 * k], [x + 2 * k, y - 11 * k], [x + 3 * k, y - 14 * k], [x - 3 * k, y - 14 * k], [x - 2 * k, y - 11 * k], [x - 5 * k, y - 7 * k]], c); }
function fish(g: G, x: number, y: number, k: number, c: string) { poly(g, [[x - 12 * k, y], [x - 4 * k, y - 6 * k], [x + 6 * k, y - 4 * k], [x + 13 * k, y - 7 * k], [x + 11 * k, y], [x + 13 * k, y + 7 * k], [x + 6 * k, y + 4 * k], [x - 4 * k, y + 6 * k]], c); disc(g, x - 7 * k, y - k, 1.3 * k, DARK); }
function boat(g: G, x: number, y: number, k: number, c: string, sail: string) { poly(g, [[x - 12 * k, y], [x + 12 * k, y], [x + 8 * k, y + 6 * k], [x - 8 * k, y + 6 * k]], c); poly(g, [[x - 1 * k, y - 2 * k], [x - 1 * k, y - 20 * k], [x + 11 * k, y - 2 * k]], sail); poly(g, [[x - 3 * k, y - 2 * k], [x - 3 * k, y - 16 * k], [x - 10 * k, y - 2 * k]], WHITE); }
function sign(g: G, x: number, y: number, c: string) { rect(g, x, y, 34, 26, WHITE); rect(g, x + 2, y + 2, 30, 22, c); }
export function paintSclPanel(g: CanvasRenderingContext2D) {
  rect(g, 0, 0, 256, 152, WHITE);
  shutters(g, 0, 0, BLUE, DEEP); shutters(g, 148, 0, TEAL, "#146a6a");
  rect(g, 46, 0, 28, 52, STONE); arch(g, 49, 3, 22, 46, BLUE); arch(g, 52, 6, 16, 41, GOLD); rect(g, 52, 32, 16, 15, AMBER); rect(g, 59, 6, 2, 42, BLUE); rect(g, 52, 24, 16, 2, BLUE);
  door(g, 76, 0, BLUE, DEEP); door(g, 112, 0, TEAL, "#146a6a");
  // A tiled sun.
  rect(g, 194, 0, 56, 56, BLUE); rect(g, 197, 3, 50, 50, WHITE); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, c = Math.cos(a), s = Math.sin(a); poly(g, [[222 + c * 12 - s * 4, 28 + s * 12 + c * 4], [222 + c * 24, 28 + s * 24], [222 + c * 12 + s * 4, 28 + s * 12 - c * 4]], k % 2 ? GOLD : AMBER); } disc(g, 222, 28, 14, GOLD); disc(g, 222, 28, 9, AMBER);
  shop(g, 0, (q, x, y) => { [[12, 42, 1.1, CLAY], [22, 42, 0.9, SKY], [37, 42, 1.2, SKY], [48, 42, 1, CLAY], [11, 15, 0.7, WHITE], [20, 15, 0.7, CLAY], [38, 15, 0.7, CLAY], [48, 15, 0.7, WHITE]].forEach(([a, b, k, c]) => pot(q, x + (a as number), y + (b as number), k as number, c as string)); });
  shop(g, 62, (q, x, y) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) disc(q, x + 6 + i * 6, y + 42 - r * 6, 3.4, [["#e8432e", "#f8d040", "#7ab83a"][(r + (i > 4 ? 1 : 0)) % 3], "#ff8a2a"][i % 2]); });
  shop(g, 124, (q, x, y) => { for (const k of [13, 43]) { poly(q, [[x + k - 9, y + 14], [x + k + 9, y + 14], [x + k, y + 5]], PINK); rect(q, x + k - 8, y + 34, 16, 3, WHITE); rect(q, x + k - 1, y + 36, 2, 8, DARK); disc(q, x + k - 4, y + 31, 2.5, DARK); disc(q, x + k + 4, y + 31, 2.5, "#8a2a3a"); } });
  sign(g, 186, 57, SKY); fish(g, 203, 70, 1, WHITE); sign(g, 222, 57, GOLD); boat(g, 239, 74, 0.8, BLUE, CLAY);
  sign(g, 186, 85, CLAY); pot(g, 203, 107, 1.3, WHITE); sign(g, 222, 85, TEAL); rect(g, 231, 92, 13, 11, WHITE); rect(g, 243, 94, 5, 6, WHITE); rect(g, 245, 96, 2, 2, TEAL); rect(g, 229, 104, 18, 2, WHITE);
  // The painted sea.
  rect(g, 0, 113, 150, 39, SKY); rect(g, 0, 113, 150, 12, "#8ec8e8"); disc(g, 124, 121, 6, GOLD);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) rect(g, i * 12 + (r % 2) * 6, 129 + r * 6, 7, 2, r % 2 ? DEEP : "#8ec8e8");
  boat(g, 24, 132, 1, CLAY, GOLD); boat(g, 66, 136, 1.1, WHITE, PINK); boat(g, 104, 131, 0.9, DEEP, WHITE); fish(g, 44, 146, 0.8, GOLD); fish(g, 90, 147, 0.7, WHITE); fish(g, 134, 143, 0.9, CLAY);
  rect(g, 152, 113, 104, 22, BLUE); rect(g, 154, 115, 100, 18, WHITE); panelText(g, "SEACLIFF", 204, 124, 92, 17, BLUE);
  for (let i = 0; i < 13; i++) { rect(g, 152 + i * 8, 137, 8, 15, i % 2 ? WHITE : BLUE); }
}

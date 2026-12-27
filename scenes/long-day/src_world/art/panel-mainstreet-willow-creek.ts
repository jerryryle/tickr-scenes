// Willow Creek's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels. It is one sheet that
// src_world/designs/dress/mainstreet-willow-creek.ts wilPic cuts its pieces from: eighteen painted signs, six to a row and painted
// as if 64 by 50, then the mill's name and the duck derby's banner.
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
type P = [number, number][];
const CREAM = "#f8f0d8", BROWN = "#4a3020", TEAL = "#2f7f86", DEEP = "#1d4f6a", GOLD = "#ffcf3a", LEAF = "#a8cc44", RED = "#c8442e", ORANGE = "#f08a1c";
const rect = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const poly = (g: G, p: P, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) g.lineTo(...q); g.closePath(); g.fill(); };
// A sign's board with a cream rim and water along its foot.
function board(g: G, i: number, c: string, water: string | null) {
  const x = (i % 6) * 64, y = Math.floor(i / 6) * 50;
  rect(g, x, y, 64, 50, BROWN); rect(g, x + 2, y + 2, 60, 46, CREAM); rect(g, x + 5, y + 5, 54, 40, c);
  if (water) { rect(g, x + 5, y + 36, 54, 9, water); for (let k = 0; k < 4; k++) rect(g, x + 9 + k * 13, y + 40, 8, 2, CREAM); }
  return [x + 32, y + 25] as const;
}
function duck(g: G, x: number, y: number, k: number) {
  poly(g, [[x - 19 * k, y - 2 * k], [x - 10 * k, y + 2 * k], [x + 12 * k, y], [x + 14 * k, y + 8 * k], [x + 6 * k, y + 14 * k], [x - 10 * k, y + 14 * k], [x - 17 * k, y + 7 * k]], GOLD);
  disc(g, x + 8 * k, y - 6 * k, 8 * k, GOLD); poly(g, [[x + 14 * k, y - 8 * k], [x + 23 * k, y - 4 * k], [x + 14 * k, y - 2 * k]], ORANGE); disc(g, x + 10 * k, y - 8 * k, 1.8 * k, BROWN);
}
export function paintWilPanel(g: CanvasRenderingContext2D) {
  rect(g, 0, 0, 256, 152, BROWN);
  g.save(); g.scale(2 / 3, 2 / 3);
  let [x, y] = board(g, 0, TEAL, DEEP);   // a swan
  poly(g, [[x - 18, y + 1], [x - 8, y - 4], [x + 8, y + 3], [x + 12, y + 12], [x - 10, y + 13]], "#ffffff");
  poly(g, [[x + 4, y + 9], [x + 12, y + 8], [x + 11, y - 2], [x + 8, y - 9], [x + 12, y - 12], [x + 15, y - 9], [x + 18, y - 12], [x + 13, y - 18], [x + 6, y - 16], [x + 3, y - 9], [x + 6, y]], "#ffffff");
  poly(g, [[x + 16, y - 13], [x + 24, y - 8], [x + 16, y - 8]], ORANGE);
  [x, y] = board(g, 1, "#5fb0d8", DEEP); duck(g, x - 1, y - 1, 1);
  [x, y] = board(g, 2, LEAF, null);       // a mill wheel
  disc(g, x, y, 19, BROWN); disc(g, x, y, 14, LEAF);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); poly(g, [[x - s * 1.6, y + c * 1.6], [x + s * 1.6, y - c * 1.6], [x + c * 20 + s * 1.6, y + s * 20 - c * 1.6], [x + c * 20 - s * 1.6, y + s * 20 + c * 1.6]], BROWN); }
  disc(g, x, y, 4.5, GOLD);
  [x, y] = board(g, 3, GOLD, null);       // a trout
  poly(g, [[x - 20, y - 9], [x - 11, y - 1], [x + 2, y - 10], [x + 15, y - 6], [x + 21, y + 1], [x + 14, y + 7], [x, y + 9], [x - 11, y + 3], [x - 20, y + 11]], RED);
  for (const [a, b] of [[-4, -2], [3, 2], [6, -4], [-1, 4]]) disc(g, x + a, y + b, 1.7, CREAM);
  disc(g, x + 15, y - 1, 2, CREAM);
  [x, y] = board(g, 4, DEEP, null);       // a water lily
  poly(g, [[x - 22, y + 11], [x + 22, y + 11], [x + 14, y + 18], [x - 14, y + 18]], LEAF);
  for (const [a, b] of [[-19, -1], [19, -1], [-12, -11], [12, -11], [0, -16]]) poly(g, [[x - 7, y + 12], [x + a * 0.9 - 4, y + b + 6], [x + a, y + b], [x + a * 0.9 + 4, y + b + 6], [x + 7, y + 12]], a % 2 ? "#ff8fb8" : "#ffc0d8");
  disc(g, x, y + 8, 5, GOLD);
  [x, y] = board(g, 5, CREAM, TEAL);      // a rowing boat
  poly(g, [[x - 22, y + 1], [x + 22, y + 1], [x + 14, y + 13], [x - 14, y + 13]], RED); rect(g, x - 22, y, 44, 4, BROWN);
  poly(g, [[x - 10, y - 14], [x - 7, y - 15], [x + 10, y + 16], [x + 7, y + 17]], ORANGE); poly(g, [[x + 8, y - 14], [x + 11, y - 13], [x - 6, y + 17], [x - 9, y + 16]], ORANGE);
  [x, y] = board(g, 6, "#f4b07a", TEAL);  // a heron
  poly(g, [[x - 15, y + 5], [x - 2, y - 5], [x + 6, y - 2], [x + 2, y + 6], [x - 8, y + 8]], "#54708a"); poly(g, [[x + 1, y], [x + 6, y - 1], [x + 8, y - 12], [x + 12, y - 15], [x + 7, y - 18], [x + 3, y - 13]], "#54708a");
  poly(g, [[x + 9, y - 17], [x + 25, y - 13], [x + 9, y - 13]], ORANGE); rect(g, x - 3, y + 6, 2, 13, BROWN); rect(g, x + 1, y + 5, 2, 14, BROWN);
  [x, y] = board(g, 7, "#7cc4d8", null);  // a willow
  rect(g, x - 3, y - 4, 6, 23, BROWN); disc(g, x, y - 5, 13, LEAF);
  for (let k = -4; k <= 4; k++) poly(g, [[x + k * 5 - 3, y - 7], [x + k * 5 + 3, y - 7], [x + k * 5.6, y + 15 - Math.abs(k) % 2 * 5]], k % 2 ? "#8fb834" : LEAF);
  [x, y] = board(g, 8, "#f0d060", LEAF);  // a frog
  disc(g, x, y + 5, 13, "#4f9a38"); for (const k of [-1, 1]) { disc(g, x + k * 8, y - 8, 6, "#4f9a38"); disc(g, x + k * 8, y - 8, 3, CREAM); disc(g, x + k * 8, y - 8, 1.6, BROWN); poly(g, [[x + k * 10, y + 8], [x + k * 22, y + 15], [x + k * 8, y + 17]], "#4f9a38"); }
  rect(g, x - 7, y + 5, 14, 2, BROWN);
  [x, y] = board(g, 9, "#d8ecc0", TEAL);  // a dragonfly
  for (const k of [-1, 1]) for (const d of [-9, 1]) poly(g, [[x, y - 3], [x + k * 22, y + d - 4], [x + k * 23, y + d + 2], [x, y + 1]], d < 0 ? "#5fb0d8" : "#3f8fc0");
  rect(g, x - 2, y - 8, 4, 25, RED); disc(g, x, y - 11, 5, RED);
  [x, y] = board(g, 10, "#2a3566", null); // a lantern
  disc(g, x, y + 1, 17, "#5a5590"); poly(g, [[x - 12, y - 8], [x, y - 17], [x + 12, y - 8]], ORANGE); rect(g, x - 9, y - 8, 18, 20, GOLD); rect(g, x - 1, y - 8, 2, 20, RED); rect(g, x - 11, y + 11, 22, 4, ORANGE);
  [x, y] = board(g, 11, "#8fd0e8", DEEP); // a covered bridge
  poly(g, [[x - 25, y - 6], [x - 19, y - 15], [x + 19, y - 15], [x + 25, y - 6]], BROWN); rect(g, x - 22, y - 6, 44, 18, RED); rect(g, x - 8, y - 1, 16, 13, BROWN); for (const k of [-17, 13]) rect(g, x + k, y - 2, 5, 6, GOLD);
  [x, y] = board(g, 12, "#4a8fd0", LEAF); // a sunflower
  rect(g, x - 2, y, 4, 19, "#2f6a2a"); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; disc(g, x + Math.cos(a) * 11, y - 3 + Math.sin(a) * 11, 5, GOLD); } disc(g, x, y - 3, 8, BROWN);
  [x, y] = board(g, 13, "#f8b8d0", null); // a bee
  for (const k of [-5, 6]) disc(g, x + k, y - 9, 8, "#ffffff"); disc(g, x - 8, y + 3, 9, GOLD); disc(g, x + 7, y + 3, 10, GOLD); rect(g, x - 8, y - 6, 15, 18, GOLD); for (const k of [-10, -2, 6]) rect(g, x + k, y - 6, 4, 18, BROWN); disc(g, x + 13, y, 2, BROWN);
  [x, y] = board(g, 14, "#b8dcd0", BROWN); // a pie in a window
  for (const k of [-10, 0, 10]) rect(g, x + k - 1, y - 14, 3, 8, "#ffffff"); disc(g, x, y + 6, 15, ORANGE); rect(g, x - 20, y + 5, 40, 5, "#ffe0a0"); poly(g, [[x - 18, y + 10], [x + 18, y + 10], [x + 13, y + 18], [x - 13, y + 18]], RED);
  [x, y] = board(g, 15, "#1c2a5a", "#3f6fb0"); // the moon
  disc(g, x - 2, y - 4, 13, GOLD); disc(g, x + 5, y - 7, 11, "#1c2a5a"); for (const [a, b] of [[14, -12], [20, 2], [-21, -11]]) rect(g, x + a, y + b, 3, 3, CREAM);
  [x, y] = board(g, 16, ORANGE, DEEP);    // a turtle
  disc(g, x, y + 3, 14, "#2f7a3a"); rect(g, x - 15, y + 5, 31, 6, LEAF); disc(g, x + 18, y + 2, 5, LEAF); for (const k of [-7, 0, 7]) disc(g, x + k, y - 2 - (k ? 0 : 4), 3, GOLD); disc(g, x + 19, y + 1, 1.5, BROWN);
  [x, y] = board(g, 17, "#e8e0b8", "#3f8fc0"); // cattails
  for (const [a, b] of [[-14, -4], [-4, -13], [7, -7], [16, -1]]) { rect(g, x + a, y + b, 2, 24, "#4f8a30"); rect(g, x + a - 2, y + b, 6, 11, "#8a4a24"); }
  g.restore();
  rect(g, 0, 100, 148, 52, BROWN); rect(g, 3, 103, 142, 46, CREAM); panelText(g, "WILLOW CREEK", 74, 115, 134, 19, DEEP); panelText(g, "MILL", 74, 136, 90, 25, RED);
  rect(g, 148, 100, 108, 52, TEAL); rect(g, 151, 103, 102, 46, GOLD); panelText(g, "DUCK", 184, 115, 60, 20, RED); panelText(g, "DERBY", 184, 137, 62, 20, DEEP); disc(g, 234, 127, 15, "#ffffff"); duck(g, 233, 126, 0.62);
}

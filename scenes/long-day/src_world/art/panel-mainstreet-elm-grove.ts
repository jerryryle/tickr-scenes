// Elm Grove's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels. It is one sheet that
// src_world/designs/dress/mainstreet-elm-grove.ts elmPic cuts its pieces from: four lamp banners along the top left, then the signs.
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const MAROON = "#8a1c30", GOLD = "#f2bd3a", CREAM = "#f6ecd2", DARK = "#3a1018";

function rect(g: G, x: number, y: number, w: number, h: number, c: string) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function disc(g: G, x: number, y: number, r: number, c: string) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function poly(g: G, p: [number, number][], c: string) { g.fillStyle = c; g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) g.lineTo(...q); g.closePath(); g.fill(); }
// An owl's face in a mortarboard, `r` half its width.
function owl(g: G, x: number, y: number, r: number, body: string, cap: string) {
  poly(g, [[x - r, y - r * 1.15], [x, y - r * 0.6], [x + r, y - r * 1.15], [x + r, y + r * 0.5], [x, y + r * 1.25], [x - r, y + r * 0.5]], body);
  for (const k of [-1, 1]) { disc(g, x + k * r * 0.46, y, r * 0.47, CREAM); disc(g, x + k * r * 0.4, y, r * 0.24, "#16100c"); }
  poly(g, [[x - r * 0.2, y + r * 0.28], [x + r * 0.2, y + r * 0.28], [x, y + r * 0.75]], "#f08a1c");
  poly(g, [[x - r * 1.35, y - r * 1.15], [x, y - r * 1.65], [x + r * 1.35, y - r * 1.15], [x, y - r * 0.65]], cap);
}
export function paintElmPanel(g: CanvasRenderingContext2D) {
  rect(g, 0, 0, 256, 152, MAROON);
  // The banners, 36 by 100 each: an owl, an E, an elm and a star, on maroon and gold in turn.
  for (let i = 0; i < 4; i++) {
    const x = i * 36, on = i % 2 ? GOLD : MAROON, ink = i % 2 ? MAROON : GOLD;
    rect(g, x, 0, 36, 100, on); rect(g, x, 8, 36, 5, ink); rect(g, x, 84, 36, 8, ink);
    if (i === 0) owl(g, x + 18, 50, 12, GOLD, CREAM);
    if (i === 1) panelText(g, "E", x + 18, 50, 30, 46, ink);
    if (i === 2) { rect(g, x + 16, 52, 5, 24, CREAM); for (const [dx, dy] of [[-7, 0], [7, 0], [0, -10], [0, 2]]) disc(g, x + 18 + dx, 42 + dy, 9, GOLD); }
    if (i === 3) poly(g, Array.from({ length: 10 }, (_, k) => [x + 18 + Math.sin(k * Math.PI / 5) * (k % 2 ? 6 : 15), 49 - Math.cos(k * Math.PI / 5) * (k % 2 ? 6 : 15)] as [number, number]), ink);
  }
  // The lawn and wall signs, 56 by 50 each, in two columns down the right.
  rect(g, 144, 0, 56, 50, MAROON); rect(g, 147, 3, 50, 44, GOLD); panelText(g, "GO", 172, 15, 44, 19, DARK); panelText(g, "OWLS!", 172, 34, 46, 19, MAROON);
  rect(g, 200, 0, 56, 50, GOLD); rect(g, 203, 3, 50, 44, MAROON); owl(g, 228, 29, 13, GOLD, CREAM);
  rect(g, 144, 50, 56, 50, "#1f5a44"); panelText(g, "BOOKS", 172, 66, 48, 18, CREAM); poly(g, [[150, 78], [172, 84], [194, 78], [194, 92], [172, 98], [150, 92]], CREAM); rect(g, 171, 82, 2, 14, DARK);
  rect(g, 200, 50, 56, 50, "#1c2f5c"); disc(g, 228, 72, 15, GOLD); disc(g, 234, 68, 13, "#1c2f5c"); panelText(g, "JAZZ", 228, 92, 46, 13, CREAM);
  // The college's name in a band, and a clock's face beside it.
  rect(g, 0, 100, 204, 52, DARK); rect(g, 3, 103, 198, 46, CREAM); panelText(g, "ELM GROVE", 102, 116, 188, 24, MAROON); panelText(g, "COLLEGE", 102, 138, 150, 18, DARK);
  rect(g, 204, 100, 52, 52, "#d8cdb4"); disc(g, 230, 126, 25, "#2a2420"); disc(g, 230, 126, 22, "#fff4d0");
  for (let k = 0; k < 12; k++) disc(g, 230 + Math.sin(k * Math.PI / 6) * 18, 126 - Math.cos(k * Math.PI / 6) * 18, k % 3 ? 1.3 : 2.4, "#2a2420");
  poly(g, [[228, 128], [231, 128], [233, 110], [230, 107], [227, 110]], "#2a2420"); poly(g, [[229, 128], [229, 124], [243, 119], [244, 122]], "#2a2420"); disc(g, 230, 126, 3, MAROON);
}

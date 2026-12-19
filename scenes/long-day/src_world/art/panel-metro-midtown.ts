// Midtown's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels. Its four frames are three
// show posters, three more, a chorus in silhouette on a lit blind, and a board of titles. The city shows
// each frame whole and in its parts too (src/city-metro/midtown-dress.ts MID_PIC), so a part stands alone.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H as H, FRAME_W as W, panelFrame, panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const CREAM = "#fff3d6", INK = "#1d1a20", GOLD = "#f6b92e", RED = "#d8202a", BLUE = "#1d2f8a", PLUM = "#7a2a94", GREEN = "#12705a", PINK = "#ff8fb0";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, a0, a1); g.fill(); };
const star = (g: G, c: string, x: number, y: number, r: number) => poly(g, c, Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }).flat());
// One poster, a third of a frame: its ground, its border and its title along the foot.
function poster(g: G, i: number, ground: string, edge: string, title: string, paint: (w: number) => void) {
  const w = W / 3;
  g.save(); g.translate(i * w, 0); g.beginPath(); g.rect(0, 0, w, H); g.clip();
  rect(g, ground, 0, 0, w, H); paint(w);
  rect(g, edge, 0, H - 16, w, 16); panelText(g, title, w / 2, H - 8, w - 6, 13, edge === INK ? CREAM : INK);
  for (const [x, y, p, q] of [[0, 0, w, 2], [0, 0, 2, H], [w - 2, 0, 2, H], [0, H - 2, w, 2]]) rect(g, edge, x, y, p, q);
  g.restore();
}
// A mask, laughing (k 1) or weeping (k -1).
function mask(g: G, c: string, x: number, y: number, k: number) {
  disc(g, c, x, y, 12); poly(g, c, [x - 12, y - 2, x + 12, y - 2, x + 8, y + 13, x, y + 18, x - 8, y + 13]);
  for (const e of [-5, 5]) poly(g, INK, [x + e - 3.5, y - 2 - k, x + e, y - 5 + k, x + e + 3.5, y - 2 - k, x + e, y]);
  if (k > 0) disc(g, INK, x, y + 5, 7, 0, Math.PI); else disc(g, INK, x, y + 13, 7, Math.PI, Math.PI * 2);
}

export function paintMidPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {
    poster(g, 0, RED, CREAM, "FACES", () => { mask(g, GOLD, 16, 18, 1); mask(g, CREAM, 28, 38, -1); });
    poster(g, 1, GOLD, INK, "ABRA!", (w) => {   // a rabbit out of a hat
      for (const k of [-1, 1]) { poly(g, CREAM, [w / 2 + k * 2, 22, w / 2 + k * 5, 4, w / 2 + k * 9, 6, w / 2 + k * 7, 24]); }
      disc(g, CREAM, w / 2, 26, 9); for (const k of [-3.5, 3.5]) disc(g, INK, w / 2 + k, 25, 1.6); disc(g, PINK, w / 2, 29, 1.8);
      poly(g, INK, [w / 2 - 13, 35, w / 2 + 13, 35, w / 2 + 10, 58, w / 2 - 10, 58]); rect(g, INK, w / 2 - 18, 33, 36, 4); rect(g, RED, w / 2 - 12, 39, 24, 5);
    });
    poster(g, 2, BLUE, GOLD, "MOON", (w) => {
      disc(g, GOLD, w / 2 - 1, 30, 17); disc(g, BLUE, w / 2 + 7, 25, 14);
      for (const [x, y, r] of [[32, 12, 5], [34, 44, 4], [8, 8, 3]]) star(g, CREAM, x, y, r);
    });
  });
  panelFrame(g, 1, (g) => {
    poster(g, 0, PLUM, GOLD, "KICKS", (w) => {   // two dancers' legs under a frill
      for (let i = 0; i < 6; i++) disc(g, i % 2 ? RED : PINK, 5 + i * 6.8, 12, 6);
      rect(g, PINK, 0, 0, w, 10);
      poly(g, CREAM, [12, 16, 19, 16, 18, 52, 13, 52]); poly(g, CREAM, [22, 16, 28, 19, 39, 38, 34, 41]);
      poly(g, RED, [11, 50, 19, 50, 21, 57, 10, 57]); poly(g, RED, [33, 40, 39, 36, 41, 45, 36, 47]);
    });
    poster(g, 1, GREEN, CREAM, "MEOW", (w) => {   // a cat in a bow tie
      disc(g, INK, w / 2, 29, 14); for (const k of [-1, 1]) { poly(g, INK, [w / 2 + k * 3, 18, w / 2 + k * 13, 8, w / 2 + k * 14, 26]); disc(g, GOLD, w / 2 + k * 6, 27, 4); rect(g, INK, w / 2 + k * 6 - 1, 23, 2, 8); poly(g, RED, [w / 2, 48, w / 2 + k * 14, 41, w / 2 + k * 14, 56]); }
      disc(g, PINK, w / 2, 34, 2); disc(g, RED, w / 2, 48, 4);
    });
    poster(g, 2, "#0f8fb8", INK, "SWAN", (w) => {
      rect(g, BLUE, 0, 48, w, 14); disc(g, CREAM, 24, 41, 12, Math.PI * 0.9, Math.PI * 2.1); poly(g, CREAM, [13, 40, 37, 30, 36, 49, 15, 49]);
      poly(g, CREAM, [13, 44, 18, 42, 14, 20, 9, 20]); disc(g, CREAM, 13, 18, 6); poly(g, "#ff8a1e", [8, 16, 1, 21, 9, 21]); disc(g, INK, 12, 17, 1.4);
    });
  });
  // Each quarter of this frame is one player in a lit window.
  panelFrame(g, 2, (g) => {
    rect(g, "#ffc85a", 0, 0, W, H); rect(g, "#ffe29a", 0, 14, W, 40);
    const body = (x: number) => { disc(g, INK, x, 17, 5.5); poly(g, INK, [x - 5, 23, x + 5, 23, x + 4, 42, x - 4, 42]); };
    const legs = (x: number, p: number[]) => poly(g, INK, p.map((v, i) => (i % 2 ? v : x + v)));
    body(16); rect(g, INK, 11, 4, 10, 9); rect(g, INK, 8, 11, 16, 2); legs(16, [-4, 40, 1, 40, 0, 73, -5, 73]); legs(16, [0, 37, 4, 42, 15, 24, 12, 20]); legs(16, [-5, 23, -14, 33, -12, 35, -4, 29]); legs(16, [5, 23, 13, 12, 15, 14, 5, 29]);
    body(48); disc(g, INK, 55, 52, 9); disc(g, INK, 55, 40, 6.5); rect(g, INK, 54, 14, 3, 40); legs(48, [-5, 40, 5, 40, 12, 73, -8, 73]); legs(48, [4, 24, 14, 40, 12, 43, 0, 31]); poly(g, INK, [40, 47, 63, 43, 63, 45, 40, 49]);   // a cellist
    body(80); legs(80, [-4, 38, 4, 38, 12, 73, -12, 73]); rect(g, INK, 91, 26, 2, 48); disc(g, INK, 91, 25, 3.5); legs(80, [4, 24, 11, 32, 9, 35, 2, 30]); legs(80, [-5, 23, -14, 14, -12, 11, -3, 23]);   // a singer
    body(112); poly(g, INK, [112, 34, 127, 45, 97, 45]); legs(112, [-3, 44, 1, 44, 0, 74, -2, 74]); legs(112, [1, 44, 6, 44, 10, 58, 1, 66]); legs(112, [-5, 24, -9, 3, -6, 2, -1, 23]); legs(112, [5, 24, 9, 3, 6, 2, 1, 23]);   // a dancer on her toes
    for (let i = 0; i < 4; i++) { rect(g, "#7d141b", i * 32, 0, 1.5, H); rect(g, "#7d141b", i * 32 + 30.5, 0, 1.5, H); }
  });
  // Five rows: four titles, and three short words.
  panelFrame(g, 3, (g) => {
    rect(g, CREAM, 0, 0, W, H);
    ["THE GILDED OWL", "SEVEN LAMPS", "NINE BLUE HATS", "ELEPHANT WALTZ"].forEach((t, i) => panelText(g, t, W / 2, i * 15 + 8, W - 8, 15, i % 2 ? RED : INK));
    ["TICKETS", "TONIGHT", "HOORAY!"].forEach((t, i) => { rect(g, [RED, INK, PLUM][i], i * W / 3, 61, W / 3, 15); panelText(g, t, (i + 0.5) * W / 3, 69, W / 3 - 5, 12, CREAM); });
  });
}

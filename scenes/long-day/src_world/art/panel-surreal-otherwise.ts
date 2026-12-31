// Otherwise's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: eight notices of its courts and its trades, four to a row, each
// 64 by 76 pixels. The town shows two at a time on its notice boards (src_world/designs/dress/surreal-otherwise.ts). Its history says what
// each is about (docs/histories/otherwise.md), and their inks keep to its Colour Law.
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const INK = "#26282b", PAPER = "#e6dcc2", BUFF = "#d3c19a", OXBLOOD = "#6e2f2a", OCHRE = "#b8894a", SLATE = "#4b5563", BOTTLE = "#2c3f35";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, a0, a1); g.fill(); };
// One notice: its paper, a band with the heading, a picture in the 60 by 34 pixels from (2, 18), and two lines of print.
function notice(g: G, i: number, paper: string, ink: string, head: string, lines: [string, string], picture: () => void) {
  g.save(); g.translate(i % 4 * 64, (i >> 2) * 76); g.beginPath(); g.rect(0, 0, 64, 76); g.clip();
  rect(g, INK, 0, 0, 64, 76); rect(g, paper, 2, 2, 60, 72); rect(g, ink, 2, 2, 60, 15);
  panelText(g, head, 32, 10, 54, 12, PAPER); picture();
  panelText(g, lines[0], 32, 59, 54, 9.5, INK); panelText(g, lines[1], 32, 68, 54, 9.5, INK);
  g.restore();
}

export function paintOtwPanel(g: CanvasRenderingContext2D) {
  // A stair that arrives where it began, in contempt since 1888.
  notice(g, 0, PAPER, OXBLOOD, "HEARING", ["THE STAIR", "TO BE HEARD"], () => {
    for (let k = 0; k < 5; k++) { rect(g, SLATE, 8 + k * 5, 45 - k * 5, 5, 5 + k * 5); rect(g, OCHRE, 8 + k * 5, 45 - k * 5, 5, 1.6); rect(g, SLATE, 51 - k * 5, 45 - k * 5, 5, 5 + k * 5); rect(g, OCHRE, 51 - k * 5, 45 - k * 5, 5, 1.6); }
    poly(g, SLATE, [32, 18, 37, 24, 27, 24]);
  });
  // Tranter's morning, which went into the valley.
  notice(g, 1, BUFF, SLATE, "LOST", ["ONE MORNING", "IN A VALLEY"], () => {
    poly(g, BOTTLE, [2, 24, 14, 26, 32, 46, 50, 26, 62, 24, 62, 52, 2, 52]); disc(g, OCHRE, 32, 33, 8); disc(g, PAPER, 32, 33, 5.6);
  });
  // The baker's sign, and what the baker sells.
  notice(g, 2, PAPER, BOTTLE, "UMBRELLAS", ["FRESH DAILY", "SLICED"], () => {
    disc(g, OCHRE, 20, 34, 11, Math.PI, 0); disc(g, OCHRE, 44, 34, 11, Math.PI, 0); rect(g, OCHRE, 9, 33, 46, 14); rect(g, "#8a5a30", 9, 45, 46, 3); rect(g, OCHRE, 20, 23, 24, 12);
    for (const x of [20, 32, 44]) poly(g, "#e2c489", [x - 3, 28, x + 1, 28, x + 4, 40, x, 40]);
  });
  // The hands' glove, which was one pace to the left.
  notice(g, 3, BUFF, OXBLOOD, "FOUND", ["ONE GLOVE", "9 M LONG"], () => {
    for (const [x, y] of [[19, 26], [26, 22], [33, 22], [40, 26]]) { disc(g, OXBLOOD, x + 2.5, y, 2.5); rect(g, OXBLOOD, x, y, 5, 14); }
    rect(g, OXBLOOD, 19, 34, 26, 11); poly(g, OXBLOOD, [45, 36, 51, 28, 55, 31, 45, 45]); rect(g, PAPER, 19, 46, 26, 4);
  });
  // A house whose inside and outside are held turn and turn about.
  notice(g, 4, PAPER, OCHRE, "TO LET", ["OUTSIDE ONLY", "NO STAIRS UP"], () => {
    rect(g, SLATE, 21, 20, 22, 31); rect(g, INK, 23, 22, 18, 29); poly(g, OXBLOOD, [23, 22, 34, 25, 34, 49, 23, 51]); disc(g, OCHRE, 31.5, 37, 1.4); rect(g, SLATE, 10, 50, 44, 2);
  });
  // The afternoon that the Hands had struck out in 1919.
  notice(g, 5, BUFF, BOTTLE, "NOTICE", ["AFTERNOON", "STRUCK OUT"], () => {
    disc(g, INK, 32, 35, 16); disc(g, PAPER, 32, 35, 14);
    for (let k = 0; k < 7; k++) { const a = k * Math.PI / 6 + Math.PI; disc(g, INK, 32 + Math.sin(a) * 11, 35 - Math.cos(a) * 11, 1.5); }
    poly(g, OXBLOOD, [31, 34, 33, 34, 33, 25, 31, 25]); poly(g, OXBLOOD, [31, 36, 32, 34, 23, 31, 22, 33]);
  });
  // The only witness in the Council v. A Hat and an Apple.
  notice(g, 6, PAPER, SLATE, "WANTED", ["A WITNESS", "WITH NO HAT"], () => {
    disc(g, INK, 32, 34, 11, Math.PI, 0); rect(g, INK, 21, 33, 22, 6); rect(g, OXBLOOD, 21, 36, 22, 3); rect(g, INK, 14, 39, 36, 3); rect(g, OCHRE, 24, 44, 16, 2); for (const x of [25, 37]) rect(g, OCHRE, x, 45, 2, 7);
  });
  // The marble that stood on a gradient until it was held to be level.
  notice(g, 7, BUFF, OXBLOOD, "ALL ROADS", ["ARE LEVEL", "BY ORDER"], () => {
    poly(g, SLATE, [6, 51, 58, 51, 58, 28]); disc(g, INK, 36, 31, 6); disc(g, PAPER, 34, 29, 1.8);
  });
}

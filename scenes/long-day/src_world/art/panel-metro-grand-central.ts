// Grand Central's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: a departure board, four
// travel posters, a carriage and a locomotive from the side, two arched windows, a clock, a locomotive from
// the front and a stack of luggage. The city shows each part alone (src_world/designs/dress/metro-grand-central.ts
// GCT_PIC, which says where each one is).
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const CREAM = "#f6e8c4", INK = "#1c1f22", GOLD = "#f0b53a", MAROON = "#8a2230", GREEN = "#1f5a44", COPPER = "#63a892", AMBER = "#ffc45c", STONE = "#b7a37a", NIGHT = "#10687a";
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const disc = (g: G, c: string, x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, a0, a1); g.fill(); };
const bar = (g: G, c: string, x0: number, y0: number, x1: number, y1: number, w: number) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / l * w / 2, ny = -(x1 - x0) / l * w / 2; poly(g, c, [x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny]); };
// One part w by h with its top left corner at (x, y), clipped to it.
function part(g: G, x: number, y: number, w: number, h: number, paint: () => void) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); paint(); g.restore(); }
function poster(g: G, i: number, title: string, paint: () => void) {
  part(g, 104 + i * 38, 0, 38, 60, () => {
    paint(); rect(g, i % 2 ? GREEN : MAROON, 0, 46, 38, 14); panelText(g, title, 19, 53, 33, 12, CREAM);
    for (const [x, y, w, h] of [[0, 0, 38, 2], [0, 58, 38, 2], [0, 0, 2, 60], [36, 0, 2, 60]]) rect(g, GOLD, x, y, w, h);
  });
}
// An arched opening 44 by 52 in a stone surround.
const arch = (g: G, c: string, r: number) => { disc(g, c, 22, 22, r); rect(g, c, 22 - r, 22, r * 2, 30); };

export function paintGctPanel(g: CanvasRenderingContext2D) {
  part(g, 0, 0, 104, 60, () => {
    rect(g, GREEN, 0, 0, 104, 60); rect(g, INK, 3, 14, 98, 43); panelText(g, "DEPARTURES", 52, 8, 80, 11, CREAM);
    [["9:05", "PINE PEAK", "4"], ["9:20", "SEA CLIFF", "7"], ["9:41", "LAKE VIEW", "2"]].forEach((r, i) => {
      const y = 22 + i * 14; rect(g, "#2c3236", 5, y - 6, 94, 12);
      panelText(g, r[0], 17, y, 22, 11, GOLD); panelText(g, r[1], 57, y, 50, 11, CREAM); disc(g, i === 1 ? "#d8402e" : COPPER, 91, y, 5); panelText(g, r[2], 91, y, 7, 9, CREAM);
    });
  });
  poster(g, 0, "COAST", () => { rect(g, "#5cc0dc", 0, 0, 38, 24); disc(g, "#ffdc6a", 28, 12, 7); rect(g, "#1a7fa8", 0, 24, 38, 12); poly(g, "#f2cf86", [0, 46, 0, 33, 38, 41, 38, 46]); poly(g, CREAM, [9, 28, 9, 9, 20, 28]); poly(g, "#e8563a", [7, 28, 7, 13, 1, 28]); poly(g, MAROON, [2, 30, 21, 30, 17, 34, 6, 34]); });
  poster(g, 1, "PEAKS", () => { rect(g, "#ffb860", 0, 0, 38, 46); disc(g, "#e8563a", 12, 17, 8); poly(g, "#4a6fa0", [-4, 38, 14, 12, 26, 38]); poly(g, "#2f4f80", [10, 40, 27, 8, 44, 40]); poly(g, CREAM, [27, 8, 22, 18, 26, 16, 29, 19, 32, 17]); poly(g, CREAM, [14, 12, 10, 18, 14, 17, 17, 19]); rect(g, GREEN, 0, 36, 38, 10); for (const x of [4, 11, 33]) poly(g, "#123c2e", [x - 4, 42, x, 29, x + 4, 42]); });
  poster(g, 2, "CITY", () => { rect(g, "#1d3a66", 0, 0, 38, 46); disc(g, CREAM, 29, 9, 5); for (const [x, w, y] of [[2, 8, 22], [11, 7, 12], [19, 9, 18], [29, 8, 25]]) { rect(g, "#0e2038", x, y, w, 30); for (let j = y + 3; j < 44; j += 5) for (let k = x + 1; k < x + w - 2; k += 3) rect(g, AMBER, k, j, 2, 2); } poly(g, "#0e2038", [11, 12, 14.5, 4, 18, 12]); });
  poster(g, 3, "LAKES", () => { rect(g, "#bfe4d8", 0, 0, 38, 46); disc(g, CREAM, 10, 10, 5); poly(g, COPPER, [0, 26, 10, 14, 22, 24, 32, 12, 38, 20, 38, 28, 0, 28]); rect(g, "#2c8fb0", 0, 27, 38, 19); poly(g, "#d8402e", [8, 36, 31, 36, 27, 41, 12, 41]); disc(g, INK, 20, 31, 3); poly(g, "#e8a030", [16, 36, 18, 33, 23, 33, 25, 36]); bar(g, CREAM, 25, 29, 31, 43, 1.5); });
  // The carriage repeats along a wall: five windows with someone in most of them.
  part(g, 0, 60, 160, 40, () => {
    rect(g, MAROON, 0, 0, 160, 40); rect(g, COPPER, 0, 0, 160, 4); rect(g, CREAM, 0, 7, 160, 17); rect(g, GOLD, 0, 26, 160, 2); rect(g, INK, 0, 34, 160, 6);
    for (let i = 0; i < 5; i++) {
      const x = 5 + i * 31; rect(g, INK, x - 1, 7, 26, 17); rect(g, AMBER, x, 8, 24, 15); rect(g, MAROON, x, 8, 3, 8); rect(g, MAROON, x + 21, 8, 3, 8);
      if (i === 3) continue;
      const m = x + 12, c = ["#1d3a66", GREEN, "#5a2a5c", "", INK][i]; disc(g, "#c07a50", m, 14, 3.6); poly(g, c, [m - 7, 23, m - 4, 18, m + 4, 18, m + 7, 23]);
      if (i === 0) { rect(g, INK, m - 5, 10.5, 10, 1.6); rect(g, INK, m - 3, 7.5, 6, 4); } else if (i === 1) poly(g, "#d8402e", [m - 5, 12, m, 7.5, m + 5, 12]); else if (i === 2) disc(g, INK, m, 12, 3.8, Math.PI, 0); else { rect(g, CREAM, m + 3, 16, 7, 6); }
    }
    for (const x of [14, 34, 126, 146]) { disc(g, "#555b60", x, 35, 4.6); disc(g, CREAM, x, 35, 1.6); }
  });
  // The locomotive runs to the left, so that the carriages follow on its right.
  part(g, 160, 60, 96, 40, () => {
    rect(g, "#2f6f8c", 0, 0, 96, 40); rect(g, "#24566e", 0, 30, 96, 10);
    for (const [x, y, r] of [[22, 3, 5], [32, 1, 6], [44, 2, 6]]) disc(g, "#dfe6e2", x, y, r);
    rect(g, GREEN, 10, 12, 48, 14); disc(g, GREEN, 11, 19, 7); disc(g, GOLD, 8, 18, 2.6); rect(g, INK, 14, 4, 6, 9); rect(g, INK, 12.5, 3, 9, 2.5); disc(g, GOLD, 32, 12, 4.5); disc(g, GOLD, 45, 12, 3.5);
    for (const x of [24, 38, 52]) rect(g, GOLD, x, 12, 1.5, 14);
    rect(g, MAROON, 58, 5, 20, 23); rect(g, INK, 55, 3, 26, 3); rect(g, AMBER, 62, 9, 11, 8); rect(g, MAROON, 80, 13, 16, 15); rect(g, INK, 82, 10, 14, 4);
    rect(g, INK, 6, 26, 90, 4); poly(g, "#d8402e", [9, 27, 9, 36, 0, 36]);
    for (const x of [34, 47, 60]) { disc(g, "#d8402e", x, 31, 6.5); disc(g, "#24566e", x, 31, 4.4); disc(g, "#d8402e", x, 31, 2); rect(g, "#d8402e", x - 5, 30.3, 10, 1.4); } for (const x of [17, 76, 88]) disc(g, "#d8402e", x, 34, 3.6);
    rect(g, CREAM, 32, 31.5, 30, 1.6); rect(g, GOLD, 0, 37.6, 96, 1.4);
  });
  part(g, 0, 100, 44, 52, () => {
    rect(g, GREEN, 0, 0, 44, 52); arch(g, STONE, 21); arch(g, INK, 17.5); arch(g, AMBER, 16.5); disc(g, "#ffe2a0", 22, 24, 8, Math.PI, 0); rect(g, "#ffe2a0", 14, 24, 16, 28);
    for (const a of [0.2, 0.4, 0.6, 0.8]) bar(g, INK, 22, 22, 22 - Math.cos(a * Math.PI) * 17, 22 - Math.sin(a * Math.PI) * 17, 1.5);
    disc(g, INK, 22, 22, 5, Math.PI, 0); for (const y of [21, 36]) rect(g, INK, 5, y, 34, 2); for (const x of [13, 21, 29]) rect(g, INK, x, 22, 1.8, 30);
  });
  // The station's ceiling of stars, seen through an arch.
  part(g, 44, 100, 44, 52, () => {
    rect(g, MAROON, 0, 0, 44, 52); arch(g, STONE, 21); arch(g, GOLD, 17.5); arch(g, NIGHT, 16);
    const S = [[12, 20], [18, 12], [27, 13], [32, 22], [25, 29], [15, 31], [11, 41], [22, 43], [33, 38]];
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [4, 8]]) bar(g, "#7fc0b4", S[a][0], S[a][1], S[b][0], S[b][1], 0.9);
    S.forEach(([x, y], i) => { const r = i % 3 ? 2.4 : 3.6; poly(g, "#ffd873", [x, y - r, x + r * 0.35, y - r * 0.35, x + r, y, x + r * 0.35, y + r * 0.35, x, y + r, x - r * 0.35, y + r * 0.35, x - r, y, x - r * 0.35, y - r * 0.35]); });
  });
  part(g, 88, 100, 52, 52, () => {
    rect(g, GREEN, 0, 0, 52, 52); for (const x of [5, 47]) for (const y of [5, 47]) disc(g, GOLD, x, y, 2.6);
    disc(g, GOLD, 26, 26, 24.5); disc(g, MAROON, 26, 26, 22); disc(g, "#fff0cc", 26, 26, 19);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 3 ? 15.5 : 13; bar(g, INK, 26 + Math.sin(a) * r, 26 - Math.cos(a) * r, 26 + Math.sin(a) * 18, 26 - Math.cos(a) * 18, i % 3 ? 1.8 : 3); }
    bar(g, INK, 27.5, 28.5, 17, 20, 4); bar(g, INK, 25, 28, 34.5, 13, 2.8); disc(g, MAROON, 26, 26, 3);
  });
  part(g, 140, 100, 52, 52, () => {
    rect(g, "#31404a", 0, 0, 52, 52); poly(g, "#4e626c", [0, 52, 18, 0, 34, 0, 52, 52]);
    rect(g, "#d8402e", 3, 38, 46, 7); for (const x of [10, 42]) { disc(g, "#8d9296", x, 41.5, 4.6); disc(g, INK, x, 41.5, 2.2); } rect(g, INK, 9, 45, 8, 7); rect(g, INK, 35, 45, 8, 7);
    rect(g, INK, 21, 1, 10, 8); rect(g, GOLD, 19, 1, 14, 2.5); disc(g, GREEN, 26, 22, 17.5); disc(g, GOLD, 26, 22, 14); disc(g, INK, 26, 22, 12.5); rect(g, "#8d9296", 14.5, 24, 23, 1.6); rect(g, "#8d9296", 21, 12, 1.6, 21);
    disc(g, GOLD, 26, 20, 6.4); disc(g, "#fff6d8", 26, 20, 4.8); for (const x of [5, 47]) { disc(g, GOLD, x, 33, 4); disc(g, "#fff0b0", x, 33, 2.6); }
  });
  part(g, 192, 100, 64, 52, () => {
    rect(g, "#24566e", 0, 0, 64, 52); rect(g, "#1a4356", 0, 44, 64, 8);
    // (Broad cases, flat on each other: tall ones with round labels read as toy soldiers across a street.)
    const bag = (x: number, y: number, w: number, h: number, c: string, t: string) => { rect(g, c, x, y, w, h); rect(g, t, x, y + h / 2 - 1, w, 1.6); for (const k of [0, 1]) rect(g, t, x + k * (w - 4), y, 4, h); rect(g, GOLD, x + w / 2 - 3, y + h / 2 - 2, 6, 4); };
    bag(3, 31, 58, 16, MAROON, GOLD); bag(8, 18, 46, 12, "#c8792c", INK); bag(15, 7, 32, 10, GREEN, CREAM);
    rect(g, INK, 25, 3, 12, 2); rect(g, INK, 25, 3, 2, 4); rect(g, INK, 35, 3, 2, 4);
  });
}

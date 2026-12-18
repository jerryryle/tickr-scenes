// Saguaro Springs's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: a sheet of the
// murals, doors, shop windows and signs its walls are dressed with. Each piece's place on the sheet is
// in src/city-desert/saguaro-springs-dress.ts SAG_ART.
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

type SagG = CanvasRenderingContext2D;
const SAG_INK = "#3a2418", SAG_TURQ = "#1fa39a", SAG_AZURE = "#1c6fc0", SAG_SAND = "#e9c38a";
const sagFill = (g: SagG, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const sagPoly = (g: SagG, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const sagDot = (g: SagG, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
function sagAt(g: SagG, x: number, y: number, w: number, h: number, paint: () => void) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); paint(); g.restore();
}
function sagSaguaro(g: SagG, x: number, y: number, h: number, c: string) {
  const w = h * 0.14;
  sagFill(g, c, x - w / 2, y - h, w, h); sagDot(g, c, x, y - h, w / 2);
  for (const [k, lo, hi] of [[-1, 0.42, 0.78], [1, 0.3, 0.66]]) {
    const ax = x + k * w * 1.9;
    sagFill(g, c, Math.min(x, ax), y - h * lo - w * 0.7, Math.abs(ax - x), w * 0.7);
    sagFill(g, c, ax - w * 0.36, y - h * hi, w * 0.72, h * (hi - lo) + w * 0.5); sagDot(g, c, ax, y - h * hi, w * 0.36);
  }
}
// A frame of tiles round a mural.
function sagTiles(g: SagG, w: number, h: number) {
  for (let x = 0; x < w; x += 5) for (const y of [0, h - 4]) sagFill(g, (x / 5) % 2 ? "#f6ead0" : SAG_AZURE, x, y, 5, 4);
  for (let y = 4; y < h - 4; y += 5) for (const x of [0, w - 4]) sagFill(g, Math.round(y / 5) % 2 ? "#f6ead0" : SAG_AZURE, x, y, 4, 5);
}
// The glass of a shop or a house, lamplit, in a blue frame, under an arch.
function sagWindow(g: SagG, w: number, h: number, frame: string, goods: (g: SagG) => void) {
  const r = h * 0.3, arch = (m: number) => { g.beginPath(); g.moveTo(m, h - m); g.lineTo(m, r + m); g.quadraticCurveTo(m, m, w / 2, m); g.quadraticCurveTo(w - m, m, w - m, r + m); g.lineTo(w - m, h - m); g.closePath(); };
  sagFill(g, "#f3e3c4", 0, 0, w, h);
  g.fillStyle = frame; arch(1); g.fill();
  g.save(); arch(5); g.clip();
  const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, "#f2a94a"); l.addColorStop(1, "#b5622a"); g.fillStyle = l; g.fillRect(0, 0, w, h);
  goods(g); g.restore();
  sagFill(g, frame, w / 2 - 1.5, 4, 3, h - 8); sagFill(g, "#7a4a2c", 0, h - 4, w, 4);
}

export function paintSagPanel(g: CanvasRenderingContext2D) {
  sagFill(g, "#d8b083", 0, 0, 256, 152);
  // Sunrise over the blue range.
  sagAt(g, 0, 0, 100, 62, () => {
    sagFill(g, "#ffd36a", 0, 0, 100, 62);
    for (let i = 0; i < 18; i++) { const a = Math.PI + i * Math.PI / 17, b = a + Math.PI / 34; sagPoly(g, i % 2 ? "#ff7a3c" : "#f2478a", [50, 44, 50 + Math.cos(a) * 90, 44 + Math.sin(a) * 90, 50 + Math.cos(b) * 90, 44 + Math.sin(b) * 90]); }
    sagDot(g, "#fff3c0", 50, 42, 17); sagDot(g, "#ffc02e", 50, 42, 14);
    sagPoly(g, "#4a5fae", [0, 44, 14, 32, 26, 41, 40, 34, 55, 45, 70, 33, 84, 42, 100, 31, 100, 62, 0, 62]);
    sagPoly(g, SAG_TURQ, [0, 50, 22, 45, 50, 51, 78, 45, 100, 50, 100, 62, 0, 62]);
    sagSaguaro(g, 18, 60, 34, "#14603f"); sagSaguaro(g, 84, 60, 28, "#14603f"); sagSaguaro(g, 66, 60, 15, "#1b7a4c");
    sagTiles(g, 100, 62);
  });
  // A roadrunner at full tilt.
  sagAt(g, 102, 0, 100, 62, () => {
    sagFill(g, "#17a3a0", 0, 0, 100, 62); sagDot(g, "#ffd23a", 80, 16, 10);
    sagPoly(g, "#e8743a", [0, 40, 20, 30, 34, 38, 52, 28, 74, 38, 100, 30, 100, 62, 0, 62]); sagFill(g, SAG_SAND, 0, 48, 100, 14);
    sagPoly(g, SAG_INK, [6, 20, 12, 15, 46, 30, 42, 37]); sagPoly(g, "#f4ead8", [12, 20, 15, 18, 42, 31, 41, 34]);
    sagPoly(g, SAG_INK, [34, 30, 52, 24, 66, 28, 64, 38, 46, 42, 36, 38]); sagPoly(g, "#a9652f", [40, 31, 54, 27, 58, 33, 46, 38]);
    sagPoly(g, SAG_INK, [60, 30, 70, 14, 78, 16, 68, 36]); sagDot(g, SAG_INK, 75, 16, 5.5); sagPoly(g, SAG_INK, [64, 8, 78, 11, 74, 17]); sagPoly(g, "#f0c030", [79, 13, 94, 17, 79, 19]);
    sagDot(g, "#ff5a3c", 76, 15, 2);
    g.strokeStyle = SAG_INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(50, 40); g.lineTo(40, 48); g.lineTo(30, 47); g.moveTo(54, 40); g.lineTo(64, 48); g.lineTo(70, 55); g.stroke();
    sagTiles(g, 100, 62);
  });
  // A house's arched blue door, and a shop's glazed one.
  for (const [x, c, hi, glass] of [[204, "#1f66b4", "#3f8ad6", false], [231, "#168f88", "#35b8ae", true]] as const) sagAt(g, x, 0, 25, 62, () => {
    sagFill(g, "#f3e3c4", 0, 0, 25, 62);
    g.fillStyle = "#5a3a24"; g.beginPath(); g.moveTo(1, 62); g.lineTo(1, 13); g.quadraticCurveTo(2, 1, 12.5, 1); g.quadraticCurveTo(23, 1, 24, 13); g.lineTo(24, 62); g.closePath(); g.fill();
    g.fillStyle = c; g.beginPath(); g.moveTo(3, 62); g.lineTo(3, 14); g.quadraticCurveTo(4, 3, 12.5, 3); g.quadraticCurveTo(21, 3, 22, 14); g.lineTo(22, 62); g.closePath(); g.fill();
    if (glass) { sagFill(g, "#f7b757", 6, 13, 13, 27); sagFill(g, c, 12, 13, 1.5, 27); } else for (const y of [14, 37]) for (const px of [5, 13.5]) { sagFill(g, hi, px, y, 6.5, 19); sagFill(g, c, px + 1.5, y + 2, 3.5, 15); }
    sagDot(g, "#ffd23a", 19, 44, 1.6);
  });
  // Pots and flowers in one shop's window, loaves and books in the other's, and a house's window box.
  sagAt(g, 0, 64, 56, 48, () => sagWindow(g, 56, 48, SAG_AZURE, (q) => {
    sagFill(q, "#7a4a2c", 0, 37, 56, 3);
    for (const [x, c, f] of [[12, "#b5443a", "#ff5fa2"], [23, "#1c8f88", "#ffd23a"], [35, "#e9e0c8", "#ff7a3c"], [46, "#2a5fa8", "#ff5fa2"]] as const) { sagDot(q, "#2f7a3a", x, 23, 5); sagDot(q, f, x - 2, 20, 2.6); sagDot(q, f, x + 3, 23, 2.4); sagPoly(q, c, [x - 5, 28, x + 5, 28, x + 3, 37, x - 3, 37]); }
  }));
  sagAt(g, 58, 64, 56, 48, () => sagWindow(g, 56, 48, SAG_TURQ, (q) => {
    for (const y of [23, 38]) sagFill(q, "#6a3f26", 0, y, 56, 2.5);
    ["#c0392b", "#1c6fc0", "#f2e2c4", "#17a3a0", "#e8a02a", "#8a3a78", "#c0392b", "#f2e2c4"].forEach((c, i) => sagFill(q, c, 8 + i * 5, 12 + (i % 3) * 1.5, 4, 11));
    for (const x of [13, 25, 37, 48]) { sagDot(q, "#e3b064", x, 34, 4.6); sagDot(q, "#f6d69a", x - 1, 32.5, 2); }
  }));
  sagAt(g, 116, 64, 36, 48, () => {
    sagWindow(g, 36, 42, SAG_AZURE, (q) => { sagFill(q, "#f7d9a0", 4, 0, 6, 42); sagFill(q, "#f7d9a0", 26, 0, 6, 42); });
    sagFill(g, "#8a4a2c", 1, 40, 34, 8); for (let i = 0; i < 9; i++) { sagDot(g, "#3f8a46", 3 + i * 3.8, 40, 2.6); sagDot(g, ["#ff5fa2", "#ffd23a", "#ff5a3c"][i % 3], 4 + i * 3.6, 38, 2); }
  });
  // Cactus flowers, and a lizard basking.
  sagAt(g, 154, 64, 50, 48, () => {
    sagFill(g, "#f7c64a", 0, 0, 50, 48);
    for (const [x, y, r] of [[15, 36, 11], [34, 37, 12], [24, 20, 11]]) { sagDot(g, "#1f7a4a", x, y, r); sagDot(g, "#34a064", x - 1.5, y - 1.5, r - 3); }
    for (const [x, y, r] of [[24, 8, 8], [8, 24, 6.5], [41, 22, 7.5]]) { for (let i = 0; i < 7; i++) sagDot(g, i % 2 ? "#ff5fa2" : "#e0247a", x + Math.cos(i * 0.9) * r * 0.6, y + Math.sin(i * 0.9) * r * 0.6, r * 0.45); sagDot(g, "#ffe27a", x, y, r * 0.35); }
  });
  sagAt(g, 206, 64, 50, 48, () => {
    sagFill(g, "#d2502e", 0, 0, 50, 48); sagDot(g, "#f08a3c", 25, 24, 21);
    g.strokeStyle = "#12726e"; g.lineCap = "round"; g.lineWidth = 8; g.beginPath(); g.moveTo(34, 12); g.bezierCurveTo(16, 10, 36, 32, 16, 34); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(16, 34); g.quadraticCurveTo(4, 36, 8, 44); g.moveTo(28, 15); g.lineTo(18, 6); g.moveTo(29, 21); g.lineTo(42, 27); g.moveTo(24, 30); g.lineTo(10, 24); g.moveTo(22, 35); g.lineTo(34, 42); g.stroke();
    sagDot(g, "#12726e", 37, 12, 5.5); sagDot(g, "#ffe27a", 39, 10, 1.6);
    g.strokeStyle = "#4fd0b8"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(34, 12); g.bezierCurveTo(16, 10, 36, 32, 16, 34); g.stroke();
  });
  const signs: [number, number, string, string, string][] = [[0, 114, "WARM SPRINGS BATHS", "#0f7f86", "#fff0c8"], [129, 114, "BLUE DOOR BAKERY", "#1f5fae", "#ffe08a"], [0, 134, "OLD WELL BOOKS", "#a8321f", "#fff0c8"], [129, 134, "SUNDIAL CAFE", "#f0b030", "#5a2416"]];
  for (const [x, y, t, bg, fg] of signs) { sagFill(g, "#5a3a24", x, y, 127, 18); sagFill(g, bg, x + 1.5, y + 1.5, 124, 15); panelText(g, t, x + 63.5, y + 9.2, 116, 14, fg); }
}

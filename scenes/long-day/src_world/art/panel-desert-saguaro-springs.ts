// Saguaro Springs's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: a sheet of the
// pictures, doors, shop windows and signs its walls are dressed with. Each piece's place on the sheet is
// in src_world/designs/dress/desert-saguaro-springs.ts SAG_ART. Few of the pictures have a yellow ground, since
// yellow turns olive in the shade.
// (Plain Node: pack.ts imports this as it is.)
import { panelText } from "./panelkit.ts";

export function paintSagPanel(g: CanvasRenderingContext2D) {
  const INK = "#3a2418", TURQ = "#1fb0a6", BLUE = "#1c6fc0", CREAM = "#fff0d0", PINK = "#ff5fa2", LEAF = "#1f8a50", RED = "#e0342a", GOLD = "#ffd23a";
  const F = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const line = (p: number[]) => { g.beginPath(); p.forEach((x, i) => { if (i % 2 < 1) g.lineTo(x, p[i + 1]); }); };
  const P = (c: string, ...p: number[]) => { g.fillStyle = c; line(p); g.closePath(); g.fill(); };
  const D = (c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const L = (c: string, w: number, ...p: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; line(p); g.stroke(); };
  // F fills a rectangle, P a polygon and D a disc; L strokes a line.
  // A piece at (x, y), w by h, on a ground of colour bg, in a frame of colour `edge` when there is one.
  function pic(x: number, y: number, w: number, h: number, bg: string, paint: () => void, edge?: string) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); F(bg, 0, 0, w, h); paint();
    if (edge) { g.strokeStyle = edge; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }
    g.restore();
  }
  function cactus(x: number, y: number, h: number, c: string) {
    const w = h * 0.15;
    F(c, x - w / 2, y - h, w, h); D(c, x, y - h, w / 2);
    for (const [k, lo, hi] of [[-1, 0.42, 0.78], [1, 0.3, 0.66]]) {
      const ax = x + k * w * 1.9;
      F(c, Math.min(x, ax), y - h * lo - w * 0.7, Math.abs(ax - x), w * 0.7);
      F(c, ax - w * 0.36, y - h * hi, w * 0.72, h * (hi - lo) + w * 0.5); D(c, ax, y - h * hi, w * 0.36);
    }
  }
  const bloom = (x: number, y: number, r: number, a = "#e0247a", b = PINK) => { for (let i = 0; i < 7; i++) D(i % 2 ? b : a, x + Math.cos(i * 0.9) * r * 0.6, y + Math.sin(i * 0.9) * r * 0.6, r * 0.45); D("#ffe27a", x, y, r * 0.35); };
  // The glass of a shop or a house, lamplit, in a blue or teal frame under an arch.
  function glass(x: number, w: number, frame: string, goods: () => void) {
    pic(x, 83, w, 33, CREAM, () => {
      const arch = (m: number) => { g.beginPath(); g.moveTo(m, 33 - m); g.lineTo(m, 10 + m); g.quadraticCurveTo(m, m, w / 2, m); g.quadraticCurveTo(w - m, m, w - m, 10 + m); g.lineTo(w - m, 33 - m); g.closePath(); };
      g.fillStyle = frame; arch(1); g.fill();
      g.save(); arch(4); g.clip(); F("#ffb04e", 0, 0, w, 33); goods(); g.restore();
      F(frame, w / 2 - 1, 3, 2, 27); F("#7a4a2c", 0, 30, w, 3);
    });
  }
  F("#d8b083", 0, 0, 256, 152);
  // Sunrise over the blue range.
  pic(0, 0, 50, 46, "#ffd36a", () => {
    for (let i = 0; i < 14; i++) { const a = Math.PI + i * Math.PI / 13.5, b = a + Math.PI / 27; P(i % 2 ? "#ff6a3c" : "#f2478a", 25, 31, 25 + Math.cos(a) * 60, 31 + Math.sin(a) * 60, 25 + Math.cos(b) * 60, 31 + Math.sin(b) * 60); }
    D(CREAM, 25, 30, 12); D("#ffc02e", 25, 30, 9.5);
    P("#4a5fc8", 0, 32, 9, 25, 18, 33, 30, 28, 40, 34, 50, 26, 50, 46, 0, 46); F(TURQ, 0, 37, 50, 9); cactus(10, 46, 22, "#14603f"); cactus(41, 46, 16, "#14603f");
  }, BLUE);
  // Prickly pear in flower.
  pic(52, 0, 50, 46, "#7fd4f2", () => {
    for (const [x, y, r] of [[15, 35, 11], [34, 36, 12], [24, 20, 11]]) { D(LEAF, x, y, r); D("#3cb870", x - 1.5, y - 1.5, r - 3); }
    bloom(24, 9, 8); bloom(9, 24, 6.5); bloom(41, 22, 7.5);
  }, CREAM);
  // A hummingbird at a flower.
  pic(104, 0, 50, 46, "#ffa48c", () => {
    L(LEAF, 2, 41, 46, 42, 22); P(RED, 35, 12, 47, 8, 45, 24, 39, 24); D(GOLD, 37, 12, 2);
    P("#12806e", 4, 38, 13, 25, 19, 31); P(LEAF, 11, 28, 21, 14, 27, 17, 22, 30); D(LEAF, 24, 14, 5); D("#e0247a", 23.5, 18.5, 3.4);
    L(INK, 1.4, 28, 14, 37, 13); D(INK, 25.5, 13, 1.2); P("#2a5fd0", 17, 21, 2, 4, 20, 13); P("#7fb4ff", 19, 20, 10, 2, 23, 15);
  }, TURQ);
  // Strings of chillies on a white wall.
  pic(156, 0, 46, 46, CREAM, () => {
    for (const [x, n] of [[10, 5], [23, 7], [36, 5]]) { L(LEAF, 2, x, 2, x, 7); for (let i = 0; i < n; i++) for (const k of [-1, 1]) P((i + k) % 2 ? RED : "#b81f2a", x, 6 + i * 4.6, x + k * 6.5, 8 + i * 4.6, x + k * 2.5, 16 + i * 4.6); }
  }, BLUE);
  // A house's arched blue door, and a shop's glazed one.
  for (const [x, c, hi, glass] of [[204, "#1f66c4", "#4f9aee", 0], [231, "#16a098", "#4fd0c4", 1]] as const) pic(x, 0, 25, 46, CREAM, () => {
    for (const [m, q] of [[1, "#5a3a24"], [3, c]] as const) { g.fillStyle = q; g.beginPath(); g.moveTo(m, 46); g.lineTo(m, 10); g.quadraticCurveTo(m + 1, m, 12.5, m); g.quadraticCurveTo(24 - m, m, 25 - m, 10); g.lineTo(25 - m, 46); g.closePath(); g.fill(); }
    if (glass) { F("#ffc060", 6, 10, 13, 19); F(c, 12, 10, 1.5, 19); } else for (const y of [11, 28]) for (const px of [5, 13.5]) F(hi, px, y, 6, 14);
    D(GOLD, 19, 33, 1.5);
  });
  // Balloons over the mesas.
  pic(0, 48, 62, 33, "#4ab4f0", () => {
    P("#ff9a70", 0, 24, 4, 19, 17, 19, 21, 26, 40, 26, 43, 21, 56, 21, 62, 27, 62, 33, 0, 33); F("#e8643c", 0, 28, 62, 5);
    for (const [x, y, r, a, b] of [[14, 11, 8, RED, CREAM], [33, 14, 9, "#f2478a", GOLD], [51, 10, 6.5, "#7a3ac0", "#ffb04e"]] as const) { P(a, x - r * 0.9, y + r * 0.4, x + r * 0.9, y + r * 0.4, x + 1.5, y + r * 1.4, x - 1.5, y + r * 1.4); D(a, x, y, r); F(b, x - r * 0.28, y - r * 0.95, r * 0.56, r * 2.1); F(INK, x - 1.5, y + r * 1.5, 3, 2.5); }
  }, CREAM);
  // A quail and her chicks.
  pic(64, 48, 62, 33, "#ffb8a8", () => {
    D(CREAM, 50, 8, 5); F("#e8784a", 0, 26, 62, 7);
    D("#3f5fa0", 16, 19, 8); P("#3f5fa0", 2, 23, 10, 13, 14, 24); D(CREAM, 18, 22, 4.5); D(INK, 23, 10, 4); L(INK, 1.8, 24, 6, 27, 2); D(INK, 28, 2.8, 1.8); D(CREAM, 24, 9, 1.2); P(GOLD, 26, 9, 30, 11, 26, 12); F(INK, 14, 26, 1, 4); F(INK, 18, 26, 1, 4);
    for (const x of [35, 44, 53]) { D("#8a4a2c", x, 24, 3.6); D("#8a4a2c", x + 3, 20, 2.3); L(INK, 1, x + 3, 18, x + 4.5, 15.5); }
  }, BLUE);
  // An old pickup with a load of flowers.
  pic(128, 48, 62, 33, "#ff8fb4", () => {
    P("#8a5fd0", 0, 18, 12, 10, 26, 18, 44, 8, 62, 17, 62, 33, 0, 33); F("#ffc890", 0, 26, 62, 7);
    for (let i = 0; i < 5; i++) bloom(10 + i * 5, 13 - (i % 2) * 2, 4, [RED, GOLD, CREAM][i % 3], [GOLD, RED, PINK][i % 3]);
    F(TURQ, 6, 15, 49, 10); P(TURQ, 32, 16, 33, 7, 43, 7, 46, 16); P(CREAM, 35, 15, 35.5, 9, 41.5, 9, 43.5, 15); D(GOLD, 54, 18, 2);
    for (const x of [15, 47]) { D(INK, x, 26, 5); D(CREAM, x, 26, 2); }
  }, CREAM);
  // The moon over saguaros.
  pic(192, 48, 62, 33, "#2c3fb0", () => {
    D("#fff6d8", 31, 14, 9.5); for (let i = 0; i < 6; i++) F(CREAM, 6 + i * 9, 5 + i * 5 % 11, 1.6, 1.6);
    P("#7a3ac0", 0, 26, 16, 21, 34, 27, 50, 21, 62, 25, 62, 33, 0, 33); cactus(12, 33, 22, "#0f2a50"); cactus(50, 33, 18, "#0f2a50"); cactus(31, 33, 10, "#0f2a50");
  }, TURQ);
  // Flowers in one shop's window, loaves and books in the other's, and a house's window box.
  glass(0, 38, BLUE, () => { for (const [x, c, f] of [[9, RED, PINK], [19, TURQ, CREAM], [29, BLUE, RED]] as const) { bloom(x, 15, 5, f, PINK); P(c, x - 4, 21, x + 4, 21, x + 2.5, 30, x - 2.5, 30); } });
  glass(40, 38, TURQ, () => { F("#6a3f26", 0, 17, 38, 2); [RED, BLUE, CREAM, TURQ, "#8a3a98", RED].forEach((c, i) => F(c, 7 + i * 4.2, 9 + i % 2, 3.4, 8)); for (const x of [10, 19, 28]) { D("#c87838", x, 26, 4); D("#ffe0a0", x - 1, 25, 1.8); } });
  glass(80, 25, BLUE, () => { F(CREAM, 3, 0, 5, 33); F(CREAM, 17, 0, 5, 33); });
  for (let i = 0; i < 6; i++) { D(LEAF, 83 + i * 3.8, 112, 2.4); D([PINK, GOLD, RED][i % 3], 83 + i * 3.8, 110, 1.8); }
  // A roadrunner at full tilt.
  pic(107, 83, 62, 33, "#35c4bc", () => {
    F("#ff8a5c", 0, 22, 62, 11);
    P(INK, 5, 14, 8, 11, 27, 17, 25, 21); P(INK, 21, 18, 33, 13, 42, 15, 38, 22, 26, 23); P("#c8783c", 25, 18, 33, 15, 35, 19, 28, 21); P(INK, 37, 17, 43, 7, 48, 9, 42, 20); D(INK, 46, 8, 3.2); P(INK, 39, 3, 47, 5, 45, 9); P(GOLD, 48, 7, 56, 9, 48, 10); D(RED, 46.5, 7.5, 1.2);
    L(INK, 1.6, 30, 22, 24, 27, 18, 26); L(INK, 1.6, 33, 22, 39, 26, 42, 30);
  }, CREAM);
  // A steaming bath under a red umbrella.
  pic(171, 83, 62, 33, "#8a7ae8", () => {
    for (const x of [14, 24, 34]) { D("#ffffff", x, 14, 4.5); D("#e8e4ff", x + 3, 8, 3.5); D("#ffffff", x - 1, 4, 2.4); }
    F("#ffb890", 0, 25, 62, 8); D(CREAM, 11, 25, 6); D(CREAM, 38, 25, 6); F(CREAM, 11, 19, 27, 12); F("#22d0d8", 9, 20, 31, 6);
    L(INK, 1.6, 51, 8, 51, 31); P(RED, 40, 13, 51, 4, 61, 13); P(CREAM, 47, 13, 51, 4, 55, 13);
  }, PINK);
  const signs: [number, number, string, string, string][] = [[0, 118, "WARM SPRINGS BATHS", "#0f8f96", CREAM], [129, 118, "BLUE DOOR BAKERY", "#1f5fbe", "#ffe08a"], [0, 136, "OLD WELL BOOKS", "#c0382a", CREAM], [129, 136, "SUNDIAL CAFE", "#ffb838", "#5a2416"]];
  for (const [x, y, t, bg, fg] of signs) { F("#5a3a24", x, y, 127, 16); F(bg, x + 1.5, y + 1.5, 124, 13); panelText(g, t, x + 63.5, y + 8.2, 116, 13, fg); }
}

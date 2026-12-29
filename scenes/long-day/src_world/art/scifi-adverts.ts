// Overpost's printed matter (docs/long-day-cities.md, "Its ambushes"): the rocket billboards'
// adverts, and the town's shop and street signs. tools/pack.ts records
// them into the world asset, and src/city-scifi/scifi-signs.ts plays them back as textures.
//
// An advert is a giant postage stamp on a canvas of STAMP_W by STAMP_H. The stamp's paper has bites
// out of its edge, and the canvas is transparent outside the paper. The picture is ART_W by ART_H, in
// the middle of the paper, and the denomination is lettered in one of its corners.
//
// (Plain Node: pack.ts imports this as it is.)
type G = CanvasRenderingContext2D;
export const STAMP_W = 256, STAMP_H = 144;
const ART_W = 240, ART_H = 128, STAMP_EDGE = 8;

// ---- the kit ------------------------------------------------------------------------------------
const TAU = Math.PI * 2;
// Trace a path written as SVG's absolute M, L, Q, C and Z, with one letter before each point or curve.
function trace(g: G, d: string) {
  g.beginPath();
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = (m[2].match(/-?[\d.]+/g) ?? []).map(Number);
    if (m[1] === "M") g.moveTo(n[0], n[1]);
    else if (m[1] === "Z") g.closePath();
    else if (m[1] === "L") for (let i = 0; i < n.length; i += 2) g.lineTo(n[i], n[i + 1]);
    else if (m[1] === "Q") for (let i = 0; i < n.length; i += 4) g.quadraticCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3]);
    else for (let i = 0; i < n.length; i += 6) g.bezierCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]);
  }
}
const fill = (g: G, c: string, d: string) => { trace(g, d); g.fillStyle = c; g.fill(); };
const line = (g: G, c: string, w: number, d: string, cap: CanvasLineCap = "round") => { trace(g, d); g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.lineJoin = "round"; g.stroke(); };
const box = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g: G, c: string) => box(g, c, 0, 0, ART_W, ART_H);
const oval = (g: G, c: string, x: number, y: number, rx: number, ry = rx, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fillStyle = c; g.fill(); };
const arc = (g: G, c: string, w: number, x: number, y: number, r: number, a0 = 0, a1 = TAU) => { g.beginPath(); g.arc(x, y, r, a0, a1); g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.stroke(); };
function round(g: G, c: string, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath(); g.fillStyle = c; g.fill();
}
function burst(g: G, c: string, x: number, y: number, r1: number, r2: number, n: number, turn = 0) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = turn + i * Math.PI / n, r = i % 2 ? r2 : r1; if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath(); g.fillStyle = c; g.fill();
}
function rays(g: G, c: string, x: number, y: number, n: number) {
  g.fillStyle = c;
  for (let i = 0; i < n; i++) { const a = i * TAU / n, b = a + Math.PI / n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 330, y + Math.sin(a) * 330); g.lineTo(x + Math.cos(b) * 330, y + Math.sin(b) * 330); g.fill(); }
}
// Draw at (x, y), turned and scaled.
function at(g: G, x: number, y: number, turn: number, k: number, draw: () => void) { g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); draw(); g.restore(); }
// Lettering centred on (x, y) and shrunk to fit w. `wide` stretches the letters sideways, `fat` thickens
// them by a share of their size, and `edge` outlines them in a second colour.
interface Type { font?: string; style?: string; wide?: number; fat?: number; edge?: string; turn?: number }
function say(g: G, text: string, x: number, y: number, w: number, size: number, c: string, o: Type = {}) {
  const wide = o.wide ?? 1;
  g.save(); g.translate(x, y); g.rotate(o.turn ?? 0); g.scale(wide, 1);
  (g as any).fitText(text, 0, 0, w / wide, size, c, o.edge ?? (o.fat ? c : null), o.font ?? "sans-serif", o.style ?? "bold", o.edge ? 0.2 : o.fat ?? 0, null);
  g.restore();
}
const SCRIPT: Type = { font: "serif", style: "italic bold" };
// Tube lettering, drawn as thick lines: `size` is a capital's height and (x, y) the word's middle.
const TUBE: Record<string, [width: number, d: string]> = {
  N: [4, "M0 6L0 0L4 6L4 0"], O: [4.2, "M2.1 0Q0 0 0 2.2L0 3.8Q0 6 2.1 6Q4.2 6 4.2 3.8L4.2 2.2Q4.2 0 2.1 0Z"], T: [3.8, "M0 0L3.8 0M1.9 0L1.9 6"],
  H: [3.8, "M0 0L0 6M3.8 0L3.8 6M0 2.9L3.8 2.9"], I: [0, "M0 0L0 6"], G: [4, "M3.8 1Q3.4 0 2 0Q0 0 0 2L0 4Q0 6 2 6Q4 6 4 4L4 3.3L2.4 3.3"],
};
function tube(g: G, text: string, x: number, y: number, size: number, c: string, thick: number, gap: number) {
  const k = size / 6, w = [...text].reduce((s, ch) => s + TUBE[ch][0] + gap, -gap);
  let u = -w / 2;
  for (const ch of text) { at(g, x + u * k, y - size / 2, 0, k, () => line(g, c, thick, TUBE[ch][1])); u += TUBE[ch][0] + gap; }
}

// ---- what several pictures share ----------------------------------------------------------------
const INK = "#1c1a22";
const eye = (g: G, x: number, y: number, r: number, dx = 0, dy = 0) => { oval(g, "#fff", x, y, r); oval(g, INK, x + dx * r, y + dy * r, r * 0.55); oval(g, "#fff", x + dx * r - r * 0.18, y + dy * r - r * 0.2, r * 0.17); };
const frown = (g: G, c: string, w: number, x: number, y: number, r: number) => arc(g, c, w, x, y, r, Math.PI * 1.15, Math.PI * 1.85);
const steam = (g: G, c: string, x: number, y: number, h: number, w: number) => line(g, c, w, `M${x} ${y}C${x - h * 0.4} ${y - h * 0.35} ${x + h * 0.4} ${y - h * 0.6} ${x} ${y - h}`);
const drop = (g: G, c: string, x: number, y: number, r: number) => fill(g, c, `M${x} ${y - r * 1.4}Q${x + r * 1.2} ${y + r * 0.4} ${x} ${y + r}Q${x - r * 1.2} ${y + r * 0.4} ${x} ${y - r * 1.4}Z`);
function rain(g: G, c: string, x0: number, x1: number, y0: number, y1: number, step: number, w: number) {
  let row = 0;
  for (let y = y0; y < y1; y += step, row++) for (let x = x0 + (row % 2) * step / 2; x < x1; x += step) line(g, c, w, `M${x} ${y}L${x - 3} ${y + 9}`);
}
function bowl(g: G, x: number, y: number, r: number, c: string, shade: string, broth: string) {
  fill(g, c, `M${x - r} ${y}C${x - r} ${y + r * 0.75} ${x - r * 0.5} ${y + r} ${x} ${y + r}C${x + r * 0.5} ${y + r} ${x + r} ${y + r * 0.75} ${x + r} ${y}Z`);
  fill(g, shade, `M${x + r} ${y}C${x + r} ${y + r * 0.75} ${x + r * 0.5} ${y + r} ${x} ${y + r}C${x + r * 0.35} ${y + r * 0.8} ${x + r * 0.6} ${y + r * 0.5} ${x + r * 0.6} ${y}Z`);
  box(g, shade, x - r * 0.4, y + r * 0.94, r * 0.8, r * 0.14);
  oval(g, c, x, y, r, r * 0.27); oval(g, broth, x, y, r * 0.88, r * 0.2);
}
function padlock(g: G, x: number, y: number, s: number, c: string, shade: string, hole: string) {
  line(g, "#c9ccd2", s * 0.28, `M${x - s * 0.52} ${y}L${x - s * 0.52} ${y - s * 0.5}Q${x - s * 0.5} ${y - s} ${x} ${y - s}Q${x + s * 0.5} ${y - s} ${x + s * 0.52} ${y - s * 0.5}L${x + s * 0.52} ${y}`);
  round(g, c, x - s, y - s * 0.2, s * 2, s * 1.6, s * 0.25); box(g, shade, x + s * 0.5, y - s * 0.1, s * 0.4, s * 1.4);
  oval(g, hole, x, y + s * 0.42, s * 0.24); fill(g, hole, `M${x - s * 0.1} ${y + s * 0.4}L${x + s * 0.1} ${y + s * 0.4}L${x + s * 0.2} ${y + s * 0.95}L${x - s * 0.2} ${y + s * 0.95}Z`);
}
function umbrella(g: G, x: number, y: number, r: number, c: string, dark: string) {
  line(g, "#d9b36a", r * 0.07, `M${x} ${y - r * 0.6}L${x} ${y + r * 0.75}`);
  fill(g, c, `M${x - r} ${y}C${x - r * 0.85} ${y - r * 0.85} ${x + r * 0.85} ${y - r * 0.85} ${x + r} ${y}Q${x + r * 0.67} ${y - r * 0.2} ${x + r * 0.33} ${y}Q${x} ${y - r * 0.2} ${x - r * 0.33} ${y}Q${x - r * 0.67} ${y - r * 0.2} ${x - r} ${y}Z`);
  fill(g, dark, `M${x} ${y - r * 0.64}C${x + r * 0.5} ${y - r * 0.6} ${x + r * 0.9} ${y - r * 0.4} ${x + r} ${y}Q${x + r * 0.67} ${y - r * 0.2} ${x + r * 0.33} ${y}Q${x + r * 0.35} ${y - r * 0.4} ${x} ${y - r * 0.64}Z`);
}

// ---- the adverts --------------------------------------------------------------------------------
// The denomination (`price`) is in licks, the town's small change, unless it names another unit.
type Corner = "tl" | "tr" | "bl" | "br";
interface Picture { name: string; paper: string; price: [corner: Corner, value: string, ink: string, unit?: string] | null; art(g: G): void }
const ad = (name: string, paper: string, price: Picture["price"], art: (g: G) => void): Picture => ({ name, paper, price, art });

const PICTURES: Picture[] = [
  ad("soup", "#fbf0d6", ["bl", "3", "#fbe7b8"], (g) => {
    bg(g, "#d9432a"); rays(g, "#e65a35", 176, 84, 16);
    for (const [x, h] of [[152, 34], [176, 42], [200, 34]]) steam(g, "#fbe7b8", x, 72, h, 6);
    bowl(g, 176, 76, 52, "#fbf0d6", "#e0c795", "#f0962e");
    for (const [x, y] of [[150, 76], [172, 80], [196, 74]]) oval(g, "#ffd069", x, y, 6, 3);
    line(g, "#5b6070", 7, "M126 86Q150 112 176 108Q204 112 226 86"); line(g, "#c9ccd2", 3, "M126 86Q150 112 176 108Q204 112 226 86");
    padlock(g, 176, 104, 14, "#f2b632", "#c98a1c", "#3a2410");
    say(g, "HAVE YOU", 62, 18, 106, 23, "#fbe7b8"); say(g, "TRIED", 62, 42, 106, 23, "#fbe7b8");
    say(g, "SOUP™?", 66, 76, 122, 60, "#fff", { ...SCRIPT, edge: "#7d1a14", wide: 0.86 });
  }),
  ad("morning", "#ffffff", ["tr", "2", "#27406b"], (g) => {
    bg(g, "#8ed0dc"); box(g, "#b9e4e0", 0, 60, ART_W, 68); burst(g, "#ffcf3d", 66, 88, 88, 62, 18); oval(g, "#ffb52a", 66, 88, 60); oval(g, "#ffc946", 60, 82, 52);
    for (const x of [44, 82]) { oval(g, "#3a2410", x, 74, 6, 9); oval(g, "#fff", x - 2, 71, 2.4); oval(g, "#f58a4a", x + (x < 60 ? -10 : 10), 90, 8, 5); }
    fill(g, "#7a2418", "M40 92Q63 100 88 92Q84 116 64 116Q44 116 40 92Z"); fill(g, "#fff", "M42 94Q63 101 86 94L84 101Q63 106 45 101Z");
    fill(g, "#4e9a56", "M0 120Q60 104 120 118Q180 104 240 118L240 128L0 128Z");
    line(g, "#ffb52a", 11, "M116 92Q134 100 144 92"); oval(g, "#ffc946", 147, 90, 9);
    at(g, 188, 74, 0.1, 1, () => { box(g, "#5f9ca6", -31, -25, 66, 62); box(g, "#fff", -34, -28, 66, 62); box(g, "#d6402b", -34, -28, 66, 9); say(g, "$2", -1, 0, 60, 34, "#1f2a3a"); say(g, "PLEASE", -1, 23, 60, 14, "#d6402b"); });
    say(g, "GOOD MORNING™", 106, 16, 200, 24, "#1d3a66", { fat: 0.05 });
  }),
  ad("chair", "#ffffff", ["bl", "9", "#8a929c", "A MONTH"], (g) => {
    bg(g, "#eef0f2"); oval(g, "#d5d9de", 182, 116, 46, 7);
    line(g, "#b5622c", 7, "M156 70L152 114M208 70L213 114"); line(g, "#d47a3a", 8, "M158 14L158 72M206 14L206 72");
    round(g, "#e88a4a", 152, 10, 60, 34, 8); round(g, "#f2a368", 156, 13, 52, 14, 5);
    g.setLineDash([6, 5]); line(g, "#7d8792", 3, "M150 66L214 66L220 80L144 80Z", "butt"); g.setLineDash([]);
    padlock(g, 182, 70, 9, "#4a5562", "#333d48", "#eef0f2");
    say(g, "CHAIR™", 70, 34, 124, 38, "#20262e"); say(g, "Now with", 70, 70, 120, 21, "#5b6570", { style: "normal" }); say(g, "sitting.", 78, 94, 120, 27, "#e0662a");
  }),
  ad("doorbell", "#fff6e0", ["bl", "4", "#ffd9c9"], (g) => {
    bg(g, "#7a1f2b"); for (let x = -120; x < 260; x += 40) fill(g, "#8c2735", `M${x} 128L${x + 20} 128L${x + 148} 0L${x + 128} 0Z`);
    round(g, "#4d0f1a", 172, 10, 58, 112, 14); round(g, "#c99a3b", 168, 6, 58, 112, 14); round(g, "#e8c062", 172, 10, 50, 104, 11);
    oval(g, "#8a6420", 197, 66, 17); oval(g, "#f7efe0", 197, 64, 14); oval(g, "#d0392b", 197, 64, 9);
    for (const x of [184, 210]) eye(g, x, 34, 9, 0, 0.35); line(g, "#6b4a14", 4, "M173 25L189 19M221 25L205 19"); drop(g, "#4a9cc8", 180, 52, 6);
    frown(g, "#6b4a14", 4, 197, 100, 13); box(g, "#3b2a10", 180, 104, 34, 5);
    say(g, "YOUR", 80, 20, 150, 22, "#ffd9c9"); say(g, "DOORBELL", 82, 48, 154, 34, "#fff"); say(g, "HAS", 82, 74, 150, 18, "#ffd9c9"); say(g, "EXPIRED", 98, 102, 130, 34, "#ffcf3d", { turn: -0.05, fat: 0.05 });
  }),
  ad("blink", "#e9dfc8", ["tr", "1", "#f2b632", "A BLINK"], (g) => {
    bg(g, "#14121c"); fill(g, "#e8a98c", "M0 64Q120 -26 240 64Q120 154 0 64Z"); fill(g, "#fdf6ea", "M12 64Q120 -4 228 64Q120 132 12 64Z");
    for (const d of ["M26 64Q50 58 62 66L76 60", "M34 72Q54 78 74 74", "M214 64Q190 58 180 66L166 62", "M206 72Q188 80 168 76"]) line(g, "#e0584a", 2, d);
    oval(g, "#1f6b62", 120, 64, 36); oval(g, "#3aa08c", 120, 64, 30); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; line(g, "#1f6b62", 2, `M${120 + Math.cos(a) * 20} ${64 + Math.sin(a) * 20}L${120 + Math.cos(a) * 30} ${64 + Math.sin(a) * 30}`); }
    oval(g, "#0c0a12", 120, 64, 21); say(g, "$", 120, 65, 40, 34, "#ffcf3d");
    say(g, "BLINK LESS.", 84, 14, 160, 25, "#fff", { edge: "#14121c" }); say(g, "SAVE MORE.", 150, 114, 172, 26, "#ffcf3d", { edge: "#14121c" });
  }),
  ad("agreed", "#ffffff", ["tl", "0", "#fff"], (g) => {
    bg(g, "#8a7a62"); at(g, 128, 60, -0.045, 1, () => {
      box(g, "#6c5e4a", -90, -86, 200, 190); box(g, "#f8f0dc", -96, -90, 200, 190);
      for (let i = 0; i < 26; i++) { const y = -86 + i * 6.4; if (y < -30 || y > 34) box(g, "#b9ad97", -86, y, 180 - ((i * 37) % 44), 2.4); }
      say(g, "YOU HAVE", 4, -16, 180, 24, "#2a2430", { font: "serif" }); say(g, "ALREADY AGREED", 4, 14, 190, 28, "#2a2430", { font: "serif", wide: 0.9 });
      line(g, "#2a4fa8", 3.4, "M-78 60C-64 30 -54 40 -64 62C-54 44 -42 46 -46 60C-34 44 -28 52 -30 60C-14 40 -8 66 8 50C20 44 16 66 40 52"); box(g, "#2a2430", -84, 65, 130, 2);
    });
    at(g, 206, 102, 0, 1, () => { burst(g, "#b3262a", 0, 0, 24, 21, 12); oval(g, "#d6402b", 0, 0, 17); line(g, "#8c1c22", 5, "M-8 0L-2 6L9 -7"); });
  }),
  ad("looking", "#fdf3d8", ["br", "7", "#fdf3d8"], (g) => {
    bg(g, "#1f7a78"); box(g, "#185f60", 0, 108, ART_W, 20);
    round(g, "#7d1f1a", 22, 30, 92, 84, 12); round(g, "#d6402b", 18, 26, 92, 84, 12); round(g, "#ec6a4c", 24, 30, 80, 10, 5); box(g, "#a32c20", 12, 98, 104, 14);
    eye(g, 44, 50, 17, 0.3, 0.1); eye(g, 84, 50, 17, 0.3, 0.1); line(g, "#7d1f1a", 5, "M28 30L56 36M100 30L72 36");
    round(g, "#3a1210", 30, 74, 68, 18, 8);
    fill(g, "#fff", "M40 82L88 82C90 120 120 122 132 104C142 88 160 92 160 128L112 128C112 124 112 128 104 128C70 132 44 116 40 82Z"); fill(g, "#d5dbe0", "M88 82C90 120 120 122 132 104L126 98C116 110 100 108 96 82Z");
    for (const y of [92, 100, 108]) box(g, "#8d98a3", 48, y, 34, 3);
    say(g, "LOOKING", 176, 28, 120, 30, "#fff"); say(g, "IS", 176, 52, 60, 20, "#ffcf3d"); say(g, "BUYING", 178, 78, 118, 36, "#ffcf3d", { fat: 0.05 });
  }),
  ad("notad", "#ffffff", null, (g) => {
    bg(g, "#fdfdfb"); say(g, "THIS IS NOT", 120, 34, 216, 34, "#22252a", { style: "normal" }); say(g, "AN ADVERT™", 120, 70, 216, 34, "#22252a", { style: "normal" });
    line(g, "#9aa0a6", 1.6, "M150 128Q160 100 178 106"); at(g, 200, 106, 0.12, 1, () => { fill(g, "#c98a1c", "M-24 2L-14 -9L28 -9L28 13L-14 13Z"); fill(g, "#ffcf3d", "M-26 0L-16 -11L26 -11L26 11L-16 11Z"); oval(g, "#fdfdfb", -17, 0, 3); say(g, "$999", 5, 1, 36, 15, "#7d1a14"); });
  }),
  ad("sofas", "#ffffff", ["tr", "4½", "#7d1a14"], (g) => {
    bg(g, "#ffd034"); box(g, "#f0b81e", 0, 110, ART_W, 18);
    g.save(); g.translate(0, 8); fill(g, "#1d5a5c", "M14 104L14 58Q14 46 28 46Q28 26 46 26L124 26L118 38L127 50L118 62L127 74L118 86L127 104Z");
    fill(g, "#2b8583", "M34 48Q34 30 48 30L122 30L118 38L127 50L118 62L122 68L34 68Z"); round(g, "#2b8583", 10, 48, 26, 54, 11); round(g, "#48a8a2", 13, 50, 18, 16, 8);
    fill(g, "#48a8a2", "M36 66L121 66L125 72L119 84L36 84Z"); box(g, "#7a4a22", 20, 104, 9, 9); box(g, "#7a4a22", 100, 104, 9, 9);
    line(g, "#f6e6c0", 5, "M124 26L118 38L127 50L118 62L127 74L118 86L127 104", "butt"); for (const [x, y] of [[134, 108], [142, 113], [131, 116], [150, 110], [122, 113]]) oval(g, "#c9822a", x, y, 5, 3); g.restore();
    burst(g, "#a81f1c", 184, 80, 54, 43, 16, 0.1); burst(g, "#e23a2a", 182, 77, 53, 42, 16, 0.1); say(g, "50%", 182, 66, 82, 42, "#fff", { fat: 0.05 }); say(g, "OFF", 182, 95, 70, 28, "#ffd034", { fat: 0.05 });
    say(g, "SOFAS", 72, 16, 120, 28, "#a81f1c", { fat: 0.08 });
  }),
  ad("toasters", "#fff8ec", null, (g) => {
    bg(g, "#a9dcc6"); box(g, "#f7b9a6", 120, 0, 120, ART_H); for (let i = 0; i < 12; i++) { box(g, i % 2 ? "#fff8ec" : "#e4572e", i * 20, 106, 20, 11); box(g, i % 2 ? "#e4572e" : "#fff8ec", i * 20, 117, 20, 11); }
    for (const x of [60, 180]) {
      round(g, "#8a5222", x - 27, 40, 24, 36, 7); round(g, "#e8b468", x - 24, 43, 18, 30, 5); round(g, "#8a5222", x + 3, 40, 24, 36, 7); round(g, "#e8b468", x + 6, 43, 18, 30, 5);
      round(g, "#5f7382", x - 42, 60, 86, 48, 17); round(g, "#dfe8ec", x - 44, 57, 84, 48, 17); round(g, "#fff", x - 34, 62, 52, 8, 4); box(g, "#94a7b4", x - 38, 88, 74, 6); round(g, "#d6402b", x + 38, 70, 11, 9, 3); oval(g, "#d6402b", x - 2, 80, 5);
    }
    say(g, "BUY ONE.", 60, 18, 110, 26, "#24544e"); say(g, "BUY ANOTHER.", 180, 18, 114, 26, "#8c2430", { wide: 0.78 });
  }),
  ad("lookatme", "#fffaf0", ["br", "6", "#5a2340"], (g) => {
    bg(g, "#f59a3c"); rays(g, "#ffb04f", 166, 66, 14);
    const sign = (k: number, x: number, y: number, deep: number) => at(g, x, y, 0, k, () => {
      line(g, "#5a2340", 7, "M-46 14Q-66 20 -60 40M46 14Q66 20 60 40"); round(g, "#5a2340", -48, -38, 100, 78, 8); round(g, "#fffaf0", -50, -42, 100, 78, 8); box(g, "#7fc4c0", -43, -35, 86, 64);
      eye(g, -19, -12, 16, 0.1, -0.3); eye(g, 19, -12, 16, -0.1, -0.3); line(g, "#5a2340", 5, "M-36 -28L-18 -36M36 -28L18 -36"); drop(g, "#3f8fd0", 34, 10, 6); drop(g, "#3f8fd0", -34, 12, 6);
      if (deep) sign(0.46, 0, 34, deep - 1); else frown(g, "#5a2340", 5, 0, 24, 12);
    });
    sign(1.12, 172, 52, 2);
    say(g, "LOOK", 54, 24, 96, 36, "#5a2340", { fat: 0.06 }); say(g, "AT ME", 54, 58, 96, 34, "#5a2340", { fat: 0.06 }); say(g, "PLEASE™", 56, 98, 100, 27, "#fff", { edge: "#b3322a", turn: -0.06 });
  }),
  ad("quiet", "#fff0d8", ["bl", "4", "#f5c9d2"], (g) => {
    bg(g, "#5a2748"); burst(g, "#f2b632", 180, 44, 74, 42, 13, 0.2); burst(g, "#ffe08a", 176, 44, 62, 34, 13, 0.4);
    say(g, "SHHH", 166, 26, 72, 32, "#d6402b", { fat: 0.08, turn: -0.08 });
    box(g, "#27707a", 138, 64, 78, 58); oval(g, "#27707a", 177, 122, 39, 10); box(g, "#3f98a0", 138, 64, 20, 58); box(g, "#1c5560", 200, 64, 16, 58); box(g, "#fff0d8", 138, 78, 78, 34); oval(g, "#b9c4ca", 177, 64, 39, 10); oval(g, "#2a1020", 177, 64, 33, 7);
    fill(g, "#7f8f98", "M214 62Q236 50 230 28Q226 10 216 12Q206 40 210 62Z"); fill(g, "#d5dee2", "M211 62Q230 48 226 28Q224 14 216 12Q204 36 208 60Z");
    for (const x of [164, 190]) oval(g, "#5a2748", x, 88, 3.4, 4.4); line(g, "#5a2748", 5, "M162 102L192 102M170 97L170 107M177 97L177 107M184 97L184 107");
    say(g, "TINNED", 62, 24, 112, 29, "#fff0d8"); say(g, "QUIET", 62, 52, 112, 33, "#fff0d8"); say(g, "NOW LOUDER", 64, 84, 116, 27, "#ffcf3d", { wide: 0.68 });
  }),
  ad("moon", "#f4ead0", ["tr", "90", "#f4ead0"], (g) => {
    bg(g, "#16274a"); oval(g, "#1e3561", 168, 40, 74); oval(g, "#274678", 168, 40, 54); oval(g, "#4aa0a8", 168, 40, 32); fill(g, "#e6d9a4", "M148 24Q162 12 176 20Q170 34 158 36Q146 36 148 24Z"); fill(g, "#e6d9a4", "M170 44Q188 38 194 48Q188 64 176 66Q166 56 170 44Z"); fill(g, "#2f7480", "M186 14Q210 40 180 70Q204 62 200 38Q198 22 186 14Z");
    for (const [x, y] of [[12, 56], [112, 52], [128, 64], [218, 48], [232, 74], [36, 62]]) oval(g, "#f4ead0", x, y, 1.8);
    fill(g, "#e8c98a", "M0 92Q70 66 150 84Q200 92 240 82L240 128L0 128Z"); fill(g, "#c99a5c", "M0 108Q90 92 240 108L240 128L0 128Z"); oval(g, "#b8864a", 196, 94, 20, 5); oval(g, "#f7e0ae", 196, 96, 16, 3.4); oval(g, "#b8864a", 30, 90, 14, 4);
    fill(g, "#7d1f1a", "M98 60L104 92L108 92L101 60Z"); fill(g, "#d6402b", "M62 64Q74 36 100 36Q128 38 138 64Q100 54 62 64Z"); fill(g, "#f4ead0", "M86 59Q89 40 100 36Q111 40 114 59Q100 56 86 59Z");
    line(g, "#5a3320", 4, "M78 98L104 82M84 80L112 98"); fill(g, "#e4572e", "M62 70L69 64L92 88L118 86L118 94L88 96Z");
    say(g, "THE MOON", 120, 111, 226, 36, "#16274a", { font: "serif", wide: 1.05 }); say(g, "It's quieter", 66, 18, 122, 24, "#f2b632", SCRIPT);
  }),
  ad("stuck", "#ffffff", null, (g) => {
    bg(g, "#ffd84a"); box(g, "#9fd6d2", 150, 0, 70, ART_H); box(g, "#c4ebe6", 156, 0, 10, ART_H); for (const y of [2, 112]) { box(g, "#b3322a", 143, y, 84, 13); box(g, "#fff", 143, y + 4, 84, 5); }
    fill(g, "#27406b", "M150 78Q148 62 185 62Q222 62 220 78L220 112L150 112Z"); fill(g, "#fff", "M172 62L198 62L185 84Z"); fill(g, "#d6402b", "M181 72L189 72L191 94L185 100L179 94Z");
    oval(g, "#e8836a", 185, 46, 35, 27); oval(g, "#f29a80", 180, 42, 26, 18); oval(g, "#c95a4a", 160, 54, 9, 6); oval(g, "#c95a4a", 210, 54, 9, 6); eye(g, 172, 38, 9, 0.1, 0.2); eye(g, 198, 38, 9, -0.1, 0.2); oval(g, "#c9604a", 185, 48, 6, 5); oval(g, "#5a1a18", 185, 62, 10, 6); fill(g, "#4a2a18", "M158 28Q185 6 212 28Q185 20 158 28Z");
    for (const x of [155, 215]) oval(g, "#f29a80", x, 90, 6, 12);
    say(g, "STUCK", 72, 22, 124, 38, "#1c2a4a", { fat: 0.05 }); burst(g, "#b3322a", 72, 108, 56, 38, 13, 0.12); say(g, "IN A TUBE?", 72, 51, 132, 26, "#1c2a4a", { wide: 0.86 }); say(g, "SUE!", 72, 101, 70, 34, "#fff", { fat: 0.06, turn: -0.08 });
  }),
  ad("insurance", "#ffffff", ["bl", "2×2", "#bcd4ea"], (g) => {
    bg(g, "#2f4c70"); rain(g, "#5a80a6", 6, 246, 2, 126, 22, 2.4);
    fill(g, "#3d608a", "M118 46L238 46L240 128L114 128Z"); umbrella(g, 178, 46, 60, "#e4572e", "#b33a20"); umbrella(g, 178, 68, 40, "#f2b632", "#c98a1c"); umbrella(g, 178, 88, 24, "#fff", "#c9d6e2");
    oval(g, "#f0b48c", 176, 98, 7); fill(g, "#16222f", "M164 128L166 108Q176 102 187 108L189 128Z"); box(g, "#16222f", 167, 90, 18, 4); round(g, "#16222f", 170, 84, 12, 8, 2);
    say(g, "INSURE", 60, 22, 110, 32, "#fff"); say(g, "YOUR", 60, 49, 100, 22, "#bcd4ea"); say(g, "INSURANCE", 62, 78, 118, 29, "#ffcf3d", { wide: 0.8 });
  }),
  ad("robot", "#fff4dc", null, (g) => {
    bg(g, "#f0784a"); box(g, "#f79a5a", 0, 26, ART_W, 26); box(g, "#fbbd70", 0, 52, ART_W, 22); oval(g, "#fff0b0", 120, 72, 32); box(g, "#1d6f78", 0, 74, ART_W, 30); for (const [x, y, w] of [[96, 78, 48], [104, 85, 34]]) box(g, "#fbd98a", x, y, w, 3); fill(g, "#e8c98a", "M0 104Q120 92 240 104L240 128L0 128Z");
    for (const [x, s] of [[22, 1], [218, -1]]) { line(g, "#5a3320", 9, `M${x - 6 * s} 128Q${x + 6 * s} 90 ${x} 46`, "butt"); for (const [dx, dy] of [[30, 4], [22, -18], [0, -26], [-24, -12], [-26, 8], [10, 18]]) line(g, "#22503a", 7, `M${x} 46Q${x + dx * s * 0.6} ${46 + dy - 8} ${x + dx * s} ${46 + dy}`); }
    line(g, "#fff4dc", 3, "M24 68L58 86M216 68L184 86");
    line(g, "#7f929c", 7, "M148 92L176 76L190 82"); round(g, "#6f8590", 92, 68, 62, 32, 8); round(g, "#a9bcc4", 90, 64, 60, 32, 8); round(g, "#6f8590", 58, 48, 38, 32, 8); round(g, "#c3d2d8", 56, 45, 38, 32, 8); round(g, "#1c2a36", 60, 51, 30, 13, 6); for (const x of [68, 82]) arc(g, "#ffcf3d", 3, x, 59, 4, Math.PI, TAU); arc(g, "#1c2a36", 3, 75, 65, 7, 0.2, Math.PI - 0.2); line(g, "#6f8590", 3, "M75 45L75 37"); oval(g, "#d6402b", 75, 36, 4);
    line(g, "#7f929c", 6, "M108 72L112 54"); fill(g, "#7fd0b0", "M102 34L124 34L117 54L109 54Z"); oval(g, "#ffcf3d", 123, 34, 6); fill(g, "#b3322a", "M50 80Q120 106 192 80Q176 114 120 114Q66 114 50 80Z"); fill(g, "#d6503a", "M50 80Q120 106 192 80Q188 88 182 92Q120 110 58 91Z");
    say(g, "YOUR ROBOT", 120, 15, 172, 25, "#fff", { edge: "#7d2a1c" }); say(g, "IS HAPPIER", 100, 114, 162, 26, "#fff", { edge: "#7d2a1c" });
  }),
  ad("elbows", "#1a1416", ["bl", "900", "#d9b25a"], (g) => {
    bg(g, "#1c0a12"); for (let x = 96; x < 250; x += 24) { fill(g, "#5a1226", `M${x} 0L${x + 14} 0L${x + 20} 128L${x + 2} 128Z`); fill(g, "#7a1c34", `M${x + 3} 0L${x + 8} 0L${x + 12} 128L${x + 6} 128Z`); }
    fill(g, "#8c5040", "M236 0L200 0L146 52Q126 70 146 88L214 128L240 128L240 100L186 70L236 26Z"); fill(g, "#e0a080", "M226 0L200 0L146 52Q126 70 146 88L212 126L222 116L168 74Q162 68 170 60L230 6Z"); fill(g, "#f6cbb0", "M206 0L200 0L146 52Q130 68 142 82Q140 68 156 54Z");
    oval(g, "#f8d8c0", 144, 68, 6, 10); burst(g, "#fff", 136, 48, 26, 3.5, 4); burst(g, "#fff0c0", 160, 88, 13, 2, 4); burst(g, "#fff0c0", 122, 80, 11, 2, 4);
    say(g, "Elbows,", 60, 40, 116, 38, "#e8c878", SCRIPT); box(g, "#a07c34", 14, 63, 92, 1.6); say(g, "BUT BETTER", 60, 81, 108, 20, "#f4e6c4", { font: "serif", wide: 0.9 });
  }),
  ad("hotwet", "#f3e2bd", ["bl", "1", "#5a3418"], (g) => {
    bg(g, "#e0a83a"); for (const [r, c] of [[118, "#d98a2c"], [92, "#c4622a"], [66, "#e0a83a"]] as const) oval(g, c, 178, 112, r);
    for (const [x, h] of [[158, 30], [178, 36], [198, 30]]) steam(g, "#fff3d0", x, 60, h, 7); bowl(g, 178, 62, 50, "#6b3a1c", "#4a2410", "#a8571e"); for (const x of [156, 178, 198]) line(g, "#e8c07a", 4, `M${x - 12} 62Q${x} 54 ${x + 12} 63`);
    say(g, "HOT", 50, 20, 90, 34, "#5a2a14", { fat: 0.08 }); say(g, "WET", 50, 50, 90, 34, "#5a2a14", { fat: 0.08 }); say(g, "DINNER", 58, 81, 104, 32, "#5a2a14", { fat: 0.06, wide: 0.85 });
    at(g, 168, 100, -0.14, 1, () => { round(g, "#c21f22", -64, -19, 128, 38, 5); round(g, "#fff6e0", -60, -15, 120, 30, 4); say(g, "NOT SOUP™", 0, 1, 114, 26, "#c21f22", { wide: 0.8 }); });
  }),
  ad("laser", "#fff6e0", ["tl", "50", "#ffe08a"], (g) => {
    bg(g, "#1b2a55"); rays(g, "#24386c", 200, 60, 18);
    burst(g, "#e4572e", 214, 52, 62, 34, 12); burst(g, "#ffb52a", 214, 52, 46, 24, 12, 0.2); burst(g, "#fff6d8", 214, 52, 28, 14, 10); fill(g, "#ffcf3d", "M96 40L214 44L214 62L96 70Z"); fill(g, "#fff", "M96 48L214 49L214 57L96 62Z");
    fill(g, "#7a4a14", "M14 84L34 58L58 58L70 88L14 88Z"); round(g, "#8a6420", 4, 34, 60, 46, 14); round(g, "#d9a83c", 4, 30, 60, 44, 14); round(g, "#f7dd8a", 10, 35, 46, 9, 4); fill(g, "#8a6420", "M60 32L92 24L92 86L60 74Z"); fill(g, "#c99a3b", "M60 32L92 24L92 68L60 60Z"); round(g, "#6b4a14", 88, 18, 12, 74, 5); round(g, "#f0cf70", 88, 18, 12, 40, 5); for (const x of [22, 38]) box(g, "#8a6420", x, 30, 4, 44);
    say(g, "BIGGER LASER?", 144, 13, 150, 19, "#cfe0ff"); say(g, "BIGGER LASER", 120, 107, 230, 38, "#ffcf3d", { edge: "#8c1c22", wide: 0.8, turn: -0.02 });
  }),
  ad("breath", "#ffffff", ["br", "4", "#1d6f78", "A PUFF"], (g) => {
    bg(g, "#d4efe6"); box(g, "#a8dccf", 0, 0, 122, ART_H); fill(g, "#1d6f78", "M10 128Q18 106 60 106Q104 106 112 128Z"); oval(g, "#8a4a86", 62, 66, 50, 44); oval(g, "#b06aa4", 58, 60, 45, 37); oval(g, "#d78fbe", 26, 74, 19, 17); oval(g, "#d78fbe", 98, 74, 19, 17); oval(g, "#eab0d2", 22, 68, 7, 5); oval(g, "#eab0d2", 94, 68, 7, 5);
    fill(g, "#3a2418", "M22 40Q30 8 64 10Q100 10 102 42Q84 26 62 28Q38 28 22 40Z"); eye(g, 47, 50, 11, 0.2, 0); eye(g, 77, 50, 11, 0.2, 0); line(g, "#3a2418", 4, "M36 38L52 33M88 38L72 33"); oval(g, "#6a2a50", 62, 82, 7, 5); line(g, "#6a2a50", 2, "M53 78L57 81M71 78L67 81"); for (const [x, y] of [[10, 40], [114, 34], [118, 54]]) drop(g, "#4aa8d8", x, y, 6);
    say(g, "BREATHING", 180, 24, 112, 27, "#1d4a58", { wide: 0.78 }); say(g, "OUT IS", 180, 51, 108, 27, "#1d4a58"); say(g, "EXTRA", 180, 83, 112, 36, "#d6402b", { fat: 0.06 });
  }),
  ad("handshake", "#fff2f0", ["bl", "5", "#8c2450", "AN HOUR"], (g) => {
    bg(g, "#f7b3bd"); fill(g, "#e5607c", "M176 122C96 72 120 14 152 18Q170 20 176 38Q184 20 202 18C234 16 256 74 176 122Z"); fill(g, "#ef8a9c", "M150 26Q132 28 134 50Q140 34 156 32Z");
    fill(g, "#27406b", "M240 60L202 58L200 98L240 104Z"); fill(g, "#1a2c4c", "M240 86L201 82L200 98L240 104Z"); box(g, "#fff", 192, 56, 13, 44); round(g, "#c99a3b", 211, 70, 25, 18, 3); say(g, "$", 223, 79, 18, 15, "#3a2410");
    fill(g, "#d08a68", "M194 60Q168 54 158 60L146 38Q138 32 133 40L140 68L116 72Q108 76 114 82L112 86Q108 92 116 95Q112 102 122 104Q122 110 132 110L168 106Q182 102 194 98Z"); fill(g, "#f2b896", "M194 60Q168 54 158 60L146 38Q138 32 133 40L140 68L116 72Q108 76 114 81L146 80Q168 80 178 72L194 72Z"); for (const d of ["M116 84L148 84", "M118 95L148 94"]) line(g, "#a8644a", 2.6, d);
    say(g, "Lonely?", 60, 26, 114, 34, "#8c2450", SCRIPT); say(g, "RENT A", 56, 56, 100, 22, "#5a1a38"); say(g, "HANDSHAKE", 56, 82, 106, 27, "#5a1a38", { wide: 0.76 });
  }),
  ad("socks", "#fff", ["bl", "0", "#ffd9e4"], (g) => {
    bg(g, "#8c1c4a"); for (const [x, y, k] of [[130, 24, 1], [226, 30, 1.3], [222, 92, 0.8], [128, 100, 1.1]]) at(g, x, y, 0.2, k, () => fill(g, "#d6386a", "M0 12C-20 0 -14 -14 -6 -12Q-1 -11 0 -5Q2 -11 7 -12C14 -14 20 0 0 12Z"));
    oval(g, "#5f0f30", 178, 118, 52, 8); fill(g, "#e8dcc0", "M154 6L206 6L206 72Q206 84 196 92L172 114Q150 122 142 106Q138 94 152 84L156 76Z"); for (const y of [40, 74]) box(g, "#2b8583", 155, y, 51, 8); fill(g, "#c8b890", "M206 72Q206 84 196 92L172 114Q160 118 152 116Q176 104 194 74L198 6L206 6Z"); box(g, "#e4572e", 150, 4, 60, 13); oval(g, "#2b8583", 148, 106, 9);
    eye(g, 167, 29, 9, -0.3, 0); line(g, INK, 3, "M182 30Q190 36 198 29M185 34L183 39M192 34L193 39M158 24L152 20M163 20L160 15"); fill(g, "#d6203a", "M164 58Q172 50 180 55Q188 50 194 58Q180 74 164 58Z"); line(g, "#8c0f22", 2, "M166 58Q180 62 193 58");
    say(g, "SINGLE", 62, 22, 110, 32, "#fff"); say(g, "SOCKS", 62, 54, 112, 38, "#ffcf3d", { fat: 0.05 }); say(g, "NEAR YOU", 62, 85, 110, 24, "#fff", { wide: 0.88 });
  }),
  ad("smile", "#efe6cc", ["tr", "0", "#efe6cc"], (g) => {
    bg(g, "#27406b"); fill(g, "#8c1c22", "M6 34Q120 66 234 34Q222 112 120 112Q18 112 6 34Z"); fill(g, "#3a0f14", "M18 44Q120 72 222 44Q208 102 120 102Q32 102 18 44Z");
    const X = (i: number) => 26 + i * 23.5, top = (x: number) => 45 + 13 * (1 - ((x - 120) / 102) ** 2);
    for (let i = 0; i < 8; i++) { const a = X(i) + 1, b = X(i + 1) - 1, h = 28 - Math.abs(i - 3.5) * 2.6; fill(g, "#fbf6e6", `M${a} ${top(a)}L${b} ${top(b)}L${b - 1} ${top(b) + h}Q${(a + b) / 2} ${top(b) + h + 5} ${a + 1} ${top(a) + h}Z`); say(g, String(i + 1), (a + b) / 2, top(a) + h * 0.55, 22, 20, i === 4 ? "#d6402b" : "#27406b"); }
    fill(g, "#e4707a", "M70 98Q120 84 170 98Q146 104 120 103Q92 104 70 98Z"); fill(g, "#d6402b", "M0 30Q120 60 240 30L236 42Q120 68 4 42Z"); line(g, "#f08a72", 3, "M30 40Q74 52 120 53");
    say(g, "SMILE.", 104, 18, 200, 36, "#f2b632", { fat: 0.05 }); say(g, "WE'RE COUNTING", 120, 116, 228, 24, "#efe6cc", { wide: 0.94 });
  }),
  ad("tomorrow", "#fff", null, (g) => {
    bg(g, "#3f7f86"); round(g, "#2a5a62", 44, 14, 160, 114, 8); round(g, "#fbf4e2", 38, 8, 160, 112, 8); fill(g, "#d6402b", "M38 40L38 16Q38 8 46 8L190 8Q198 8 198 16L198 40Z"); for (const x of [60, 176]) { oval(g, "#2a5a62", x, 13, 6); line(g, "#c9ccd2", 5, `M${x} 13L${x} 1`); }
    say(g, "TOMORROW", 118, 28, 148, 26, "#fff"); say(g, "14", 118, 80, 120, 84, "#c9bfa8", { font: "serif" }); fill(g, "#d8cdb4", "M198 94L174 120L190 120Q198 120 198 112Z");
    at(g, 122, 80, -0.16, 1, () => { round(g, "#1f1a24", -104, -24, 212, 50, 4); round(g, "#ffcf3d", -106, -27, 212, 50, 4); say(g, "SOLD OUT", 0, 0, 200, 46, "#1f1a24", { fat: 0.05 }); });
  }),
  ad("gravity", "#fff", null, (g) => {
    bg(g, "#f4efe2"); box(g, "#cfe0dc", 124, 0, 116, ART_H); for (const [x, y, w] of [[128, 80, 24], [156, 98, 20], [196, 88, 22], [220, 70, 20]]) { box(g, "#9ab4b0", x, y, w, 60); for (let k = 0; k < 4; k++) box(g, "#cfe0dc", x + 5, y + 6 + k * 11, w - 10, 4); }
    at(g, 184, 48, -0.35, 1, () => {
      line(g, "#1c2a4a", 12, "M-6 20L-22 -6L-30 -26M8 20L14 -8L10 -30"); fill(g, "#5a3320", "M-40 -24L-24 -32L-22 -38L-42 -34Z"); fill(g, "#5a3320", "M2 -28L20 -30L20 -36L0 -36Z"); line(g, "#1d3050", 9, "M-14 40L-36 52M18 40L40 30"); fill(g, "#27406b", "M-16 14Q2 6 20 14L22 48L-18 48Z"); oval(g, "#f0b48c", -39, 53, 6); oval(g, "#f0b48c", 43, 28, 6); fill(g, "#fff", "M-6 48L10 48L2 34Z"); line(g, "#d6402b", 5, "M2 44Q14 26 4 10");
      oval(g, "#f0b48c", 2, 60, 14); eye(g, -4, 58, 5, 0, 0.3); eye(g, 8, 58, 5, 0, 0.3); oval(g, "#5a1a18", 2, 51, 4, 3); fill(g, "#5a3320", "M-12 64Q2 70 16 64Q14 78 2 78Q-10 78 -12 64Z");
    });
    for (const [x, y] of [[138, 30], [222, 84], [140, 62]]) { oval(g, "#c98a1c", x, y, 6); oval(g, "#ffcf3d", x - 1, y - 1, 5); }
    box(g, "#d6402b", 0, 0, 124, 34); say(g, "GRAVITY", 62, 18, 112, 27, "#fff"); say(g, "PAY", 58, 60, 106, 42, "#1f1a24", { fat: 0.06 }); say(g, "UP", 44, 101, 80, 48, "#d6402b", { fat: 0.08 }); line(g, "#d6402b", 9, "M98 118L98 88M86 99L98 86L110 99");
  }),
  ad("hats", "#fff", ["bl", "2", "#fff", "A DAY"], (g) => {
    bg(g, "#e9f3f8"); box(g, "#2f7fb5", 0, 0, 134, ART_H); box(g, "#1f6496", 126, 0, 8, ART_H);
    g.save(); g.translate(13, 9); g.scale(0.93, 0.93); oval(g, "#c98a64", 188, 118, 25, 24); oval(g, "#f0b48c", 186, 114, 24, 22); eye(g, 178, 112, 7, 0, -0.5); eye(g, 196, 112, 7, 0, -0.5); oval(g, "#5a1a18", 187, 124, 5, 3);
    round(g, INK, 160, 95, 54, 6, 3); round(g, INK, 170, 76, 34, 22, 3); box(g, "#d6402b", 170, 90, 34, 5); oval(g, "#e8c070", 188, 75, 30, 5); oval(g, "#d8a850", 188, 70, 17, 9); box(g, "#7a3550", 172, 70, 33, 4); fill(g, "#4e9a56", "M170 62Q172 42 190 42Q206 44 206 62Z"); fill(g, "#357040", "M206 62L222 64Q214 54 204 56Z"); box(g, "#27406b", 176, 26, 26, 18); fill(g, "#27406b", "M176 40L166 45L212 45L202 40Z"); box(g, "#ffcf3d", 176, 36, 26, 4); fill(g, "#e4572e", "M178 26L190 2L201 26Z"); oval(g, "#fff", 190, 3, 4); for (const [x, y] of [[188, 16], [193, 21]]) oval(g, "#ffcf3d", x, y, 2.4); g.restore();
    at(g, 84, 98, -0.4, 1, () => { round(g, "#15486e", -29, -10, 62, 26, 13); round(g, "#fff", -32, -14, 62, 26, 13); fill(g, "#e4572e", "M-1 -14L17 -14Q30 -14 30 -1Q30 12 17 12L-1 12Z"); round(g, "#ffd9c9", 3, -10, 20, 5, 2.5); });
    say(g, "MAY CAUSE", 64, 20, 118, 26, "#fff", { wide: 0.86 }); say(g, "HATS", 64, 54, 116, 44, "#ffe08a", { fat: 0.05 });
  }),
  ad("puddle", "#f2f2ee", ["tr", "9", "#d8e2e8", "A MONTH"], (g) => {
    bg(g, "#4a5560"); for (let r = 0; r < 4; r++) for (let x = (r % 2) * 20 - 20; x < 240; x += 40) box(g, "#57636f", x, r * 15, 37, 12); box(g, "#38424c", 0, 58, ART_W, 70); rain(g, "#8fa4b4", 10, 240, 2, 50, 30, 2);
    fill(g, "#255a86", "M40 92Q30 70 74 66Q110 52 148 62Q204 58 208 80Q216 100 170 104Q116 114 80 104Q46 106 40 92Z"); fill(g, "#4a98d0", "M44 88Q38 72 78 68Q112 56 148 66Q198 62 202 80Q206 94 168 98Q116 106 82 98Q50 100 44 88Z"); fill(g, "#8ccaf0", "M60 78Q74 70 88 68Q80 76 66 84Z");
    eye(g, 104, 72, 18, 0, -0.35); eye(g, 146, 72, 18, 0, -0.35); line(g, "#1f3a52", 4, "M86 52L106 46M164 52L144 46"); frown(g, "#1f3a52", 4, 125, 101, 8);
    say(g, "ADOPT A", 78, 20, 144, 32, "#fff", { edge: "#38424c" }); say(g, "PUDDLE", 120, 114, 160, 30, "#ffcf6a", { fat: 0.05 });
  }),
  ad("name", "#dfe6ea", ["br", "26", "#fff", "LETTERS"], (g) => {
    bg(g, "#c0302a"); say(g, "YOUR NAME", 120, 17, 220, 30, "#fff"); box(g, "#fff", 8, 34, 224, 68); for (let i = 0; i < 3; i++) line(g, "#c4d0d8", 2, `M18 ${54 + i * 18}L222 ${54 + i * 18}`);
    line(g, "#27406b", 6, "M34 84L34 50L58 84L58 50M80 68Q66 66 68 78Q74 88 82 70L84 84M98 84L98 68Q106 62 110 70L110 84M110 72Q120 62 124 70L124 84M138 76L156 74Q154 62 144 66Q132 78 144 84Q152 86 158 80"); line(g, INK, 9, "M24 74Q90 62 172 76");
    at(g, 168, 68, -0.16, 1, () => { round(g, "#c0302a", -56, -28, 112, 56, 6); round(g, "#fff", -51, -23, 102, 46, 4); say(g, "SOLD", 0, 1, 96, 44, "#c0302a", { fat: 0.05 }); });
    say(g, "HAS BEEN", 84, 115, 150, 25, "#fff");
  }),
  ad("missyou", "#fdf6ff", ["bl", "1", "#6a4a8c", "KISS"], (g) => {
    bg(g, "#cdb6e6"); oval(g, "#dccaf0", 176, 60, 66); oval(g, "#a88cc8", 176, 116, 56, 8);
    fill(g, "#5a3018", "M126 50L226 42L230 108Q178 120 128 110Z"); fill(g, "#8a5028", "M124 58L228 58L228 106Q176 116 124 106Z"); fill(g, "#a8683a", "M124 58L228 58L228 68L124 68Z"); fill(g, "#3a1c0c", "M128 52L224 44L226 58L126 58Z"); g.setLineDash([5, 4]); line(g, "#d8a878", 2, "M130 102Q176 110 222 102", "butt"); g.setLineDash([]);
    eye(g, 156, 78, 14, 0, 0.3); eye(g, 192, 78, 14, 0, 0.3); line(g, "#3a1c0c", 5, "M140 66L160 58M208 66L188 58"); frown(g, "#3a1c0c", 4, 174, 104, 9); for (const [x, y] of [[148, 98], [204, 96], [206, 112]]) drop(g, "#4aa8e0", x, y, 7);
    oval(g, "#4a3a5c", 178, 22, 5, 4); oval(g, "#efe6fa", 171, 16, 8, 5, 0.6); oval(g, "#efe6fa", 186, 16, 8, 5, -0.6);
    say(g, "We miss", 58, 24, 108, 32, "#4a2a6c", SCRIPT); say(g, "your", 58, 51, 90, 30, "#4a2a6c", SCRIPT); say(g, "money", 62, 80, 114, 40, "#b3265a", SCRIPT);
  }),
  ad("stairs", "#efe3c8", null, (g) => {
    bg(g, "#efe3c8"); fill(g, "#c5281e", "M240 0L240 128L96 128Z"); let d = "M96 128"; for (let i = 0; i < 8; i++) d += `L${96 + i * 18} ${112 - i * 16}L${114 + i * 18} ${112 - i * 16}`; fill(g, INK, d + "L240 14L114 128Z");
    const man = (x: number, y: number, s: number, c: string) => { oval(g, c, x + 3 * s, y - 34, 7); line(g, c, 10, `M${x} ${y - 23}L${x - 2 * s} ${y - 13}`); line(g, c, 5.5, `M${x - 2 * s} ${y - 13}L${x + 8 * s} ${y - 9}L${x + 7 * s} ${y - 2}M${x - 2 * s} ${y - 13}L${x - 6 * s} ${y - 2}M${x} ${y - 24}L${x + 11 * s} ${y - 17}`); };
    man(122, 96, 1, "#c5281e"); man(178, 48, -1, "#c5281e"); fill(g, "#efe3c8", "M152 118L182 92L175 85L200 80L195 104L188 98L158 125Z"); fill(g, "#efe3c8", "M234 62L212 82L218 89L194 94L199 70L206 76L228 55Z");
    say(g, "STAIRS!", 66, 26, 122, 38, "#c5281e", { fat: 0.07, wide: 0.88 }); say(g, "NOW", 46, 60, 80, 27, INK, { fat: 0.05 }); say(g, "BOTH", 46, 86, 80, 27, INK, { fat: 0.05 }); say(g, "WAYS", 46, 112, 80, 27, INK, { fat: 0.05 });
  }),
  ad("goodboy", "#fff", ["tr", "K9", "#33414a", ""], (g) => {
    bg(g, "#b8c4c4"); for (let i = 0; i < 6; i++) box(g, "#93a2a4", 0, 8 + i * 22, ART_W, 2);
    fill(g, "#a8692f", "M126 128Q124 84 164 84Q204 84 206 128Z"); fill(g, "#7a4520", "M124 30Q106 34 108 66Q112 84 126 72Q130 50 136 36Z"); fill(g, "#7a4520", "M206 30Q224 34 222 66Q218 84 204 72Q200 50 194 36Z"); oval(g, "#c98a46", 165, 48, 38, 34); oval(g, "#f0dcb8", 165, 64, 24, 18); fill(g, "#f0dcb8", "M160 18L170 18L172 56L158 56Z");
    eye(g, 148, 42, 9, -0.45, 0.1); eye(g, 182, 42, 9, -0.45, 0.1); line(g, "#7a4520", 5, "M138 31L154 27M192 31L176 27"); oval(g, INK, 165, 57, 9, 6); line(g, INK, 3, "M165 62L165 68M154 74Q160 66 165 70Q170 66 176 74");
    round(g, "#14181c", 118, 88, 96, 38, 3); say(g, "00417", 166, 107, 72, 28, "#fff", { font: "monospace" }); for (const x of [120, 212]) { oval(g, "#c98a46", x, 106, 9, 11); line(g, "#7a4520", 2, `M${x - 3} 100L${x - 3} 106M${x + 3} 100L${x + 3} 106`); }
    say(g, "GOOD", 50, 24, 94, 34, "#22303a", { fat: 0.05 }); say(g, "BOY™?", 52, 58, 96, 34, "#22303a", { fat: 0.05 }); box(g, "#c0302a", 0, 84, 108, 34); say(g, "PROVE IT", 54, 102, 100, 26, "#fff", { wide: 0.86 });
  }),
  ad("nothing", "#f0dfb8", null, (g) => {
    bg(g, "#6b7a2c"); box(g, "#e88a2a", 0, 100, ART_W, 28); box(g, "#f2b632", 0, 94, ART_W, 6);
    for (const [x, r] of [[32, 14], [92, 21], [186, 38]]) { box(g, "#4a2a14", x - r - 5, 90, r * 2 + 10, 8); box(g, "#8a5024", x - r - 5, 90, r * 2 + 10, 3); fill(g, "#a4b468", `M${x - r} 90L${x - r} ${90 - r}Q${x - r} ${90 - r * 2} ${x} ${90 - r * 2}Q${x + r} ${90 - r * 2} ${x + r} ${90 - r}L${x + r} 90Z`); line(g, "#e4eec0", r * 0.13, `M${x - r * 0.7} ${90 - r * 0.4}L${x - r * 0.7} ${90 - r}Q${x - r * 0.7} ${90 - r * 1.6} ${x - r * 0.2} ${90 - r * 1.72}`); oval(g, "#e4eec0", x, 90 - r * 2 - 2, r * 0.13 + 1.5); }
    tube(g, "NOTHING", 72, 21, 20, "#f0dfb8", 1.35, 2.2); say(g, "IN THREE SIZES", 120, 114, 216, 25, "#4a2410", { wide: 0.95 });
  }),
  ad("spin", "#fff", null, (g) => {
    bg(g, "#3a1a6a"); rays(g, "#4a2484", 176, 64, 16); for (let i = 0; i < 20; i++) { const a = i * TAU / 20; oval(g, i % 2 ? "#ffe14a" : "#fff", 176 + Math.cos(a) * 60, 66 + Math.sin(a) * 60, 3.4); } oval(g, "#c99a3b", 176, 66, 55);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.beginPath(); g.moveTo(176, 66); g.arc(176, 66, 51, a, a + TAU / 6); g.fillStyle = ["#e4372a", "#fff6e0", "#2b8583"][i % 3]; g.fill(); at(g, 176, 66, a + TAU / 12, 1, () => say(g, "NO", 33, 0, 34, 22, i % 3 === 1 ? "#c0302a" : "#fff", { turn: Math.PI / 2 })); }
    oval(g, "#7a4a14", 176, 66, 10); oval(g, "#ffcf3d", 175, 65, 8); fill(g, "#fff", "M166 0L186 0L176 22Z"); fill(g, "#d6402b", "M169 0L183 0L176 17Z");
    say(g, "SPIN!", 58, 28, 106, 44, "#ffe14a", { edge: "#c0302a", turn: -0.08 }); say(g, "EVERYONE", 57, 66, 106, 26, "#fff", { wide: 0.8 }); say(g, "LOSES!", 57, 93, 106, 32, "#fff", { fat: 0.04 });
  }),
  ad("island", "#fff6e0", ["tr", "60", "#1d4a68"], (g) => {
    bg(g, "#7fd0d8"); box(g, "#b4e6de", 0, 40, ART_W, 48); oval(g, "#fff3b0", 18, 56, 13); box(g, "#1f8a9a", 0, 88, ART_W, 40); fill(g, "#e8c98a", "M36 98Q80 82 126 82Q196 82 222 98Q136 110 36 98Z");
    line(g, "#7a4a22", 7, "M96 94Q88 64 104 40"); for (const [x, y] of [[74, 38], [82, 24], [128, 24], [134, 42], [80, 54]]) line(g, "#2f8a4a", 7, `M104 40Q${(x + 104) / 2} ${y - 8} ${x} ${y}`);
    const sign = (x: number, y: number, w: number, h: number, c: string, t: string, ink: string) => { line(g, "#4a3020", 4, `M${x + w / 2} ${y + h}L${x + w / 2} 96`, "butt"); box(g, "#fff", x, y, w, h); box(g, c, x + 2, y + 2, w - 4, h - 4); say(g, t, x + w / 2, y + h / 2, w - 6, h * 0.85, ink); };
    sign(136, 30, 66, 33, "#e4372a", "BUY!", "#ffe14a"); sign(42, 62, 44, 25, "#27406b", "BUY!", "#fff"); sign(108, 66, 44, 23, "#ffcf3d", "SALE", "#c0302a"); sign(158, 66, 56, 26, "#7a3a8a", "NOW!", "#fff");
    say(g, "Visit", 38, 18, 70, 30, "#1d4a68", SCRIPT); say(g, "AD-FREE ISLAND", 120, 114, 226, 27, "#fff6e0", { wide: 0.92 });
  }),
  ad("talking", "#e8e2c4", ["tr", "1", "#c4d88a", "A WORD"], (g) => {
    bg(g, "#16241c"); fill(g, "#22382a", "M240 0L240 128L150 128L60 0Z"); g.save(); g.translate(-9, 2); fill(g, "#a8603c", "M124 58Q122 10 166 10Q212 12 210 58Q208 80 194 92Q188 122 166 120Q146 116 148 96Q124 86 124 58Z"); fill(g, "#e0996a", "M128 56Q126 14 164 14Q204 16 203 56Q200 76 188 88Q182 114 166 113Q152 110 154 92Q130 82 128 56Z");
    line(g, "#8a4426", 7, "M142 54Q140 28 166 28Q190 30 188 54Q186 66 176 74"); line(g, "#8a4426", 6, "M156 52Q160 42 170 46Q176 54 166 62Q158 68 162 82"); oval(g, "#3a140c", 160, 68, 7, 10); g.restore();
    round(g, "#c0302a", 8, 50, 60, 36, 10); fill(g, "#c0302a", "M58 60L84 70L58 80Z"); for (const x of [22, 37, 52]) oval(g, "#fff", x, 68, 5);
    line(g, "#c4d88a", 4, "M88 60Q93 68 88 78M98 54Q105 68 98 84");
    say(g, "KEEP", 60, 26, 110, 36, "#e8e2c4"); say(g, "TALKING™", 74, 109, 140, 31, "#c4d88a", { wide: 0.88 });
  }),
  ad("hold", "#fff", ["bl", "9006", "#5a3a20", "IN QUEUE"], (g) => {
    bg(g, "#e8b8a0"); for (let x = 0; x < 240; x += 24) box(g, "#e2a98e", x, 0, 12, ART_H); line(g, "#fff", 1.6, "M240 40L196 62M240 70L200 66M214 0L190 40M240 40Q222 40 216 26M226 48Q214 46 210 34");
    fill(g, "#3a5a5c", "M112 128Q114 98 146 96L190 96Q220 98 224 128Z"); fill(g, "#fff", "M154 96L182 96L168 120Z"); fill(g, "#c0302a", "M164 98L172 98L175 122L168 128L161 122Z"); box(g, "#d8ceb0", 161, 82, 14, 16);
    oval(g, "#cfc3a0", 168, 48, 33, 34); oval(g, "#f7f0d8", 165, 45, 31, 32); round(g, "#f7f0d8", 148, 64, 38, 24, 7); oval(g, "#2a1a18", 153, 48, 9, 11); oval(g, "#2a1a18", 180, 48, 9, 11); fill(g, "#2a1a18", "M166 58L161 67L171 67Z"); box(g, "#2a1a18", 150, 76, 34, 2.4); for (let x = 154; x < 184; x += 6) box(g, "#2a1a18", x, 71, 1.8, 13);
    line(g, INK, 11, "M208 30Q222 56 206 84"); round(g, INK, 192, 22, 24, 16, 6); round(g, INK, 188, 74, 26, 17, 6); line(g, "#e8dfc0", 6, "M224 122Q236 92 216 62"); for (const y of [50, 57, 64]) line(g, "#f7f0d8", 5, `M220 ${y + 4}L207 ${y}`);
    say(g, "Please", 60, 30, 112, 38, "#4a2a18", SCRIPT); say(g, "HOLD™", 64, 72, 120, 44, "#c0302a", { font: "serif", fat: 0.03 });
  }),
  ad("milk", "#fff", null, (g) => {
    bg(g, "#8fcbe8"); fill(g, "#6fae4a", "M0 96Q120 80 240 96L240 128L0 128Z");
    g.save(); g.translate(18, 15); g.scale(0.9, 0.9); fill(g, "#2a2226", "M112 108L112 118L132 118L130 108ZM196 108L196 118L216 118L213 108Z"); box(g, "#efe8dc", 116, 84, 13, 26); box(g, "#efe8dc", 198, 84, 13, 26); round(g, "#d8cfc0", 104, 40, 114, 54, 22); round(g, "#fbf7ee", 104, 36, 114, 52, 22); fill(g, "#3a3034", "M128 36Q124 60 142 62Q158 58 154 36Z"); fill(g, "#3a3034", "M218 58Q196 56 194 72Q196 86 208 84Q218 76 218 62Z"); oval(g, "#f2a0a8", 180, 90, 12, 8);
    line(g, "#5f656e", 8, "M160 40Q180 56 178 84", "butt"); g.setLineDash([3, 3]); line(g, "#fff", 5, "M160 40Q180 56 178 84", "butt"); g.setLineDash([]); fill(g, "#f0b48c", "M160 36Q170 46 175 58Q190 44 180 36Z"); round(g, "#e4372a", 169, 58, 14, 19, 3);
    oval(g, "#fbf7ee", 92, 40, 21, 23); fill(g, "#3a3034", "M92 18Q74 18 72 40Q84 44 92 34Z"); oval(g, "#f2a0a8", 86, 58, 18, 11); for (const x of [80, 92]) oval(g, "#8a4048", x, 57, 2.6, 3.4); eye(g, 84, 36, 6, 0.4, 0); eye(g, 102, 36, 6, 0.4, 0); oval(g, "#e8dfd0", 116, 26, 11, 6, -0.4); oval(g, "#3a3034", 70, 26, 10, 6, 0.4); line(g, "#d8b878", 5, "M82 18L78 8M104 18L108 8"); g.restore();
    say(g, "REALISTIC", 176, 20, 116, 29, "#1d4a68", { wide: 0.76 }); say(g, "MILK", 54, 106, 98, 40, "#fff", { edge: "#1d5a34" });
  }),
  ad("fall", "#fff", ["br", "42", "#1c4a4c", "METRES"], (g) => {
    bg(g, "#a4d4c8"); fill(g, "#7ab8ae", "M0 0L34 0L52 128L0 128Z"); fill(g, "#7ab8ae", "M240 0L206 0L188 128L240 128Z"); for (let i = 0; i < 5; i++) { box(g, "#d8f0e4", 8, 4 + i * 20, 12 + i, 11); box(g, "#d8f0e4", 220 - i, 4 + i * 20, 12 + i, 11); }
    for (const x of [74, 98, 166]) line(g, "#fff", 3, `M${x} 4L${x} ${x === 98 ? 22 : 34}`);
    fill(g, "#1c4a4c", "M108 74Q104 58 118 52L140 52Q152 56 150 76L146 84L112 84Z"); line(g, "#27343c", 11, "M116 82L98 74L88 88M140 82L160 78L166 92"); fill(g, "#7a3a1c", "M80 86L94 90L90 97L76 94Z"); fill(g, "#7a3a1c", "M160 90L174 90L176 98L160 98Z"); oval(g, "#f0b48c", 129, 38, 14); fill(g, "#4a2a18", "M116 32Q110 14 122 18Q124 6 134 16Q146 10 143 32Q130 24 116 32Z"); oval(g, INK, 124, 39, 2); oval(g, INK, 135, 39, 2); arc(g, "#8a4426", 2, 129, 43, 5, 0.2, Math.PI - 0.2);
    line(g, "#1c4a4c", 9, "M112 58L98 62M147 58L170 52"); fill(g, "#fff", "M70 44L96 50L96 78L70 72Z"); fill(g, "#e2e6e0", "M96 50L118 44L118 70L96 78Z"); for (const y of [52, 58, 64]) line(g, "#7f8f94", 2, `M75 ${y}L91 ${y + 4}M101 ${y + 4}L113 ${y}`, "butt"); fill(g, "#fff", "M166 40L184 40Q183 54 175 54Q167 54 166 40Z"); arc(g, "#fff", 2.4, 185, 46, 4); steam(g, "#fff", 175, 36, 13, 2.4);
    box(g, "#f2b632", 0, 98, ART_W, 30); say(g, "FALL RESPONSIBLY", 100, 114, 192, 27, "#1c4a4c", { wide: 0.76 });
  }),
  ad("whisper", "#fff", ["tr", "10", "#1c1a22"], (g) => {
    bg(g, INK); burst(g, "#e4372a", 176, 70, 150, 96, 15, 0.1); burst(g, "#ffcf3d", 176, 70, 104, 66, 15, 0.3);
    oval(g, "#8c1c1a", 168, 78, 58, 40); oval(g, "#d6402b", 168, 74, 58, 40); oval(g, "#3a0c10", 168, 74, 45, 28); fill(g, "#fff", "M128 62Q168 34 208 62Q188 67 168 67Q148 67 128 62Z"); for (const x of [149, 161, 174, 187]) box(g, "#c9ccd2", x, 49, 1.6, 17); oval(g, "#e87a84", 168, 93, 27, 10);
    say(g, "WHISPERING", 100, 28, 190, 40, "#fff", { edge: INK, turn: -0.08, wide: 0.84 }); say(g, "LESSONS!", 92, 106, 172, 42, "#fff", { edge: INK, turn: -0.06 });
  }),
  ad("lamps", "#f0dfb8", ["bl", "3", "#f0dfb8", "A NIGHT"], (g) => {
    bg(g, "#2b4a52"); for (let x = 6; x < 240; x += 22) for (let r = 0; r < 5; r++) burst(g, "#345862", x + (r % 2) * 11, 8 + r * 22, 5, 2, 4); fill(g, "#ffdf8a", "M150 40L206 40L246 128L110 128Z"); fill(g, "#fff0b8", "M160 40L196 40L218 128L138 128Z"); box(g, "#6b3a24", 0, 118, ART_W, 10);
    fill(g, "#1f1a24", "M158 66Q178 58 198 66L200 100L196 126L183 126L179 104L174 126L161 126L157 100Z"); fill(g, "#fff", "M172 62L184 62L178 82Z"); fill(g, "#c0302a", "M171 64L178 68L185 64L185 73L178 69L171 73Z"); line(g, "#1f1a24", 8, "M160 70L152 96M196 70L204 96"); oval(g, "#f0b48c", 152, 100, 5); oval(g, "#f0b48c", 204, 100, 5); round(g, "#f0b48c", 165, 38, 26, 24, 9); frown(g, "#7a3a24", 2.6, 178, 58, 5);
    fill(g, "#c0402a", "M160 6L196 6L216 46L140 46Z"); fill(g, "#e4684a", "M160 6L176 6L168 46L140 46Z"); fill(g, "#f2b632", "M141 40L215 40L217 47L139 47Z"); line(g, "#f2b632", 2, "M208 46L208 62"); oval(g, "#f2b632", 208, 64, 3);
    say(g, "NOW", 62, 20, 100, 29, "#f0dfb8"); say(g, "HIRING", 64, 50, 116, 34, "#f0dfb8"); say(g, "LAMPS", 66, 82, 118, 38, "#ffcf3d", { fat: 0.05 });
  }),
  // (The billboard that apologises before it is shot: the plan's "Variations".)
  ad("sorry", "#fff", ["br", "1", "#7a3550"], (g) => {
    bg(g, "#f6d9c4"); oval(g, "#f0c4aa", 120, 84, 60);
    line(g, "#5a7a3a", 6, "M132 124Q134 84 122 68Q110 54 96 74"); oval(g, "#6f9448", 142, 98, 15, 6, -0.5); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; oval(g, "#e4708a", 92 + Math.cos(a) * 14, 84 + Math.sin(a) * 14, 10); } oval(g, "#ffcf3d", 92, 84, 13); oval(g, "#3a2410", 87, 82, 2.2); oval(g, "#3a2410", 97, 82, 2.2); frown(g, "#3a2410", 2.4, 92, 94, 5); oval(g, "#e4708a", 70, 118, 10, 5, 0.3); oval(g, "#e4708a", 98, 122, 10, 5, -0.2);
    fill(g, "#b5522c", "M112 108L156 108L151 128L117 128Z"); box(g, "#d4703e", 108, 102, 52, 10);
    say(g, "SORRY™", 120, 32, 224, 60, "#7a3550", SCRIPT);
  }),
];

// ---- the stamp ----------------------------------------------------------------------------------
// The paper, with half-round bites along its four edges.
function perforated(g: G, paper: string) {
  const n = [32, 18], step = 8, r = 3;
  g.beginPath(); g.moveTo(0, 0);
  for (let i = 0; i < n[0]; i++) g.arc((i + 0.5) * step, 0, r, Math.PI, 0, true);
  g.lineTo(STAMP_W, 0); for (let i = 0; i < n[1]; i++) g.arc(STAMP_W, (i + 0.5) * step, r, -Math.PI / 2, Math.PI / 2, true);
  g.lineTo(STAMP_W, STAMP_H); for (let i = n[0] - 1; i >= 0; i--) g.arc((i + 0.5) * step, STAMP_H, r, 0, Math.PI, true);
  g.lineTo(0, STAMP_H); for (let i = n[1] - 1; i >= 0; i--) g.arc(0, (i + 0.5) * step, r, Math.PI / 2, -Math.PI / 2, true);
  g.closePath(); g.fillStyle = paper; g.fill();
}
function stamp(g: G, p: Picture) {
  perforated(g, p.paper);
  g.save(); g.translate(STAMP_EDGE, STAMP_EDGE); g.beginPath(); g.rect(0, 0, ART_W, ART_H); g.clip();
  p.art(g);
  if (p.price) {
    const [corner, value, ink, unit = value === "1" ? "LICK" : "LICKS"] = p.price, x = corner[1] === "l" ? 20 : ART_W - 20, y = corner[0] === "t" ? 12 : ART_H - (unit ? 18 : 12);
    say(g, value, x, y, 36, 20, ink, { font: "serif" }); if (unit) say(g, unit, x, y + 12, 36, 9, ink);
  }
  g.restore();
}

// What goes on a billboard. `paint` fills a canvas of STAMP_W by STAMP_H with the whole stamp. It
// letters with fitText, so it runs on a recorder (tools/artrec.ts), and src/artplay.ts plays it back.
export interface ScifiAdvert { name: string; paint(g: G): void }
export const SCIFI_ADVERTS: ScifiAdvert[] = PICTURES.map((p) => ({ name: p.name, paint: (g) => stamp(g, p) }));

// ---- the town's own signs -----------------------------------------------------------------------
// Fixed signs of SCIFI_SIGN_W by SCIFI_SIGN_H, seen small: a shop's has its trade's picture and name, and a
// street's has at most four words.
export const SCIFI_SIGN_W = 128, SCIFI_SIGN_H = 48;
export interface ScifiSign { name: string; paint(g: G): void }
const board = (name: string, ground: string, rim: string, art: (g: G) => void): ScifiSign => ({
  name, paint(g) { box(g, rim, 0, 0, SCIFI_SIGN_W, SCIFI_SIGN_H); box(g, ground, 3, 3, SCIFI_SIGN_W - 6, SCIFI_SIGN_H - 6); g.save(); g.beginPath(); g.rect(0, 0, SCIFI_SIGN_W, SCIFI_SIGN_H); g.clip(); art(g); g.restore(); },
});
// A name in one line or two, right of the picture unless told otherwise.
const name2 = (g: G, a: string, b: string, c: string, o: Type = {}, x = 84, w = 78) => { if (b) { say(g, a, x, 16, w, 18, c, o); say(g, b, x, 34, w, 18, c, o); } else say(g, a, x, 25, w, 24, c, o); };
const CREAM = "#f0dfb8", BLUE = "#27406b", RED = "#e4572e", TEAL = "#3f7f86", PLUM = "#7a3550", GOLD = "#f2b632", BRASS = "#c99a3b";

export const SCIFI_SIGNS: ScifiSign[] = [
  board("tun", RED, CREAM, (g) => {
    line(g, "#bfe4dc", 13, "M10 40L10 26Q10 13 24 13L42 13", "butt"); line(g, "#e8f6f0", 3, "M7 40L7 26Q8 10 24 9L42 9", "butt"); box(g, CREAM, 2, 34, 16, 6); box(g, CREAM, 34, 5, 6, 16); oval(g, INK, 24, 14, 4); name2(g, "TUN &", "DAUGHTERS", "#fff6e0", { font: "serif" });
  }),
  board("returned", CREAM, BLUE, (g) => {
    oval(g, "#e0a080", 22, 16, 7); fill(g, BLUE, "M10 42Q10 24 22 24Q34 24 34 42Z"); box(g, "#fff", 15, 30, 14, 8); line(g, RED, 4, "M42 34Q48 12 34 9M39 4L33 9L38 15"); name2(g, "RETURNED", "PERSONS", BLUE, { wide: 0.86 });
  }),
  board("secondwind", "#cfe6de", TEAL, (g) => {
    oval(g, TEAL, 14, 24, 9); oval(g, "#5a9aa0", 12, 22, 7); oval(g, INK, 15, 20, 2); for (const [y, x] of [[17, 40], [25, 46], [33, 38]]) line(g, "#fff", 4, `M24 ${y}Q32 ${y - 4} ${x} ${y}`); name2(g, "SECOND", "WIND", "#1d4a50", { style: "italic bold" });
  }),
  board("noodle", PLUM, GOLD, (g) => {
    bowl(g, 24, 24, 17, CREAM, "#c8b48c", GOLD); for (const x of [14, 21, 28]) line(g, "#ffe08a", 3, `M${x} 24Q${x + 3} 15 ${x} 5`); line(g, RED, 3, "M30 22L42 6"); name2(g, "HOT WET", "DINNER", "#ffe9b0");
  }),
  board("tailor", BLUE, BRASS, (g) => {
    round(g, "#a9bcc4", 10, 6, 28, 22, 5); round(g, INK, 14, 11, 20, 8, 3); oval(g, GOLD, 19, 15, 2.6); oval(g, GOLD, 29, 15, 2.6); fill(g, RED, "M24 35L10 28L10 42ZM24 35L38 28L38 42Z"); oval(g, "#b33a20", 24, 35, 4); name2(g, "HEM &", "RIVET", CREAM, { font: "serif" });
  }),
  board("ladders", GOLD, "#7a3a1c", (g) => {
    line(g, "#7a3a1c", 4, "M12 44L18 8M34 44L30 8", "butt"); for (const y of [38, 29, 20]) line(g, "#7a3a1c", 3.4, `M14 ${y}L32 ${y}`, "butt"); fill(g, "#fff", "M10 3L38 3L38 10Q30 16 24 11Q16 16 10 10Z"); name2(g, "UP TO", "A POINT", "#5a2a14");
  }),
  board("weather", "#8fc6d0", "#fff6e0", (g) => {
    burst(g, GOLD, 18, 17, 14, 9, 10); for (const [x, y, r] of [[18, 30, 9], [29, 25, 11], [40, 31, 8]]) oval(g, "#fff", x, y, r); box(g, "#fff", 18, 30, 22, 9); name2(g, "MILD", "WEATHER", "#1d3a66");
  }),
  board("dings", TEAL, CREAM, (g) => {
    fill(g, GOLD, "M6 32L10 16Q12 12 18 12L30 12L33 18L37 14L42 18L44 32Z"); box(g, "#d5eef0", 13, 16, 12, 8); oval(g, "#1d4a50", 14, 36, 5, 3); oval(g, "#1d4a50", 35, 36, 5, 3); at(g, 34, 23, 0.7, 1, () => { round(g, "#fff", -7, -2.5, 14, 5, 2); round(g, "#fff", -2.5, -7, 5, 14, 2); }); name2(g, "DING'S", "REPAIRS", "#fff6e0", { wide: 0.9 });
  }),
  board("grocer", "#1b2a4a", GOLD, (g) => {
    oval(g, "#ffe08a", 24, 24, 17); fill(g, "#1b2a4a", "M24 24L48 10L48 26Z"); fill(g, "#e8b23a", "M24 24L39 15L39 20Z"); for (const [x, y, r] of [[16, 18, 4], [20, 32, 5], [31, 33, 3]]) oval(g, "#d99a2c", x, y, r); name2(g, "MOON &", "SUNDRY", "#ffe9b0", { font: "serif" });
  }),
  board("hotel", "#c2483a", CREAM, (g) => {
    for (let i = 0; i < 6; i++) { const x = 7 + (i % 3) * 13, y = 7 + (i > 2 ? 18 : 0); box(g, CREAM, x, y, 12, 16); box(g, i === 4 ? "#ffdf7a" : "#3a1a1c", x + 1.5, y + 1.5, 9, 13); } oval(g, "#5a3320", 26, 36, 3); box(g, BLUE, 21.5, 36, 9, 3.5); name2(g, "THE", "PIGEONHOLE", "#fff6e0", {}, 85, 74);
  }),
  board("belljar", "#e6ecc8", "#3f6a44", (g) => {
    line(g, "#7a4a22", 4, "M24 40L24 26"); oval(g, "#4e9a56", 24, 20, 10); oval(g, "#6fb860", 21, 17, 6); line(g, "#8fb6b0", 3, "M9 40L9 20Q9 5 24 5Q39 5 39 20L39 40"); box(g, "#7a4a22", 5, 39, 38, 5); name2(g, "THE", "BELL JAR", "#2a4a30", { font: "serif" });
  }),
  board("gravity", CREAM, PLUM, (g) => {
    fill(g, GOLD, "M6 6L18 6L18 42L6 42Z"); for (let y = 10; y < 42; y += 5) box(g, INK, 6, y, y % 10 ? 5 : 8, 1.6); oval(g, RED, 33, 34, 8); line(g, "#4a7a3a", 3, "M33 26L36 21"); line(g, PLUM, 3, "M33 6L33 16M28 12L33 17L38 12"); name2(g, "GRAVITY", "BY THE YARD", PLUM, { wide: 0.84 });
  }),
  board("stampsons", "#d9432a", "#fff6e0", (g) => {
    for (const [x, y, w] of [[7, 8, 24], [27, 18, 16], [14, 30, 12]]) { const h = w * 0.72; box(g, "#7d1a14", x + 2, y + 2, w, h); box(g, "#fff6e0", x, y, w, h); box(g, TEAL, x + 2.5, y + 2.5, w - 5, h - 5); oval(g, GOLD, x + w / 2, y + h / 2, h * 0.2); } name2(g, "STAMP", "& SONS", "#fff6e0", { font: "serif" });
  }),
  board("lounge", "#4a2f3c", "#e88a4a", (g) => {
    fill(g, "#e8c07a", "M6 40Q8 33 20 34L36 34L38 20L43 20L43 36Q42 41 36 41Z"); line(g, "#e8c07a", 2, "M39 20L37 13M42 20L44 13"); oval(g, "#e88a4a", 22, 25, 12); arc(g, "#8a3f1c", 3, 22, 25, 6.5, 0, 5); name2(g, "THE SLOW", "LOUNGE", "#ffe0b0", SCRIPT);
  }),
  board("lasers", "#1b2a55", GOLD, (g) => {
    round(g, BRASS, 6, 15, 20, 18, 6); fill(g, "#e0b850", "M24 18L34 11L34 37L24 30Z"); fill(g, "#fff3c0", "M34 18L48 16L48 32L34 30Z"); round(g, "#f0cf70", 8, 17, 14, 4, 2); name2(g, "QUITE", "FRANKLY", "#ffe08a", {}, 87, 74);
  }),
  board("drop", GOLD, INK, (g) => {
    box(g, INK, 6, 24, 16, 20); oval(g, INK, 31, 11, 4.5); line(g, INK, 5, "M30 17L33 27"); line(g, INK, 3.4, "M22 14L31 19L40 13M33 27L27 35M33 27L41 33"); name2(g, "MIND", "THE DROP", INK);
  }),
  board("ground", BLUE, "#fff", (g) => {
    line(g, "#fff", 6, "M22 8L22 34M12 26L22 37L32 26"); line(g, RED, 5, "M6 40L40 8"); say(g, "GROUND", 84, 16, 78, 18, "#fff"); say(g, "SHUT 1903", 84, 34, 78, 17, GOLD);
  }),
  board("floor", CREAM, "#c2483a", (g) => { say(g, "GROUND FLOOR", 64, 16, 112, 18, BLUE); line(g, "#c2483a", 2.4, "M10 19L118 14"); say(g, "UNDER DISCUSSION", 64, 35, 114, 16, "#c2483a", { style: "italic bold" }); }),
  board("tube", "#fff6e0", RED, (g) => { oval(g, RED, 24, 24, 17); oval(g, "#cfeae4", 24, 24, 11); oval(g, INK, 24, 21, 4); fill(g, INK, "M16 33Q18 26 24 26Q30 26 32 33Q24 37 16 33Z"); say(g, "TUBE", 72, 25, 54, 28, "#b33a20"); fill(g, "#b33a20", "M104 14L120 24L104 34Z"); }),
  board("wheels", "#fff", RED, (g) => { oval(g, "#2a2a30", 24, 24, 16); oval(g, "#c9ccd2", 24, 24, 9); oval(g, "#2a2a30", 24, 24, 3); line(g, RED, 5, "M9 39L39 9"); name2(g, "NO", "WHEELS", "#2a2a30"); }),
  board("queue", TEAL, CREAM, (g) => { for (const x of [10, 21, 32]) { oval(g, CREAM, x, 14, 4); round(g, CREAM, x - 4, 19, 8, 18, 3); } fill(g, GOLD, "M100 18L108 18L108 11L122 24L108 37L108 30L100 30Z"); say(g, "QUEUE", 69, 16, 58, 18, "#fff"); say(g, "ISH", 66, 34, 50, 18, GOLD); }),
  board("airmail", CREAM, BLUE, (g) => { for (let x = 4; x < 120; x += 24) for (const y of [3, 38]) { fill(g, RED, `M${x + 3} ${y}L${x + 11} ${y}L${x + 8} ${y + 7}L${x} ${y + 7}Z`); fill(g, BLUE, `M${x + 14} ${y}L${x + 20} ${y}L${x + 17} ${y + 7}L${x + 11} ${y + 7}Z`); } say(g, "AIR MAIL ONLY", 64, 25, 114, 22, BLUE, { wide: 0.86 }); }),
  board("doorstep", "#3a4a3c", BRASS, (g) => { box(g, CREAM, 10, 8, 24, 32); box(g, "#c2483a", 13, 11, 18, 29); oval(g, GOLD, 27, 27, 2); box(g, BRASS, 7, 39, 30, 4); say(g, "LAST DOOR", 82, 16, 78, 17, CREAM, { font: "serif" }); say(g, "1925", 82, 34, 60, 19, GOLD, { font: "serif" }); }),
  board("apology", PLUM, CREAM, (g) => { oval(g, CREAM, 23, 21, 15, 12); fill(g, CREAM, "M14 28L12 42L26 31Z"); say(g, "$", 23, 22, 26, 22, PLUM); name2(g, "APOLOGIES", "5 LICKS", CREAM, { wide: 0.86 }); }),
];

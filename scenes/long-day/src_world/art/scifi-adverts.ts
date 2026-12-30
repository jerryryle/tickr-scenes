// Overpost's printed matter (docs/long-day-cities.md, "Its ambushes"): the rocket billboards'
// adverts, and the town's shop and street signs. tools/pack.ts records
// them into the world asset, and src/city-scifi/scifi-signs.ts plays them back as textures.
//
// An advert is a delivery label on a canvas of LABEL_W by LABEL_H, since three seconds of looking at one signs for it. Its two top corners are
// cut off, as on a freight tag, and the canvas is transparent outside them. The picture is ART_W by ART_H, in the middle of
// the label, and the price is lettered in one of its corners.
//
// (Plain Node: pack.ts imports this as it is.)
type G = CanvasRenderingContext2D;
export const LABEL_W = 256, LABEL_H = 144;
const ART_W = 240, ART_H = 128, LABEL_EDGE = 8;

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
// Tube lettering, drawn as thick lines: `size` is a capital's height and (x, y) the word's middle.
const TUBE: Record<string, [width: number, d: string]> = {
  N: [4, "M0 6L0 0L4 6L4 0"], O: [4.2, "M2.1 0Q0 0 0 2.2L0 3.8Q0 6 2.1 6Q4.2 6 4.2 3.8L4.2 2.2Q4.2 0 2.1 0Z"], T: [3.8, "M0 0L3.8 0M1.9 0L1.9 6"],
  H: [3.8, "M0 0L0 6M3.8 0L3.8 6M0 2.9L3.8 2.9"], I: [0, "M0 0L0 6"], S: [3.8, "M3.7 0.9Q3.3 0 1.9 0Q0.1 0 0.1 1.5Q0.1 2.7 1.9 3Q3.7 3.3 3.7 4.5Q3.7 6 1.9 6Q0.4 6 0 5"], R: [3.8, "M0 6L0 0L2 0Q3.7 0 3.7 1.6Q3.7 3.2 2 3.2L0 3.2M2 3.2L3.8 6"], Y: [4, "M0 0L2 3L4 0M2 3L2 6"], G: [4, "M3.8 1Q3.4 0 2 0Q0 0 0 2L0 4Q0 6 2 6Q4 6 4 4L4 3.3L2.4 3.3"],
};
function tube(g: G, text: string, x: number, y: number, size: number, c: string, thick: number, gap: number) {
  const k = size / 6, w = [...text].reduce((s, ch) => s + TUBE[ch][0] + gap, -gap);
  let u = -w / 2;
  for (const ch of text) { at(g, x + u * k, y - size / 2, 0, k, () => line(g, c, thick, TUBE[ch][1])); u += TUBE[ch][0] + gap; }
}

// Light: a soft pool of it, a neon line with its halo and white core, and a lit ring lying flat.
function shine(g: G, c: string, x: number, y: number, r: number) { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, c + "cc"); s.addColorStop(0.45, c + "55"); s.addColorStop(1, c + "00"); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
const neon = (g: G, c: string, w: number, d: string) => { line(g, c + "55", w * 2.6, d); line(g, c, w, d); line(g, "#fff", w * 0.35, d); };
const ell = (g: G, c: string, w: number, x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const ring = (g: G, c: string, w: number, x: number, y: number, rx: number, ry: number) => { ell(g, c + "55", w * 2.4, x, y, rx, ry); ell(g, c, w, x, y, rx, ry); ell(g, "#fff", w * 0.35, x, y, rx, ry); };
const stars = (g: G, c: string, at: [number, number][]) => { for (const [x, y] of at) oval(g, c, x, y, 1.7); };
// Yellow and black chevrons over a strip, and a block of barcode.
function hazard(g: G, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); box(g, "#ffc81e", x, y, w, h);
  for (let u = x - h; u < x + w; u += 14) fill(g, "#14121c", `M${u} ${y + h}L${u + 7} ${y + h}L${u + 7 + h} ${y}L${u + h} ${y}Z`);
  g.restore();
}
// A small weight, the mark of the city's money, which is grams. It is r from its middle to its foot.
function weight(g: G, c: string, x: number, y: number, r: number) { arc(g, c, r * 0.3, x, y - r * 0.62, r * 0.3); fill(g, c, `M${x - r * 0.6} ${y - r * 0.3}L${x + r * 0.6} ${y - r * 0.3}L${x + r} ${y + r}L${x - r} ${y + r}Z`); }
function bars(g: G, c: string, x: number, y: number, w: number, h: number) { for (let u = 0, i = 0; u < w - 1; i++) { const b = [2, 1, 3, 1, 2, 4, 1][i % 7]; box(g, c, x + u, y, Math.min(b, w - u), h); u += b + [1, 2, 1, 1, 2][i % 5]; } }

// ---- what several pictures share ----------------------------------------------------------------
const INK = "#1c1a22", CYAN = "#27e0ff";
const eye = (g: G, x: number, y: number, r: number, dx = 0, dy = 0) => { oval(g, "#fff", x, y, r); oval(g, INK, x + dx * r, y + dy * r, r * 0.55); oval(g, "#fff", x + dx * r - r * 0.18, y + dy * r - r * 0.2, r * 0.17); };
const frown = (g: G, c: string, w: number, x: number, y: number, r: number) => arc(g, c, w, x, y, r, Math.PI * 1.15, Math.PI * 1.85);
const steam = (g: G, c: string, x: number, y: number, h: number, w: number) => line(g, c, w, `M${x} ${y}C${x - h * 0.4} ${y - h * 0.35} ${x + h * 0.4} ${y - h * 0.6} ${x} ${y - h}`);
const drop = (g: G, c: string, x: number, y: number, r: number) => fill(g, c, `M${x} ${y - r * 1.4}Q${x + r * 1.2} ${y + r * 0.4} ${x} ${y + r}Q${x - r * 1.2} ${y + r * 0.4} ${x} ${y - r * 1.4}Z`);
function bowl(g: G, x: number, y: number, r: number, c: string, shade: string, broth: string) {
  fill(g, c, `M${x - r} ${y}C${x - r} ${y + r * 0.75} ${x - r * 0.5} ${y + r} ${x} ${y + r}C${x + r * 0.5} ${y + r} ${x + r} ${y + r * 0.75} ${x + r} ${y}Z`);
  fill(g, shade, `M${x + r} ${y}C${x + r} ${y + r * 0.75} ${x + r * 0.5} ${y + r} ${x} ${y + r}C${x + r * 0.35} ${y + r * 0.8} ${x + r * 0.6} ${y + r * 0.5} ${x + r * 0.6} ${y}Z`);
  box(g, shade, x - r * 0.4, y + r * 0.94, r * 0.8, r * 0.14);
  oval(g, c, x, y, r, r * 0.27); oval(g, broth, x, y, r * 0.88, r * 0.2);
}

// ---- the adverts --------------------------------------------------------------------------------
// The price (`price`) is in grams, since the city charges for everything by weight, unless it names another unit. `lit` is
// the colour of the lit line in the advert's frame.
type Corner = "tl" | "tr" | "bl" | "br";
interface Picture { name: string; lit: string; price: [corner: Corner, value: string, ink: string, unit?: string] | null; art(g: G): void }
const ad = (name: string, lit: string, price: Picture["price"], art: (g: G) => void): Picture => ({ name, lit, price, art });

const PICTURES: Picture[] = [
  ad("soup", "#ffd23c", ["bl", "3", "#fff"], (g) => {
    bg(g, "#f0401a"); fill(g, "#4a0a1c", "M122 104L122 62Q122 8 177 8Q232 8 232 62L232 104Z"); shine(g, "#ffb02e", 177, 66, 54);
    for (const x of [156, 177, 198]) steam(g, "#fff", x, 54, 32, 6);
    bowl(g, 177, 62, 40, "#f4f7ff", "#a9b6d6", "#ffb31a");
    line(g, "#bfeaff", 4, "M122 104L122 62Q122 8 177 8Q232 8 232 62L232 104"); line(g, "#fff", 5, "M132 66Q132 30 152 22");
    round(g, "#1b1433", 112, 98, 130, 22, 5); box(g, "#3a2d66", 116, 98, 122, 4); shine(g, CYAN, 177, 108, 30); oval(g, CYAN, 177, 108, 15); oval(g, "#eaffff", 177, 108, 11); oval(g, "#1b1433", 177, 105, 3.6); fill(g, "#1b1433", "M175 105L179 105L181 114L173 114Z");
    say(g, "HAVE YOU", 60, 18, 106, 24, "#fff"); say(g, "TRIED", 60, 42, 106, 24, "#fff");
    say(g, "SOUP™?", 60, 75, 112, 44, "#ffe23c", { edge: "#4a0a1c" });
  }),
  ad("morning", "#ff9a3c", ["tr", "2", "#ffd9a0"], (g) => {
    bg(g, "#2a1470"); oval(g, "#0c0a26", 68, 64, 61); oval(g, "#8f9ac4", 66, 62, 60); oval(g, "#c9d2ee", 65, 61, 57); oval(g, "#3a3f66", 66, 63, 51);
    g.save(); g.beginPath(); g.arc(66, 63, 49, 0, TAU); g.clip();
    box(g, "#ff5a2a", 10, 60, 112, 60); box(g, "#ff9a2a", 10, 74, 112, 40); burst(g, "#ffd23c", 66, 94, 34, 24, 14); oval(g, "#fff6c8", 66, 94, 20); oval(g, "#1b1550", 66, 166, 74); arc(g, CYAN, 3, 66, 166, 74, Math.PI, TAU);
    box(g, "#e8edfa", 10, 8, 112, 56); for (const y of [24, 58]) box(g, "#aab4d2", 10, y, 112, 3); hazard(g, 10, 62, 112, 9);
    g.restore(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; oval(g, "#6f7aa6", 65.5 + Math.cos(a) * 54, 62 + Math.sin(a) * 54, 2.6); }
    say(g, "2g PLEASE", 66, 42, 86, 24, "#d8102e");
    say(g, "GOOD", 182, 54, 104, 40, "#ffd23c"); say(g, "MORNING™", 184, 90, 106, 30, "#fff", { wide: 0.8 });
  }),
  ad("chair", "#27e0ff", ["bl", "9", "#8fb4dc", "A MONTH"], (g) => {
    bg(g, "#0c1a3c"); fill(g, "#17305e", "M150 0L214 0L240 128L124 128Z"); shine(g, CYAN, 182, 108, 56);
    line(g, "#b83a0c", 9, "M160 44Q152 84 170 104M204 44Q212 84 194 104"); fill(g, "#ff6a1f", "M150 14Q150 6 160 6L204 6Q214 6 214 14L208 52Q206 60 198 60L166 60Q158 60 156 52Z"); fill(g, "#ff9a5a", "M157 14Q157 11 162 11L202 11Q207 11 207 14L204 26Q182 32 160 26Z");
    g.setLineDash([6, 5]); line(g, "#fff", 3, "M148 74L216 74L222 88L142 88Z", "butt"); g.setLineDash([]);
    ring(g, CYAN, 5, 182, 110, 42, 9); round(g, "#ffd23c", 171, 74, 22, 18, 3); line(g, "#ffd23c", 4, "M175 75L175 68Q175 62 182 62Q189 62 189 68L189 75"); oval(g, "#0c1a3c", 182, 82, 3);
    say(g, "CHAIR™", 68, 30, 126, 38, "#fff"); say(g, "Now with", 62, 59, 112, 21, "#8fb4dc", { style: "normal" }); say(g, "sitting.", 74, 82, 112, 30, "#ff8a3c");
  }),
  ad("doorbell", "#ff3048", ["bl", "4", "#ffc4c4"], (g) => {
    bg(g, "#d00f34"); fill(g, "#a30a2c", "M140 0L240 0L240 128L112 128Z"); round(g, "#4a0418", 164, 8, 70, 120, 8); round(g, "#2c3350", 160, 3, 70, 120, 8); round(g, "#48527c", 164, 7, 62, 5, 2);
    oval(g, "#0b0e1c", 195, 44, 30); oval(g, "#f4f7ff", 195, 44, 25); oval(g, "#ff3048", 195, 53, 13); oval(g, "#0b0e1c", 195, 54, 7); oval(g, "#fff", 191, 51, 2.6);
    fill(g, "#7f8bb8", "M168 47Q166 15 195 15Q224 15 222 47Q195 40 168 47Z"); line(g, "#0b0e1c", 4, "M168 47Q195 40 222 47");
    oval(g, "#0b0e1c", 195, 92, 13); oval(g, "#5a6284", 195, 91, 10); line(g, "#0b0e1c", 3.4, "M190 86L200 96M200 86L190 96"); box(g, "#0b0e1c", 170, 109, 50, 9); box(g, "#ff3048", 172, 111, 13, 5);
    say(g, "YOUR", 76, 20, 144, 23, "#ffc4c4"); say(g, "DOORBELL", 78, 48, 146, 34, "#fff"); say(g, "HAS", 76, 74, 140, 19, "#ffc4c4"); say(g, "EXPIRED", 97, 104, 116, 32, "#ffe23c");
  }),
  ad("blink", "#ffcf3d", ["tr", "1", "#f2b632", "A BLINK"], (g) => {
    bg(g, "#14121c"); fill(g, "#e8a98c", "M0 64Q120 -26 240 64Q120 154 0 64Z"); fill(g, "#fdf6ea", "M12 64Q120 -4 228 64Q120 132 12 64Z");
    for (const d of ["M26 64Q50 58 62 66L76 60", "M34 72Q54 78 74 74", "M214 64Q190 58 180 66L166 62", "M206 72Q188 80 168 76"]) line(g, "#e0584a", 2, d);
    oval(g, "#1f6b62", 120, 64, 36); oval(g, "#3aa08c", 120, 64, 30); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; line(g, "#1f6b62", 2, `M${120 + Math.cos(a) * 20} ${64 + Math.sin(a) * 20}L${120 + Math.cos(a) * 30} ${64 + Math.sin(a) * 30}`); }
    oval(g, "#0c0a12", 120, 64, 21); weight(g, "#ffcf3d", 120, 65, 14);
    say(g, "BLINK LESS.", 84, 14, 160, 25, "#fff", { edge: "#14121c" }); say(g, "SAVE MORE.", 150, 114, 172, 26, "#ffcf3d", { edge: "#14121c" });
  }),
  ad("agreed", "#27e0ff", ["tl", "0", "#fff"], (g) => {
    bg(g, "#070a18"); shine(g, CYAN, 88, 64, 90); box(g, CYAN, 42, 0, 92, ART_H); box(g, "#dffaff", 45, 0, 86, ART_H);
    for (let i = 0; i < 22; i++) box(g, "#8cb8c8", 51, 2 + i * 6, 74 - ((i * 37) % 30), 2.4);
    shine(g, "#ff2e7e", 88, 68, 48); for (const [rx, ry, gap] of [[31, 41, 0.5], [24.5, 33, 0.35], [18, 25, 0.6], [11.5, 17, 0.3], [5, 9, 0]]) { g.beginPath(); g.ellipse(88, 68, rx, ry, 0, Math.PI / 2 + gap, Math.PI / 2 + TAU - gap * 0.6); g.strokeStyle = "#f0106a"; g.lineWidth = 4; g.lineCap = "round"; g.stroke(); }
    say(g, "YOU HAVE", 187, 28, 98, 23, "#fff"); say(g, "ALREADY", 187, 58, 98, 26, "#fff"); say(g, "AGREED", 187, 94, 98, 36, "#ff5a9a");
  }),
  ad("looking", "#ffe23c", ["br", "7", "#fff"], (g) => {
    bg(g, "#5a20d8"); box(g, "#3d119c", 0, 112, ART_W, 16);
    line(g, "#140a38", 9, "M34 66Q40 48 32 34M80 66Q76 48 86 34"); round(g, "#8c0a3c", 14, 60, 88, 58, 8); round(g, "#ff2e6a", 10, 56, 88, 58, 8); fill(g, "#ff7a9e", "M16 60L92 60L88 67L20 67Z"); box(g, "#140a38", 18, 72, 40, 16); say(g, "SOLD", 38, 80.5, 34, 13, "#7dff5a", { font: "monospace" }); for (const [x, y] of [[24, 98], [36, 98], [48, 98], [24, 107], [36, 107], [48, 107]]) round(g, "#ffd0de", x - 4, y - 3, 9, 6, 2);
    for (const [x, y, s] of [[31, 27, 0.35], [87, 27, 0.35]]) { oval(g, "#140a38", x, y, 23); oval(g, "#aab4dc", x, y, 20); oval(g, "#fff", x, y, 16); oval(g, "#0a7ad8", x + 16 * s, y + 3, 9.5); oval(g, "#140a38", x + 16 * s, y + 3, 5); oval(g, "#fff", x + 2, y - 2, 3); }
    fill(g, "#a9a4d0", "M66 84L98 84Q130 110 162 92Q200 72 240 92L240 100Q200 82 164 102Q126 120 92 100Z"); fill(g, "#fff", "M66 78L98 78Q130 102 160 84Q200 62 240 82L240 98Q200 78 164 100Q126 118 92 98L66 98Z"); box(g, "#140a38", 64, 74, 36, 6);
    for (const [x, y] of [[106, 95], [120, 101], [134, 102], [148, 98], [162, 91], [176, 84], [190, 80], [204, 79], [218, 81]]) line(g, "#6a62a8", 2.4, `M${x} ${y - 4}L${x + 3} ${y + 5}`);
    say(g, "LOOKING", 176, 20, 118, 30, "#fff"); say(g, "IS", 124, 49, 26, 20, "#cdb8ff"); say(g, "BUYING", 188, 49, 96, 32, "#ffe23c");
  }),
  ad("notad", "#27e0ff", null, (g) => {
    bg(g, "#fdfdfb"); say(g, "THIS IS NOT", 120, 34, 216, 34, "#22252a", { style: "normal" }); say(g, "AN ADVERT™", 120, 70, 216, 34, "#22252a", { style: "normal" });
    line(g, "#9aa0a6", 1.6, "M150 128Q160 100 178 106"); at(g, 200, 106, 0.12, 1, () => { fill(g, "#c98a1c", "M-24 2L-14 -9L28 -9L28 13L-14 13Z"); fill(g, "#ffcf3d", "M-26 0L-16 -11L26 -11L26 11L-16 11Z"); oval(g, "#fdfdfb", -17, 0, 3); say(g, "999 g", 5, 1, 36, 15, "#7d1a14"); });
  }),
  ad("sofas", "#ffe23c", ["tr", "4½", "#fff"], (g) => {
    bg(g, "#d6107a"); fill(g, "#a80864", "M0 104L240 84L240 128L0 128Z"); shine(g, CYAN, 66, 116, 60); ring(g, CYAN, 4, 66, 116, 48, 6);
    fill(g, "#0b3a5c", "M10 100L10 56Q10 44 24 44Q24 28 42 28L126 28L112 104L14 104Q10 104 10 100Z"); fill(g, "#0f86b4", "M30 44Q30 34 42 34L125 34L119 66L30 66Z"); fill(g, "#34c8ee", "M32 66L119 66L116 82L32 82Z"); round(g, "#0f86b4", 10, 46, 24, 54, 10); round(g, "#7ce6ff", 13, 48, 17, 12, 6); line(g, "#0b3a5c", 3, "M78 36L76 82", "butt");
    neon(g, "#ffe23c", 4, "M127 24L111 108");
    burst(g, "#5c0440", 186, 82, 52, 41, 14, 0.1); burst(g, "#ffe23c", 184, 79, 52, 41, 14, 0.1); say(g, "50%", 184, 69, 80, 40, "#5c0440", { fat: 0.05 }); say(g, "OFF", 184, 97, 66, 27, "#d6107a", { fat: 0.05 });
    say(g, "SOFAS", 78, 14, 140, 28, "#fff", { fat: 0.05, wide: 1.1 });
  }),
  ad("toasters", "#ff8a2a", null, (g) => {
    bg(g, "#0d0b1e"); box(g, "#1c1638", 0, 102, ART_W, 26);
    for (const [x, c] of [[62, CYAN], [180, "#ff2e7e"]] as const) {
      shine(g, "#ff7a1a", x, 56, 52); for (const s of [-22, 6]) { round(g, "#8a3408", x + s - 2, 38, 22, 34, 6); round(g, "#ffb84a", x + s, 41, 17, 30, 4); }
      round(g, "#5f6c96", x - 44, 58, 90, 50, 18); round(g, "#dde6f8", x - 46, 55, 90, 50, 18); fill(g, "#fff", `M${x - 34} 62L${x + 30} 62L${x + 24} 70L${x - 38} 70Z`); fill(g, "#7886b4", `M${x - 45} 84L${x + 43} 78L${x + 43} 90Q${x + 40} 105 ${x + 26} 105L${x - 28} 105Q${x - 42} 105 ${x - 45} 92Z`);
      box(g, "#ff7a1a", x - 28, 55, 54, 4); round(g, "#d8102e", x + 42, 66, 11, 9, 3); ring(g, c, 3, x - 1, 110, 44, 5);
    }
    say(g, "BUY ONE.", 62, 18, 112, 28, CYAN); say(g, "BUY ANOTHER.", 180, 18, 114, 28, "#ff6aa4", { wide: 0.76 });
  }),
  ad("lookatme", "#ff2e7e", ["br", "6", "#3a0c4a"], (g) => {
    bg(g, "#ffd400"); fill(g, "#ffb400", "M96 0L240 0L240 128L128 128Z");
    const sign = (k: number, x: number, y: number, deep: number) => at(g, x, y, 0, k, () => {
      for (const s of [-1, 1]) { fill(g, "#ff5a1f", `M${s * 58 - 8} 28L${s * 58 + 8} 28L${s * 58} 56Z`); fill(g, "#fff3b0", `M${s * 58 - 4} 28L${s * 58 + 4} 28L${s * 58} 42Z`); round(g, "#d8102e", s * 58 - 8, -26, 16, 50, 4); fill(g, "#fff", `M${s * 58 - 8} -24L${s * 58} -44L${s * 58 + 8} -24Z`); box(g, "#2a0a3a", s * 58 - 9, 20, 18, 9); }
      round(g, "#2a0a3a", -51, -42, 102, 80, 6); box(g, CYAN, -45, -36, 90, 68); box(g, "#0a5a8a", -42, -33, 84, 62);
      eye(g, -19, -12, 17, 0.1, -0.3); eye(g, 19, -12, 17, -0.1, -0.3); line(g, "#fff", 4, "M-38 -24L-20 -32M38 -24L20 -32"); if (deep) sign(0.42, 0, 34, deep - 1); else frown(g, "#fff", 5, 0, 24, 10);
    });
    sign(1.06, 168, 50, 2);
    say(g, "LOOK", 50, 24, 92, 36, "#3a0c4a", { fat: 0.06 }); say(g, "AT ME", 50, 58, 92, 34, "#3a0c4a", { fat: 0.06 }); round(g, "#d8102e", 4, 84, 96, 32, 4); say(g, "PLEASE™", 52, 101, 88, 24, "#fff");
  }),
  ad("quiet", "#7dff5a", ["bl", "4", "#b8f5d8"], (g) => {
    bg(g, "#04604e"); burst(g, "#ff8a1a", 180, 36, 66, 44, 13, 0.2); burst(g, "#ffe23c", 180, 36, 56, 37, 13, 0.4);
    say(g, "SHHH", 178, 25, 76, 36, "#c8102e", { fat: 0.08 });
    round(g, "#062a2c", 140, 66, 78, 70, 18); round(g, "#aebbd8", 136, 62, 78, 72, 18); round(g, "#eef3ff", 142, 70, 14, 60, 7); round(g, "#6f7fa8", 198, 70, 12, 60, 6); box(g, "#0b1c30", 136, 86, 78, 28); hazard(g, 136, 114, 78, 7);
    say(g, "QUIET", 175, 101, 68, 23, "#7dff5a"); box(g, "#59678e", 168, 50, 14, 14); round(g, "#c8102e", 150, 45, 50, 10, 5); round(g, "#ff6a6a", 154, 46, 42, 3, 1.5);
    say(g, "TINNED", 62, 22, 114, 30, "#fff"); say(g, "QUIET", 62, 50, 106, 32, "#fff"); say(g, "NOW LOUDER", 66, 82, 124, 26, "#ffe23c", { wide: 0.7 });
  }),
  ad("moon", "#c9d2ee", ["tr", "90", "#c9d2ee"], (g) => {
    bg(g, "#080a1e"); stars(g, "#fff", [[12, 44], [106, 40], [118, 14], [214, 48], [232, 66], [30, 60], [206, 78]]); shine(g, "#3a7aff", 156, 44, 62); oval(g, "#1546a8", 156, 44, 37); oval(g, "#1f6ae0", 152, 41, 32);
    [[136, 22, "#ff2e7e"], [152, 14, "#ffe23c"], [168, 24, "#7dff5a"], [128, 40, "#ffe23c"], [146, 34, "#fff"], [162, 42, "#ff2e7e"], [178, 40, CYAN], [134, 58, "#7dff5a"], [150, 54, "#ff8a1a"], [168, 60, "#ffe23c"]].forEach(([x, y, c]: any) => { box(g, "#080a1e", x - 1, y - 1, 13, 9); box(g, c, x, y, 11, 7); });
    fill(g, "#8d94b0", "M0 90Q70 74 150 84Q200 90 240 82L240 128L0 128Z"); fill(g, "#b9c0d8", "M0 98Q90 84 240 96L240 128L0 128Z"); oval(g, "#8d94b0", 206, 92, 18, 3.6);
    fill(g, "#22345e", "M30 90L30 78Q30 44 66 44Q102 44 102 78L102 90Z"); line(g, "#ff6a1f", 6, "M46 66L62 84L88 82"); line(g, "#f4f7ff", 3, "M58 90L70 76M76 90L64 76"); line(g, "#d8f4ff", 3.4, "M30 90L30 78Q30 44 66 44Q102 44 102 78L102 90"); line(g, "#fff", 3, "M38 72Q40 56 52 52"); round(g, "#4a5276", 24, 88, 84, 7, 3);
    say(g, "THE MOON", 120, 112, 228, 34, "#0b0e28", { wide: 1.05 }); say(g, "It's quieter", 62, 20, 114, 24, "#ffe23c", { style: "italic bold" });
  }),
  ad("stuck", "#ff2e7e", null, (g) => {
    bg(g, "#b4ee1e"); fill(g, "#88c60a", "M0 0L60 0L0 60Z"); box(g, "#10204a", 142, 0, 88, ART_H); box(g, "#2a86c8", 148, 0, 76, ART_H); box(g, "#a8ecff", 153, 0, 7, ART_H);
    fill(g, "#ff6a1f", "M150 80Q148 64 186 64Q224 64 222 80L222 112L150 112Z"); fill(g, "#fff", "M168 64L204 64L202 72L170 72Z"); round(g, "#10204a", 176, 84, 20, 14, 3); box(g, "#7dff5a", 179, 87, 14, 4);
    oval(g, "#d8745a", 186, 44, 37, 26); oval(g, "#f0957a", 182, 41, 29, 19); oval(g, "#c4553e", 158, 53, 9, 6); oval(g, "#c4553e", 214, 53, 9, 6); eye(g, 173, 37, 10, 0.1, 0.2); eye(g, 199, 37, 10, -0.1, 0.2); oval(g, "#c4553e", 186, 48, 6, 5); oval(g, "#4a1020", 186, 62, 11, 6); fill(g, "#3a1a4a", "M156 27Q186 3 216 27Q186 18 156 27Z");
    for (const x of [155, 217]) oval(g, "#f0957a", x, 92, 6, 12); for (const y of [4, 112]) { round(g, "#10204a", 137, y - 2, 98, 16, 5); round(g, "#ff2e7e", 139, y, 94, 11, 4); box(g, "#ffd0e4", 144, y + 4, 84, 3); }
    say(g, "STUCK", 69, 20, 126, 36, "#10204a", { fat: 0.05 }); say(g, "IN A TUBE?", 69, 49, 130, 27, "#10204a", { wide: 0.84 }); at(g, 69, 98, 0, 1, () => { g.scale(1.6, 1); burst(g, "#d8102e", 0, 0, 34, 25, 13, 0.12); }); say(g, "SUE!", 69, 99, 76, 34, "#fff", { fat: 0.06, turn: -0.08 });
  }),
  ad("insurance", "#b06aff", ["bl", "2×2", "#cdb8ff"], (g) => {
    bg(g, "#1c1060"); for (const [x, y, k] of [[116, 26, 1], [150, 14, 0.7], [204, 16, 1], [234, 34, 0.9], [120, 74, 0.6]]) at(g, x, y, 0, k, () => { fill(g, "#ff6a1f", "M-8 6L22 -30L8 10Z"); fill(g, "#ffe23c", "M-6 4L14 -18L6 8Z"); oval(g, "#5a2a3a", -1, 7, 9, 8); });
    for (const [r, c, f] of [[62, "#ff2e7e", "#4a1478"], [45, "#ffd23c", "#6a2a6a"], [28, CYAN, "#1a5a8a"]] as const) { fill(g, f, `M${178 - r} 120Q${178 - r} ${120 - r * 1.32} 178 ${120 - r * 1.32}Q${178 + r} ${120 - r * 1.32} ${178 + r} 120Z`); neon(g, c, 3.4, `M${178 - r} 120Q${178 - r} ${120 - r * 1.32} 178 ${120 - r * 1.32}Q${178 + r} ${120 - r * 1.32} ${178 + r} 120`); }
    oval(g, "#ffd0b0", 178, 97, 6); round(g, "#fff", 171, 104, 14, 16, 5); box(g, "#0b0830", 100, 120, 140, 8);
    say(g, "INSURE", 54, 22, 100, 32, "#fff"); say(g, "YOUR", 52, 50, 90, 23, "#cdb8ff"); say(g, "INSURANCE", 56, 80, 108, 30, "#ffe23c", { wide: 0.74 });
  }),
  ad("robot", "#ff8a4a", null, (g) => {
    bg(g, "#ff5a3c"); box(g, "#ff8a3c", 0, 30, ART_W, 20); box(g, "#ffb84a", 0, 50, ART_W, 20); oval(g, "#fff0a8", 176, 66, 26); line(g, "#ff2e7e", 4, "M140 72Q176 82 212 56"); box(g, "#5a1a9c", 0, 68, ART_W, 28); for (const [x, y, w] of [[154, 72, 44], [162, 80, 28]]) box(g, "#ffb84a", x, y, w, 3); box(g, "#2a0a4a", 0, 92, ART_W, 36);
    line(g, "#aebbd8", 9, "M168 74L176 46M186 76L198 50"); for (const [x, y] of [[172, 44], [197, 47]]) { oval(g, "#7f8fc0", x + 2, y + 2, 10, 13); oval(g, "#e8eefc", x, y, 10, 13); oval(g, "#101634", x, y + 3, 5, 6); }
    line(g, "#aebbd8", 8, "M100 72L124 62L122 48"); fill(g, CYAN, "M112 28L134 28L127 48L119 48Z"); line(g, "#fff", 3, "M126 34L136 18");
    round(g, "#7f8fc0", 58, 32, 48, 38, 9); round(g, "#dfe7fa", 55, 29, 48, 38, 9); round(g, "#101634", 60, 36, 38, 16, 7); for (const x of [70, 88]) arc(g, "#7dff5a", 3.4, x, 47, 5, Math.PI, TAU); arc(g, "#101634", 3, 79, 55, 7, 0.2, Math.PI - 0.2); line(g, "#7f8fc0", 3, "M79 29L79 24");
    fill(g, "#fff", "M36 68L212 68L208 76L40 76Z"); fill(g, "#0d0820", "M46 66L204 66L202 72L48 72Z"); fill(g, "#b6c3ea", "M42 76L206 76Q200 106 176 106L70 106Q48 106 42 76Z"); fill(g, "#eef3ff", "M50 80L120 80L116 87L54 87Z"); for (const x of [96, 150]) fill(g, "#0d0820", `M${x} 75L${x + 12} 75L${x + 9} 92Q${x + 6} 98 ${x + 3} 92Z`);
    say(g, "YOUR ROBOT", 120, 15, 206, 27, "#fff", { edge: "#5a0a2a" }); say(g, "IS HAPPIER", 120, 114, 190, 27, "#ffe23c", { edge: "#2a0a4a" });
  }),
  ad("elbows", "#c9d2ee", ["bl", "900", "#aebbd8"], (g) => {
    bg(g, "#04040a"); shine(g, "#4a5aa0", 178, 64, 76);
    fill(g, "#4a567e", "M240 -4L206 -4L152 46L160 62L240 26Z"); fill(g, "#aebbd8", "M224 -4L206 -4L152 46L156 54L236 0Z"); fill(g, "#fff", "M212 -4L206 -4L154 45L157 50Z");
    fill(g, "#4a567e", "M160 66L152 82L206 132L244 132L244 104Z"); fill(g, "#aebbd8", "M160 66L156 74L230 132L244 132L244 118Z"); fill(g, "#fff", "M160 67L158 71L238 128L242 124Z");
    oval(g, "#2a3358", 152, 64, 30); oval(g, "#8f9dc8", 151, 63, 28); oval(g, "#dfe7fa", 149, 60, 23); oval(g, "#6f7dab", 151, 64, 15); oval(g, "#101634", 151, 64, 9); arc(g, "#fff", 4, 150, 62, 24, Math.PI * 1.02, Math.PI * 1.5);
    burst(g, "#fff", 134, 42, 28, 3.4, 4);
    say(g, "Elbows,", 56, 38, 108, 36, "#fff", { style: "italic bold" }); box(g, CYAN, 10, 60, 92, 2.4); say(g, "BUT BETTER", 56, 78, 104, 20, "#aebbd8", { wide: 0.86 });
  }),
  ad("hotwet", "#ff2e4a", ["bl", "1", "#4a0a1c"], (g) => {
    bg(g, "#ffb000"); fill(g, "#ff8a00", "M108 0L240 0L240 128L136 128Z"); line(g, "#2a1438", 30, "M240 14L190 14Q178 14 178 26L178 32", "butt"); line(g, "#8f9dc8", 23, "M240 14L190 14Q178 14 178 26L178 32", "butt"); line(g, "#dfe7fa", 6, "M240 8L188 8Q172 9 172 26", "butt"); round(g, "#2a1438", 160, 28, 36, 11, 3); round(g, "#ff2e4a", 162, 30, 32, 7, 2);
    for (const [x, c] of [[168, "#fff0a0"], [174.5, "#ffd84a"], [181, "#fff0a0"], [187.5, "#ffd84a"]] as const) line(g, c, 5, `M${x} 40Q${x + 3} 52 ${x} 66`); bowl(g, 178, 68, 46, "#2a1438", "#160820", "#c8300a"); for (const x of [158, 178, 198]) line(g, "#fff0a0", 5, `M${x - 12} 69Q${x} 60 ${x + 12} 69`);
    say(g, "HOT", 52, 19, 94, 34, "#4a0a1c", { fat: 0.06 }); say(g, "WET", 52, 49, 94, 34, "#4a0a1c", { fat: 0.06 }); say(g, "DINNER", 60, 80, 112, 34, "#4a0a1c", { fat: 0.05, wide: 0.88 });
    at(g, 170, 106, -0.06, 1, () => { round(g, "#fff", -64, -17, 128, 33, 3); round(g, "#d8102e", -61, -14, 122, 27, 2); say(g, "NOT SOUP™", 0, 1, 112, 24, "#fff", { wide: 0.84 }); });
  }),
  ad("laser", "#ff3048", ["tl", "50", "#ffd0d8"], (g) => {
    bg(g, "#10083c"); burst(g, "#ff5a1f", 214, 56, 54, 30, 12); burst(g, "#ffd23c", 214, 56, 40, 22, 12, 0.2); burst(g, "#fff", 214, 56, 25, 13, 10);
    shine(g, "#ff2e5a", 104, 56, 60); fill(g, "#ff1f4a", "M92 40L214 44L214 68L92 72Z"); fill(g, "#ffa0b4", "M92 46L214 49L214 63L92 66Z"); fill(g, "#fff", "M92 50L214 52L214 60L92 62Z");
    round(g, "#0a0a18", 0, 34, 52, 46, 9); round(g, "#4a567e", 0, 33, 50, 43, 8); round(g, "#8f9dc8", 3, 36, 42, 7, 3); round(g, "#d8102e", 6, 50, 34, 11, 2); box(g, "#fff", 11, 54, 24, 3); box(g, "#2c3558", 48, 40, 44, 32); for (const x of [52, 62, 72]) { round(g, "#ff2e5a", x, 35, 6, 42, 3); box(g, "#ffd0d8", x + 2, 40, 2, 30); } fill(g, "#4a567e", "M82 36L98 28L98 84L82 76Z"); round(g, "#d8102e", 96, 26, 7, 60, 3); fill(g, "#2c3558", "M14 76L40 76L46 96L8 96Z");
    fill(g, "#fff", "M122 86L140 86L146 91L140 95L122 95L118 90Z"); box(g, "#ff6a1f", 112, 88, 7, 4);
    say(g, "BIGGER LASER?", 142, 14, 180, 19, "#cdb8ff"); say(g, "BIGGER LASER", 120, 113, 232, 31, "#ffe23c", { wide: 0.9 });
  }),
  ad("breath", "#ff8a1a", ["br", "4", "#06304a", "A PUFF"], (g) => {
    bg(g, "#18c8d0"); box(g, "#0a6a8c", 0, 0, 122, ART_H); round(g, "#dfe7fa", 6, 108, 108, 30, 12); oval(g, "#06304a", 61, 60, 58, 56); oval(g, "#eef3ff", 60, 58, 56, 54); oval(g, "#1a3a6a", 62, 60, 47, 43);
    oval(g, "#b04a9c", 62, 64, 41, 36); oval(g, "#d870c0", 60, 61, 38, 32); oval(g, "#f0a0dc", 33, 72, 15, 14); oval(g, "#f0a0dc", 89, 72, 15, 14); eye(g, 49, 50, 11, 0.2, 0); eye(g, 75, 50, 11, 0.2, 0); line(g, "#5a1a5a", 4, "M38 37L53 33M86 37L71 33"); oval(g, "#5a1a5a", 62, 78, 6, 5);
    line(g, "#fff", 5, "M20 46Q26 26 42 20"); round(g, "#06304a", 34, 94, 54, 15, 3); box(g, "#7dff5a", 37, 97, 13, 9); box(g, "#ffe23c", 52, 97, 14, 9); box(g, "#ff3048", 68, 97, 17, 9);
    say(g, "BREATHING", 181, 22, 112, 28, "#06304a", { wide: 0.76 }); say(g, "OUT IS", 181, 50, 108, 28, "#06304a"); round(g, "#d8102e", 128, 63, 106, 31, 4); say(g, "EXTRA", 181, 79.5, 98, 30, "#fff");
  }),
  ad("handshake", "#ffb0d0", ["bl", "5", "#fff", "AN HOUR"], (g) => {
    bg(g, "#ff3a80"); fill(g, "#a8003e", "M176 124C96 74 118 12 152 16Q170 18 176 36Q184 18 202 16C236 14 256 76 176 124Z"); fill(g, "#d80a58", "M150 24Q130 26 132 50Q138 34 156 30Z");
    fill(g, "#2c3558", "M244 54L200 54L200 96L244 96Z"); fill(g, "#8f9dc8", "M244 54L200 54L200 66L244 66Z"); for (const x of [196, 206]) round(g, "#101634", x, 50, 6, 50, 2); round(g, "#ffd23c", 217, 64, 20, 24, 3); box(g, "#101634", 225, 68, 4, 16);
    const bot = (d: string, w: number) => { line(g, "#101634", w + 5, d); line(g, "#dfe7fa", w, d); }; bot("M190 90L146 98L128 98", 9); bot("M190 84L140 87L118 88", 10); bot("M190 76L140 75L114 75", 10); round(g, "#101634", 158, 53, 40, 48, 8); round(g, "#dfe7fa", 161, 56, 34, 42, 6); round(g, "#fff", 164, 58, 28, 7, 3); bot("M166 62L148 52L142 34", 11); for (const [x, y] of [[134, 75], [136, 87], [148, 52]]) oval(g, "#ff3a80", x, y, 3.4); oval(g, "#7f8fc0", 178, 80, 8); oval(g, CYAN, 178, 80, 4.5);
    say(g, "Lonely?", 58, 24, 112, 32, "#fff", { style: "italic bold" }); say(g, "RENT A", 54, 54, 96, 24, "#5a0026"); say(g, "HANDSHAKE", 54, 81, 104, 28, "#5a0026", { wide: 0.72 });
  }),
  ad("socks", "#3cff8a", ["bl", "0", "#3cff8a"], (g) => {
    bg(g, "#03120e"); shine(g, "#0ea05a", 178, 64, 78); oval(g, "#052c20", 178, 64, 60); g.beginPath(); g.moveTo(178, 64); g.arc(178, 64, 58, -1.35, -0.5); g.closePath(); g.fillStyle = "#17b066"; g.fill(); for (const r of [20, 40]) arc(g, "#17804e", 2, 178, 64, r); line(g, "#17804e", 2, "M118 64L238 64M178 4L178 124"); arc(g, "#3cff8a", 4, 178, 64, 60); line(g, "#c8ffdc", 3, "M178 64L229 36");
    for (const [x, y, c, t, s] of [[146, 34, "#ff5aa0", 0.2, 1], [206, 98, "#ffe23c", -0.3, -1], [214, 46, "#fff", 0.1, 1], [140, 88, "#5ae0ff", 0.4, -1], [176, 108, "#ff8a2a", -0.1, 1]] as const) at(g, x, y, t, 1, () => { g.scale(s, 1); fill(g, c, "M-4 -14L7 -14L7 4Q7 9 2 11L-8 14Q-15 13 -13 6L-4 1Z"); box(g, "#052c20", -4, -10, 11, 3); });
    say(g, "SINGLE", 56, 20, 102, 32, "#fff"); say(g, "SOCKS", 56, 52, 104, 36, "#3cff8a", { fat: 0.05 }); say(g, "NEAR YOU", 56, 83, 102, 25, "#fff", { wide: 0.86 });
  }),
  ad("smile", "#ff3048", ["tr", "0", "#fff"], (g) => {
    bg(g, "#1230c0"); fill(g, "#0a0a2a", "M6 34Q120 66 234 34Q222 112 120 112Q18 112 6 34Z");
    const X = (i: number) => 26 + i * 23.5, top = (x: number) => 45 + 13 * (1 - ((x - 120) / 102) ** 2);
    for (let i = 0; i < 8; i++) { const a = X(i) + 1, b = X(i + 1) - 1, h = 29 - Math.abs(i - 3.5) * 2.6; fill(g, i === 4 ? "#ffe23c" : "#fff", `M${a} ${top(a)}L${b} ${top(b)}L${b - 1} ${top(b) + h}Q${(a + b) / 2} ${top(b) + h + 5} ${a + 1} ${top(a) + h}Z`); say(g, String(i + 1), (a + b) / 2, top(a) + h * 0.5, 22, 21, i === 4 ? "#d8102e" : "#1230c0"); }
    fill(g, "#e0406a", "M72 99Q120 86 168 99Q146 106 120 105Q92 106 72 99Z"); fill(g, "#ff2e5a", "M0 30Q120 60 240 30L236 43Q120 69 4 43Z"); fill(g, "#ff2e5a", "M10 60Q30 116 120 116Q210 116 230 60Q208 108 120 108Q32 108 10 60Z");
    neon(g, "#ff3048", 3, "M4 75L236 75");
    say(g, "SMILE.", 100, 18, 190, 36, "#ffe23c", { fat: 0.05 }); say(g, "WE'RE COUNTING", 120, 115, 228, 24, "#fff", { edge: "#0a0a2a" });
  }),
  ad("tomorrow", "#ffb31a", null, (g) => {
    bg(g, "#07080e"); box(g, "#141826", 6, 32, 228, 92); say(g, "TOMORROW", 120, 17, 220, 27, "#fff", { wide: 1.1 });
    ["MON", "TUE", "WED", "THU", "FRI"].forEach((d, i) => { const y = 41 + i * 18.4; box(g, "#07080e", 10, y - 8, 220, 16); say(g, d, 34, y + 1, 44, 18, "#ffb31a", { font: "monospace" }); for (let k = 0; k < 9; k++) box(g, "#4a3208", 72 + k * 17, y - 5, 12, 10); });
    at(g, 150, 78, -0.13, 1, () => { box(g, "#07080e", -90, -24, 180, 50); box(g, "#ff2440", -86, -21, 172, 43); say(g, "SOLD OUT", 0, 1, 164, 42, "#fff", { fat: 0.04 }); });
  }),
  ad("gravity", "#ff3048", null, (g) => {
    bg(g, "#3a14a0"); shine(g, "#8a5aff", 190, 30, 80); stars(g, "#fff", [[126, 12], [232, 16], [150, 38], [226, 54]]);
    fill(g, "#180850", "M130 128L130 86L240 86L240 128Z"); fill(g, "#ffd23c", "M148 86L222 86L226 128L144 128Z"); fill(g, "#7a4ae0", "M148 86L112 68L118 62L152 80Z"); fill(g, "#7a4ae0", "M222 86L240 72L240 82L226 90Z"); fill(g, "#ffe88a", "M150 86L220 86L206 30L166 30Z");
    round(g, "#8c0a20", 168, 100, 36, 28, 4); round(g, "#ff3048", 166, 98, 36, 30, 4); box(g, "#fff", 171, 104, 26, 10); line(g, "#d8102e", 3, "M184 113L193 105");
    at(g, 186, 52, -0.3, 1, () => { line(g, "#0a5a9c", 9, "M-5 10L-12 26L-24 30M6 10L12 24L26 22"); line(g, "#1f9ae0", 8, "M-8 -10L-28 -18M8 -10L28 -20"); oval(g, "#ffc09a", -30, -19, 5); oval(g, "#ffc09a", 30, -21, 5); round(g, "#1f9ae0", -10, -16, 20, 30, 7); oval(g, "#ffc09a", 0, -27, 12); eye(g, -5, -27, 4.6, 0, 0.4); eye(g, 5, -27, 4.6, 0, 0.4); fill(g, "#3a1a10", "M-12 -29Q-10 -46 2 -44Q14 -44 12 -29Q0 -37 -12 -29Z"); oval(g, "#5a1020", 0, -19, 3, 2.4); });
    for (const [x, y] of [[142, 58], [226, 34], [140, 22], [218, 68], [160, 74]]) { oval(g, "#a85a00", x, y, 6); oval(g, "#ffd23c", x - 1, y - 1, 5); }
    say(g, "GRAVITY", 62, 22, 114, 30, "#fff"); say(g, "PAY", 58, 60, 106, 42, "#ffe23c", { fat: 0.05 }); say(g, "UP", 42, 102, 76, 46, "#ffe23c", { fat: 0.05 }); neon(g, "#ff3048", 6, "M96 118L96 88M84 100L96 87L108 100");
  }),
  ad("hats", "#ff8a1a", ["bl", "2", "#fff", "A DAY"], (g) => {
    bg(g, "#0a56e0"); fill(g, "#ff7a1a", "M134 0L240 0L240 128L118 128Z");
    oval(g, "#ffc09a", 184, 114, 22, 22); eye(g, 176, 112, 7, 0, -0.5); eye(g, 193, 112, 7, 0, -0.5); oval(g, "#5a1020", 184, 124, 5, 3);
    fill(g, "#101634", "M154 102Q152 74 184 74Q216 74 214 102Z"); fill(g, "#f4f7ff", "M157 99Q156 77 184 77Q212 77 211 99Z"); box(g, "#d8102e", 180, 77, 9, 22);
    fill(g, "#101634", "M157 78Q157 52 184 52Q211 52 211 78Z"); fill(g, "#ffe23c", "M160 75Q160 55 184 55Q208 55 208 75Z"); box(g, "#101634", 164, 65, 40, 7); box(g, CYAN, 166, 66, 36, 5);
    fill(g, "#101634", "M161 56Q161 32 184 32Q207 32 207 56Z"); fill(g, "#e01070", "M164 53Q164 35 184 35Q204 35 204 53Z"); for (const s of [-1, 1]) { line(g, "#101634", 4, `M${184 + s * 20} 42L${184 + s * 30} 32`); oval(g, "#7dff5a", 184 + s * 31, 30, 4.4); }
    fill(g, "#101634", "M165 36Q165 10 184 10Q203 10 203 36Z"); fill(g, "#17b0a0", "M168 33Q168 13 184 13Q200 13 200 33Z"); line(g, "#101634", 4, "M184 12L184 5"); oval(g, "#fff", 184, 5, 4.4); oval(g, "#101634", 184, 24, 7, 5); oval(g, "#ff3048", 184, 24, 4.4, 3);
    at(g, 80, 96, -0.4, 1, () => { round(g, "#062c80", -29, -10, 62, 26, 13); round(g, "#fff", -32, -14, 62, 26, 13); fill(g, "#ff3048", "M-1 -14L17 -14Q30 -14 30 -1Q30 12 17 12L-1 12Z"); round(g, "#ffc4cc", 3, -10, 20, 5, 2.5); });
    say(g, "MAY CAUSE", 64, 19, 118, 26, "#fff", { wide: 0.86 }); say(g, "HATS", 63, 53, 114, 44, "#ffe23c", { fat: 0.05 });
  }),
  ad("puddle", "#5ac8ff", ["tr", "9", "#a8d8ff", "A MONTH"], (g) => {
    bg(g, "#0a1a3a"); fill(g, "#2a5aa0", "M100 36L144 36L190 96L54 96Z"); shine(g, "#a8f0ff", 122, 40, 56); round(g, "#dfe7fa", 98, 30, 48, 7, 3);
    fill(g, "#0a5ad0", "M52 88Q50 70 82 66Q116 54 150 64Q190 62 192 82Q194 96 164 96L74 96Q54 96 52 88Z"); fill(g, "#2a9cff", "M58 84Q58 72 86 69Q116 58 148 67Q184 66 186 80Q186 90 160 90L78 90Q60 90 58 84Z"); fill(g, "#a8e4ff", "M70 76Q82 69 94 68Q86 75 76 80Z");
    eye(g, 106, 68, 17, 0, -0.35); eye(g, 144, 68, 17, 0, -0.35); line(g, "#a8e4ff", 4, "M88 49L106 43M162 49L144 43"); frown(g, "#062c70", 4, 125, 97, 8);
    line(g, "#c8f2ff", 3.4, "M40 40L40 98M204 40L204 98"); round(g, "#48527c", 32, 96, 180, 7, 2); line(g, "#fff", 4, "M48 48L48 66");
    say(g, "ADOPT A", 104, 15, 180, 27, "#fff"); say(g, "PUDDLE", 122, 115, 190, 25, "#ffe23c", { wide: 1.1 });
  }),
  ad("name", "#ffb0b8", ["br", "26", "#fff", "LETTERS"], (g) => {
    bg(g, "#d00f34"); round(g, "#5a0418", 14, 34, 214, 70, 7); round(g, "#eef3ff", 10, 30, 214, 70, 7); box(g, "#101634", 10, 38, 214, 10); round(g, "#aebbd8", 18, 52, 44, 42, 3); oval(g, "#eef3ff", 40, 68, 10, 12); fill(g, "#eef3ff", "M22 94Q24 81 40 81Q56 81 58 94Z");
    box(g, "#101634", 72, 56, 90, 13); for (const [y, w] of [[76, 70], [85, 56]]) box(g, "#aebbd8", 72, y, w, 5); bars(g, "#101634", 176, 78, 40, 16);
    at(g, 150, 68, -0.14, 1, () => { round(g, "#d00f34", -66, -25, 132, 50, 5); round(g, "#fff", -61, -20, 122, 40, 3); say(g, "SOLD", 0, 1, 112, 42, "#d00f34", { fat: 0.05 }); });
    say(g, "YOUR NAME", 120, 15, 222, 28, "#fff"); say(g, "HAS BEEN", 88, 116, 160, 25, "#fff");
  }),
  ad("missyou", "#c88aff", ["bl", "1", "#e0c4ff", "KISS"], (g) => {
    bg(g, "#3a1078"); shine(g, "#b05aff", 178, 50, 84); round(g, "#1a0640", 132, 8, 100, 126, 9); round(g, "#8f9dc8", 128, 4, 100, 126, 9); round(g, "#c9d2ee", 132, 7, 92, 6, 3); round(g, "#101634", 136, 18, 84, 58, 5);
    for (const x of [160, 196]) { arc(g, CYAN, 5, x, 45, 9, Math.PI * 0.05, Math.PI * 0.95); drop(g, "#5aa0ff", x + (x < 178 ? -6 : 6), 63, 5); } line(g, CYAN, 4, "M146 36L162 28M210 36L194 28"); arc(g, CYAN, 4.4, 178, 73, 9, Math.PI * 1.15, Math.PI * 1.85);
    box(g, "#101634", 144, 84, 68, 8); round(g, "#101634", 134, 96, 88, 18, 3); fill(g, "#eef3ff", "M134 98L222 98L232 116L124 116Z"); fill(g, "#7f8fc0", "M142 101L214 101L219 111L137 111Z");
    say(g, "We miss", 60, 24, 110, 32, "#fff", { style: "italic bold" }); say(g, "your", 60, 52, 90, 30, "#fff", { style: "italic bold" }); say(g, "money", 62, 83, 116, 40, "#ffe23c", { style: "italic bold" });
  }),
  ad("stairs", "#ff3048", null, (g) => {
    bg(g, "#efe3c8"); fill(g, "#c5281e", "M240 0L240 128L96 128Z"); let d = "M96 128"; for (let i = 0; i < 8; i++) d += `L${96 + i * 18} ${112 - i * 16}L${114 + i * 18} ${112 - i * 16}`; fill(g, INK, d + "L240 14L114 128Z");
    const man = (x: number, y: number, s: number, c: string) => { oval(g, c, x + 3 * s, y - 34, 7); line(g, c, 10, `M${x} ${y - 23}L${x - 2 * s} ${y - 13}`); line(g, c, 5.5, `M${x - 2 * s} ${y - 13}L${x + 8 * s} ${y - 9}L${x + 7 * s} ${y - 2}M${x - 2 * s} ${y - 13}L${x - 6 * s} ${y - 2}M${x} ${y - 24}L${x + 11 * s} ${y - 17}`); };
    man(122, 96, 1, "#c5281e"); man(178, 48, -1, "#c5281e"); fill(g, "#efe3c8", "M152 118L182 92L175 85L200 80L195 104L188 98L158 125Z"); fill(g, "#efe3c8", "M234 62L212 82L218 89L194 94L199 70L206 76L228 55Z");
    say(g, "STAIRS!", 66, 26, 122, 38, "#c5281e", { fat: 0.07, wide: 0.88 }); say(g, "NOW", 46, 60, 80, 27, INK, { fat: 0.05 }); say(g, "BOTH", 46, 86, 80, 27, INK, { fat: 0.05 }); say(g, "WAYS", 46, 112, 80, 27, INK, { fat: 0.05 });
  }),
  ad("goodboy", "#5ac8ff", ["tr", "K9", "#fff", ""], (g) => {
    bg(g, "#1a6ab8"); for (let i = 0; i < 6; i++) box(g, "#1558a0", 0, 8 + i * 22, ART_W, 3);
    fill(g, "#2c3558", "M124 128Q124 88 164 88Q206 88 206 128Z"); for (const s of [-1, 1]) at(g, 165, 0, 0, 1, () => { g.scale(s, 1); fill(g, "#101634", "M18 10L44 14L52 44L36 48L30 28Z"); fill(g, "#5f6c96", "M22 13L42 17L49 42L38 45L32 25Z"); });
    fill(g, "#101634", "M128 26Q130 12 144 12L186 12Q200 12 202 26L204 60Q202 68 192 70L188 84L142 84L138 70Q128 68 126 60Z"); fill(g, "#c9d2ee", "M131 27Q133 15 145 15L185 15Q197 15 199 27L201 58Q199 65 190 67L186 81L144 81L140 67Q131 65 129 58Z"); fill(g, "#fff", "M137 18L193 18L190 24L140 24Z"); line(g, "#7f8fc0", 2.4, "M165 15L165 50", "butt"); fill(g, "#8f9dc8", "M146 54L184 54L186 81L144 81Z");
    for (const x of [148, 182]) { oval(g, "#101634", x, 40, 10); oval(g, "#ffb31a", x - 3, 41, 5.6); oval(g, "#fff", x - 4.6, 39, 2); } line(g, "#101634", 4.4, "M138 29L154 25M192 29L176 25"); round(g, "#101634", 155, 52, 20, 10, 4); for (const x of [152, 160, 168, 176]) box(g, "#101634", x, 70, 3, 8);
    round(g, "#07080e", 116, 88, 98, 36, 3); say(g, "00417", 165, 107, 78, 29, "#ffe23c", { font: "monospace" }); for (const x of [118, 212]) round(g, "#c9d2ee", x - 7, 96, 14, 20, 5);
    say(g, "GOOD", 52, 24, 96, 36, "#fff", { fat: 0.04 }); say(g, "BOY™?", 54, 58, 98, 34, "#fff", { fat: 0.04 }); box(g, "#d8102e", 0, 84, 108, 34); say(g, "PROVE IT", 54, 102, 100, 26, "#fff", { wide: 0.86 });
  }),
  ad("nothing", "#ffe88a", null, (g) => {
    bg(g, "#101024");
    for (const [x, w, h] of [[34, 22, 30], [94, 34, 44], [184, 58, 72]]) { fill(g, "#2c2c58", `M${x - 7} 0L${x + 7} 0L${x + w * 0.62} 92L${x - w * 0.62} 92Z`); shine(g, "#ffe88a", x, 92 - h * 0.4, h * 0.72); round(g, "#4a4a86", x - w / 2, 92 - h, w, h, 4); ell(g, "#dff4ff", 2.6, x, 92 - h, w / 2, w * 0.13); line(g, "#dff4ff", 2.6, `M${x - w / 2} ${92 - h}L${x - w / 2} 92M${x + w / 2} ${92 - h}L${x + w / 2} 92`); line(g, "#fff", w * 0.09, `M${x - w * 0.3} ${98 - h + w * 0.1}L${x - w * 0.3} ${88 - h * 0.35}`); round(g, "#f4f7ff", x - w * 0.62, 90, w * 1.24, 7, 3); box(g, "#ffb31a", x - w * 0.55, 95, w * 1.1, 3); }
    for (const [c, w] of [["#ff2e7e55", 3.2], ["#ff2e7e", 1.7], ["#ffe0ee", 0.7]] as const) tube(g, "NOTHING", 76, 21, 20, c, w, 2.3);
    say(g, "IN THREE SIZES", 120, 114, 224, 25, "#ffe88a", { wide: 0.98 });
  }),
  ad("spin", "#ffe23c", null, (g) => {
    bg(g, "#7a0ac0"); fill(g, "#5a0498", "M0 128L110 0L150 0L40 128Z"); round(g, "#2a0250", 110, 26, 108, 84, 10); round(g, "#ffd23c", 106, 22, 108, 84, 10); round(g, "#ff2e4a", 110, 26, 100, 14, 5); for (let i = 0; i < 6; i++) oval(g, "#fff6c8", 119 + i * 16.4, 33, 3.4);
    for (let i = 0; i < 3; i++) { const x = 111 + i * 33.5; box(g, "#2a0250", x, 44, 31, 44); box(g, "#fff", x + 2, 46, 27, 40); box(g, "#c4b8e0", x + 2, 46, 27, 7); box(g, "#c4b8e0", x + 2, 79, 27, 7); say(g, "NO", x + 15.5, 67, 26, 22, "#e01040"); }
    round(g, "#2a0250", 122, 93, 76, 8, 3); line(g, "#c9d2ee", 7, "M212 78L226 78L226 34"); oval(g, "#2a0250", 227, 27, 11); oval(g, "#ff2e4a", 226, 26, 10); oval(g, "#ffb0b8", 223, 23, 3);
    say(g, "SPIN!", 54, 28, 100, 44, "#ffe23c", { edge: "#2a0250", turn: -0.08 }); say(g, "EVERYONE", 53, 64, 98, 27, "#fff", { wide: 0.72 }); say(g, "LOSES!", 53, 94, 98, 32, "#fff", { fat: 0.03 });
  }),
  ad("island", "#7dff5a", ["tr", "60", "#fff"], (g) => {
    bg(g, "#0a1450"); stars(g, "#fff", [[14, 44], [32, 70], [214, 60], [230, 84], [20, 92], [68, 12], [196, 14], [222, 44]]); shine(g, "#2a8aff", 122, 62, 84); fill(g, "#1a4aa8", "M58 76Q56 10 124 10Q192 10 190 76Z");
    fill(g, "#3a2458", "M50 76L198 76Q178 92 158 96Q132 110 112 98Q74 94 50 76Z"); fill(g, "#ffd28a", "M50 76Q120 64 198 76Q120 86 50 76Z");
    line(g, "#7a3a1a", 6, "M92 76Q86 54 98 36"); for (const [x, y] of [[74, 36], [80, 24], [116, 24], [120, 38], [80, 50]]) line(g, "#3ce07a", 6, `M98 36Q${(x + 98) / 2} ${y - 7} ${x} ${y}`);
    const sign = (x: number, y: number, w: number, h: number, c: string, t: string, ink: string) => { line(g, "#101634", 4, `M${x + w / 2} ${y + h}L${x + w / 2} 77`, "butt"); box(g, "#fff", x, y, w, h); box(g, c, x + 2, y + 2, w - 4, h - 4); say(g, t, x + w / 2, y + h / 2 + 0.5, w - 6, h * 0.85, ink); };
    sign(122, 20, 54, 27, "#ff2440", "BUY!", "#ffe23c"); sign(60, 53, 38, 20, "#07080e", "BUY!", CYAN); sign(100, 50, 40, 21, "#ffe23c", "SALE", "#d00f34"); sign(142, 50, 46, 21, "#e01090", "NOW!", "#fff");
    line(g, "#c8f2ff", 3, "M58 76Q56 10 124 10Q192 10 190 76"); line(g, "#fff", 3.4, "M68 56Q70 36 82 26");
    say(g, "Visit", 34, 20, 62, 28, "#7dff5a", { style: "italic bold" }); say(g, "AD-FREE ISLAND", 120, 114, 230, 27, "#fff", { wide: 0.92, edge: "#0a1450" });
  }),
  ad("talking", "#c4ff5a", ["tr", "1", "#c4ff5a", "A WORD"], (g) => {
    bg(g, "#053020"); fill(g, "#0a5236", "M240 0L240 128L150 128L60 0Z"); g.save(); g.translate(-9, 2); fill(g, "#a8603c", "M124 58Q122 10 166 10Q212 12 210 58Q208 80 194 92Q188 122 166 120Q146 116 148 96Q124 86 124 58Z"); fill(g, "#e0996a", "M128 56Q126 14 164 14Q204 16 203 56Q200 76 188 88Q182 114 166 113Q152 110 154 92Q130 82 128 56Z");
    line(g, "#8a4426", 7, "M142 54Q140 28 166 28Q190 30 188 54Q186 66 176 74"); line(g, "#8a4426", 6, "M156 52Q160 42 170 46Q176 54 166 62Q158 68 162 82"); oval(g, "#3a140c", 160, 68, 7, 10); g.restore();
    round(g, "#c0302a", 8, 50, 60, 36, 10); fill(g, "#c0302a", "M58 60L84 70L58 80Z"); for (const x of [22, 37, 52]) oval(g, "#fff", x, 68, 5);
    line(g, "#c4ff5a", 4, "M88 60Q93 68 88 78M98 54Q105 68 98 84");
    say(g, "KEEP", 60, 26, 110, 36, "#fff6d8"); say(g, "TALKING™", 74, 109, 140, 31, "#c4ff5a", { wide: 0.88 });
  }),
  ad("hold", "#3cffd0", ["bl", "9006", "#b8fff0", "IN QUEUE"], (g) => {
    bg(g, "#00645c"); fill(g, "#007a6c", "M116 0L240 0L240 128L92 128Z"); for (const r of [50, 66, 82]) arc(g, "#0a9484", 4, 170, 50, r, -0.9, 0.5);
    fill(g, "#141a3a", "M112 128Q114 98 146 96L190 96Q220 98 224 128Z"); fill(g, "#fff", "M154 96L182 96L168 120Z"); fill(g, "#ff3048", "M164 98L172 98L175 122L168 128L161 122Z"); box(g, "#c4c0a0", 161, 82, 14, 16);
    oval(g, "#b8b492", 168, 48, 33, 34); oval(g, "#fffbe6", 165, 45, 31, 32); round(g, "#fffbe6", 148, 64, 38, 24, 7); oval(g, "#141a3a", 153, 48, 9, 11); oval(g, "#141a3a", 180, 48, 9, 11); fill(g, "#141a3a", "M166 58L161 67L171 67Z"); box(g, "#141a3a", 150, 76, 34, 2.4); for (let x = 154; x < 184; x += 6) box(g, "#141a3a", x, 71, 1.8, 13);
    arc(g, "#141a3a", 8, 167, 47, 35, Math.PI * 1.02, Math.PI * 1.98); for (const x of [128, 194]) { round(g, "#141a3a", x, 34, 15, 30, 6); round(g, "#ff8a1a", x + 3, 39, 9, 20, 4); } line(g, "#141a3a", 5, "M134 62Q134 84 152 82"); oval(g, "#ff8a1a", 154, 81, 6, 4.6);
    say(g, "Please", 58, 28, 108, 36, "#fff", { style: "italic bold" }); say(g, "HOLD™", 62, 70, 116, 42, "#ffe23c", { fat: 0.04 });
  }),
  ad("milk", "#fff", null, (g) => {
    bg(g, "#0aa0f0"); fill(g, "#0a3a8c", "M0 98L240 98L240 128L0 128Z"); for (const x of [-20, 40, 100, 160, 220]) line(g, "#1f6ad0", 2.4, `M${x + 20} 98L${x - 10} 128`); line(g, "#5ae0ff", 3, "M0 98L240 98", "butt");
    line(g, "#101634", 8, "M218 58Q236 56 232 78Q228 96 238 104"); line(g, "#ff8a1a", 4.4, "M218 58Q236 56 232 78Q228 96 238 104");
    g.save(); g.translate(18, 15); g.scale(0.9, 0.9); for (const x of [114, 196]) { round(g, "#48527c", x + 6, 82, 15, 34, 3); round(g, "#c9d2ee", x, 82, 15, 34, 3); box(g, "#101634", x - 1, 108, 17, 9); } round(g, "#8f9dc8", 104, 40, 114, 56, 22); round(g, "#fff", 104, 36, 114, 53, 22); fill(g, "#101634", "M126 36Q122 60 140 62Q156 58 152 36Z"); fill(g, "#101634", "M200 36Q196 54 208 58Q216 56 217 48Q214 38 206 36Z"); oval(g, "#ff8ab0", 180, 91, 12, 8);
    line(g, "#8f9dc8", 2.6, "M160 36L160 89M104 68L160 68", "butt"); for (const [x, y] of [[154, 42], [154, 82], [166, 42], [166, 82]]) oval(g, "#8f9dc8", x, y, 2); bars(g, "#101634", 168, 60, 38, 20);
    oval(g, "#fff", 92, 40, 21, 23); fill(g, "#101634", "M92 18Q74 18 72 40Q84 44 92 34Z"); line(g, "#8f9dc8", 2.6, "M92 18L92 46", "butt"); round(g, "#ff8ab0", 68, 48, 36, 21, 8); for (const x of [80, 92]) oval(g, "#8a1040", x, 57, 2.6, 3.4); eye(g, 84, 36, 6.4, 0.4, 0); oval(g, "#101634", 102, 36, 7); oval(g, "#ff3048", 103, 36, 4); oval(g, "#c9d2ee", 116, 26, 11, 6, -0.4); oval(g, "#101634", 70, 26, 10, 6, 0.4); line(g, "#ffb31a", 5, "M82 18L78 8M104 18L108 8"); g.restore();
    say(g, "REALISTIC", 178, 21, 116, 30, "#fff", { wide: 0.74, edge: "#0a3a8c" }); say(g, "MILK", 54, 107, 98, 40, "#fff", { edge: "#0a1a5a" });
  }),
  ad("fall", "#ffe23c", ["br", "42", "#1a0a50", "METRES"], (g) => {
    bg(g, "#6a1ae0"); fill(g, "#2a0a7a", "M0 0L38 0L56 100L0 100Z"); fill(g, "#2a0a7a", "M240 0L202 0L184 100L240 100Z"); [["#ff2e9a", CYAN], ["#ffe23c", "#ff2e9a"], [CYAN, "#ffe23c"], ["#ff2e9a", CYAN]].forEach(([a, b], i) => { box(g, a, 8, 6 + i * 23, 18 + i * 3, 13); box(g, b, 214 - i * 3, 6 + i * 23, 18 + i * 3, 13); });
    for (const [x, y] of [[72, 32], [96, 20], [168, 28], [152, 12]]) line(g, "#d8c4ff", 3, `M${x} 3L${x} ${y}`);
    fill(g, "#ff6a1f", "M108 74Q104 58 118 52L140 52Q152 56 150 76L146 84L112 84Z"); line(g, "#141a3a", 11, "M116 82L98 74L88 88M140 82L160 78L166 92"); round(g, "#fff", 74, 86, 20, 9, 3); round(g, "#fff", 158, 89, 20, 9, 3); oval(g, "#ffc09a", 129, 38, 14); fill(g, "#141a3a", "M116 32Q110 14 122 18Q124 6 134 16Q146 10 143 32Q130 24 116 32Z"); oval(g, INK, 124, 39, 2.2); oval(g, INK, 135, 39, 2.2); arc(g, "#8a3a2a", 2.4, 129, 43, 5, 0.2, Math.PI - 0.2);
    line(g, "#ff6a1f", 9, "M112 58L98 62M147 58L170 52"); shine(g, CYAN, 84, 60, 32); at(g, 84, 60, 0.12, 1, () => { round(g, "#141a3a", -16, -19, 32, 38, 4); box(g, CYAN, -12, -15, 24, 30); for (const y of [-10, -3, 4]) box(g, "#fff", -8, y, 16, 3.4); }); fill(g, "#fff", "M164 38L186 38Q185 54 175 54Q165 54 164 38Z"); arc(g, "#fff", 3, 187, 45, 4.6); steam(g, "#fff", 175, 34, 14, 3);
    box(g, "#ffe23c", 0, 98, ART_W, 30); say(g, "FALL RESPONSIBLY", 100, 114, 194, 27, "#1a0a50", { wide: 0.76 });
  }),
  ad("whisper", "#ff3048", ["tr", "10", "#1c1a22"], (g) => {
    bg(g, INK); burst(g, "#e4372a", 176, 70, 150, 96, 15, 0.1); burst(g, "#ffcf3d", 176, 70, 104, 66, 15, 0.3);
    oval(g, "#8c1c1a", 168, 78, 58, 40); oval(g, "#d6402b", 168, 74, 58, 40); oval(g, "#3a0c10", 168, 74, 45, 28); fill(g, "#fff", "M128 62Q168 34 208 62Q188 67 168 67Q148 67 128 62Z"); for (const x of [149, 161, 174, 187]) box(g, "#c9ccd2", x, 49, 1.6, 17); oval(g, "#e87a84", 168, 93, 27, 10);
    say(g, "WHISPERING", 100, 28, 190, 40, "#fff", { edge: INK, turn: -0.08, wide: 0.84 }); say(g, "LESSONS!", 92, 106, 172, 42, "#fff", { edge: INK, turn: -0.06 });
  }),
  ad("lamps", "#ffe88a", ["bl", "3", "#c8f2ff", "A NIGHT"], (g) => {
    bg(g, "#083a5a"); shine(g, "#ffe88a", 178, 34, 100); fill(g, "#0a5a7c", "M0 118L240 118L240 128L0 128Z");
    fill(g, "#101634", "M156 72Q178 62 200 72L202 104L198 128L183 128L179 108L174 128L159 128L155 104Z"); fill(g, "#fff", "M171 67L185 67L178 90Z"); fill(g, "#ff3048", "M175 70L181 70L183 88L178 93L173 88Z"); line(g, "#101634", 9, "M158 76L150 102M198 76L210 92L198 98"); oval(g, "#c9d2ee", 150, 105, 5.4);
    at(g, 202, 100, 0.12, 1, () => { box(g, "#fff", -13, -15, 28, 34); for (const y of [-9, -2, 5]) box(g, "#7f8fc0", -8, y, 18, 3); box(g, "#ff3048", -8, 12, 9, 4); }); oval(g, "#c9d2ee", 192, 104, 5.4);
    round(g, "#7f8fc0", 166, 56, 24, 10, 3); oval(g, "#ffb31a", 178, 33, 29); oval(g, "#fff2a8", 178, 33, 26); oval(g, "#fff", 170, 24, 8, 6, -0.5); for (const x of [168, 188]) oval(g, "#5a3408", x, 34, 3.4, 4.4); arc(g, "#5a3408", 3, 178, 41, 6, 0.2, Math.PI - 0.2);
    say(g, "NOW", 62, 20, 100, 30, "#fff"); say(g, "HIRING", 64, 50, 116, 34, "#fff"); say(g, "LAMPS", 66, 83, 118, 38, "#ffe23c", { fat: 0.05 });
  }),
  // (The billboard that apologises before it is shot: the plan's "Variations".)
  ad("sorry", "#ff5aa0", ["br", "1", "#ffc4dc"], (g) => {
    bg(g, "#2a0834"); shine(g, "#ff2e7e", 120, 34, 120); for (const [c, w] of [["#ff2e7e55", 3], ["#ff2e7e", 1.6], ["#fff", 0.75]] as const) tube(g, "SORRY", 108, 30, 40, c, w, 2);
    say(g, "™", 222, 16, 24, 16, "#ff8ab8"); shine(g, "#5ae0ff", 118, 92, 56); fill(g, "#4a1a6a", "M76 116L76 98Q76 62 118 62Q160 62 160 98L160 116Z");
    line(g, "#3ce07a", 5, "M128 114Q132 90 122 80Q112 72 102 86"); oval(g, "#3ce07a", 137, 100, 10, 4.4, -0.5); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; oval(g, "#ff5aa0", 100 + Math.cos(a) * 9.5, 92 + Math.sin(a) * 9.5, 7); } oval(g, "#ffe23c", 100, 92, 9); oval(g, INK, 97, 91, 1.8); oval(g, INK, 104, 91, 1.8); frown(g, INK, 2, 100.5, 99, 4); oval(g, "#ff5aa0", 90, 113, 7, 3.4, 0.3);
    line(g, "#c8f2ff", 3, "M76 116L76 98Q76 62 118 62Q160 62 160 98L160 116"); line(g, "#fff", 2.6, "M150 74L143 82L149 88L141 97"); round(g, "#c9d2ee", 68, 114, 100, 9, 3);
  }),
];

// ---- the label ----------------------------------------------------------------------------------
// The tag: dark, with its two top corners cut off, a lit line round the picture, and a block of barcode in the bottom margin.
const CUT = 13;
const tag = (g: G, c: string, e: number) => fill(g, c, `M${CUT + e * 0.4} ${e}L${LABEL_W - CUT - e * 0.4} ${e}L${LABEL_W - e} ${CUT + e * 0.4}L${LABEL_W - e} ${LABEL_H - e}L${e} ${LABEL_H - e}L${e} ${CUT + e * 0.4}Z`);
function label(g: G, p: Picture) {
  tag(g, "#12142a", 0); tag(g, p.lit, 2.6); tag(g, "#12142a", 6.2); box(g, "#12142a", 20, LABEL_H - 7, 46, 7); bars(g, "#e8eefc", 23, LABEL_H - 6, 40, 5);
  g.save(); trace(g, `M${LABEL_EDGE + 6} ${LABEL_EDGE}L${LABEL_W - LABEL_EDGE - 6} ${LABEL_EDGE}L${LABEL_W - LABEL_EDGE} ${LABEL_EDGE + 6}L${LABEL_W - LABEL_EDGE} ${LABEL_H - LABEL_EDGE}L${LABEL_EDGE} ${LABEL_H - LABEL_EDGE}L${LABEL_EDGE} ${LABEL_EDGE + 6}Z`); g.clip(); g.translate(LABEL_EDGE, LABEL_EDGE);
  p.art(g);
  if (p.price) {
    const [corner, value, ink, unit = value === "1" ? "GRAM" : "GRAMS"] = p.price, x = corner[1] === "l" ? 20 : ART_W - 20, y = corner[0] === "t" ? 13 : ART_H - (unit ? 19 : 12);
    say(g, value, x, y, 34, 20, ink); if (unit) say(g, unit, x, y + 13, 34, 9, ink);
  }
  g.restore();
}

// What goes on a billboard. `paint` fills a canvas of LABEL_W by LABEL_H with the whole label. It
// letters with fitText, so it runs on a recorder (tools/artrec.ts), and src/artplay.ts plays it back.
export interface ScifiAdvert { name: string; paint(g: G): void }
export const SCIFI_ADVERTS: ScifiAdvert[] = PICTURES.map((p) => ({ name: p.name, paint: (g) => label(g, p) }));

// ---- the town's own signs -----------------------------------------------------------------------
// Fixed signs of SCIFI_SIGN_W by SCIFI_SIGN_H, seen small: a dark panel with a lit rim and lit lettering. A shop's has its
// trade's picture and name, and a street's has at most four words.
export const SCIFI_SIGN_W = 128, SCIFI_SIGN_H = 48;
export interface ScifiSign { name: string; paint(g: G): void }
const board = (name: string, ground: string, rim: string, art: (g: G) => void): ScifiSign => ({
  name, paint(g) { box(g, "#0a0c1a", 0, 0, SCIFI_SIGN_W, SCIFI_SIGN_H); round(g, rim, 1, 1, SCIFI_SIGN_W - 2, SCIFI_SIGN_H - 2, 6); round(g, ground, 3.4, 3.4, SCIFI_SIGN_W - 6.8, SCIFI_SIGN_H - 6.8, 4); g.save(); g.beginPath(); g.rect(3, 3, SCIFI_SIGN_W - 6, SCIFI_SIGN_H - 6); g.clip(); art(g); g.restore(); },
});
// A name in one line or two, right of the picture unless told otherwise.
const name2 = (g: G, a: string, b: string, c: string, o: Type = {}, x = 84, w = 76) => { say(g, a, x, 16, w, 18, c, o); say(g, b, x, 34, w, 18, c, o); };
// A lit outline: the colour, with a white core.
const glass = (g: G, c: string, w: number, d: string) => { line(g, c, w, d); line(g, "#fff", w * 0.36, d); };

export const SCIFI_SIGNS: ScifiSign[] = [
  board("tun", "#4a0c1c", "#ff5a3c", (g) => {
    line(g, "#5ac8ff", 13, "M14 42L14 27Q14 14 27 14L43 14", "butt"); line(g, "#d8f6ff", 3.4, "M10 42L10 27Q11 10 27 10L43 10", "butt"); round(g, "#ffd23c", 4, 35, 20, 6, 2); round(g, "#ffd23c", 36, 5, 6, 19, 2); oval(g, "#0a0c1a", 26, 15, 4.4); name2(g, "TUN &", "DAUGHTERS", "#ffe8d8");
  }),
  board("returned", "#0c1f5c", "#5ac8ff", (g) => {
    oval(g, "#ffc09a", 21, 14, 7); fill(g, "#ff8a1a", "M8 45Q8 23 21 23Q34 23 34 45Z"); box(g, "#fff", 13, 29, 16, 9); bars(g, "#0a0c1a", 14, 30, 14, 7); line(g, "#7dff5a", 4, "M41 35Q48 13 33 9M39 4L32.5 9L37 15"); name2(g, "RETURNED", "PERSONS", "#fff", { wide: 0.86 });
  }),
  board("secondwind", "#04424a", "#3cffd0", (g) => {
    oval(g, "#3cffd0", 19, 24, 14.5); oval(g, "#04424a", 19, 24, 11.6); for (let i = 0; i < 3; i++) at(g, 19, 24, i * TAU / 3, 1, () => fill(g, "#fff", "M0 0Q-1 -11 7 -9Q9 -4 0 0Z")); oval(g, "#ffd23c", 19, 24, 3); for (const [y, x] of [[14, 45], [24, 49], [34, 45]]) line(g, "#fff", 3.4, `M37 ${y}L${x} ${y}`); name2(g, "SECOND", "WIND", "#c8fff0", { style: "italic bold" }, 86, 70);
  }),
  board("noodle", "#3c0838", "#ff2e9a", (g) => {
    for (const x of [15, 22, 29]) glass(g, "#ffb31a", 3.4, `M${x} 25Q${x + 4} 16 ${x} 7`); glass(g, "#ff2e9a", 4, "M7 26L41 26Q40 41 24 41Q8 41 7 26Z"); name2(g, "HOT WET", "DINNER", "#ffe23c");
  }),
  board("tailor", "#141c44", "#ff8a1a", (g) => {
    round(g, "#c9d2ee", 10, 6, 28, 23, 5); round(g, "#0a0c1a", 13, 11, 22, 9, 4); oval(g, "#3cffd0", 19, 15.5, 2.8); oval(g, "#3cffd0", 29, 15.5, 2.8); line(g, "#c9d2ee", 2.4, "M24 6L24 3"); fill(g, "#ff3048", "M8 43L13 32L35 32L40 43Z"); fill(g, "#141c44", "M20 31L28 31L24 40Z"); oval(g, "#fff", 15, 38, 2.6); oval(g, "#fff", 33, 38, 2.6); name2(g, "HEM &", "RIVET", "#ffd8a8");
  }),
  board("ladders", "#2c1064", "#ffe23c", (g) => {
    line(g, "#ffe23c", 3.8, "M14 45L18 14M34 45L30 14", "butt"); for (const y of [40, 32, 24]) line(g, "#ffe23c", 3.2, `M16 ${y}L32 ${y}`, "butt"); fill(g, "#c9d2ee", "M4 9Q24 1 44 9Q36 17 24 17Q12 17 4 9Z"); fill(g, "#7f8fc0", "M10 12Q24 17 38 12Q32 17 24 17Q16 17 10 12Z"); for (const x of [13, 24, 35]) oval(g, "#ff2e7e", x, 9.4, 2.4); name2(g, "UP TO", "A POINT", "#fff6c0");
  }),
  board("weather", "#083a7c", "#a8e4ff", (g) => {
    fill(g, "#ff8a1a", "M4 45L11 30L6 16L14 16L17 30L14 45Z"); fill(g, "#ff8a1a", "M46 45L39 30L44 16L36 16L33 30L36 45Z"); for (const [x, y, r] of [[18, 19, 6.4], [25, 14, 8.4], [32, 19, 6.4]]) oval(g, "#fff", x, y, r); box(g, "#fff", 18, 19, 14, 6.4); for (const x of [21, 27]) line(g, "#5ae0ff", 2.6, `M${x + 1} 30L${x - 1} 37`); name2(g, "MILD", "WEATHER", "#fff", {}, 86, 72);
  }),
  board("dings", "#5a1408", "#ffb31a", (g) => {
    fill(g, "#17b0d8", "M4 30Q5 20 14 20L34 19L38 24L41 21L46 26L44 33L6 33Z"); fill(g, "#d8f6ff", "M12 20Q14 9 24 9Q32 9 34 19Z"); fill(g, "#ffe23c", "M9 36L39 36L34 43L14 43Z"); line(g, "#0a0c1a", 2, "M36 20L39 25L42 22"); at(g, 23, 27, 0.7, 1, () => { round(g, "#fff", -7, -2.2, 14, 4.4, 2); round(g, "#fff", -2.2, -7, 4.4, 14, 2); }); name2(g, "DING'S", "REPAIRS", "#ffe8a8", { wide: 0.92 }, 86, 72);
  }),
  board("grocer", "#0a1238", "#ffe23c", (g) => {
    oval(g, "#ffe88a", 24, 24, 17); fill(g, "#0a1238", "M24 24L48 10L48 26Z"); fill(g, "#ffb31a", "M24 24L39 15L39 20Z"); for (const [x, y, r] of [[16, 18, 4], [20, 32, 5], [31, 33, 3]]) oval(g, "#ff9a1a", x, y, r); name2(g, "MOON &", "SUNDRY", "#fff2b8");
  }),
  board("hotel", "#0a2c34", "#ff8a4a", (g) => {
    for (let i = 0; i < 6; i++) { const x = 12 + (i % 3) * 13.4, y = 14 + (i > 2 ? 19 : 0), lit = i === 4; oval(g, lit ? "#ff8a4a" : "#5f8a96", x, y, 6.6, 8); oval(g, lit ? "#ffe88a" : "#04141a", x, y, 4.6, 6); } for (const x of [22.6, 28]) { round(g, "#ffc09a", x - 2.2, 31, 4.4, 9, 2.2); oval(g, "#c8603a", x, 32, 1.2); } name2(g, "THE TIGHT", "BERTH", "#ffd8c0", { wide: 0.9 }, 85, 74);
  }),
  board("belljar", "#083c20", "#7dff5a", (g) => {
    line(g, "#c87a3a", 4, "M24 39L24 26"); oval(g, "#3ce07a", 24, 20, 10); oval(g, "#a8ff8a", 21, 17, 5); line(g, "#d8f6ff", 2.8, "M8 39L8 21Q8 5 24 5Q40 5 40 21L40 39"); line(g, "#fff", 2, "M13 22Q13 14 18 11"); round(g, "#7dff5a", 4, 38, 40, 5, 2.5); round(g, "#fff", 8, 39.6, 32, 1.8, 0.9); name2(g, "UNDER", "GLASS", "#d8ffc8");
  }),
  board("gravity", "#3a0a5c", "#d08aff", (g) => {
    box(g, "#ffe23c", 6, 5, 12, 38); for (let i = 0; i < 6; i++) box(g, "#0a0c1a", 6, 8 + i * 6, i % 2 ? 9 : 5, 2); fill(g, "#c9d2ee", "M28 19L40 19L45 33L23 33Z"); arc(g, "#c9d2ee", 3, 34, 16, 4); say(g, "1", 34, 27, 14, 13, "#3a0a5c"); line(g, "#7dff5a", 3.4, "M34 44L34 38M29 41L34 37L39 41"); name2(g, "GRAVITY", "BY THE YARD", "#f0d8ff", { wide: 0.84 });
  }),
  board("stampsons", "#5c0a30", "#ff2e7e", (g) => {
    for (const [x, y, w, c] of [[5, 6, 25, CYAN], [28, 17, 16, "#ffe23c"], [16, 32, 11, "#7dff5a"]] as const) { const h = w * 0.56; for (const k of [0.2, 0.8]) fill(g, "#ff8a1a", `M${x + w * k - w * 0.09} ${y + h}L${x + w * k + w * 0.09} ${y + h}L${x + w * k} ${y + h * 1.65}Z`); box(g, "#0a0c1a", x - 1, y - 1, w + 2, h + 2); box(g, c, x, y, w, h); box(g, "#fff", x + w * 0.18, y + h * 0.36, w * 0.64, h * 0.26); } name2(g, "HOARDING", "& SONS", "#ffd8e8", { wide: 0.86 }, 87, 72);
  }),
  board("lounge", "#1c0c48", "#ff8ad0", (g) => {
    line(g, "#ff5aa0", 8, "M7 16L20 33L38 28"); line(g, "#ffb0d8", 2.4, "M9 14L21 30L37 26"); fill(g, CYAN, "M14 40L38 40L33 44L19 44Z"); fill(g, "#fff", "M26 10L38 10Q37 19 32 19Q27 19 26 10Z"); arc(g, "#fff", 1.8, 39, 13, 2.6); name2(g, "THE SLOW", "LOUNGE", "#ffd8f0", { style: "italic bold", wide: 0.92 });
  }),
  board("lasers", "#101a3c", "#ff3048", (g) => {
    round(g, "#7f8fc0", 5, 15, 15, 17, 4); round(g, "#ff3048", 7, 21, 10, 5, 1); box(g, "#4a567e", 19, 18, 14, 11); for (const x of [21, 26]) box(g, "#ff5a7a", x, 15, 3, 17); fill(g, "#c9d2ee", "M31 17L36 13L36 34L31 30Z"); fill(g, "#ff3048", "M36 18L49 18L49 29L36 29Z"); box(g, "#fff", 36, 21.4, 13, 4.4); fill(g, "#7f8fc0", "M9 32L17 32L20 40L6 40Z"); name2(g, "QUITE", "FRANKLY", "#ffd0d8", {}, 88, 68);
  }),
  board("drop", "#ffc81e", "#ff3048", (g) => {
    box(g, INK, 6, 24, 16, 24); oval(g, INK, 31, 11, 4.5); line(g, INK, 5, "M30 17L33 27"); line(g, INK, 3.4, "M22 14L31 19L40 13M33 27L27 35M33 27L41 33"); name2(g, "MIND", "THE DROP", INK);
  }),
  board("ground", "#0a1c6c", "#fff", (g) => {
    line(g, "#fff", 6, "M23 8L23 34M13 26L23 37L33 26"); line(g, "#ff3048", 5.6, "M8 40L40 8"); say(g, "GROUND", 84, 16, 78, 20, "#fff"); say(g, "IN TRANSIT", 84, 34, 78, 18, "#ffe23c", { wide: 0.88 });
  }),
  board("floor", "#0a2c34", "#3cffd0", (g) => { say(g, "GROUND FLOOR", 64, 16, 112, 18, "#fff"); line(g, "#ff3048", 2.6, "M10 19L118 14"); say(g, "UNDER DISCUSSION", 64, 34, 114, 16, "#3cffd0", { style: "italic bold", wide: 0.9 }); }),
  board("tube", "#2a0a5c", "#5ae0ff", (g) => { oval(g, "#5ae0ff", 24, 24, 18); oval(g, "#0a0c1a", 24, 24, 14); oval(g, "#fff", 24, 20, 5); fill(g, "#fff", "M14 34Q16 27 24 27Q32 27 34 34Q24 40 14 34Z"); say(g, "TUBE", 73, 25, 54, 28, "#fff"); fill(g, "#5ae0ff", "M105 14L120 24L105 34Z"); }),
  board("wheels", "#f4f7ff", "#ff3048", (g) => { oval(g, "#141c44", 24, 24, 16); oval(g, "#aebbd8", 24, 24, 9); oval(g, "#141c44", 24, 24, 3); line(g, "#ff3048", 5.6, "M9 39L39 9"); name2(g, "NO", "WHEELS", "#141c44"); }),
  board("queue", "#06423c", "#ffe23c", (g) => { for (const x of [10, 22, 34]) { const bot = x === 22, c = bot ? "#ffe23c" : "#fff"; if (bot) { line(g, c, 2, "M22 11L22 6"); oval(g, "#ff3048", 22, 6, 2.2); round(g, c, 17.5, 11, 9, 7.5, 2); } else oval(g, c, x, 14, 4.2); round(g, c, x - 4.5, 20, 9, 20, 3); } say(g, "QUEUE", 72, 16, 58, 18, "#fff"); say(g, "ISH", 66, 34, 50, 18, "#ffe23c"); fill(g, "#ffe23c", "M103 19L109 19L109 12L121 24L109 36L109 29L103 29Z"); }),
  board("airmail", "#0a0c1a", "#ffb31a", (g) => { for (const y of [3, 37]) hazard(g, 3, y, 122, 8); say(g, "AIR FREIGHT ONLY", 64, 25, 116, 22, "#fff", { wide: 0.78 }); }),
  board("doorstep", "#08362c", "#ffd23c", (g) => { round(g, "#ffd23c", 8, 5, 28, 34, 7); round(g, "#08362c", 11, 8, 22, 28, 5); round(g, "#c9d2ee", 12.6, 9.6, 18.8, 24.8, 4); oval(g, "#0a0c1a", 22, 17, 5.4); oval(g, "#ff5a3c", 22, 17, 3.6); box(g, "#5f6c96", 15, 26, 14, 3); box(g, "#ffd23c", 5, 38, 34, 4); say(g, "LAST DOOR", 83, 16, 78, 18, "#fff", { wide: 0.86 }); say(g, "2736", 83, 34, 60, 21, "#ffd23c"); }),
  board("apology", "#4a0c4a", "#ff8ad0", (g) => { oval(g, "#ffd8f0", 23, 20, 16, 12.6); fill(g, "#ffd8f0", "M14 27L12 42L27 31Z"); weight(g, "#4a0c4a", 23, 21, 6.6); name2(g, "APOLOGIES", "5 GRAMS", "#fff", { wide: 0.86 }); }),
];

// Each roadside attraction's sign is a 256x96 painting of the attraction and its name, listed in
// road order like ATTRACTIONS (attractions.ts). countryworld.ts frames it on the attraction's board and the
// sign atlas paints it into an art slot (signs.ts). The kit below draws the parts the signs share:
// backgrounds, boards, ribbons, and lettering outlined so a name reads from the road.
import type { SignPaint } from "./signs.ts";

type G = CanvasRenderingContext2D;
const SW = 256, SH = 96;

// ---- shapes -----------------------------------------------------------------------------------
// Fill the current path, then stroke it when a stroke colour is given.
function sgShape(g: G, fill: string | null, stroke?: string, lw = 3) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = "round"; g.stroke(); }
}
function sgRoundPath(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function sgPanel(g: G, x: number, y: number, w: number, h: number, r: number, fill: string | null, stroke?: string, lw = 3) {
  sgRoundPath(g, x, y, w, h, r); sgShape(g, fill, stroke, lw);
}
function sgCircle(g: G, cx: number, cy: number, r: number, fill: string | null, stroke?: string, lw = 3) {
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); sgShape(g, fill, stroke, lw);
}
function sgOval(g: G, cx: number, cy: number, rx: number, ry: number, rot: number, fill: string | null, stroke?: string, lw = 3) {
  g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); sgShape(g, fill, stroke, lw);
}
// sgPoly draws a polygon through the points [x0, y0, x1, y1, ...].
function sgPoly(g: G, pts: number[], fill: string | null, stroke?: string, lw = 3) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); sgShape(g, fill, stroke, lw);
}
// sgLimb strokes a round-capped line through the points, first thick in the outline colour and
// then thinner in its own, so it makes an outlined limb (a cactus arm, an axe handle).
function sgLimb(g: G, pts: number[], w: number, fill: string, outline?: string, ol = 3) {
  g.lineCap = "round"; g.lineJoin = "round";
  for (const [c, lw] of outline ? [[outline, w + ol * 2], [fill, w]] as const : [[fill, w]] as const) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.strokeStyle = c; g.lineWidth = lw; g.stroke();
  }
}
// sgStar draws a star or a starburst of n points between radii r1 (outer) and r2 (inner).
function sgStar(g: G, cx: number, cy: number, r1: number, r2: number, n: number, fill: string, stroke?: string, lw = 3, rot = -Math.PI / 2) {
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, r = i % 2 ? r2 : r1; pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  sgPoly(g, pts, fill, stroke, lw);
}

// ---- backgrounds ------------------------------------------------------------------------------
function sgBg(g: G, c: string) { g.fillStyle = c; g.fillRect(0, 0, SW, SH); }
// sgSky fills the panel with a top-to-bottom wash between two colours.
function sgSky(g: G, top: string, bottom: string) {
  const gr = g.createLinearGradient(0, 0, 0, SH); gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
}
// sgRays fills the panel with rays from (cx, cy) in two alternating colours.
function sgRays(g: G, cx: number, cy: number, n: number, c1: string, c2: string) {
  sgBg(g, c1); g.fillStyle = c2;
  for (let i = 0; i < n; i++) {
    const a0 = (i * 2 * Math.PI) / n, a1 = a0 + Math.PI / n;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * 400, cy + Math.sin(a0) * 400); g.lineTo(cx + Math.cos(a1) * 400, cy + Math.sin(a1) * 400); g.closePath(); g.fill();
  }
}
function sgStripes(g: G, c1: string, c2: string, w: number) {
  sgBg(g, c1); g.fillStyle = c2;
  for (let x = -SH; x < SW + SH; x += w * 2) sgPoly(g, [x, 0, x + w, 0, x + w - SH, SH, x - SH, SH], c2);
}
function sgDots(g: G, c: string, step: number, r: number) {
  g.fillStyle = c;
  for (let y = step / 2, row = 0; y < SH + r; y += step * 0.8, row++)
    for (let x = row % 2 ? step / 2 : 0; x < SW + r; x += step) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
}
// sgWaves fills the panel from y down with a band of wavy water.
function sgWaves(g: G, y: number, c: string, amp = 3, len = 24) {
  g.beginPath(); g.moveTo(0, SH); g.lineTo(0, y);
  for (let x = 0; x <= SW; x += 4) g.lineTo(x, y + Math.sin((x / len) * Math.PI * 2) * amp);
  g.lineTo(SW, SH); g.closePath(); g.fillStyle = c; g.fill();
}
// sgFrame strokes a border just inside the panel's edge.
function sgFrame(g: G, c: string, lw = 4, inset = 4, r = 8) { sgPanel(g, inset, inset, SW - inset * 2, SH - inset * 2, r, null, c, lw); }

// ---- lettering --------------------------------------------------------------------------------
// sgText letters centred text shrunk to fit `w`. When given, an outline (round-joined, `ol` of its
// size thick) and a drop shadow go under it.
function sgText(g: G, text: string, cx: number, cy: number, w: number, size: number, fill: string, outline: string | null = null,
  font = "sans-serif", style = "bold", ol = 0.2, shadow: string | null = null) {
  g.textAlign = "center"; g.textBaseline = "middle";
  const f = (s: number) => `${style} ${s}px ${font}`;
  g.font = f(size);
  while (size > 8 && g.measureText(text).width > w) { size--; g.font = f(size); }
  if (shadow) { g.fillStyle = shadow; g.fillText(text, cx + size * 0.08, cy + size * 0.1); }
  if (outline) { g.strokeStyle = outline; g.lineWidth = size * ol; g.lineJoin = "round"; g.strokeText(text, cx, cy); }
  g.fillStyle = fill; g.fillText(text, cx, cy);
}
// sgRibbon draws a ribbon banner across (cx, cy) with folded tails, and its words.
function sgRibbon(g: G, cx: number, cy: number, w: number, h: number, fill: string, dark: string, text = "", color = "#fff", size = 12) {
  const x0 = cx - w / 2, x1 = cx + w / 2, t = h * 0.8;
  for (const [a, b] of [[x0, x0 - t], [x1, x1 + t]]) sgPoly(g, [a, cy - h / 2 + 4, b, cy - h / 2 + 4, b + (a < cx ? t * 0.4 : -t * 0.4), cy + 4, b, cy + h / 2 + 4, a, cy + h / 2 + 4], dark);
  sgPoly(g, [x0, cy - h / 2, x1, cy - h / 2, x1, cy + h / 2, x0, cy + h / 2], fill);
  if (text) sgText(g, text, cx, cy + 1, w - 8, size, color);
}
// sgArrow draws an arrow-shaped board pointing right.
function sgArrow(g: G, x: number, y: number, w: number, h: number, fill: string, stroke?: string, lw = 3) {
  const tip = h * 0.5;
  sgPoly(g, [x, y, x + w - tip, y, x + w, y + h / 2, x + w - tip, y + h, x, y + h, x + tip * 0.5, y + h / 2], fill, stroke, lw);
}

// ---- the signs --------------------------------------------------------------------------------
const SG_INK = "#2a1a10", SG_CREAM = "#fff4d6";

export const ATTRACTION_SIGNS: SignPaint[] = [
  // r0 (World's tallest cactus): its sign shows a desert sunset, a saguaro, and the name in cream and green.
  (g) => {
    sgRays(g, 50, 110, 18, "#f6a33a", "#f7c35a");
    sgPoly(g, [0, 80, 40, 70, 90, 78, 150, 68, 210, 76, 256, 70, 256, 96, 0, 96], "#c9773a");
    sgLimb(g, [50, 92, 50, 14], 16, "#3f9a4a", SG_INK); sgLimb(g, [50, 58, 30, 58, 30, 34], 10, "#3f9a4a", SG_INK); sgLimb(g, [50, 48, 70, 48, 70, 26], 10, "#3f9a4a", SG_INK);
    sgLimb(g, [50, 58, 30, 58, 30, 34], 4, "#58b862"); sgLimb(g, [50, 48, 70, 48, 70, 26], 4, "#58b862"); sgLimb(g, [50, 88, 50, 16], 6, "#58b862");
    sgText(g, "WORLD'S TALLEST", 168, 24, 160, 20, SG_CREAM, SG_INK);
    sgText(g, "CACTUS", 168, 56, 160, 42, "#3f9a4a", SG_CREAM, "sans-serif", "bold", 0.24, SG_INK);
    sgRibbon(g, 168, 84, 110, 14, "#b23a2a", "#6e1e14", "NEXT RIGHT", "#fff", 11);
  },
  // r1 (Giant conch shell): its sign shows a turquoise sea, a pink conch, and nautical serif lettering.
  (g) => {
    sgSky(g, "#7fd8e0", "#2fa7b8"); sgWaves(g, 74, "#1d7f93"); sgWaves(g, 84, "#145f70", 3, 30);
    // (The spire rises to the left, a crown of knobs sits on the shoulder, and the pink lip flares below.)
    sgPoly(g, [8, 10, 46, 24, 30, 44], "#efd2b0", SG_INK, 3);
    g.strokeStyle = SG_INK; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 15); g.lineTo(14, 26); g.moveTo(32, 19); g.lineTo(22, 36); g.stroke();
    sgPoly(g, [30, 40, 46, 22, 84, 30, 104, 52, 98, 76, 70, 90, 40, 80], "#f3dcc0", SG_INK, 3);
    for (const [x, y] of [[52, 24], [68, 26], [84, 32]]) sgPoly(g, [x - 6, y + 2, x, y - 10, x + 6, y + 2], "#f3dcc0", SG_INK, 2);
    sgOval(g, 74, 66, 28, 17, -0.5, "#f7a1b8", SG_INK, 3); sgOval(g, 70, 68, 17, 8, -0.5, "#e0607f");
    sgText(g, "GIANT", 176, 24, 140, 24, "#fff", "#145f70", "serif", "italic bold");
    sgText(g, "CONCH SHELL", 176, 54, 150, 30, "#ffe9f0", "#9a2a4a", "serif", "bold", 0.22);
    sgText(g, "~ SHELL SHOP & PHOTOS ~", 176, 82, 150, 12, "#fff");
  },
  // r2 (World's largest cowboy boot): its sign shows a plank wall, a stitched boot, an arrow board.
  (g) => {
    sgBg(g, "#8a5a32"); g.strokeStyle = "#6e4424"; g.lineWidth = 2;
    for (let y = 12; y < SH; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(SW, y); g.stroke(); }
    sgArrow(g, 84, 14, 166, 68, SG_CREAM, "#a3261e", 4);
    sgPoly(g, [26, 8, 58, 8, 60, 58, 84, 66, 88, 82, 18, 82, 18, 72, 26, 70], "#7a3e1c", SG_INK, 3);
    sgPoly(g, [18, 82, 32, 82, 32, 90, 20, 90], "#3a2010", SG_INK, 2);
    g.strokeStyle = "#f2c94c"; g.lineWidth = 2; g.setLineDash([3, 3]);
    g.beginPath(); g.moveTo(32, 20); g.quadraticCurveTo(44, 40, 34, 60); g.moveTo(48, 20); g.quadraticCurveTo(38, 40, 48, 60); g.stroke(); g.setLineDash([]);
    sgPoly(g, [24, 8, 60, 8, 60, 16, 24, 16], "#5a2a12", SG_INK, 2);
    sgText(g, "WORLD'S LARGEST", 158, 32, 120, 17, "#a3261e", null, "serif");
    sgText(g, "COWBOY BOOT", 158, 60, 128, 26, SG_INK, null, "serif");
  },
  // r3 (The big frog): its sign shows lily pads on a pond, a grinning frog, bubbly yellow lettering.
  (g) => {
    sgBg(g, "#1f5a4a");
    for (const [x, y, r] of [[200, 82, 22], [240, 20, 16], [120, 90, 14], [16, 14, 12]]) { sgCircle(g, x, y, r, "#3f8a3a"); sgPoly(g, [x, y, x + r, y - 4, x + r, y + 4], "#1f5a4a"); }
    const cx = 56, cy = 56;
    sgOval(g, cx, cy, 42, 28, 0, "#5cc24a", SG_INK, 3);
    for (const k of [-1, 1]) { sgCircle(g, cx + k * 22, cy - 26, 14, "#5cc24a", SG_INK, 3); sgCircle(g, cx + k * 22, cy - 26, 9, "#fff"); sgCircle(g, cx + k * 22 + 2, cy - 25, 5, "#111"); }
    g.strokeStyle = SG_INK; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy - 8, 26, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    sgOval(g, cx, cy + 10, 10, 5, 0, "#f07a8a");
    sgText(g, "THE BIG", 172, 26, 140, 26, "#ffe14a", SG_INK, "sans-serif", "bold", 0.26);
    sgText(g, "FROG", 172, 62, 140, 48, "#ffe14a", SG_INK, "sans-serif", "bold", 0.24, "#0e3a2e");
  },
  // r4 (Giant alligator): its sign shows a swamp at dusk, a long toothy gator along the bottom, the name above.
  (g) => {
    sgSky(g, "#6a4a8a", "#e08a5a");
    sgPoly(g, [0, 66, 256, 62, 256, 96, 0, 96], "#3a5a3a");
    sgPoly(g, [10, 78, 40, 64, 120, 60, 170, 64, 216, 58, 250, 62, 246, 70, 216, 72, 170, 80, 120, 86, 40, 86], "#5a8a3a", SG_INK, 3);
    for (let x = 50; x < 170; x += 14) sgPoly(g, [x, 62, x + 7, 54, x + 14, 61], "#5a8a3a", SG_INK, 2);
    g.fillStyle = "#fff"; for (let x = 222; x < 246; x += 5) sgPoly(g, [x, 62, x + 2.5, 66, x + 5, 62], "#fff");
    sgCircle(g, 214, 58, 4, "#f2e04a", SG_INK, 2);
    sgLimb(g, [80, 84, 72, 94], 6, "#5a8a3a", SG_INK, 2); sgLimb(g, [150, 82, 158, 94], 6, "#5a8a3a", SG_INK, 2);
    sgText(g, "GIANT ALLIGATOR", SW / 2, 26, 236, 34, "#c8f05a", "#1e2a12", "sans-serif", "bold", 0.24);
  },
  // r5 (UFO landing site): its sign shows night sky and stars, a saucer and its beam, lime lettering.
  (g) => {
    sgBg(g, "#0e1236");
    g.fillStyle = "#fff"; for (let i = 0; i < 40; i++) { const x = (i * 97) % SW, y = (i * 53) % SH; g.fillRect(x, y, (i % 3) ? 1 : 2, (i % 3) ? 1 : 2); }
    g.fillStyle = "rgba(160,255,120,0.35)"; sgPoly(g, [44, 40, 64, 40, 92, 96, 16, 96], "rgba(160,255,120,0.35)");
    sgOval(g, 54, 26, 16, 12, 0, "#9ad8ff", SG_INK, 2);
    sgOval(g, 54, 36, 40, 11, 0, "#b8c0cc", SG_INK, 3);
    for (let k = -2; k <= 2; k++) sgCircle(g, 54 + k * 14, 38, 3, k % 2 ? "#ff5a5a" : "#ffe14a");
    sgText(g, "UFO", 178, 34, 140, 50, "#8aff5a", "#0a3a0a", "sans-serif", "bold", 0.22, "#000");
    sgText(g, "LANDING SITE", 178, 70, 150, 22, "#fff", null);
    sgText(g, "WELCOME EARTHLINGS", 178, 88, 150, 10, "#8aff5a");
  },
  // r6 (Dino Land): its sign shows a starburst, a long-necked dinosaur, chunky tilted lettering.
  (g) => {
    sgBg(g, "#2e8a4a"); sgDots(g, "#277a40", 18, 5);
    sgStar(g, 190, 48, 64, 46, 16, "#ffd23a", "#c46a10", 3);
    sgPoly(g, [8, 80, 20, 60, 60, 54, 80, 30, 86, 10, 100, 8, 104, 16, 94, 20, 92, 40, 86, 64, 70, 80], "#7ac04a", SG_INK, 3);
    sgLimb(g, [28, 76, 26, 92], 8, "#7ac04a", SG_INK, 2); sgLimb(g, [62, 76, 64, 92], 8, "#7ac04a", SG_INK, 2);
    sgCircle(g, 97, 13, 2, SG_INK);
    g.save(); g.translate(190, 48); g.rotate(-0.12);
    sgText(g, "DINO", 0, -14, 110, 38, "#ff6a1a", SG_INK, "sans-serif", "bold", 0.26);
    sgText(g, "LAND", 0, 20, 110, 38, "#ff6a1a", SG_INK, "sans-serif", "bold", 0.26);
    g.restore();
  },
  // r7 (World's largest steer skull): its sign shows a red sun over sand, a horned skull, serif lettering in a rope frame.
  (g) => {
    sgBg(g, "#e8c890"); sgCircle(g, 56, 40, 34, "#d8503a");
    sgPoly(g, [0, 80, 256, 74, 256, 96, 0, 96], "#c9a060");
    sgLimb(g, [44, 36, 20, 30, 6, 14], 8, "#f6efe0", SG_INK, 2.5); sgLimb(g, [68, 36, 92, 30, 106, 14], 8, "#f6efe0", SG_INK, 2.5);
    sgPoly(g, [38, 30, 74, 30, 70, 58, 62, 80, 50, 80, 42, 58], "#f6efe0", SG_INK, 3);
    for (const k of [-1, 1]) sgOval(g, 56 + k * 9, 44, 5, 6, 0, SG_INK);
    sgOval(g, 52, 72, 2, 3, 0, SG_INK); sgOval(g, 60, 72, 2, 3, 0, SG_INK);
    sgFrame(g, "#7a4a1a", 3, 3, 6);
    sgText(g, "WORLD'S LARGEST", 180, 30, 136, 18, "#7a2a1a", null, "serif");
    sgText(g, "STEER SKULL", 180, 60, 136, 28, SG_INK, null, "serif");
  },
  // r8 (World's largest rubber duck): its sign shows bath-blue with bubbles, a yellow duck, blue lettering.
  (g) => {
    sgBg(g, "#8fd0f5");
    for (const [x, y, r] of [[120, 14, 6], [140, 84, 8], [240, 12, 7], [250, 80, 5], [100, 70, 4], [10, 10, 5]]) sgCircle(g, x, y, r, "rgba(255,255,255,0.7)", "#fff", 1.5);
    sgWaves(g, 82, "#5ab0e0", 3, 20);
    sgOval(g, 50, 66, 40, 20, 0, "#ffd21a", SG_INK, 3);
    sgCircle(g, 70, 36, 18, "#ffd21a", SG_INK, 3);
    sgPoly(g, [84, 34, 102, 38, 86, 44], "#ff8a1a", SG_INK, 2); sgCircle(g, 74, 30, 3.5, SG_INK);
    sgPoly(g, [14, 56, 26, 44, 30, 58], "#ffd21a", SG_INK, 2);
    sgText(g, "WORLD'S LARGEST", 178, 24, 148, 18, "#1a4a9a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "RUBBER DUCK", 178, 54, 150, 30, "#1a4a9a", "#fff", "sans-serif", "bold", 0.28);
    sgText(g, "QUACK! PULL OVER", 178, 82, 140, 11, "#fff");
  },
  // r9 (Giant catfish): its sign shows deep river green, a whiskered catfish, white serif with a ribbon.
  (g) => {
    sgSky(g, "#2a6a6a", "#0f3a40");
    for (let y = 20; y < SH; y += 22) { g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= SW; x += 6) g.lineTo(x, y + Math.sin(x / 10) * 2); g.stroke(); }
    sgPoly(g, [10, 50, 30, 34, 70, 32, 100, 40, 112, 50, 100, 60, 70, 66, 30, 64], "#7a8a5a", SG_INK, 3);
    sgPoly(g, [10, 50, -4, 36, -4, 64], "#7a8a5a", SG_INK, 3);
    sgPoly(g, [50, 34, 62, 22, 72, 34], "#6a7a4a", SG_INK, 2);
    sgCircle(g, 96, 46, 3, SG_INK);
    g.strokeStyle = SG_INK; g.lineWidth = 2; g.beginPath();
    g.moveTo(108, 54); g.quadraticCurveTo(122, 60, 126, 74); g.moveTo(106, 56); g.quadraticCurveTo(114, 70, 110, 82); g.stroke();
    sgText(g, "GIANT", 186, 22, 120, 22, "#fff", SG_INK, "serif");
    sgText(g, "CATFISH", 186, 50, 130, 34, "#fff", SG_INK, "serif", "bold", 0.22);
    sgRibbon(g, 186, 80, 104, 14, "#d8a23a", "#8a5a1a", "BAIT · TACKLE · PHOTOS", SG_INK, 10);
  },
  // r10 (The giant teapot): its sign shows storybook pink with polka dots, a steaming blue teapot, plum italic lettering.
  (g) => {
    sgBg(g, "#f7c6d8"); sgDots(g, "#fbe0ea", 20, 5);
    sgPanel(g, 112, 10, 136, 76, 14, "#fff8ec", "#8a3a8a", 3);
    sgOval(g, 54, 62, 34, 26, 0, "#5a9ad8", SG_INK, 3);
    sgLimb(g, [86, 56, 104, 40, 108, 32], 7, "#5a9ad8", SG_INK, 2.5);
    g.strokeStyle = SG_INK; g.lineWidth = 9; g.beginPath(); g.arc(20, 60, 14, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
    g.strokeStyle = "#5a9ad8"; g.lineWidth = 5; g.stroke();
    sgOval(g, 54, 38, 20, 6, 0, "#4a86c0", SG_INK, 2); sgCircle(g, 54, 30, 5, "#f2c94c", SG_INK, 2);
    for (const k of [-10, 6]) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(108 + k * 0.2, 26); g.quadraticCurveTo(114 + k, 16, 106 + k * 0.4, 6); g.stroke(); }
    sgText(g, "THE GIANT", 180, 30, 120, 22, "#8a3a8a", null, "serif", "italic bold");
    sgText(g, "TEAPOT", 180, 60, 124, 36, "#d83a9a", "#fff", "serif", "italic bold", 0.24, "#8a3a8a");
  },
  // r11 (World's largest axe): its sign shows buffalo plaid, an axe sunk in a stump, a cream board.
  (g) => {
    sgBg(g, "#b8241e");
    g.fillStyle = "rgba(0,0,0,0.45)"; for (let x = 0; x < SW; x += 24) g.fillRect(x, 0, 12, SH);
    for (let y = 0; y < SH; y += 24) g.fillRect(0, y, SW, 12);
    sgPanel(g, 104, 10, 144, 76, 6, SG_CREAM, SG_INK, 3);
    sgPoly(g, [14, 70, 90, 70, 86, 92, 18, 92], "#a0703a", SG_INK, 3); sgOval(g, 52, 70, 38, 8, 0, "#e0b070", SG_INK, 3);
    sgLimb(g, [52, 66, 22, 12], 6, "#c89050", SG_INK, 2.5);
    sgPoly(g, [46, 52, 70, 36, 82, 54, 62, 70], "#c8ccd2", SG_INK, 3); sgPoly(g, [70, 36, 82, 54, 78, 56, 68, 40], "#fff");
    sgText(g, "WORLD'S LARGEST", 176, 30, 132, 17, "#b8241e", null);
    sgText(g, "AXE", 176, 62, 132, 42, SG_INK, null, "sans-serif", "bold", 0.2, "#c8a070");
  },
  // r12 (Toadstool Hollow): its sign shows storybook mint with dots, a red spotted toadstool, plum and red italic lettering.
  (g) => {
    sgBg(g, "#cdeedd"); sgDots(g, "#e2f7ec", 18, 4);
    sgPoly(g, [0, 84, 256, 80, 256, 96, 0, 96], "#7cc46a");
    sgPoly(g, [38, 52, 66, 52, 70, 88, 34, 88], "#fff4e0", SG_INK, 3);
    g.beginPath(); g.ellipse(52, 52, 46, 34, 0, Math.PI, 0); g.closePath(); sgShape(g, "#e8343a", SG_INK, 3);
    for (const [x, y, r] of [[34, 36, 6], [56, 28, 7], [76, 42, 5], [44, 48, 4], [20, 48, 4]]) sgCircle(g, x, y, r, "#fff");
    sgText(g, "TOADSTOOL", 176, 30, 148, 28, "#8a3a8a", "#fff", "serif", "italic bold", 0.26);
    sgText(g, "HOLLOW", 176, 64, 140, 36, "#e8343a", "#fff", "serif", "italic bold", 0.26, "#8a3a8a");
  },
  // r13 (World's largest fishing bobber): its sign shows lake blue with ripples, a red and white bobber on its line.
  (g) => {
    sgSky(g, "#5ab4e8", "#1e6aa8");
    for (const r of [14, 26, 38]) sgOval(g, 52, 78, r * 1.4, r * 0.4, 0, null, "rgba(255,255,255,0.5)", 2);
    g.strokeStyle = "#222"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(52, 26); g.quadraticCurveTo(70, 4, 110, 0); g.stroke();
    g.save(); g.beginPath(); g.arc(52, 54, 26, 0, Math.PI * 2); g.clip();
    sgBg(g, "#fff"); g.fillStyle = "#e0242a"; g.fillRect(0, 0, 120, 54); g.restore();
    sgCircle(g, 52, 54, 26, null, SG_INK, 3); sgPoly(g, [48, 22, 56, 22, 56, 30, 48, 30], "#f2c94c", SG_INK, 2);
    sgText(g, "WORLD'S LARGEST", 176, 22, 150, 18, "#fff", "#0e3a6a", "sans-serif", "bold", 0.28);
    sgText(g, "FISHING", 176, 46, 150, 26, "#e0242a", "#fff", "sans-serif", "bold", 0.26);
    sgText(g, "BOBBER", 176, 72, 150, 26, "#e0242a", "#fff", "sans-serif", "bold", 0.26);
  },
  // r14 (World's largest pinecone): its sign shows a dark forest of firs, a scaled cone, cream serif lettering.
  (g) => {
    sgSky(g, "#2e5a3e", "#16301f");
    for (let x = -10; x < SW; x += 26) sgPoly(g, [x, 96, x + 13, 40 + ((x * 7) % 20), x + 26, 96], "#1f4a2c");
    sgOval(g, 52, 54, 26, 38, 0, "#8a5a2a", SG_INK, 3);
    for (let r = 0; r < 6; r++) for (let c = -2; c <= 2; c++) {
      const y = 24 + r * 11, w = 22 * Math.sin(((r + 1) / 7) * Math.PI);
      if (Math.abs(c) * 9 > w) continue;
      sgPoly(g, [52 + c * 9 - 5, y, 52 + c * 9 + 5, y, 52 + c * 9, y + 9], "#b07a3a", SG_INK, 1.5);
    }
    sgLimb(g, [52, 16, 54, 8], 4, "#5a3a1a", SG_INK, 1.5);
    sgText(g, "WORLD'S LARGEST", 176, 28, 150, 18, "#f2e0b0", null, "serif");
    sgText(g, "PINECONE", 176, 60, 150, 34, "#fff4d6", "#3a2010", "serif", "bold", 0.22);
  },
  // r15 (Giant turtle): its sign shows sand and sea, a green turtle with a patterned shell, teal lettering.
  (g) => {
    sgBg(g, "#8fdcea"); sgWaves(g, 40, "#3ab0c8", 3, 30); sgPoly(g, [0, 70, 256, 66, 256, 96, 0, 96], "#f2d8a0");
    sgCircle(g, 96, 58, 10, "#7ac06a", SG_INK, 3); sgCircle(g, 100, 55, 2, SG_INK);
    for (const [x, y] of [[26, 74], [82, 74], [30, 46], [78, 46]]) sgOval(g, x, y, 10, 6, 0, "#7ac06a", SG_INK, 2.5);
    g.beginPath(); g.ellipse(54, 62, 36, 26, 0, Math.PI, 0); g.closePath(); sgShape(g, "#3a8a4a", SG_INK, 3);
    for (const [x, y] of [[40, 50], [54, 44], [68, 50], [54, 56]]) sgStar(g, x, y, 7, 6, 6, "#5aa85a", "#2a5a2a", 1.5, 0);
    sgText(g, "GIANT", 180, 26, 130, 26, "#fff", "#1a6a6a", "sans-serif", "bold", 0.28);
    sgText(g, "TURTLE", 180, 58, 140, 38, "#1a8a7a", "#fff", "sans-serif", "bold", 0.26);
    sgText(g, "SLOW DOWN & SAY HI", 180, 86, 140, 11, "#7a4a1a");
  },
  // r16 (The big bison): its sign shows a prairie sunrise, a shaggy bison in silhouette, western serif lettering.
  (g) => {
    sgSky(g, "#f6b25a", "#f8e0a0"); sgCircle(g, 60, 70, 30, "#f9d87a");
    sgPoly(g, [0, 78, 256, 74, 256, 96, 0, 96], "#b8a060");
    sgPoly(g, [14, 76, 18, 48, 30, 34, 52, 30, 70, 38, 92, 44, 100, 56, 98, 76, 90, 76, 88, 62, 60, 62, 56, 76, 48, 76, 44, 62, 30, 60, 26, 76], "#4a2e1a", SG_INK, 2);
    sgPoly(g, [8, 50, 16, 36, 30, 32, 34, 50, 22, 60, 12, 60], "#3a2010", SG_INK, 2);
    sgLimb(g, [18, 36, 12, 28], 3, "#f2e8d0"); sgCircle(g, 18, 44, 1.6, "#fff");
    sgText(g, "THE BIG", 182, 26, 130, 22, "#6a2a10", null, "serif");
    sgText(g, "BISON", 182, 60, 140, 46, "#4a2e1a", "#fff4d6", "serif", "bold", 0.2);
  },
  // r17 (World's largest acorn): its sign shows autumn orange with falling oak leaves, a glossy acorn.
  (g) => {
    sgSky(g, "#f08a3a", "#c8501e");
    for (const [x, y, a, c] of [[120, 14, 0.4, "#f2c94c"], [240, 80, -0.6, "#a8301a"], [104, 82, 1.2, "#e8a03a"], [250, 14, 2, "#f2c94c"]] as [number, number, number, string][]) sgOval(g, x, y, 9, 5, a, c, "#5a2a10", 1.5);
    sgOval(g, 52, 60, 26, 30, 0, "#c8863a", SG_INK, 3); sgOval(g, 44, 56, 6, 12, 0.3, "#e0a860");
    g.beginPath(); g.ellipse(52, 36, 32, 16, 0, Math.PI, 0); g.closePath(); sgShape(g, "#7a5028", SG_INK, 3);
    g.strokeStyle = "#5a3a18"; g.lineWidth = 1.5; for (let x = 28; x < 80; x += 8) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 4, 34); g.stroke(); }
    sgLimb(g, [52, 20, 56, 10], 4, "#5a3a18", SG_INK, 1.5);
    sgText(g, "WORLD'S LARGEST", 176, 30, 150, 18, "#fff4d6", "#6a2a0a", "sans-serif", "bold", 0.28);
    sgText(g, "ACORN", 176, 64, 140, 44, "#fff4d6", "#6a2a0a", "sans-serif", "bold", 0.24);
  },
  // r18 (World's largest lobster): its sign shows navy in a rope frame, a red lobster, red and white lettering.
  (g) => {
    sgBg(g, "#183a62");
    g.strokeStyle = "#d8b878"; g.lineWidth = 5; g.setLineDash([6, 3]); g.strokeRect(5, 5, SW - 10, SH - 10); g.setLineDash([]);
    sgOval(g, 58, 56, 14, 24, 0, "#e03a2a", SG_INK, 3);
    for (let k = 0; k < 3; k++) sgOval(g, 58, 78 + k * 5, 10 - k * 2, 4, 0, "#e03a2a", SG_INK, 2);
    for (const s of [-1, 1]) { sgLimb(g, [58 + s * 10, 46, 58 + s * 24, 32], 4, "#e03a2a", SG_INK, 2); sgOval(g, 58 + s * 28, 22, 9, 13, s * 0.4, "#e03a2a", SG_INK, 2.5); sgPoly(g, [58 + s * 26, 10, 58 + s * 30, 20, 58 + s * 22, 18], "#183a62"); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) sgLimb(g, [58 + s * 12, 54 + k * 6, 58 + s * 22, 60 + k * 7], 2, SG_INK);
    sgCircle(g, 53, 38, 2, SG_INK); sgCircle(g, 63, 38, 2, SG_INK);
    sgText(g, "WORLD'S LARGEST", 176, 26, 140, 18, "#fff", null);
    sgText(g, "LOBSTER", 176, 56, 146, 36, "#e03a2a", "#fff", "sans-serif", "bold", 0.24);
    sgText(g, "FRESH CHOWDER", 176, 82, 130, 11, "#d8b878");
  },
  // r19 (World's biggest pumpkin): its sign shows a harvest dusk, a ribbed pumpkin on straw, orange lettering.
  (g) => {
    sgSky(g, "#4a2a6a", "#c86a3a");
    sgPoly(g, [0, 82, 256, 78, 256, 96, 0, 96], "#d8b050");
    for (const [x, rx] of [[34, 18], [72, 18], [44, 20], [62, 20], [53, 20]]) sgOval(g, x, 60, rx, 26, 0, "#f07a1a", SG_INK, 2.5);
    sgLimb(g, [53, 36, 58, 24], 6, "#4a7a2a", SG_INK, 2);
    g.strokeStyle = "#4a7a2a"; g.lineWidth = 2; g.beginPath(); g.moveTo(58, 28); g.quadraticCurveTo(72, 22, 70, 32); g.stroke();
    sgText(g, "WORLD'S BIGGEST", 176, 28, 150, 18, "#ffe0a0", null);
    sgText(g, "PUMPKIN", 176, 60, 150, 36, "#f07a1a", "#2a1040", "sans-serif", "bold", 0.26);
    sgText(g, "PIES · PATCH · PHOTOS", 176, 84, 140, 10, "#fff");
  },
  // r20 (The great top hat): its sign shows black and gold rays, a silk hat with a red band, gilt serif lettering.
  (g) => {
    sgRays(g, 54, 48, 20, "#141414", "#2a2416");
    sgFrame(g, "#d8b040", 2, 4, 4); sgFrame(g, "#d8b040", 1, 8, 4);
    sgOval(g, 54, 78, 42, 9, 0, "#222", "#d8b040", 2);
    sgPoly(g, [26, 78, 30, 16, 78, 16, 82, 78], "#222", "#d8b040", 2);
    sgOval(g, 54, 16, 24, 5, 0, "#333", "#d8b040", 2);
    sgPoly(g, [28, 60, 80, 60, 81, 70, 27, 70], "#c8202a");
    sgText(g, "THE GREAT", 176, 28, 140, 20, "#d8b040", null, "serif");
    sgText(g, "TOP HAT", 176, 60, 150, 36, "#f2d870", "#3a2a08", "serif", "bold", 0.2);
  },
  // r21 (Giant cupcake): its sign shows candy stripes, a frosted cupcake with a cherry, chocolate lettering.
  (g) => {
    sgStripes(g, "#fbd0e0", "#fff", 10);
    sgPoly(g, [26, 58, 82, 58, 74, 90, 34, 90], "#f2a0c0", SG_INK, 3);
    g.strokeStyle = "#d07098"; g.lineWidth = 2; for (let x = 36; x < 76; x += 8) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 1, 88); g.stroke(); }
    for (const [x, y, r] of [[36, 54, 12], [72, 54, 12], [54, 50, 16], [46, 38, 12], [62, 38, 12], [54, 28, 10]]) sgCircle(g, x, y, r, "#fff4ec", SG_INK, 2.5);
    for (const [x, y] of [[44, 46], [60, 32], [68, 50], [50, 56]]) g.fillRect(x, y, 4, 2);
    sgCircle(g, 56, 16, 7, "#d8202a", SG_INK, 2); sgLimb(g, [57, 10, 62, 2], 1.5, "#4a7a2a");
    sgPanel(g, 104, 12, 144, 72, 16, "#fff", "#6a3a1a", 3);
    sgText(g, "GIANT", 176, 32, 130, 24, "#e84a8a", null);
    sgText(g, "CUPCAKE", 176, 62, 134, 34, "#6a3a1a", null);
  },
  // r22 (World's largest ball of twine): its sign shows kraft paper, a wound ball with its loose end, typewriter-plain lettering.
  (g) => {
    sgBg(g, "#d8b888"); g.fillStyle = "rgba(120,80,40,0.08)"; for (let i = 0; i < 300; i++) g.fillRect((i * 37) % SW, (i * 61) % SH, 2, 1);
    sgCircle(g, 52, 50, 34, "#e0c070", SG_INK, 3);
    g.save(); g.beginPath(); g.arc(52, 50, 33, 0, Math.PI * 2); g.clip();
    g.strokeStyle = "#a8803a"; g.lineWidth = 2;
    for (let k = -4; k <= 4; k++) { g.beginPath(); g.ellipse(52, 50, 34, Math.abs(k) * 8 + 2, k * 0.35, 0, Math.PI * 2); g.stroke(); }
    g.restore();
    g.strokeStyle = "#a8803a"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(80, 70); g.bezierCurveTo(100, 90, 120, 60, 100, 88); g.stroke();
    sgText(g, "WORLD'S LARGEST", 180, 22, 146, 18, "#5a3a18", null, "serif");
    sgText(g, "BALL OF", 180, 46, 146, 24, "#2a1a10", null, "serif");
    sgText(g, "TWINE", 180, 72, 146, 32, "#b8241e", "#fff4d6", "serif", "bold", 0.2);
  },
  // r23 (World's largest anchor): its sign shows sailor stripes, an anchor with a rope, a white roundel.
  (g) => {
    sgStripes(g, "#1a3a6a", "#24508a", 8);
    sgCircle(g, 52, 48, 42, "#fff", "#c8202a", 4);
    sgLimb(g, [52, 18, 52, 76], 7, "#2a3a5a", SG_INK, 2); sgLimb(g, [36, 30, 68, 30], 6, "#2a3a5a", SG_INK, 2);
    g.beginPath(); g.arc(52, 56, 24, 0.15 * Math.PI, 0.85 * Math.PI); g.strokeStyle = SG_INK; g.lineWidth = 11; g.stroke(); g.strokeStyle = "#2a3a5a"; g.lineWidth = 7; g.stroke();
    for (const s of [-1, 1]) sgPoly(g, [52 + s * 30, 58, 52 + s * 18, 62, 52 + s * 28, 70], "#2a3a5a", SG_INK, 2);
    sgCircle(g, 52, 14, 6, null, SG_INK, 3);
    g.strokeStyle = "#d8b878"; g.lineWidth = 3; g.beginPath(); g.moveTo(52, 22); g.bezierCurveTo(20, 30, 84, 50, 40, 70); g.stroke();
    sgText(g, "WORLD'S LARGEST", 180, 28, 136, 18, "#fff", null);
    sgText(g, "ANCHOR", 180, 60, 140, 38, "#fff", "#c8202a", "serif", "bold", 0.22);
  },
  // r24 (Giant crab): its sign shows beach and surf, a red crab with raised claws, lettering on a buoy-orange board.
  (g) => {
    sgBg(g, "#7fd0ea"); sgWaves(g, 34, "#3aa8c8", 3, 28); sgPoly(g, [0, 62, 256, 58, 256, 96, 0, 96], "#f2d8a0");
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) sgLimb(g, [52 + s * 18, 66 + k * 4, 52 + s * 34, 74 + k * 6, 52 + s * 38, 84 + k * 3], 3, "#e8402a", SG_INK, 1.5);
    for (const s of [-1, 1]) { sgLimb(g, [52 + s * 18, 56, 52 + s * 28, 36], 5, "#e8402a", SG_INK, 2); sgOval(g, 52 + s * 32, 24, 10, 13, s * 0.3, "#e8402a", SG_INK, 2.5); sgPoly(g, [52 + s * 32, 12, 52 + s * 36, 24, 52 + s * 28, 22], "#7fd0ea"); }
    sgOval(g, 52, 62, 26, 16, 0, "#e8402a", SG_INK, 3);
    for (const s of [-1, 1]) { sgLimb(g, [52 + s * 6, 48, 52 + s * 8, 40], 2, SG_INK); sgCircle(g, 52 + s * 8, 38, 4, "#fff", SG_INK, 1.5); sgCircle(g, 52 + s * 8, 38, 1.6, SG_INK); }
    sgPanel(g, 108, 14, 140, 68, 10, "#f2802a", "#fff", 3);
    sgText(g, "GIANT", 178, 34, 120, 24, "#fff", null);
    sgText(g, "CRAB", 178, 64, 126, 36, "#fff", "#8a2a10", "sans-serif", "bold", 0.22);
  },
  // r25 (The big chicken): its sign shows a barn red board trimmed in white, a white hen with a red comb.
  (g) => {
    sgBg(g, "#a8241e"); sgFrame(g, "#fff", 4, 5, 2);
    sgPoly(g, [5, 5, 30, 48, 5, 91], null, "#fff", 2); sgPoly(g, [251, 5, 226, 48, 251, 91], null, "#fff", 2);
    sgOval(g, 66, 60, 30, 22, 0, "#fff", SG_INK, 3);
    sgPoly(g, [38, 56, 24, 40, 30, 62, 22, 58, 32, 72], "#fff", SG_INK, 2.5);
    sgCircle(g, 90, 38, 13, "#fff", SG_INK, 3);
    for (const [x, y] of [[84, 24], [90, 22], [96, 24]]) sgCircle(g, x, y, 4, "#e8202a", SG_INK, 1.5);
    sgPoly(g, [102, 36, 112, 40, 102, 44], "#f2b01a", SG_INK, 2); sgOval(g, 100, 50, 3, 5, 0, "#e8202a"); sgCircle(g, 93, 35, 2, SG_INK);
    sgLimb(g, [60, 82, 58, 90], 3, "#f2b01a"); sgLimb(g, [72, 82, 74, 90], 3, "#f2b01a");
    sgText(g, "THE BIG", 178, 28, 128, 22, "#fff", null, "serif");
    sgText(g, "CHICKEN", 178, 60, 128, 32, "#fff", "#5a0a08", "serif", "bold", 0.22);
  },
  // r26 (Percy the giant pelican): its sign shows sky over the bay, a pelican with a full pouch, a friendly script.
  (g) => {
    sgSky(g, "#bfe6f5", "#6ec0e0"); sgWaves(g, 78, "#2a90b8", 2, 22);
    sgPoly(g, [8, 78, 18, 74, 30, 78, 40, 74, 54, 80], "#8a6a4a");
    sgLimb(g, [40, 84, 40, 94], 3, "#f2a01a"); sgLimb(g, [52, 84, 52, 94], 3, "#f2a01a");
    sgOval(g, 46, 66, 22, 18, 0.3, "#f6f2ea", SG_INK, 3);
    sgLimb(g, [56, 52, 60, 30], 9, "#f6f2ea", SG_INK, 2.5);
    sgCircle(g, 62, 24, 10, "#f6f2ea", SG_INK, 3); sgCircle(g, 64, 22, 2, SG_INK);
    sgPoly(g, [70, 22, 110, 30, 104, 34, 70, 30], "#f2b01a", SG_INK, 2);
    g.beginPath(); g.moveTo(70, 30); g.quadraticCurveTo(90, 52, 104, 34); g.closePath(); sgShape(g, "#f6c24a", SG_INK, 2);
    sgText(g, "PERCY THE", 182, 26, 132, 22, "#1a5a8a", "#fff", "serif", "italic bold", 0.28);
    sgText(g, "GIANT PELICAN", 182, 56, 138, 26, "#fff", "#1a5a8a", "serif", "italic bold", 0.26);
    sgText(g, "SAY CHEESE!", 182, 82, 100, 11, "#0e3a5a");
  },
  // r27 (World's largest garden gnome): its sign shows storybook flowers, a bearded gnome in a red cap.
  (g) => {
    sgBg(g, "#bfe8a8");
    for (let i = 0; i < 14; i++) { const x = (i * 71) % SW, y = 70 + ((i * 13) % 22), c = ["#f26a9a", "#f2c94c", "#8a6ae8", "#fff"][i % 4]; sgStar(g, x, y, 5, 3, 5, c); sgCircle(g, x, y, 1.6, "#f2c94c"); }
    sgPoly(g, [30, 90, 34, 62, 74, 62, 78, 90], "#3a6ae0", SG_INK, 3);
    sgCircle(g, 54, 50, 13, "#f6c8a0", SG_INK, 2.5);
    sgPoly(g, [38, 52, 70, 52, 66, 78, 54, 84, 42, 78], "#fff", SG_INK, 2.5);
    sgPoly(g, [34, 44, 74, 44, 58, 6], "#e0242a", SG_INK, 3);
    sgCircle(g, 54, 54, 4, "#f2a08a", SG_INK, 1.5); sgCircle(g, 49, 47, 1.8, SG_INK); sgCircle(g, 59, 47, 1.8, SG_INK);
    sgPanel(g, 104, 10, 144, 76, 18, "#fff8e8", "#8a3a8a", 3);
    sgText(g, "WORLD'S LARGEST", 176, 30, 128, 16, "#8a3a8a", null, "serif", "italic bold");
    sgText(g, "GARDEN", 176, 52, 128, 22, "#e0242a", null, "serif", "italic bold");
    sgText(g, "GNOME", 176, 72, 128, 22, "#3a6ae0", null, "serif", "italic bold");
  },
  // r28 (World's largest canoe): its sign shows a northern lake with pines, a red canoe and a paddle.
  (g) => {
    sgSky(g, "#f6d8a0", "#9ad0e0");
    for (let x = -6; x < SW; x += 18) sgPoly(g, [x, 62, x + 9, 30 + ((x * 11) % 18), x + 18, 62], "#2a5a3a");
    sgPoly(g, [0, 62, 256, 62, 256, 96, 0, 96], "#3a8ab8"); g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1.5;
    for (let y = 70; y < 96; y += 8) { g.beginPath(); g.moveTo(10 + y, y); g.lineTo(60 + y, y); g.stroke(); }
    g.beginPath(); g.moveTo(8, 60); g.quadraticCurveTo(54, 86, 100, 60); g.quadraticCurveTo(54, 66, 8, 60); g.closePath(); sgShape(g, "#d8302a", SG_INK, 3);
    sgLimb(g, [70, 34, 40, 78], 3, "#c89050", SG_INK, 1.5); sgOval(g, 38, 82, 4, 9, 0.6, "#c89050", SG_INK, 1.5);
    sgPanel(g, 108, 10, 140, 50, 6, "#fff4d6", "#3a2010", 3);
    sgText(g, "WORLD'S LARGEST", 178, 24, 128, 15, "#2a5a3a", null);
    sgText(g, "CANOE", 178, 46, 128, 26, "#d8302a", null);
    sgRibbon(g, 178, 78, 100, 14, "#2a5a3a", "#1a3a24", "PADDLE ON IN", "#fff", 11);
  },
  // r29 (World's largest cowboy hat): its sign shows a desert dusk, a tan hat, rope-lettered western serif.
  (g) => {
    sgSky(g, "#d86a4a", "#f2c080");
    sgPoly(g, [0, 70, 30, 60, 30, 40, 50, 40, 50, 62, 80, 66, 256, 64, 256, 96, 0, 96], "#8a4a3a");
    sgOval(g, 56, 60, 48, 12, -0.08, "#c89a5a", SG_INK, 3);
    g.beginPath(); g.moveTo(26, 58); g.quadraticCurveTo(24, 20, 44, 22); g.quadraticCurveTo(56, 30, 68, 22); g.quadraticCurveTo(88, 20, 86, 56); g.closePath(); sgShape(g, "#d8aa6a", SG_INK, 3);
    sgPoly(g, [26, 50, 86, 48, 86, 56, 26, 58], "#5a2a1a");
    sgText(g, "WORLD'S LARGEST", 180, 26, 140, 17, "#fff4d6", "#5a2a1a", "serif", "bold", 0.3);
    sgText(g, "COWBOY HAT", 180, 56, 144, 28, "#5a2a1a", "#fff4d6", "serif", "bold", 0.24);
    sgText(g, "YEE-HAW! NEXT RIGHT", 180, 82, 136, 11, "#fff");
  },
  // r30 (World's largest ear of corn): its sign shows blue sky over corn rows, a cob in its husks, green and gold lettering.
  (g) => {
    sgBg(g, "#8ac8f0");
    for (let x = 0; x < SW; x += 12) sgPoly(g, [x, 96, x + 6, 66, x + 12, 96], x % 24 ? "#5aa040" : "#4a8a34");
    sgPoly(g, [52, 92, 24, 50, 30, 46, 52, 80], "#6ab04a", SG_INK, 2.5); sgPoly(g, [52, 92, 82, 52, 76, 48, 52, 80], "#6ab04a", SG_INK, 2.5);
    sgOval(g, 52, 46, 16, 38, 0, "#f6d23a", SG_INK, 3);
    for (let y = 18; y < 80; y += 7) for (let x = -10; x <= 10; x += 6.5) if (Math.hypot(x / 16, (y - 46) / 38) < 0.85) sgCircle(g, 52 + x, y, 2.4, "#f9e07a", "#c8a01a", 1);
    sgText(g, "WORLD'S LARGEST", 176, 22, 148, 17, "#fff", "#2a5a1a", "sans-serif", "bold", 0.3);
    sgText(g, "EAR OF", 176, 44, 148, 22, "#2a5a1a", "#fff", "sans-serif", "bold", 0.28);
    sgText(g, "CORN", 176, 70, 148, 32, "#f6d23a", "#2a5a1a", "sans-serif", "bold", 0.26);
  },
  // r31 (Sheldon the giant snail): its sign shows a garden green, a snail with a spiral shell, a friendly script.
  (g) => {
    sgBg(g, "#9ad87a"); sgDots(g, "#8ac86a", 22, 6);
    g.beginPath(); g.moveTo(10, 84); g.lineTo(96, 84); g.quadraticCurveTo(108, 84, 104, 60); g.lineTo(96, 62); g.lineTo(88, 76); g.lineTo(14, 76); g.closePath(); sgShape(g, "#c8d0a0", SG_INK, 3);
    sgLimb(g, [98, 62, 94, 46], 2, SG_INK); sgLimb(g, [104, 60, 106, 44], 2, SG_INK); sgCircle(g, 94, 44, 3, SG_INK); sgCircle(g, 106, 42, 3, SG_INK);
    sgCircle(g, 50, 50, 30, "#c86a3a", SG_INK, 3);
    g.strokeStyle = SG_INK; g.lineWidth = 3; g.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.1) { const r = 28 - a * 1.7; g.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); }
    g.stroke();
    sgText(g, "SHELDON THE", 182, 26, 134, 20, "#4a2a8a", "#fff", "serif", "italic bold", 0.28);
    sgText(g, "GIANT SNAIL", 182, 56, 138, 28, "#fff", "#4a2a8a", "serif", "italic bold", 0.26);
    sgText(g, "TAKE YOUR TIME", 182, 82, 110, 11, "#2a5a1a");
  },
  // r32 (World's largest cow): its sign shows a green pasture and a fence, a Holstein, barn-red lettering.
  (g) => {
    sgSky(g, "#aee0f8", "#d8f0ff"); sgPoly(g, [0, 60, 256, 54, 256, 96, 0, 96], "#6ab84a");
    for (let x = 4; x < SW; x += 30) sgPoly(g, [x, 52, x + 4, 52, x + 4, 76, x, 76], "#fff", "#888", 1);
    g.fillStyle = "#fff"; g.fillRect(0, 58, SW, 3); g.fillRect(0, 68, SW, 3);
    for (const x of [28, 40, 70, 82]) sgLimb(g, [x, 70, x, 88], 6, "#fff", SG_INK, 2);
    sgPanel(g, 18, 40, 76, 34, 14, "#fff", SG_INK, 3);
    g.save(); sgRoundPath(g, 18, 40, 76, 34, 14); g.clip(); for (const [x, y, r] of [[36, 50, 10], [70, 66, 11], [58, 44, 6]]) sgCircle(g, x, y, r, "#1a1a1a"); g.restore();
    sgOval(g, 96, 46, 13, 16, 0.3, "#fff", SG_INK, 3); sgOval(g, 102, 56, 8, 6, 0.3, "#f2a0b0", SG_INK, 2);
    sgPoly(g, [88, 34, 82, 26, 92, 30], "#e8e0d0", SG_INK, 1.5); sgCircle(g, 94, 42, 2, SG_INK);
    sgCircle(g, 46, 78, 5, "#f2a0b0", SG_INK, 1.5);
    sgText(g, "WORLD'S LARGEST", 182, 26, 140, 18, "#fff", "#8a1a14", "sans-serif", "bold", 0.3);
    sgText(g, "COW", 182, 60, 140, 46, "#b8241e", "#fff", "sans-serif", "bold", 0.22);
  },
  // r33 (The great penny-farthing): its sign shows a Victorian green board in a gilt line, the cycle drawn in gilt.
  (g) => {
    sgBg(g, "#1e3a2a"); sgFrame(g, "#d8b050", 2, 5, 3); sgFrame(g, "#d8b050", 1, 9, 3);
    sgCircle(g, 46, 54, 34, null, "#e8d090", 4); sgCircle(g, 46, 54, 3, "#e8d090");
    g.strokeStyle = "#c8b070"; g.lineWidth = 1; for (let a = 0; a < Math.PI * 2; a += Math.PI / 10) { g.beginPath(); g.moveTo(46, 54); g.lineTo(46 + Math.cos(a) * 33, 54 + Math.sin(a) * 33); g.stroke(); }
    sgCircle(g, 100, 80, 9, null, "#e8d090", 3);
    g.strokeStyle = "#e8d090"; g.lineWidth = 3; g.beginPath(); g.moveTo(46, 22); g.quadraticCurveTo(80, 24, 100, 80); g.moveTo(46, 54); g.lineTo(46, 22); g.stroke();
    sgOval(g, 52, 18, 8, 3, 0, "#3a2a1a", "#e8d090", 1.5); sgLimb(g, [36, 22, 54, 22], 2, "#e8d090");
    sgText(g, "THE GREAT", 180, 30, 130, 18, "#e8d090", null, "serif", "italic bold");
    sgText(g, "PENNY-", 180, 52, 130, 24, "#f2dc9a", null, "serif");
    sgText(g, "FARTHING", 180, 74, 136, 24, "#f2dc9a", null, "serif");
  },
  // r34 (Giant rattlesnake): its sign shows diamondback pattern, a coiled snake shaking its rattle.
  (g) => {
    sgBg(g, "#e8c070");
    for (let x = 0; x < SW + 20; x += 24) for (let y = 0; y < SH + 20; y += 24) sgPoly(g, [x, y - 10, x + 10, y, x, y + 10, x - 10, y], "#dcae5a");
    for (const [r, y] of [[34, 78], [26, 66], [18, 56]] as [number, number][]) sgOval(g, 52, y, r, 10, 0, "#a8803a", SG_INK, 3);
    for (const [x, y] of [[28, 78], [52, 82], [76, 78], [38, 66], [64, 66]]) sgPoly(g, [x - 5, y, x, y - 4, x + 5, y, x, y + 4], "#5a3a1a");
    sgLimb(g, [52, 50, 56, 32, 66, 24], 10, "#a8803a", SG_INK, 2.5);
    sgOval(g, 74, 22, 11, 8, 0.2, "#a8803a", SG_INK, 3); sgCircle(g, 76, 19, 2, SG_INK);
    g.strokeStyle = "#d8202a"; g.lineWidth = 2; g.beginPath(); g.moveTo(84, 24); g.lineTo(94, 26); g.lineTo(98, 22); g.moveTo(94, 26); g.lineTo(98, 30); g.stroke();
    for (let k = 0; k < 4; k++) sgOval(g, 88 + k * 5, 60 - k * 5, 4, 3, -0.8, "#e8d8a0", SG_INK, 1.5);
    g.strokeStyle = SG_INK; g.lineWidth = 1.5; for (const d of [4, 8]) { g.beginPath(); g.arc(104, 44, d, -1.2, 0.2); g.stroke(); }
    sgText(g, "GIANT", 184, 26, 120, 24, "#5a3a1a", "#fff4d6", "sans-serif", "bold", 0.28);
    sgText(g, "RATTLESNAKE", 184, 58, 136, 30, "#8a1a14", "#fff4d6", "sans-serif", "bold", 0.26);
    sgText(g, "SAFE BEHIND GLASS", 184, 84, 120, 11, SG_INK);
  },
  // r35 (The giant rocking horse): its sign shows nursery blue with stars, a dappled horse on red rockers.
  (g) => {
    sgBg(g, "#a8d0f0"); for (const [x, y] of [[120, 12], [240, 16], [130, 84], [12, 12], [244, 84], [100, 46]]) sgStar(g, x, y, 6, 2.6, 5, "#fff6c0");
    g.beginPath(); g.moveTo(6, 74); g.quadraticCurveTo(54, 100, 102, 74); g.lineWidth = 7; g.strokeStyle = SG_INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = "#d8302a"; g.stroke();
    for (const [x0, x1] of [[30, 24], [42, 40], [66, 68], [78, 84]]) sgLimb(g, [x0, 54, x1, 80], 5, "#fff", SG_INK, 2);
    sgOval(g, 54, 50, 30, 12, 0, "#fff", SG_INK, 3);
    sgLimb(g, [78, 46, 86, 24], 10, "#fff", SG_INK, 2.5); sgOval(g, 92, 22, 12, 7, 0.4, "#fff", SG_INK, 2.5);
    sgPoly(g, [80, 20, 70, 18, 76, 36, 80, 42], "#f2b01a", SG_INK, 2); sgPoly(g, [24, 46, 12, 52, 16, 64, 26, 52], "#f2b01a", SG_INK, 2);
    for (const [x, y] of [[44, 48], [58, 54], [66, 46]]) sgCircle(g, x, y, 3, "#9ab0d0");
    sgPoly(g, [46, 38, 64, 38, 64, 46, 46, 46], "#d8302a", SG_INK, 2); sgCircle(g, 92, 18, 1.8, SG_INK);
    sgText(g, "THE GIANT", 180, 26, 130, 20, "#d8302a", "#fff", "serif", "bold", 0.3);
    sgText(g, "ROCKING", 180, 50, 136, 24, "#1a4a8a", "#fff", "serif", "bold", 0.28);
    sgText(g, "HORSE", 180, 74, 136, 24, "#1a4a8a", "#fff", "serif", "bold", 0.28);
  },
  // r36 (World's largest hourglass): its sign shows a violet night, a brass-framed hourglass running, gold serif.
  (g) => {
    sgSky(g, "#2a1a4a", "#5a3a8a"); for (let i = 0; i < 24; i++) g.fillRect((i * 83) % SW, (i * 41) % SH, 1.5, 1.5);
    sgPoly(g, [28, 12, 80, 12, 80, 18, 28, 18], "#c8902a", SG_INK, 2); sgPoly(g, [28, 80, 80, 80, 80, 86, 28, 86], "#c8902a", SG_INK, 2);
    g.beginPath(); g.moveTo(34, 18); g.quadraticCurveTo(34, 40, 52, 49); g.quadraticCurveTo(34, 58, 34, 80); g.lineTo(74, 80); g.quadraticCurveTo(74, 58, 56, 49); g.quadraticCurveTo(74, 40, 74, 18); g.closePath();
    sgShape(g, "rgba(220,240,255,0.35)", "#fff", 2.5);
    sgPoly(g, [40, 32, 68, 32, 56, 46, 52, 46], "#f2c870"); sgPoly(g, [38, 78, 70, 78, 60, 66, 48, 66], "#f2c870"); g.fillStyle = "#f2c870"; g.fillRect(53, 46, 2, 22);
    for (const x of [30, 78]) sgLimb(g, [x, 18, x, 80], 3, "#c8902a", SG_INK, 1.5);
    sgText(g, "WORLD'S LARGEST", 180, 28, 140, 17, "#f2c870", null, "serif");
    sgText(g, "HOURGLASS", 180, 58, 144, 30, "#fff4d6", "#5a2a6a", "serif", "bold", 0.24);
    sgText(g, "TIME WELL SPENT", 180, 82, 110, 11, "#c8b0f0");
  },
  // r37 (The big jackrabbit): its sign shows a desert noon, a jackrabbit mid-leap with tall ears.
  (g) => {
    sgSky(g, "#f6d890", "#f2b870"); sgCircle(g, 230, 18, 14, "#fff2c0");
    sgPoly(g, [0, 76, 60, 70, 140, 76, 256, 72, 256, 96, 0, 96], "#d8a060");
    for (const [x, h] of [[120, 18], [246, 14]]) { sgLimb(g, [x, 78, x, 78 - h], 4, "#5a9a4a"); sgLimb(g, [x, 70, x - 5, 70, x - 5, 64], 3, "#5a9a4a"); }
    sgOval(g, 50, 50, 26, 14, -0.3, "#b89070", SG_INK, 3);
    sgLimb(g, [28, 58, 10, 70], 6, "#b89070", SG_INK, 2); sgLimb(g, [66, 52, 82, 62], 4, "#b89070", SG_INK, 2);
    sgCircle(g, 76, 34, 11, "#b89070", SG_INK, 3); sgCircle(g, 79, 32, 2, SG_INK);
    sgOval(g, 68, 14, 4, 16, -0.4, "#b89070", SG_INK, 2.5); sgOval(g, 78, 12, 4, 16, 0.1, "#b89070", SG_INK, 2.5);
    sgOval(g, 68, 14, 2, 11, -0.4, "#f2b0b0"); sgOval(g, 78, 12, 2, 11, 0.1, "#f2b0b0");
    sgCircle(g, 26, 42, 5, "#fff", SG_INK, 2);
    sgText(g, "THE BIG", 180, 24, 120, 22, "#8a3a1a", null);
    sgText(g, "JACKRABBIT", 180, 54, 144, 30, "#fff", "#8a3a1a", "sans-serif", "bold", 0.26);
    sgText(g, "HOP ON IN!", 180, 82, 100, 13, "#5a2a10");
  },
  // r38 (Giant armadillo): its sign shows a Texas sunset, a banded armadillo, a star.
  (g) => {
    sgRays(g, 210, 100, 14, "#e85a3a", "#f08a4a");
    sgPoly(g, [0, 80, 256, 78, 256, 96, 0, 96], "#7a4a2a");
    g.beginPath(); g.ellipse(52, 70, 40, 30, 0, Math.PI, 0); g.closePath(); sgShape(g, "#a8987a", SG_INK, 3);
    g.save(); g.beginPath(); g.ellipse(52, 70, 40, 30, 0, Math.PI, 0); g.clip(); g.strokeStyle = SG_INK; g.lineWidth = 2;
    for (let x = 26; x < 82; x += 8) { g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x + 2, 60, x, 72); g.stroke(); } g.restore();
    sgPoly(g, [90, 62, 112, 70, 92, 74], "#b8a88a", SG_INK, 2.5); sgOval(g, 92, 56, 3, 7, 0.2, "#b8a88a", SG_INK, 2); sgCircle(g, 100, 66, 1.6, SG_INK);
    sgLimb(g, [14, 68, 2, 76], 4, "#a8987a", SG_INK, 2);
    sgStar(g, 230, 20, 12, 5, 5, "#fff4d6");
    sgText(g, "GIANT", 164, 26, 120, 24, "#fff4d6", "#5a1a0a", "serif", "bold", 0.3);
    sgText(g, "ARMADILLO", 164, 56, 136, 30, "#fff4d6", "#5a1a0a", "serif", "bold", 0.26);
  },
  // r39 (World's largest beach ball): its sign shows sand and surf under a pinwheel sky, a striped ball, sunny lettering.
  (g) => {
    sgRays(g, 54, 48, 16, "#5ac8f0", "#8ad8f8");
    sgPoly(g, [0, 80, 256, 76, 256, 96, 0, 96], "#f6dca0");
    const cols = ["#e8342a", "#fff", "#2a7ae8", "#fff", "#f2c81a", "#fff"];
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(54, 48); g.arc(54, 48, 34, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3); g.closePath(); g.fillStyle = cols[i]; g.fill(); }
    sgCircle(g, 54, 48, 34, null, SG_INK, 3); sgCircle(g, 54, 48, 6, "#fff", SG_INK, 2); sgOval(g, 40, 32, 8, 4, -0.6, "rgba(255,255,255,0.7)");
    sgText(g, "WORLD'S LARGEST", 180, 24, 140, 17, "#fff", "#1a5a9a", "sans-serif", "bold", 0.3);
    sgText(g, "BEACH BALL", 180, 54, 144, 30, "#e8342a", "#fff", "sans-serif", "bold", 0.26);
    sgText(g, "SURF'S UP · NEXT RIGHT", 180, 84, 140, 11, "#1a5a9a");
  },
  // r40 (World's biggest apple): its sign shows orchard green with gingham, a shiny red apple with a leaf.
  (g) => {
    sgBg(g, "#fff");
    g.fillStyle = "rgba(216,48,42,0.25)"; for (let x = 0; x < SW; x += 16) g.fillRect(x, 0, 8, SH); for (let y = 0; y < SH; y += 16) g.fillRect(0, y, SW, 8);
    g.beginPath(); g.moveTo(52, 28); g.bezierCurveTo(24, 10, 6, 40, 20, 66); g.bezierCurveTo(30, 88, 46, 90, 52, 84); g.bezierCurveTo(58, 90, 74, 88, 84, 66); g.bezierCurveTo(98, 40, 80, 10, 52, 28); g.closePath();
    sgShape(g, "#d8202a", SG_INK, 3); sgOval(g, 34, 44, 6, 12, 0.4, "rgba(255,255,255,0.55)");
    sgLimb(g, [52, 30, 54, 14], 4, "#5a3a1a", SG_INK, 1.5); sgOval(g, 66, 16, 12, 5, -0.4, "#4aa040", SG_INK, 2);
    sgPanel(g, 106, 12, 142, 72, 10, "#2a7a3a", "#fff", 3);
    sgText(g, "WORLD'S BIGGEST", 177, 30, 128, 16, "#fff", null);
    sgText(g, "APPLE", 177, 58, 128, 34, "#ffe0a0", "#1a4a24", "sans-serif", "bold", 0.22);
    sgText(g, "U-PICK · CIDER", 177, 78, 110, 10, "#fff");
  },
  // r41 (Bernie the big bear): its sign shows pine woods, a friendly brown bear's face, campfire lettering.
  (g) => {
    sgSky(g, "#3a6a4a", "#1a3a2a");
    for (let x = -10; x < SW; x += 22) sgPoly(g, [x, 96, x + 11, 48 + ((x * 13) % 24), x + 22, 96], "#24502e");
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 26, 20, 11, "#8a5a2a", SG_INK, 3); sgCircle(g, 52 + s * 26, 20, 5, "#c89060"); }
    sgCircle(g, 52, 50, 34, "#8a5a2a", SG_INK, 3);
    sgOval(g, 52, 62, 16, 12, 0, "#d8a870", SG_INK, 2); sgOval(g, 52, 56, 6, 4, 0, SG_INK);
    g.strokeStyle = SG_INK; g.lineWidth = 2; g.beginPath(); g.moveTo(52, 60); g.lineTo(52, 66); g.arc(48, 66, 4, 0, Math.PI); g.moveTo(56, 66); g.arc(56, 66, 4, 0, Math.PI); g.stroke();
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 13, 42, 4, SG_INK); sgCircle(g, 52 + s * 13 + 1, 41, 1.3, "#fff"); }
    sgText(g, "BERNIE THE", 182, 26, 136, 22, "#f2c94c", "#2a1a0a", "serif", "bold", 0.3);
    sgText(g, "BIG BEAR", 182, 58, 140, 34, "#fff4d6", "#5a2a0a", "serif", "bold", 0.24);
    sgText(g, "HONEY · FUDGE · GIFTS", 182, 84, 126, 10, "#f2c94c");
  },
  // r42 (Giant donut): its sign shows diner turquoise and checks, a pink-frosted donut with sprinkles.
  (g) => {
    sgBg(g, "#4ac8c0");
    for (let x = 0; x < SW; x += 12) { g.fillStyle = (x / 12) % 2 ? "#fff" : "#1a1a1a"; g.fillRect(x, 86, 12, 5); g.fillStyle = (x / 12) % 2 ? "#1a1a1a" : "#fff"; g.fillRect(x, 91, 12, 5); }
    sgCircle(g, 54, 44, 36, "#d89a50", SG_INK, 3);
    g.beginPath(); for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.2) { const r = 30 + Math.sin(a * 7) * 2.5; g.lineTo(54 + Math.cos(a) * r, 44 + Math.sin(a) * r); } g.closePath(); sgShape(g, "#f68ab8", SG_INK, 2);
    sgCircle(g, 54, 44, 11, "#4ac8c0", SG_INK, 3);
    const sp = ["#fff", "#f2e01a", "#3a8ae8", "#4ad04a", "#8a3ae8"];
    for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 16 + (i * 7) % 12; g.save(); g.translate(54 + Math.cos(a) * r, 44 + Math.sin(a) * r); g.rotate(a * 3); g.fillStyle = sp[i % 5]; g.fillRect(-3, -1, 6, 2.5); g.restore(); }
    sgText(g, "GIANT", 180, 24, 130, 26, "#fff", "#c8306a", "sans-serif", "bold", 0.3);
    sgText(g, "DONUT", 180, 58, 140, 42, "#f68ab8", "#fff", "sans-serif", "bold", 0.24, "#c8306a");
  },
  // r43 (Maurice the giant moose): its sign shows north woods at dusk, a moose's head with broad antlers.
  (g) => {
    sgSky(g, "#f2a870", "#6a7ab0");
    for (let x = -10; x < SW; x += 20) sgPoly(g, [x, 96, x + 10, 56 + ((x * 7) % 18), x + 20, 96], "#2a3a4a");
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(52 + s * 12, 34); g.lineTo(52 + s * 44, 30); g.lineTo(52 + s * 48, 8); g.lineTo(52 + s * 40, 16); g.lineTo(52 + s * 36, 4); g.lineTo(52 + s * 30, 16); g.lineTo(52 + s * 24, 6); g.lineTo(52 + s * 18, 22); g.closePath();
      sgShape(g, "#d8c090", SG_INK, 2.5);
    }
    g.beginPath(); g.moveTo(38, 30); g.quadraticCurveTo(52, 22, 66, 30); g.lineTo(64, 66); g.quadraticCurveTo(68, 84, 52, 86); g.quadraticCurveTo(36, 84, 40, 66); g.closePath(); sgShape(g, "#6a4426", SG_INK, 3);
    sgOval(g, 52, 78, 12, 9, 0, "#5a3618", SG_INK, 2); for (const s of [-1, 1]) sgOval(g, 52 + s * 5, 80, 2, 3, 0, SG_INK);
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 8, 44, 2.6, SG_INK); sgOval(g, 52 + s * 17, 38, 7, 4, s * 0.5, "#6a4426", SG_INK, 2); }
    sgText(g, "MAURICE THE", 182, 26, 136, 20, "#fff4d6", "#2a1a10", "serif", "bold", 0.3);
    sgText(g, "GIANT MOOSE", 182, 56, 140, 28, "#fff4d6", "#5a2a10", "serif", "bold", 0.26);
    sgText(g, "SAY BONJOUR", 182, 82, 100, 11, "#fff");
  },
  // r44 (World's tallest ice cream cone): its sign shows pastel stripes, a waffle cone with three scoops and a cherry.
  (g) => {
    sgStripes(g, "#c8f0e0", "#fbe0ea", 12);
    sgPoly(g, [34, 50, 70, 50, 52, 94], "#e0a860", SG_INK, 3);
    g.save(); sgPoly(g, [34, 50, 70, 50, 52, 94], null); g.clip(); g.strokeStyle = "#a8703a"; g.lineWidth = 1.5;
    for (let k = -40; k < 60; k += 7) { g.beginPath(); g.moveTo(30 + k, 46); g.lineTo(70 + k, 96); g.moveTo(74 - k, 46); g.lineTo(34 - k, 96); g.stroke(); } g.restore();
    for (const [y, c] of [[46, "#f8f0d8"], [32, "#f6a8c0"], [18, "#8a5a3a"]] as [number, string][]) {
      g.beginPath(); g.arc(52, y, 18, Math.PI, 0); for (let x = 70; x >= 34; x -= 6) g.lineTo(x, y + (x % 12 ? 6 : 2)); g.closePath(); sgShape(g, c, SG_INK, 2.5);
    }
    sgCircle(g, 52, 2, 6, "#d8202a", SG_INK, 2);
    sgText(g, "WORLD'S TALLEST", 178, 20, 146, 16, "#8a3a6a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "ICE CREAM", 178, 46, 148, 28, "#5a3a1a", "#fff", "sans-serif", "bold", 0.26);
    sgText(g, "CONE", 178, 74, 148, 30, "#f06a9a", "#fff", "sans-serif", "bold", 0.26, "#8a3a6a");
  },
  // r45 (World's largest birdhouse): its sign shows sky blue with clouds, a red-roofed birdhouse and a bluebird.
  (g) => {
    sgBg(g, "#9ad4f6"); for (const [x, y] of [[120, 16], [230, 82], [16, 88]]) { sgCircle(g, x, y, 8, "#fff"); sgCircle(g, x + 9, y + 2, 7, "#fff"); sgCircle(g, x - 9, y + 2, 6, "#fff"); }
    sgLimb(g, [52, 74, 52, 96], 6, "#8a5a2a", SG_INK, 2);
    sgPoly(g, [28, 38, 76, 38, 76, 76, 28, 76], "#f2e0b0", SG_INK, 3);
    sgPoly(g, [20, 42, 52, 12, 84, 42], "#d8302a", SG_INK, 3);
    sgCircle(g, 52, 54, 8, SG_INK); sgLimb(g, [52, 66, 52, 70], 2, "#8a5a2a");
    sgOval(g, 90, 64, 10, 8, 0, "#3a6ae0", SG_INK, 2); sgCircle(g, 96, 58, 6, "#3a6ae0", SG_INK, 2); sgOval(g, 90, 68, 6, 4, 0, "#f2902a");
    sgPoly(g, [101, 57, 106, 59, 101, 61], "#f2b01a"); sgCircle(g, 97, 56, 1.3, SG_INK);
    sgText(g, "WORLD'S LARGEST", 182, 28, 136, 17, "#1a4a8a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "BIRDHOUSE", 182, 58, 140, 30, "#d8302a", "#fff", "sans-serif", "bold", 0.26);
    sgText(g, "TWEET TWEET!", 182, 82, 100, 11, "#1a4a8a");
  },
  // r46 (World's largest pink flamingo): its sign shows Florida teal with palms, a flamingo on one leg, neon-pink lettering.
  (g) => {
    sgSky(g, "#2ab8b0", "#7ad8d0");
    for (const x of [116, 246]) { sgLimb(g, [x, 96, x - 4, 40], 4, "#8a6a3a"); for (let a = -2.6; a < 0; a += 0.5) sgLimb(g, [x - 4, 40, x - 4 + Math.cos(a) * 16, 40 + Math.sin(a) * 8 + 6], 3, "#2a7a3a"); }
    sgLimb(g, [52, 64, 52, 94], 3, "#f06a9a"); sgLimb(g, [56, 64, 64, 74, 54, 78], 3, "#f06a9a");
    sgOval(g, 54, 56, 24, 13, -0.2, "#f68ab8", SG_INK, 3); sgPoly(g, [32, 60, 20, 54, 32, 52], "#e06aa0", SG_INK, 2);
    g.beginPath(); g.moveTo(72, 50); g.bezierCurveTo(92, 40, 64, 26, 74, 14); g.lineWidth = 9; g.strokeStyle = SG_INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = "#f68ab8"; g.stroke();
    sgCircle(g, 78, 12, 7, "#f68ab8", SG_INK, 2.5); sgCircle(g, 79, 10, 1.6, SG_INK);
    sgPoly(g, [84, 10, 92, 16, 86, 22, 82, 16], "#fff", SG_INK, 1.5); sgPoly(g, [88, 18, 92, 16, 86, 22], SG_INK);
    sgText(g, "WORLD'S LARGEST", 184, 22, 136, 16, "#fff", "#0a6a6a", "sans-serif", "bold", 0.3);
    sgText(g, "PINK", 184, 46, 140, 26, "#ff5aa8", "#fff", "serif", "italic bold", 0.28);
    sgText(g, "FLAMINGO", 184, 72, 140, 28, "#ff5aa8", "#fff", "serif", "italic bold", 0.28, "#0a6a6a");
  },
  // r47 (The old shoe house): its sign shows a nursery-rhyme board, a laced boot with windows and a chimney.
  (g) => {
    sgBg(g, "#f6e6b8"); sgFrame(g, "#7a4a1a", 3, 4, 10);
    sgPoly(g, [0, 86, 256, 86, 256, 96, 0, 96], "#7ab84a");
    g.beginPath(); g.moveTo(20, 86); g.lineTo(20, 22); g.lineTo(56, 22); g.lineTo(58, 56); g.quadraticCurveTo(100, 56, 104, 86); g.closePath(); sgShape(g, "#8a3a2a", SG_INK, 3);
    sgPoly(g, [18, 16, 58, 16, 58, 24, 18, 24], "#6a2a1a", SG_INK, 2);
    sgLimb(g, [30, 16, 30, 6], 6, "#a8a0a0", SG_INK, 1.5); g.fillStyle = "rgba(255,255,255,0.7)"; sgCircle(g, 34, 2, 3, "rgba(255,255,255,0.8)");
    for (const [x, y] of [[30, 36], [44, 36], [80, 66]]) sgPanel(g, x - 5, y - 5, 10, 10, 2, "#f6e070", SG_INK, 2);
    sgPanel(g, 30, 64, 14, 22, 6, "#5a2a12", SG_INK, 2);
    g.strokeStyle = "#f6e6b8"; g.lineWidth = 2; for (let y = 28; y < 56; y += 8) { g.beginPath(); g.moveTo(52, y); g.lineTo(60, y + 4); g.stroke(); }
    sgText(g, "THE OLD", 180, 26, 130, 20, "#7a4a1a", null, "serif", "italic bold");
    sgText(g, "SHOE HOUSE", 180, 54, 140, 28, "#8a3a2a", null, "serif", "bold");
    sgText(g, "SO MANY CHILDREN", 180, 78, 120, 11, "#7a4a1a", null, "serif", "italic bold");
  },
  // r48 (The giant dragonfly): its sign shows a teal pond with reeds, a jewelled dragonfly, airy lettering.
  (g) => {
    sgSky(g, "#bdf0e0", "#5ac0b0");
    for (const x of [6, 18, 100, 112, 240]) { sgLimb(g, [x, 96, x + 2, 56], 3, "#3a8a4a"); sgOval(g, x + 2, 58, 3, 8, 0, "#7a4a2a"); }
    for (const [a, l] of [[-0.35, 1], [0.35, 1], [-0.75, 0.85], [0.75, 0.85]] as [number, number][]) {
      for (const s of [-1, 1]) sgOval(g, 54 + s * Math.cos(a) * 22 * l, 40 + Math.sin(a) * 14, 22 * l, 7, s * a, "rgba(230,250,255,0.75)", "#3a6a8a", 1.5);
    }
    sgLimb(g, [54, 40, 54, 88], 6, "#2a8ab8", SG_INK, 2);
    for (let y = 50; y < 88; y += 6) g.fillRect(52, y, 4, 1.5);
    sgOval(g, 54, 38, 6, 8, 0, "#3ab0e0", SG_INK, 2); sgCircle(g, 54, 26, 7, "#3ab0e0", SG_INK, 2);
    for (const s of [-1, 1]) sgCircle(g, 54 + s * 4, 24, 3.4, "#1a5a7a");
    sgText(g, "THE GIANT", 182, 28, 130, 20, "#1a6a6a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "DRAGONFLY", 182, 58, 140, 30, "#fff", "#1a6a8a", "sans-serif", "bold", 0.26);
  },
  // r49 (World's tallest sandcastle): its sign shows a beach with the sea behind, turrets and a flag, sandy lettering.
  (g) => {
    sgBg(g, "#8ad8f8"); sgWaves(g, 52, "#3ab0d8", 2, 20); sgPoly(g, [0, 74, 256, 70, 256, 96, 0, 96], "#f2d48a");
    for (const [x, w, h] of [[18, 18, 44], [86, 18, 44], [40, 28, 64]] as [number, number, number][]) {
      sgPoly(g, [x, 88, x, 88 - h, x + w, 88 - h, x + w, 88], "#e8c070", SG_INK, 2.5);
      for (let k = 0; k < w; k += 7) sgPoly(g, [x + k, 88 - h, x + k, 82 - h, x + k + 4, 82 - h, x + k + 4, 88 - h], "#e8c070", SG_INK, 1.5);
    }
    sgPoly(g, [32, 88, 32, 58, 92, 58, 92, 88], "#e8c070", SG_INK, 2.5);
    sgPanel(g, 54, 70, 16, 18, 7, "#8a5a2a", SG_INK, 2);
    sgLimb(g, [54, 24, 54, 4], 1.5, SG_INK); sgPoly(g, [55, 4, 68, 8, 55, 12], "#e8342a");
    sgText(g, "WORLD'S TALLEST", 180, 24, 140, 17, "#fff", "#1a6a9a", "sans-serif", "bold", 0.3);
    sgText(g, "SANDCASTLE", 180, 54, 144, 30, "#f2c060", "#6a3a10", "sans-serif", "bold", 0.26);
    sgText(g, "BUCKETS & SPADES", 180, 84, 110, 11, "#6a3a10");
  },
  // r50 (The big pink pig): its sign shows a farmyard yellow with straw, a round pink pig's face.
  (g) => {
    sgBg(g, "#f6d86a"); g.strokeStyle = "#e0b840"; g.lineWidth = 2;
    for (let i = 0; i < 30; i++) { const x = (i * 53) % SW, y = 70 + (i * 17) % 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y - 4); g.stroke(); }
    for (const s of [-1, 1]) sgPoly(g, [52 + s * 18, 30, 52 + s * 34, 8, 52 + s * 36, 34], "#f6a0b0", SG_INK, 3);
    sgCircle(g, 52, 52, 34, "#f8b0c0", SG_INK, 3);
    sgOval(g, 52, 62, 15, 11, 0, "#f6909f", SG_INK, 2.5); for (const s of [-1, 1]) sgOval(g, 52 + s * 5, 62, 2.5, 4, 0, "#8a3a4a");
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 14, 44, 3.4, SG_INK); sgOval(g, 52 + s * 22, 58, 5, 3, 0, "#f68a9f"); }
    sgText(g, "THE BIG", 180, 26, 130, 22, "#c8306a", null);
    sgText(g, "PINK PIG", 180, 58, 144, 36, "#f68ab0", "#fff", "sans-serif", "bold", 0.24, "#c8306a");
    sgText(g, "OINK! STOP HERE", 180, 84, 110, 11, "#8a3a1a");
  },
  // r51 (World's largest jack-in-the-box): its sign shows circus stripes, a clown on a spring from a lettered box.
  (g) => {
    sgRays(g, 52, 96, 20, "#e8342a", "#f6d23a");
    sgPoly(g, [22, 62, 82, 62, 82, 96, 22, 96], "#3a6ae0", SG_INK, 3); sgText(g, "J", 52, 80, 30, 20, "#f6d23a", SG_INK);
    sgPoly(g, [22, 62, 82, 62, 92, 50, 32, 50], "#2a5ac8", SG_INK, 3);
    g.strokeStyle = SG_INK; g.lineWidth = 3; g.beginPath(); for (let y = 56; y > 30; y -= 1) g.lineTo(52 + Math.sin(y * 0.9) * 8, y); g.stroke();
    sgCircle(g, 52, 22, 13, "#fff", SG_INK, 3); sgCircle(g, 52, 25, 3.5, "#e8342a");
    for (const s of [-1, 1]) sgCircle(g, 52 + s * 5, 19, 1.8, SG_INK);
    sgPoly(g, [40, 14, 64, 14, 52, -4], "#3ae86a", SG_INK, 2);
    sgPanel(g, 106, 12, 142, 72, 10, "#fff", SG_INK, 3);
    sgText(g, "WORLD'S LARGEST", 177, 28, 128, 15, "#e8342a", null);
    sgText(g, "JACK-IN-", 177, 50, 128, 22, "#3a6ae0", null);
    sgText(g, "THE-BOX", 177, 72, 128, 22, "#3a6ae0", null);
  },
  // r52 (Giant message in a bottle): its sign shows a deep sea, a green bottle with a rolled letter, washed-up serif.
  (g) => {
    sgSky(g, "#3a9ac8", "#1a4a7a"); sgWaves(g, 70, "#2a7ab0", 3, 26); sgWaves(g, 80, "#1a5a90", 3, 32);
    g.save(); g.translate(52, 52); g.rotate(-0.35);
    sgPanel(g, -40, -18, 62, 36, 14, "rgba(90,180,110,0.85)", SG_INK, 3);
    sgPoly(g, [22, -8, 40, -6, 40, 6, 22, 8], "rgba(90,180,110,0.85)", SG_INK, 3);
    sgPanel(g, 40, -7, 9, 14, 2, "#a8783a", SG_INK, 2);
    sgPanel(g, -30, -9, 44, 18, 3, "#f6ecd0", "#8a6a3a", 1.5);
    g.strokeStyle = "#8a6a3a"; g.lineWidth = 1; for (let y = -5; y <= 5; y += 4) { g.beginPath(); g.moveTo(-26, y); g.lineTo(10, y); g.stroke(); }
    g.restore();
    sgText(g, "GIANT MESSAGE", 182, 30, 140, 22, "#fff4d6", "#0e2a4a", "serif", "bold", 0.28);
    sgText(g, "IN A BOTTLE", 182, 60, 140, 28, "#fff4d6", "#0e2a4a", "serif", "bold", 0.26);
    sgText(g, "READ IT HERE", 182, 84, 100, 11, "#bfe6ff");
  },
  // r53 (The great pocket watch): its sign shows deep red velvet, a brass watch on its chain, gilt serif.
  (g) => {
    sgBg(g, "#6a1420"); sgFrame(g, "#d8b050", 2, 5, 3);
    g.strokeStyle = "#d8b050"; g.lineWidth = 3; g.setLineDash([4, 2]); g.beginPath(); g.moveTo(52, 10); g.bezierCurveTo(90, -4, 110, 40, 100, 90); g.stroke(); g.setLineDash([]);
    sgCircle(g, 52, 12, 6, null, "#d8b050", 3);
    sgCircle(g, 52, 54, 34, "#d8a838", SG_INK, 3); sgCircle(g, 52, 54, 28, "#fff8e8", SG_INK, 2);
    g.fillStyle = SG_INK; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.fillRect(52 + Math.cos(a) * 23 - 1.5, 54 + Math.sin(a) * 23 - 1.5, 3, 3); }
    sgLimb(g, [52, 54, 52, 36], 3, SG_INK); sgLimb(g, [52, 54, 66, 60], 2.5, SG_INK); sgCircle(g, 52, 54, 3, "#d8a838");
    sgText(g, "THE GREAT", 180, 28, 130, 19, "#d8b050", null, "serif", "italic bold");
    sgText(g, "POCKET WATCH", 180, 58, 140, 26, "#f2dc9a", "#2a0808", "serif", "bold", 0.2);
    sgText(g, "RIGHT ON TIME", 180, 82, 100, 11, "#d8b050", null, "serif");
  },
  // r54 (Giant clam): its sign shows a seabed of blue with bubbles, an open clam holding a pearl.
  (g) => {
    sgSky(g, "#3ac0d8", "#1a6a9a"); for (const [x, y, r] of [[96, 20, 5], [104, 8, 3], [16, 16, 4], [240, 84, 5], [126, 80, 3]]) sgCircle(g, x, y, r, null, "#e0f8ff", 1.5);
    sgPoly(g, [0, 86, 256, 84, 256, 96, 0, 96], "#e8d090");
    g.beginPath(); g.moveTo(14, 64); g.quadraticCurveTo(52, 104, 90, 64); g.closePath(); sgShape(g, "#e8c8e0", SG_INK, 3);
    g.save(); g.translate(52, 62); g.rotate(-0.15); g.beginPath(); g.moveTo(-38, 0); g.quadraticCurveTo(0, -58, 38, 0); g.closePath(); sgShape(g, "#d8a8d0", SG_INK, 3);
    g.strokeStyle = "#a878a0"; g.lineWidth = 2; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(0, -2); g.lineTo(k * 10, -24 + Math.abs(k) * 4); g.stroke(); } g.restore();
    sgOval(g, 52, 68, 30, 6, 0, "#f6c0d0"); sgCircle(g, 52, 64, 8, "#fff", "#c8c0d8", 2); sgCircle(g, 49, 61, 2.5, "#fff");
    sgText(g, "GIANT", 180, 28, 120, 26, "#fff", "#5a2a6a", "sans-serif", "bold", 0.3);
    sgText(g, "CLAM", 180, 62, 130, 44, "#f6c0e0", "#5a2a6a", "sans-serif", "bold", 0.24);
  },
  // r55 (World's largest horseshoe): its sign shows weathered barn boards, a horseshoe nailed up for luck.
  (g) => {
    sgBg(g, "#9a8a70"); g.strokeStyle = "#7a6a50"; g.lineWidth = 2;
    for (let x = 0; x < SW; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, SH); g.stroke(); }
    g.beginPath(); g.arc(52, 40, 30, Math.PI * 0.85, Math.PI * 2.15, false); g.lineWidth = 20; g.strokeStyle = SG_INK; g.stroke(); g.lineWidth = 14; g.strokeStyle = "#8a9098"; g.stroke();
    for (const s of [-1, 1]) sgPoly(g, [52 + s * 22, 56, 52 + s * 36, 52, 52 + s * 38, 84, 52 + s * 24, 84], "#8a9098", SG_INK, 3);
    for (const [x, y] of [[26, 40], [34, 22], [52, 14], [70, 22], [78, 40], [28, 66], [76, 66]]) sgCircle(g, x, y, 2.4, "#3a3a3a");
    sgPanel(g, 106, 10, 142, 76, 8, "#2a2a2a", "#c8c0b0", 3);
    sgText(g, "WORLD'S LARGEST", 177, 28, 128, 15, "#c8c0b0", null);
    sgText(g, "HORSESHOE", 177, 52, 130, 26, "#fff", null, "serif");
    sgText(g, "GOOD LUCK INSIDE", 177, 74, 120, 11, "#f2c94c");
  },
  // r56 (Sammy the giant squirrel): its sign shows a park in autumn, a squirrel with a bushy tail and an acorn.
  (g) => {
    sgSky(g, "#f6c880", "#e89040"); sgPoly(g, [0, 82, 256, 80, 256, 96, 0, 96], "#7a9a3a");
    g.beginPath(); g.moveTo(40, 80); g.bezierCurveTo(-6, 76, -2, 10, 30, 14); g.bezierCurveTo(50, 16, 44, 40, 30, 40); g.bezierCurveTo(24, 56, 44, 70, 50, 72); g.closePath(); sgShape(g, "#b8642a", SG_INK, 3);
    sgOval(g, 58, 62, 18, 22, 0.2, "#c87a3a", SG_INK, 3); sgOval(g, 62, 66, 9, 14, 0.2, "#f2d0a0");
    sgCircle(g, 70, 36, 13, "#c87a3a", SG_INK, 3); sgPoly(g, [62, 26, 64, 14, 70, 24], "#c87a3a", SG_INK, 2);
    sgCircle(g, 74, 33, 2.4, SG_INK); sgCircle(g, 82, 39, 2, SG_INK);
    sgOval(g, 76, 58, 6, 7, 0, "#a8703a", SG_INK, 2); g.beginPath(); g.ellipse(76, 53, 7, 4, 0, Math.PI, 0); sgShape(g, "#6a4422", SG_INK, 1.5);
    sgText(g, "SAMMY THE", 182, 28, 130, 22, "#5a2a0a", "#fff4d6", "sans-serif", "bold", 0.3);
    sgText(g, "GIANT SQUIRREL", 182, 58, 140, 26, "#fff4d6", "#5a2a0a", "sans-serif", "bold", 0.28);
    sgText(g, "FEED HIM A NUT", 182, 84, 110, 11, "#3a1a0a");
  },
  // r57 (World's largest milk bottle): its sign shows dairy blue and white with cow spots, a capped glass bottle.
  (g) => {
    sgBg(g, "#2a5aa8");
    g.save(); sgRoundPath(g, 0, 0, 104, SH, 0); g.clip(); sgBg(g, "#fff"); for (const [x, y, r] of [[10, 10, 12], [88, 20, 10], [20, 84, 14], [96, 88, 8]]) sgCircle(g, x, y, r, "#1a1a1a"); g.restore();
    g.beginPath(); g.moveTo(40, 8); g.lineTo(64, 8); g.lineTo(64, 24); g.quadraticCurveTo(80, 34, 80, 50); g.lineTo(80, 88); g.lineTo(24, 88); g.lineTo(24, 50); g.quadraticCurveTo(24, 34, 40, 24); g.closePath();
    sgShape(g, "#fbfbf6", SG_INK, 3);
    sgPanel(g, 38, 2, 28, 10, 3, "#e8342a", SG_INK, 2);
    sgPanel(g, 30, 52, 44, 24, 4, "#2a5aa8"); sgText(g, "MILK", 52, 65, 38, 14, "#fff");
    sgOval(g, 34, 40, 3, 12, 0.2, "rgba(200,220,255,0.6)");
    sgText(g, "WORLD'S LARGEST", 180, 26, 140, 17, "#fff", null);
    sgText(g, "MILK BOTTLE", 180, 56, 144, 28, "#fff", "#0e2a5a", "sans-serif", "bold", 0.26);
    sgText(g, "ICE CREAM SOLD HERE", 180, 82, 130, 11, "#bfd8ff");
  },
  // r58 (World's largest mosquito): its sign shows a swamp green with dragonfly-blue lettering, a comic mosquito.
  (g) => {
    sgSky(g, "#a8d070", "#5a8a3a");
    for (const [x, h] of [[100, 30], [112, 40], [244, 34]]) { sgLimb(g, [x, 96, x, 96 - h], 3, "#3a6a2a"); sgOval(g, x, 96 - h, 3, 8, 0, "#6a4a2a"); }
    for (const s of [-1, 1]) sgOval(g, 52 + s * 16, 28, 18, 8, s * -0.5, "rgba(240,250,255,0.75)", "#3a5a6a", 1.5);
    for (const [x0, y0, x1, y1] of [[44, 50, 20, 84], [52, 52, 46, 90], [60, 50, 80, 88], [44, 46, 18, 60], [60, 46, 86, 62]]) sgLimb(g, [x0, y0, (x0 + x1) / 2, y0 + 4, x1, y1], 2, SG_INK);
    sgOval(g, 40, 54, 16, 7, 0.6, "#6a5a4a", SG_INK, 2.5);
    for (let k = -1; k <= 1; k++) g.fillRect(40 + k * 6, 52 + k * 4, 2, 4);
    sgOval(g, 56, 40, 9, 7, 0, "#7a6a5a", SG_INK, 2.5); sgCircle(g, 68, 34, 7, "#7a6a5a", SG_INK, 2.5);
    sgCircle(g, 70, 32, 3.5, "#e8342a"); sgCircle(g, 71, 31, 1.2, "#fff");
    sgLimb(g, [74, 36, 96, 46], 1.5, SG_INK);
    sgText(g, "WORLD'S LARGEST", 182, 26, 136, 17, "#fff", "#2a4a1a", "sans-serif", "bold", 0.3);
    sgText(g, "MOSQUITO", 182, 56, 140, 32, "#e8342a", "#fff", "sans-serif", "bold", 0.26);
    sgText(g, "BRING BUG SPRAY", 182, 84, 110, 11, "#1a3a0a");
  },
  // r59 (The great whale tail): its sign shows open ocean at sunset, a fluke rising with its spray.
  (g) => {
    sgSky(g, "#f6a87a", "#5a8ac8"); sgCircle(g, 200, 70, 22, "#f8d090");
    sgPoly(g, [0, 66, 256, 66, 256, 96, 0, 96], "#2a5a9a"); sgWaves(g, 66, "#2a5a9a", 2, 18);
    g.beginPath(); g.moveTo(46, 72); g.quadraticCurveTo(50, 46, 52, 36); g.quadraticCurveTo(30, 34, 10, 14); g.quadraticCurveTo(36, 18, 52, 26); g.quadraticCurveTo(68, 18, 94, 14); g.quadraticCurveTo(74, 34, 56, 36); g.quadraticCurveTo(58, 46, 62, 72); g.closePath();
    sgShape(g, "#3a4a6a", SG_INK, 3);
    for (const [x, y] of [[8, 12], [14, 6], [92, 10], [98, 4], [4, 22]]) sgCircle(g, x, y, 2.5, "#e8f6ff");
    g.strokeStyle = "#fff"; g.lineWidth = 2; for (const x of [34, 74]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + (x < 52 ? -6 : 6), 62); g.stroke(); }
    sgText(g, "THE GREAT", 180, 22, 130, 20, "#fff4d6", "#2a2a4a", "serif", "bold", 0.3);
    sgText(g, "WHALE TAIL", 180, 50, 140, 30, "#fff", "#1a2a4a", "serif", "bold", 0.26);
    sgText(g, "WHALE WATCHING DAILY", 180, 80, 130, 11, "#fff");
  },
  // r60 (The great brass telescope): its sign shows a starry navy night, a brass telescope on its tripod, a crescent moon.
  (g) => {
    sgBg(g, "#141a3a"); for (let i = 0; i < 40; i++) { g.fillStyle = i % 4 ? "#fff" : "#ffe08a"; g.fillRect((i * 89) % SW, (i * 37) % SH, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    sgCircle(g, 16, 16, 11, "#f6e8b0"); sgCircle(g, 22, 12, 10, "#141a3a");
    for (const [x1] of [[24], [52], [80]]) sgLimb(g, [52, 58, x1, 92], 3, "#8a5a2a", SG_INK, 1.5);
    g.save(); g.translate(52, 50); g.rotate(-0.5);
    sgPanel(g, -40, -8, 30, 16, 3, "#c8902a", SG_INK, 2.5); sgPanel(g, -12, -10, 32, 20, 3, "#d8a838", SG_INK, 2.5); sgPanel(g, 18, -12, 30, 24, 3, "#e8b848", SG_INK, 2.5);
    for (const x of [-12, 18]) g.fillRect(x, -12, 3, 24);
    g.restore();
    sgText(g, "THE GREAT", 170, 22, 130, 18, "#ffe08a", null, "serif", "italic bold");
    sgText(g, "BRASS", 170, 46, 130, 26, "#f2c870", "#3a2a08", "serif", "bold", 0.22);
    sgText(g, "TELESCOPE", 170, 72, 136, 26, "#f2c870", "#3a2a08", "serif", "bold", 0.22);
  },
  // r61 (World's largest spinning top): its sign shows toy-shop stripes, a striped top whirling with motion lines.
  (g) => {
    sgStripes(g, "#fff2c0", "#ffe08a", 10);
    g.strokeStyle = "#e8342a"; g.lineWidth = 2.5; g.lineCap = "round";
    for (const [y, w] of [[26, 26], [46, 38], [62, 30]]) { g.beginPath(); g.arc(52, y, w + 10, 0.2, 0.9); g.stroke(); g.beginPath(); g.arc(52, y, w + 10, Math.PI + 0.2, Math.PI + 0.9); g.stroke(); }
    g.beginPath(); g.moveTo(52, 92); g.lineTo(14, 44); g.quadraticCurveTo(52, 14, 90, 44); g.closePath(); sgShape(g, "#3a6ae0", SG_INK, 3);
    g.save(); g.beginPath(); g.moveTo(52, 92); g.lineTo(14, 44); g.quadraticCurveTo(52, 14, 90, 44); g.closePath(); g.clip();
    for (const [y, c] of [[40, "#f6d23a"], [56, "#e8342a"], [72, "#fff"]] as [number, string][]) { g.fillStyle = c; g.fillRect(0, y, 104, 8); } g.restore();
    sgLimb(g, [52, 30, 52, 10], 6, "#8a5a2a", SG_INK, 2);
    sgText(g, "WORLD'S LARGEST", 180, 24, 140, 17, "#3a6ae0", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "SPINNING", 180, 50, 140, 26, "#e8342a", "#fff", "sans-serif", "bold", 0.28);
    sgText(g, "TOP", 180, 76, 140, 28, "#e8342a", "#fff", "sans-serif", "bold", 0.28, "#8a1a14");
  },
  // r62 (World's largest pitchfork): its sign shows a red barn wall with white trim, a pitchfork in a bale of hay.
  (g) => {
    sgBg(g, "#b8302a"); g.strokeStyle = "#8a1e18"; g.lineWidth = 2; for (let x = 0; x < SW; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, SH); g.stroke(); }
    sgPoly(g, [14, 60, 94, 60, 94, 92, 14, 92], "#e8c860", SG_INK, 3);
    g.strokeStyle = "#c8a040"; g.lineWidth = 1.5; for (let i = 0; i < 18; i++) { const x = 18 + (i * 29) % 72, y = 64 + (i * 11) % 24; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 3); g.stroke(); }
    sgLimb(g, [54, 70, 54, 22], 5, "#c89050", SG_INK, 2);
    g.lineWidth = 3; g.strokeStyle = "#9aa0a8"; g.lineCap = "round"; g.beginPath(); g.moveTo(40, 22); g.lineTo(68, 22);
    for (const x of [40, 49, 59, 68]) { g.moveTo(x, 22); g.lineTo(x, 4); } g.stroke();
    sgPanel(g, 106, 12, 142, 72, 4, "#fff"); sgPanel(g, 110, 16, 134, 64, 2, null, "#b8302a", 2);
    sgText(g, "WORLD'S LARGEST", 177, 32, 124, 15, "#b8302a", null);
    sgText(g, "PITCHFORK", 177, 58, 126, 26, SG_INK, null, "serif");
  },
  // r63 (World's largest egg): its sign shows a sunny yellow, a speckled egg in a straw nest, a chick peeking in.
  (g) => {
    sgRays(g, 52, 50, 16, "#f6d23a", "#f9e070");
    g.beginPath(); g.moveTo(52, 10); g.bezierCurveTo(80, 10, 86, 64, 52, 72); g.bezierCurveTo(18, 64, 24, 10, 52, 10); g.closePath(); sgShape(g, "#fbf4e4", SG_INK, 3);
    for (const [x, y] of [[44, 30], [60, 40], [48, 54], [62, 24]]) sgCircle(g, x, y, 2, "#c8a880");
    g.beginPath(); g.moveTo(12, 66); g.quadraticCurveTo(52, 100, 92, 66); g.quadraticCurveTo(52, 80, 12, 66); g.closePath(); sgShape(g, "#b8863a", SG_INK, 3);
    g.strokeStyle = "#8a5a1a"; g.lineWidth = 1.5; for (let x = 18; x < 88; x += 7) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 8, 78); g.stroke(); }
    sgCircle(g, 94, 76, 9, "#f6e040", SG_INK, 2); sgPoly(g, [101, 75, 107, 77, 101, 79], "#f2902a"); sgCircle(g, 96, 73, 1.4, SG_INK);
    sgText(g, "WORLD'S LARGEST", 180, 28, 140, 17, "#8a4a0a", null);
    sgText(g, "EGG", 180, 62, 140, 46, "#fff", "#8a4a0a", "sans-serif", "bold", 0.2);
  },
  // r64 (World's largest gumball machine): its sign shows candy pink, a red-based machine with a glass globe of gumballs.
  (g) => {
    sgBg(g, "#f8c0d8"); sgDots(g, "#fbd8e6", 16, 4);
    sgPoly(g, [32, 64, 72, 64, 78, 94, 26, 94], "#e0242a", SG_INK, 3);
    sgPanel(g, 46, 72, 12, 10, 2, "#c8c8d0", SG_INK, 1.5);
    sgCircle(g, 52, 38, 30, "rgba(230,248,255,0.8)", SG_INK, 3);
    g.save(); g.beginPath(); g.arc(52, 38, 28, 0, Math.PI * 2); g.clip();
    const cs = ["#e8342a", "#3a8ae8", "#f6d23a", "#4ad04a", "#fff", "#f06aa8", "#f2902a"];
    for (let i = 0; i < 30; i++) sgCircle(g, 30 + (i % 6) * 9 + (Math.floor(i / 6) % 2) * 4, 62 - Math.floor(i / 6) * 8, 4.5, cs[i % 7], SG_INK, 1);
    g.restore();
    sgOval(g, 40, 24, 4, 8, 0.6, "rgba(255,255,255,0.8)"); sgPanel(g, 44, 4, 16, 6, 2, "#e0242a", SG_INK, 2);
    sgText(g, "WORLD'S LARGEST", 180, 22, 140, 16, "#c8306a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "GUMBALL", 180, 46, 140, 28, "#e0242a", "#fff", "sans-serif", "bold", 0.28);
    sgText(g, "MACHINE", 180, 74, 140, 28, "#3a6ae0", "#fff", "sans-serif", "bold", 0.28);
  },
  // r65 (World's tallest sunflower): its sign shows a summer sky over a field, a tall sunflower with leaves.
  (g) => {
    sgSky(g, "#5ab0f0", "#bfe6ff"); sgPoly(g, [0, 82, 256, 78, 256, 96, 0, 96], "#5a9a3a");
    sgLimb(g, [52, 96, 52, 40], 5, "#4a8a2a", SG_INK, 2);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(52, 72 - s * 6); g.quadraticCurveTo(52 + s * 24, 56 - s * 4, 52 + s * 30, 70 - s * 4); g.quadraticCurveTo(52 + s * 18, 76, 52, 72 - s * 6); sgShape(g, "#5aa83a", SG_INK, 2); }
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; g.save(); g.translate(52, 30); g.rotate(a); sgOval(g, 0, -18, 6, 12, 0, "#f6c81a", SG_INK, 1.5); g.restore(); }
    sgCircle(g, 52, 30, 12, "#6a3a1a", SG_INK, 2.5);
    g.fillStyle = "#3a1a0a"; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 2 + (i % 4) * 2.2; g.fillRect(52 + Math.cos(a) * r - 1, 30 + Math.sin(a) * r - 1, 2, 2); }
    sgText(g, "WORLD'S TALLEST", 182, 26, 136, 17, "#fff", "#1a4a8a", "sans-serif", "bold", 0.3);
    sgText(g, "SUNFLOWER", 182, 56, 140, 30, "#f6c81a", "#5a2a0a", "sans-serif", "bold", 0.26);
    sgText(g, "SEEDS · HONEY", 182, 84, 100, 11, "#1a3a0a");
  },
  // r66 (The giant golden crown): its sign shows royal purple and ermine, a jewelled gold crown, gilt serif.
  (g) => {
    sgRays(g, 52, 50, 18, "#4a1a6a", "#5a2a7a");
    sgPoly(g, [14, 70, 14, 24, 32, 44, 52, 14, 72, 44, 90, 24, 90, 70], "#f2c030", SG_INK, 3);
    for (const [x, y] of [[14, 22], [52, 12], [90, 22]]) sgCircle(g, x, y, 5, "#fff4c0", SG_INK, 2);
    sgPanel(g, 10, 68, 84, 16, 3, "#fff", SG_INK, 2.5); for (let x = 16; x < 92; x += 10) g.fillRect(x, 73, 3, 6);
    for (const [x, c] of [[30, "#e8202a"], [52, "#2a8ae8"], [74, "#2ac85a"]] as [number, string][]) sgOval(g, x, 56, 5, 7, 0, c, SG_INK, 1.5);
    sgText(g, "THE GIANT", 180, 28, 130, 20, "#f2c030", null, "serif", "italic bold");
    sgText(g, "GOLDEN CROWN", 180, 60, 144, 26, "#fff4c0", "#3a0a4a", "serif", "bold", 0.24);
    sgText(g, "FIT FOR A KING", 180, 84, 110, 11, "#d8b0f0", null, "serif", "italic bold");
  },
  // r67 (Giant blue heron): its sign shows a marsh at dawn with reeds, a heron standing tall.
  (g) => {
    sgSky(g, "#f8d8b0", "#a8c8d8"); sgPoly(g, [0, 80, 256, 78, 256, 96, 0, 96], "#6a9ab8");
    for (const x of [8, 16, 92, 100, 238, 248]) { sgLimb(g, [x, 96, x + 3, 58], 2.5, "#5a7a3a"); sgOval(g, x + 3, 60, 2.5, 7, 0, "#7a5a3a"); }
    for (const x of [44, 56]) sgLimb(g, [x, 66, x, 90], 2.5, "#8a7a5a");
    sgOval(g, 50, 56, 18, 12, -0.4, "#6a88b0", SG_INK, 3); sgPoly(g, [34, 62, 20, 72, 36, 66], "#4a6890", SG_INK, 2);
    g.beginPath(); g.moveTo(60, 48); g.bezierCurveTo(78, 36, 56, 26, 66, 14); g.lineWidth = 8; g.strokeStyle = SG_INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = "#8aa8c8"; g.stroke();
    sgCircle(g, 68, 12, 6, "#e8eef4", SG_INK, 2); sgPoly(g, [73, 10, 96, 14, 73, 15], "#f2b01a", SG_INK, 1.5); sgCircle(g, 69, 11, 1.4, SG_INK);
    sgLimb(g, [64, 8, 54, 4], 2, SG_INK);
    sgText(g, "GIANT", 180, 26, 120, 22, "#1a3a6a", "#fff", "serif", "bold", 0.3);
    sgText(g, "BLUE HERON", 180, 56, 140, 30, "#2a5a9a", "#fff", "serif", "bold", 0.26);
    sgText(g, "BIRDWATCH TRAIL", 180, 84, 110, 11, "#1a3a6a");
  },
  // r68 (Rocket Park): its sign shows space-age teal with starbursts, a finned rocket blasting off, boomerang lettering.
  (g) => {
    sgBg(g, "#1a8a8a");
    for (const [x, y, r] of [[230, 18, 10], [118, 82, 8], [244, 80, 6], [140, 12, 6]]) sgStar(g, x, y, r, r * 0.25, 8, "#f6e8a0");
    g.beginPath(); g.moveTo(56, 4); g.quadraticCurveTo(76, 24, 70, 66); g.lineTo(42, 66); g.quadraticCurveTo(36, 24, 56, 4); g.closePath(); sgShape(g, "#f6f2ea", SG_INK, 3);
    g.save(); g.beginPath(); g.moveTo(56, 4); g.quadraticCurveTo(76, 24, 70, 66); g.lineTo(42, 66); g.quadraticCurveTo(36, 24, 56, 4); g.clip(); g.fillStyle = "#e8342a"; g.fillRect(30, 0, 60, 18); g.restore();
    sgCircle(g, 56, 34, 7, "#7ad0f0", SG_INK, 2.5);
    for (const s of [-1, 1]) sgPoly(g, [56 + s * 13, 46, 56 + s * 26, 74, 56 + s * 12, 66], "#e8342a", SG_INK, 2.5);
    sgPoly(g, [46, 66, 66, 66, 62, 74, 50, 74], "#888", SG_INK, 2);
    sgPoly(g, [48, 74, 64, 74, 56, 96], "#f6a01a"); sgPoly(g, [52, 74, 60, 74, 56, 88], "#fff27a");
    sgPanel(g, 98, 20, 150, 56, 28, "#f2802a", "#fff", 3);
    sgText(g, "ROCKET PARK", 173, 48, 132, 30, "#fff", "#7a2a0a", "sans-serif", "italic bold", 0.24);
    sgText(g, "BLAST OFF HERE", 173, 88, 120, 11, "#fff");
  },
  // r69 (Robo the giant toy robot): its sign shows a tin-toy box in red and silver, a boxy robot with an antenna.
  (g) => {
    sgBg(g, "#d8302a"); for (let x = 0; x < SW; x += 32) sgStar(g, x + 16, 90, 5, 2, 5, "#f6d23a");
    for (const s of [-1, 1]) { sgLimb(g, [52 + s * 22, 50, 52 + s * 34, 66], 7, "#b8c0c8", SG_INK, 2); sgCircle(g, 52 + s * 35, 70, 5, "#f6d23a", SG_INK, 2); }
    for (const s of [-1, 1]) sgPanel(g, 52 + s * 10 - 6, 74, 12, 18, 2, "#9aa2aa", SG_INK, 2);
    sgPanel(g, 32, 42, 40, 34, 4, "#c8d0d8", SG_INK, 3);
    for (const [x, c] of [[40, "#e8342a"], [50, "#f6d23a"], [60, "#3ae86a"]] as [number, string][]) sgCircle(g, x + 2, 52, 3, c, SG_INK, 1);
    sgPanel(g, 38, 60, 28, 10, 2, "#5a6470", SG_INK, 1.5);
    sgPanel(g, 36, 12, 32, 28, 4, "#d8e0e8", SG_INK, 3);
    for (const s of [-1, 1]) sgCircle(g, 52 + s * 8, 24, 5, "#7ad0f0", SG_INK, 2);
    sgPanel(g, 44, 32, 16, 4, 1, SG_INK); sgLimb(g, [52, 12, 52, 2], 2, SG_INK); sgCircle(g, 52, 2, 3, "#e8342a");
    sgText(g, "ROBO THE GIANT", 180, 26, 140, 20, "#f6d23a", "#4a0a08", "sans-serif", "bold", 0.3);
    sgText(g, "TOY ROBOT", 180, 56, 140, 32, "#fff", "#4a0a08", "sans-serif", "bold", 0.26);
    sgText(g, "BEEP BOOP · STOP HERE", 180, 80, 130, 10, "#fff");
  },
  // r70 (Oliver the giant owl): its sign shows a night-blue wood under a full moon, a big-eyed owl on a branch.
  (g) => {
    sgSky(g, "#1a2a5a", "#2a4a7a"); sgCircle(g, 84, 22, 18, "#f6eec0");
    sgLimb(g, [0, 80, 104, 76], 6, "#5a3a1a", SG_INK, 2);
    g.beginPath(); g.moveTo(30, 82); g.quadraticCurveTo(18, 50, 28, 20); g.lineTo(36, 30); g.quadraticCurveTo(48, 24, 60, 30); g.lineTo(68, 20); g.quadraticCurveTo(78, 50, 66, 82); g.closePath();
    sgShape(g, "#8a6a4a", SG_INK, 3);
    sgOval(g, 48, 62, 14, 16, 0, "#d8c0a0");
    g.strokeStyle = "#a8906a"; g.lineWidth = 1.5; for (let y = 52; y < 76; y += 6) { g.beginPath(); g.arc(44, y, 3, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(52, y + 3, 3, 0, Math.PI); g.stroke(); }
    for (const s of [-1, 1]) { sgCircle(g, 48 + s * 10, 40, 9, "#fff", SG_INK, 2); sgCircle(g, 48 + s * 10, 40, 5, "#f6c81a"); sgCircle(g, 48 + s * 10, 40, 2.6, SG_INK); }
    sgPoly(g, [45, 46, 51, 46, 48, 54], "#f2902a", SG_INK, 1.5);
    sgText(g, "OLIVER THE", 182, 26, 130, 22, "#f6eec0", "#0a1a3a", "serif", "bold", 0.3);
    sgText(g, "GIANT OWL", 182, 58, 140, 34, "#f6c81a", "#0a1a3a", "serif", "bold", 0.24);
    sgText(g, "WHO'S STOPPING? YOU!", 182, 84, 126, 10, "#bfd0ff");
  },
  // r71 (Oscar the giant octopus): its sign shows a purple sea with bubbles, a grinning octopus waving its arms.
  (g) => {
    sgSky(g, "#4a3a9a", "#2a1a6a"); for (const [x, y, r] of [[100, 16, 4], [108, 6, 2.5], [244, 84, 4], [120, 86, 3]]) sgCircle(g, x, y, r, null, "#d8d0ff", 1.5);
    for (let k = 0; k < 6; k++) {
      const x0 = 32 + k * 8, dir = k < 3 ? -1 : 1, x1 = x0 + dir * (10 + k % 3 * 6);
      g.beginPath(); g.moveTo(x0, 52); g.bezierCurveTo(x0, 70, x1 + dir * 10, 70, x1, 90); g.lineWidth = 9; g.strokeStyle = SG_INK; g.lineCap = "round"; g.stroke(); g.lineWidth = 6; g.strokeStyle = "#e86ab0"; g.stroke();
    }
    sgOval(g, 52, 36, 26, 28, 0, "#e86ab0", SG_INK, 3);
    for (const [x, y] of [[40, 22], [62, 18], [56, 30]]) sgCircle(g, x, y, 3, "#f6a0d0");
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 10, 42, 6, "#fff", SG_INK, 2); sgCircle(g, 52 + s * 10 + 1, 43, 3, SG_INK); }
    g.strokeStyle = SG_INK; g.lineWidth = 2; g.beginPath(); g.arc(52, 50, 6, 0.2, Math.PI - 0.2); g.stroke();
    sgText(g, "OSCAR THE", 182, 26, 130, 22, "#fff", "#3a0a4a", "sans-serif", "bold", 0.3);
    sgText(g, "GIANT OCTOPUS", 182, 58, 140, 28, "#fff", "#c8307a", "sans-serif", "bold", 0.28, "#3a0a4a");
    sgText(g, "EIGHT ARMS OF FUN", 182, 84, 120, 11, "#d8d0ff");
  },
  // r72 (The giant scorpion): its sign shows a desert night in orange and black, a scorpion with its tail curled to strike.
  (g) => {
    sgSky(g, "#1a0a1a", "#8a2a1a"); sgCircle(g, 104, 14, 9, "#f6d890");
    sgPoly(g, [0, 82, 256, 80, 256, 96, 0, 96], "#4a1a10");
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) sgLimb(g, [40 + k * 8, 70, 40 + k * 8 + s * 4 - 6, 70 + s * 12, 40 + k * 8 + s * 8 - 10, 70 + s * 14], 2.5, "#e8a03a", SG_INK, 1.5);
    sgOval(g, 48, 70, 20, 9, 0, "#e8a03a", SG_INK, 2.5);
    for (const s of [-1, 1]) { sgLimb(g, [30, 68 + s * 2, 18, 62 + s * 10, 10, 60 + s * 12], 4, "#e8a03a", SG_INK, 2); sgOval(g, 8, 58 + s * 12, 6, 4, 0, "#e8a03a", SG_INK, 2); }
    const tail = [[66, 68], [78, 58], [84, 44], [80, 30], [70, 22]];
    for (const [x, y] of tail) sgCircle(g, x, y, 6, "#e8a03a", SG_INK, 2);
    sgPoly(g, [66, 22, 58, 26, 64, 16], "#3a1a08", SG_INK, 1.5);
    sgText(g, "THE GIANT", 176, 28, 130, 22, "#f6d890", "#1a0a0a", "sans-serif", "bold", 0.3);
    sgText(g, "SCORPION", 176, 60, 140, 36, "#e8a03a", "#1a0a0a", "sans-serif", "bold", 0.26);
    sgText(g, "IT DOESN'T BITE", 176, 84, 100, 11, "#f6d890");
  },
  // r73 (The giant grasshopper): its sign shows a tall summer meadow, a bright green grasshopper with long legs.
  (g) => {
    sgSky(g, "#9ad8f8", "#d8f0c0");
    for (let x = 0; x < SW; x += 6) sgLimb(g, [x, 96, x + ((x * 7) % 9) - 4, 70 + ((x * 13) % 18)], 2, x % 12 ? "#6ab84a" : "#4a9a3a");
    sgOval(g, 52, 50, 32, 11, -0.15, "#6ad04a", SG_INK, 3);
    for (let x = 30; x < 76; x += 8) { g.strokeStyle = "#3a8a2a"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 44); g.lineTo(x - 2, 56); g.stroke(); }
    sgLimb(g, [40, 50, 58, 22, 30, 80], 5, "#5ac03a", SG_INK, 2);
    for (const [x0, x1] of [[60, 66], [70, 84]]) sgLimb(g, [x0, 56, x1, 78], 2.5, "#5ac03a", SG_INK, 1.5);
    sgOval(g, 86, 44, 10, 9, 0.2, "#6ad04a", SG_INK, 2.5); sgCircle(g, 90, 41, 3, SG_INK); sgCircle(g, 91, 40, 1, "#fff");
    sgLimb(g, [88, 36, 104, 6], 1.5, SG_INK); sgLimb(g, [92, 36, 114, 14], 1.5, SG_INK);
    sgText(g, "THE GIANT", 182, 26, 130, 20, "#2a6a1a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "GRASSHOPPER", 182, 56, 140, 28, "#fff", "#2a6a1a", "sans-serif", "bold", 0.26);
    sgText(g, "JUMP ON IN!", 182, 82, 90, 11, "#2a5a1a");
  },
  // r74 (World's tallest windmill): its sign shows a farm under big sky, a steel-towered windmill with a red vane.
  (g) => {
    sgSky(g, "#6ab8f0", "#d8ecf8"); sgPoly(g, [0, 84, 256, 80, 256, 96, 0, 96], "#c8a858");
    g.strokeStyle = "#5a646e"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(34, 92); g.lineTo(46, 30); g.moveTo(70, 92); g.lineTo(58, 30);
    for (let y = 40; y < 92; y += 12) { const t = (y - 30) / 62, l = 46 - t * 12, r = 58 + t * 12; g.moveTo(l, y); g.lineTo(r, y + 12 > 92 ? 92 : y + 12); g.moveTo(r, y); g.lineTo(l + (y + 12 > 92 ? 0 : -1), Math.min(92, y + 12)); } g.stroke();
    sgPoly(g, [56, 22, 92, 16, 92, 30, 56, 26], "#d8342a", SG_INK, 2);
    for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; g.save(); g.translate(48, 24); g.rotate(a); sgPoly(g, [3, -2, 22, -4, 22, 4, 3, 2], k % 2 ? "#e8e8e8" : "#b8c0c8", SG_INK, 1); g.restore(); }
    sgCircle(g, 48, 24, 23, null, SG_INK, 2); sgCircle(g, 48, 24, 4, "#5a646e", SG_INK, 1.5);
    sgText(g, "WORLD'S TALLEST", 182, 28, 136, 17, "#fff", "#1a4a7a", "sans-serif", "bold", 0.3);
    sgText(g, "WINDMILL", 182, 60, 140, 34, "#d8342a", "#fff", "sans-serif", "bold", 0.26);
  },
  // r75 (World's hottest chili pepper): its sign shows flames in red and yellow, a glossy red chili, fiery lettering.
  (g) => {
    sgSky(g, "#f6d23a", "#e8342a");
    for (let x = 0; x < SW; x += 18) { g.beginPath(); g.moveTo(x, 96); g.quadraticCurveTo(x + 2, 74, x + 9, 60 + ((x * 7) % 16)); g.quadraticCurveTo(x + 16, 74, x + 18, 96); g.fillStyle = "#f2902a"; g.fill(); }
    g.beginPath(); g.moveTo(30, 18); g.bezierCurveTo(70, 14, 92, 40, 86, 86); g.bezierCurveTo(70, 56, 50, 36, 24, 32); g.closePath(); sgShape(g, "#d8141a", SG_INK, 3);
    sgOval(g, 54, 28, 12, 3, 0.3, "rgba(255,255,255,0.6)");
    g.beginPath(); g.moveTo(32, 16); g.quadraticCurveTo(18, 22, 24, 34); g.lineTo(32, 30); g.closePath(); sgShape(g, "#3a8a2a", SG_INK, 2);
    sgLimb(g, [24, 22, 14, 10], 4, "#3a8a2a", SG_INK, 1.5);
    sgText(g, "WORLD'S HOTTEST", 180, 24, 140, 17, "#fff", "#6a0a08", "sans-serif", "bold", 0.3);
    sgText(g, "CHILI", 180, 50, 140, 28, "#f6e83a", "#8a0a08", "sans-serif", "bold", 0.28);
    sgText(g, "PEPPER", 180, 76, 140, 28, "#f6e83a", "#8a0a08", "sans-serif", "bold", 0.28);
  },
  // r76 (The giant coffee pot): its sign shows a diner board with a checked trim, a blue enamel pot steaming.
  (g) => {
    sgBg(g, "#f6ecd0");
    for (let x = 0; x < SW; x += 8) { g.fillStyle = (x / 8) % 2 ? "#1a1a1a" : "#fff"; g.fillRect(x, 0, 8, 6); g.fillRect(x + ((x / 8) % 2 ? -8 : 8), 90, 8, 6); }
    g.beginPath(); g.moveTo(30, 88); g.lineTo(38, 30); g.lineTo(66, 30); g.lineTo(74, 88); g.closePath(); sgShape(g, "#3a6ab0", SG_INK, 3);
    for (const [x, y] of [[44, 50], [60, 64], [48, 76], [62, 42]]) sgCircle(g, x, y, 2, "#fff");
    sgOval(g, 52, 30, 16, 5, 0, "#4a7ac0", SG_INK, 2.5); sgCircle(g, 52, 24, 4, "#c8c8d0", SG_INK, 2);
    g.strokeStyle = SG_INK; g.lineWidth = 9; g.beginPath(); g.arc(80, 54, 14, -Math.PI / 2, Math.PI / 2); g.stroke(); g.strokeStyle = "#3a6ab0"; g.lineWidth = 5; g.stroke();
    sgPoly(g, [34, 44, 16, 30, 12, 34, 32, 54], "#3a6ab0", SG_INK, 2.5);
    g.strokeStyle = "#8a6a4a"; g.lineWidth = 3; g.lineCap = "round"; for (const x of [14, 22]) { g.beginPath(); g.moveTo(x, 24); g.quadraticCurveTo(x + 8, 16, x, 8); g.stroke(); }
    sgText(g, "THE GIANT", 180, 26, 130, 20, "#8a3a1a", null, "serif", "italic bold");
    sgText(g, "COFFEE POT", 180, 54, 144, 30, "#3a2010", null, "serif");
    sgRibbon(g, 180, 78, 100, 13, "#d8342a", "#8a1a14", "BOTTOMLESS CUP 10¢", "#fff", 10);
  },
  // r77 (World's largest wagon wheel): its sign shows weathered plank boards, a spoked iron-rimmed wheel.
  (g) => {
    sgBg(g, "#c89a6a"); g.strokeStyle = "#a87a4a"; g.lineWidth = 2; for (let y = 12; y < SH; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(SW, y); g.stroke(); }
    sgCircle(g, 52, 48, 40, null, SG_INK, 9); sgCircle(g, 52, 48, 40, null, "#4a4a50", 6); sgCircle(g, 52, 48, 34, null, "#8a5a2a", 6);
    for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; sgLimb(g, [52 + Math.cos(a) * 8, 48 + Math.sin(a) * 8, 52 + Math.cos(a) * 32, 48 + Math.sin(a) * 32], 3, "#a8703a", SG_INK, 1); }
    sgCircle(g, 52, 48, 9, "#8a5a2a", SG_INK, 2.5); sgCircle(g, 52, 48, 3, "#4a4a50");
    sgText(g, "WORLD'S LARGEST", 180, 26, 140, 17, "#5a2a0a", null, "serif");
    sgText(g, "WAGON WHEEL", 180, 56, 144, 28, "#fff4d6", "#3a1a08", "serif", "bold", 0.24);
    sgText(g, "PIONEER MUSEUM", 180, 82, 110, 11, "#3a1a08", null, "serif");
  },
  // r78 (The big covered wagon): its sign shows an open prairie at golden hour, a wagon with its canvas bonnet.
  (g) => {
    sgSky(g, "#f6c870", "#f6e0b0"); sgPoly(g, [0, 78, 256, 74, 256, 96, 0, 96], "#c8a050");
    sgPoly(g, [14, 52, 94, 52, 90, 70, 18, 70], "#8a5a2a", SG_INK, 3);
    g.beginPath(); g.moveTo(16, 54); g.quadraticCurveTo(10, 14, 30, 18); g.lineTo(80, 18); g.quadraticCurveTo(100, 14, 92, 54); g.closePath(); sgShape(g, "#f6f0dc", SG_INK, 3);
    g.strokeStyle = "#c8b890"; g.lineWidth = 2; for (const x of [34, 54, 74]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 52); g.stroke(); }
    for (const [x, r] of [[30, 13], [80, 15]] as [number, number][]) {
      sgCircle(g, x, 78, r, null, SG_INK, 5); sgCircle(g, x, 78, r, null, "#6a4a2a", 3);
      for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; sgLimb(g, [x, 78, x + Math.cos(a) * r, 78 + Math.sin(a) * r], 1.5, "#6a4a2a"); }
    }
    sgText(g, "THE BIG", 180, 26, 120, 20, "#7a3a1a", null, "serif");
    sgText(g, "COVERED WAGON", 180, 54, 144, 26, "#3a1a08", "#fff4d6", "serif", "bold", 0.24);
    sgText(g, "WESTWARD HO!", 180, 80, 100, 12, "#7a3a1a", null, "serif", "italic bold");
  },
  // r79 (Stella the giant starfish): its sign shows a shallow sea over sand, a smiling orange starfish.
  (g) => {
    sgBg(g, "#7ad8e0"); sgWaves(g, 20, "#a8e8ee", 2, 22); sgPoly(g, [0, 64, 256, 60, 256, 96, 0, 96], "#f6dca0");
    sgStar(g, 52, 52, 40, 17, 5, "#f2802a", SG_INK, 3);
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; for (const d of [16, 24, 32]) sgCircle(g, 52 + Math.cos(a) * d, 52 + Math.sin(a) * d, 2, "#f6c070"); }
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 6, 48, 3.5, "#fff", SG_INK, 1.5); sgCircle(g, 52 + s * 6, 49, 1.6, SG_INK); }
    g.strokeStyle = SG_INK; g.lineWidth = 2; g.beginPath(); g.arc(52, 54, 5, 0.2, Math.PI - 0.2); g.stroke();
    sgText(g, "STELLA THE", 182, 26, 130, 22, "#fff", "#c8501a", "serif", "italic bold", 0.3);
    sgText(g, "GIANT STARFISH", 182, 56, 140, 26, "#c8501a", "#fff", "serif", "italic bold", 0.28);
    sgText(g, "TIDE POOLS · SHELLS", 182, 84, 120, 11, "#7a4a1a");
  },
  // r80 (Big Jack the lumberjack): its sign shows buffalo plaid in green, a bearded lumberjack in a red toque.
  (g) => {
    sgBg(g, "#1e5a3a");
    g.fillStyle = "rgba(0,0,0,0.4)"; for (let x = 0; x < SW; x += 24) g.fillRect(x, 0, 12, SH); for (let y = 0; y < SH; y += 24) g.fillRect(0, y, SW, 12);
    sgPoly(g, [16, 96, 22, 74, 82, 74, 88, 96], "#c8241e", SG_INK, 3);
    sgCircle(g, 52, 46, 22, "#f6c8a0", SG_INK, 3);
    g.beginPath(); g.moveTo(30, 46); g.quadraticCurveTo(30, 86, 52, 88); g.quadraticCurveTo(74, 86, 74, 46); g.quadraticCurveTo(66, 58, 52, 58); g.quadraticCurveTo(38, 58, 30, 46); sgShape(g, "#8a4a1a", SG_INK, 2.5);
    sgOval(g, 52, 56, 9, 3, 0, "#6a3a10"); sgOval(g, 52, 50, 4, 3, 0, "#e8a080", SG_INK, 1.5);
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 8, 42, 2.4, SG_INK); sgLimb(g, [52 + s * 4, 36, 52 + s * 12, 35], 2.5, "#6a3a10"); }
    g.beginPath(); g.moveTo(28, 36); g.quadraticCurveTo(30, 8, 52, 8); g.quadraticCurveTo(74, 8, 76, 36); g.closePath(); sgShape(g, "#2a4a8a", SG_INK, 2.5);
    for (const y of [16, 24]) { g.fillStyle = "#f2c94c"; g.fillRect(34, y, 36, 3); }
    sgPanel(g, 26, 30, 52, 9, 3, "#1a3a6a", SG_INK, 2); sgCircle(g, 52, 6, 6, "#f2902a", SG_INK, 2);
    sgText(g, "BIG JACK THE", 182, 26, 136, 22, "#fff4d6", "#0a2a1a", "sans-serif", "bold", 0.3);
    sgText(g, "LUMBERJACK", 182, 58, 140, 32, "#f2c94c", "#0a2a1a", "sans-serif", "bold", 0.26);
    sgText(g, "FLAPJACKS ALL DAY", 182, 84, 120, 11, "#fff");
  },
  // r81 (World's biggest strawberry): its sign shows cream with red gingham, a seeded strawberry with its leaves.
  (g) => {
    sgBg(g, "#fff6ec");
    g.fillStyle = "rgba(216,32,58,0.22)"; for (let x = 0; x < SW; x += 14) g.fillRect(x, 0, 7, SH); for (let y = 0; y < SH; y += 14) g.fillRect(0, y, SW, 7);
    g.beginPath(); g.moveTo(52, 92); g.bezierCurveTo(16, 70, 14, 22, 52, 24); g.bezierCurveTo(90, 22, 88, 70, 52, 92); g.closePath(); sgShape(g, "#e8203a", SG_INK, 3);
    for (let i = 0; i < 20; i++) { const x = 32 + (i * 13) % 40, y = 34 + Math.floor(i / 3.4) * 9; if (Math.abs(x - 52) < 22 - (y - 34) * 0.3) sgOval(g, x, y, 1.4, 2.4, 0, "#f6e070"); }
    for (let k = -2; k <= 2; k++) sgPoly(g, [52, 24, 52 + k * 12 - 4, 22 + Math.abs(k) * 3, 52 + k * 12 + 4, 14 + Math.abs(k) * 4], "#3a9a3a", SG_INK, 1.5);
    sgLimb(g, [52, 18, 54, 6], 3, "#3a7a2a", SG_INK, 1.5);
    sgPanel(g, 104, 10, 144, 76, 14, "#e8203a", "#fff", 3);
    sgText(g, "WORLD'S BIGGEST", 176, 30, 128, 16, "#fff", null);
    sgText(g, "STRAWBERRY", 176, 56, 132, 26, "#fff", "#8a0a1a", "sans-serif", "bold", 0.2);
    sgText(g, "SHORTCAKE · JAM", 176, 76, 110, 10, "#ffe0e6");
  },
  // r82 (The giant watering can): its sign shows a garden in bloom, a green can pouring onto tulips.
  (g) => {
    sgBg(g, "#c8ecf8"); sgPoly(g, [0, 82, 256, 80, 256, 96, 0, 96], "#6ab84a");
    for (const [x, c] of [[90, "#e8342a"], [100, "#f6c81a"], [110, "#e86ab0"]] as [number, string][]) { sgLimb(g, [x, 96, x, 74], 2, "#3a8a2a"); g.beginPath(); g.moveTo(x - 5, 70); g.lineTo(x - 5, 64); g.lineTo(x - 2, 67); g.lineTo(x, 62); g.lineTo(x + 2, 67); g.lineTo(x + 5, 64); g.lineTo(x + 5, 70); g.quadraticCurveTo(x, 78, x - 5, 70); sgShape(g, c, SG_INK, 1.5); }
    g.fillStyle = "#3a8ad8"; for (let k = 0; k < 6; k++) sgOval(g, 84 + k * 5, 44 + (k % 3) * 8, 1.5, 3, 0, "#3a8ad8");
    sgPoly(g, [56, 56, 84, 30, 90, 34, 62, 62], "#3a9a5a", SG_INK, 2.5); sgOval(g, 88, 32, 4, 7, -0.8, "#3a9a5a", SG_INK, 2);
    sgPanel(g, 14, 40, 46, 44, 6, "#3a9a5a", SG_INK, 3);
    g.strokeStyle = SG_INK; g.lineWidth = 9; g.beginPath(); g.arc(30, 42, 16, Math.PI, 0); g.stroke(); g.strokeStyle = "#3a9a5a"; g.lineWidth = 5; g.stroke();
    sgPoly(g, [14, 52, 60, 52, 60, 58, 14, 58], "#2a7a4a");
    sgText(g, "THE GIANT", 186, 26, 124, 20, "#2a6a3a", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "WATERING", 186, 50, 128, 24, "#fff", "#2a6a3a", "sans-serif", "bold", 0.28);
    sgText(g, "CAN", 186, 74, 128, 26, "#fff", "#2a6a3a", "sans-serif", "bold", 0.28);
  },
  // r83 (Nessie's Cousin): its sign shows a misty loch at dusk with hills, a serpent's humps and head.
  (g) => {
    sgSky(g, "#6a5a8a", "#c8a0b0");
    sgPoly(g, [0, 50, 40, 34, 90, 46, 150, 30, 210, 44, 256, 36, 256, 60, 0, 60], "#4a4a6a");
    sgPoly(g, [0, 58, 256, 58, 256, 96, 0, 96], "#2a4a6a");
    for (const [x, r] of [[20, 12], [46, 14]] as [number, number][]) { g.beginPath(); g.arc(x, 74, r, Math.PI, 0); g.closePath(); sgShape(g, "#3a8a5a", SG_INK, 3); }
    g.beginPath(); g.moveTo(66, 74); g.quadraticCurveTo(70, 40, 84, 26); g.quadraticCurveTo(92, 18, 100, 24); g.lineTo(96, 32); g.quadraticCurveTo(84, 40, 82, 74); g.closePath(); sgShape(g, "#3a8a5a", SG_INK, 3);
    sgCircle(g, 92, 24, 1.8, SG_INK); for (const [x, y] of [[76, 46], [80, 36], [86, 28]]) sgPoly(g, [x, y, x - 6, y - 2, x - 2, y + 4], "#2a6a4a");
    g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 1.5; for (const x of [8, 34, 60, 88]) { g.beginPath(); g.moveTo(x, 76); g.lineTo(x + 18, 76); g.stroke(); }
    sgText(g, "NESSIE'S", 182, 28, 136, 28, "#e8f0c0", "#1a2a3a", "serif", "bold", 0.26);
    sgText(g, "COUSIN", 182, 60, 140, 36, "#9ae8a8", "#1a2a3a", "serif", "bold", 0.24);
    sgText(g, "SIGHTINGS DAILY*", 182, 86, 110, 10, "#e8f0ff");
  },
  // r84 (The giant prairie dog): its sign shows short-grass prairie, a prairie dog standing tall at its burrow.
  (g) => {
    sgSky(g, "#8ac8f0", "#e0f0f8"); sgPoly(g, [0, 76, 256, 72, 256, 96, 0, 96], "#c8b060");
    g.beginPath(); g.ellipse(52, 86, 30, 8, 0, Math.PI, 0); sgShape(g, "#a8803a", SG_INK, 2.5);
    sgOval(g, 52, 56, 18, 28, 0, "#c89a5a", SG_INK, 3); sgOval(g, 52, 62, 10, 18, 0, "#ecd0a0");
    sgCircle(g, 52, 24, 14, "#c89a5a", SG_INK, 3);
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 12, 14, 4, "#c89a5a", SG_INK, 2); sgCircle(g, 52 + s * 6, 22, 2.4, SG_INK); }
    sgOval(g, 52, 30, 3, 2, 0, "#5a3a1a"); for (const s of [-1, 1]) sgLimb(g, [52 + s * 6, 46, 52 + s * 4, 54], 4, "#c89a5a", SG_INK, 1.5);
    sgText(g, "THE GIANT", 182, 26, 130, 20, "#6a3a10", "#fff", "sans-serif", "bold", 0.3);
    sgText(g, "PRAIRIE DOG", 182, 56, 140, 30, "#fff", "#6a3a10", "sans-serif", "bold", 0.26);
    sgText(g, "PEEK-A-BOO!", 182, 84, 90, 11, "#5a3a10");
  },
  // r85 (World's biggest cherry pie): its sign shows a diner's red and white checks, a lattice pie with cherries.
  (g) => {
    for (let x = 0; x < SW; x += 16) for (let y = 0; y < SH; y += 16) { g.fillStyle = ((x + y) / 16) % 2 ? "#fff" : "#e8342a"; g.fillRect(x, y, 16, 16); }
    sgOval(g, 52, 56, 46, 26, 0, "#c8c8d0", SG_INK, 3); sgOval(g, 52, 52, 40, 22, 0, "#e8b060", SG_INK, 2.5);
    g.save(); g.beginPath(); g.ellipse(52, 52, 36, 19, 0, 0, Math.PI * 2); g.clip(); sgBg(g, "#b8141e");
    for (const [x, y] of [[36, 46], [52, 58], [66, 44], [44, 62], [62, 62]]) sgCircle(g, x, y, 5, "#d8202a", "#6a0a0a", 1.5);
    for (let x = 22; x < 90; x += 12) { g.fillStyle = "#f2c070"; g.fillRect(x, 30, 6, 44); } for (let y = 36; y < 72; y += 12) g.fillRect(14, y, 80, 5); g.restore();
    sgPanel(g, 106, 10, 142, 76, 10, "#fff", "#e8342a", 4);
    sgText(g, "WORLD'S BIGGEST", 177, 28, 126, 15, "#e8342a", null);
    sgText(g, "CHERRY PIE", 177, 52, 128, 26, "#8a0a14", null, "serif");
    sgText(g, "À LA MODE · 25¢", 177, 74, 110, 11, SG_INK);
  },
  // r86 (The great diving helmet): its sign shows the deep sea in green-blue with bubbles, a brass helmet with portholes.
  (g) => {
    sgSky(g, "#2a8a9a", "#0e3a4a"); for (const [x, y, r] of [[94, 30, 4], [100, 18, 3], [96, 6, 2.5], [246, 10, 4]]) sgCircle(g, x, y, r, null, "#bff0f8", 1.5);
    g.strokeStyle = "#3a3a3a"; g.lineWidth = 4; g.beginPath(); g.moveTo(88, 60); g.bezierCurveTo(110, 70, 100, 90, 120, 96); g.stroke();
    sgPanel(g, 20, 70, 64, 20, 4, "#b8862a", SG_INK, 3);
    for (let x = 26; x < 84; x += 10) sgCircle(g, x, 80, 2, "#e8c060");
    sgCircle(g, 52, 44, 32, "#d8a038", SG_INK, 3);
    sgCircle(g, 52, 46, 14, "#5ab8c8", SG_INK, 4); sgCircle(g, 52, 46, 14, null, "#e8c060", 2);
    for (const s of [-1, 1]) { sgCircle(g, 52 + s * 24, 42, 6, "#5ab8c8", SG_INK, 3); }
    sgCircle(g, 52, 14, 5, "#5ab8c8", SG_INK, 2.5); sgOval(g, 46, 40, 4, 6, 0.4, "rgba(255,255,255,0.6)");
    sgText(g, "THE GREAT", 180, 26, 130, 20, "#e8c060", "#0a2a30", "serif", "bold", 0.3);
    sgText(g, "DIVING HELMET", 180, 56, 144, 26, "#fff", "#0a2a30", "serif", "bold", 0.26);
    sgText(g, "20,000 LEAGUES INSIDE", 180, 82, 130, 10, "#bff0f8");
  },
  // r87 (World's largest umbrella): its sign shows a rainy blue with falling drops, a striped umbrella.
  (g) => {
    sgSky(g, "#5a7aa8", "#8aa8c8");
    g.strokeStyle = "rgba(220,235,255,0.7)"; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { const x = (i * 47) % SW, y = (i * 29) % SH; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 8); g.stroke(); }
    sgLimb(g, [52, 30, 52, 82], 3, "#5a3a1a", SG_INK, 1.5);
    g.beginPath(); g.arc(46, 82, 6, 0, Math.PI); g.lineWidth = 6; g.strokeStyle = SG_INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = "#5a3a1a"; g.stroke();
    const cs = ["#e8342a", "#fff", "#f6c81a", "#fff", "#3a6ae0", "#fff"];
    for (let k = 0; k < 6; k++) {
      const x0 = 8 + k * (88 / 6), x1 = x0 + 88 / 6;
      g.beginPath(); g.moveTo(52, 8); g.lineTo(x0, 44); g.quadraticCurveTo((x0 + x1) / 2, 36, x1, 44); g.closePath(); sgShape(g, cs[k], SG_INK, 2);
    }
    sgCircle(g, 52, 6, 3, "#5a3a1a");
    sgText(g, "WORLD'S LARGEST", 180, 26, 140, 17, "#fff", "#1a2a4a", "sans-serif", "bold", 0.3);
    sgText(g, "UMBRELLA", 180, 58, 140, 34, "#f6c81a", "#1a2a4a", "sans-serif", "bold", 0.26);
    sgText(g, "STAY DRY · STOP BY", 180, 84, 120, 11, "#fff");
  },
  // r88 (World's largest pencil): its sign shows a chalkboard in its wooden frame, a sharpened yellow pencil.
  (g) => {
    sgBg(g, "#2a4a3a"); sgFrame(g, "#a8703a", 6, 3, 2);
    g.strokeStyle = "rgba(255,255,255,0.15)"; g.lineWidth = 2; for (const [x, y] of [[20, 20], [200, 80], [120, 86]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y - 4); g.stroke(); }
    g.save(); g.translate(52, 52); g.rotate(-0.6);
    sgPoly(g, [-36, -9, 26, -9, 26, 9, -36, 9], "#f6c81a", SG_INK, 2.5);
    g.fillStyle = "#e0a810"; g.fillRect(-36, -3, 62, 2); g.fillRect(-36, 3, 62, 2);
    sgPoly(g, [26, -9, 44, 0, 26, 9], "#f2d0a0", SG_INK, 2.5); sgPoly(g, [38, -3, 44, 0, 38, 3], "#3a3a3a");
    sgPoly(g, [-44, -9, -36, -9, -36, 9, -44, 9], "#c8c8d0", SG_INK, 2); sgPanel(g, -54, -9, 12, 18, 4, "#f68aa8", SG_INK, 2);
    g.restore();
    sgText(g, "WORLD'S LARGEST", 180, 28, 136, 17, "#fff", null, "serif");
    sgText(g, "PENCIL", 180, 62, 136, 40, "#f6c81a", "#1a2a1a", "sans-serif", "bold", 0.22);
  },
];

// The mural "millPortrait": a young steelworker's portrait in furnace light beside the mill dissolving into drips.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;

// A closed polygon through flat [x, y, x, y, ...] points.
function poly(g: G, fill: string, p: number[]) {
  g.fillStyle = fill;
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath(); g.fill();
}

// A closed smooth curve through the midpoints of flat points (the points are its control points).
function blobPath(g: G, p: number[]) {
  const n = p.length / 2;
  g.beginPath();
  g.moveTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2);
  for (let i = 1; i <= n; i++) {
    const a = i % n, b = (i + 1) % n;
    g.quadraticCurveTo(p[a * 2], p[a * 2 + 1], (p[a * 2] + p[b * 2]) / 2, (p[a * 2 + 1] + p[b * 2 + 1]) / 2);
  }
  g.closePath();
}
function blob(g: G, fill: string, p: number[]) { g.fillStyle = fill; blobPath(g, p); g.fill(); }

function line(g: G, col: string, w: number, p: number[]) {
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
}
function curve(g: G, col: string, w: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) {
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
}

// The face from the hat brim to the chin, turned a little to her left (the viewer's right).
const FACE = [108, 44, 142, 40, 176, 44, 179, 58, 178, 74, 175, 90, 170, 104, 162, 114, 150, 118, 136, 113, 122, 104, 111, 90, 106, 72, 106, 56];

export function paintMillPortrait(g: G) {
  const rnd = mulberry32(0x5e71);
  g.lineCap = "round"; g.lineJoin = "round";

  // Ground: night blue behind her, warming to the furnace glow across the mill side.
  const bg = g.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0, "#101640"); bg.addColorStop(0.42, "#1e2a6a"); bg.addColorStop(0.62, "#5a2460"); bg.addColorStop(0.8, "#a8303e"); bg.addColorStop(1, "#2a1844");
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
  const glow = g.createRadialGradient(388, 104, 6, 388, 104, 170);
  glow.addColorStop(0, "rgba(255,236,170,1)"); glow.addColorStop(0.18, "rgba(255,170,70,0.95)"); glow.addColorStop(0.5, "rgba(232,80,50,0.55)"); glow.addColorStop(1, "rgba(160,40,80,0)");
  g.fillStyle = glow; g.fillRect(220, 0, 292, 160);

  // Loose brush swathes over the ground.
  for (let i = 0; i < 26; i++) {
    const x = 230 + rnd() * 290, y = rnd() * 160, w = 30 + rnd() * 70, h = 6 + rnd() * 14, a = -0.5 + rnd() * 0.3;
    g.globalAlpha = 0.18 + rnd() * 0.2;
    g.save(); g.translate(x, y); g.rotate(a);
    blob(g, ["#ff9a3a", "#d83a5a", "#4a58c8", "#2ac0c0", "#ffd27a"][i % 5], [-w / 2, 0, -w / 4, -h / 2, w / 3, -h / 2, w / 2, 0, w / 4, h / 2, -w / 3, h / 2]);
    g.restore();
  }
  g.globalAlpha = 1;

  // Cool swathes on the left, behind her.
  for (let i = 0; i < 8; i++) {
    const x = rnd() * 60, y = rnd() * 160, w = 30 + rnd() * 40, h = 5 + rnd() * 8;
    g.globalAlpha = 0.25 + rnd() * 0.2;
    g.save(); g.translate(x, y); g.rotate(-0.45);
    blob(g, ["#2a6ad0", "#2ab0c0", "#6a3ab0"][i % 3], [-w / 2, 0, -w / 4, -h / 2, w / 3, -h / 2, w / 2, 0, w / 4, h / 2, -w / 3, h / 2]);
    g.restore();
  }
  g.globalAlpha = 1;

  // The mill in loose dark planes: stacks, a blast furnace and a crane gantry, their edges
  // catching the glow.
  const dark = "#1c1238";
  const stack = (x: number, top: number, w: number) => {
    poly(g, dark, [x - w / 2, 160, x - w / 2 + 2, top, x + w / 2 - 2, top, x + w / 2, 160]);
    line(g, "#ff9a4a", 1.6, [x - w / 2 + 2, top + 2, x - w / 2, 120]);
    poly(g, dark, [x - w / 2, top, x + w / 2, top, x + w / 2, top + 3, x - w / 2, top + 3]);
  };
  stack(258, 22, 12); stack(276, 36, 10); stack(476, 14, 14); stack(496, 30, 10);
  // Blast furnace: a tapered shaft with a downcomer pipe curving off its top.
  poly(g, dark, [404, 160, 408, 54, 414, 40, 434, 40, 440, 54, 446, 160]);
  line(g, dark, 6, [424, 40, 424, 24, 452, 18, 464, 40, 464, 160]);
  line(g, "#ffb060", 1.5, [409, 54, 406, 150]);
  poly(g, dark, [300, 160, 300, 72, 344, 72, 344, 160]);
  poly(g, dark, [292, 74, 322, 58, 352, 74]);
  // Crane gantry and girders: a lattice beam across the top.
  g.globalAlpha = 0.85;
  line(g, dark, 3, [236, 20, 512, 12]);
  line(g, dark, 3, [236, 30, 512, 24]);
  for (let x = 240; x < 512; x += 12) line(g, dark, 1.6, [x, 20 - (x - 236) * 0.03, x + 6, 30 - (x + 6 - 236) * 0.022]);
  line(g, dark, 2.5, [352, 30, 352, 96]);
  line(g, dark, 1.2, [348, 96, 356, 96]);
  g.globalAlpha = 1;

  // Painterly echoes: translucent offset copies of the shapes in colour.
  g.globalAlpha = 0.35;
  poly(g, "#2ab0c8", [296, 160, 297, 78, 306, 78, 304, 160]);
  poly(g, "#ff6a8a", [448, 160, 444, 60, 452, 60, 456, 160]);
  poly(g, "#4a6ae0", [252, 160, 254, 26, 258, 26, 256, 160]);
  g.globalAlpha = 1;

  // The furnace mouth: a white-hot opening and a pour of metal.
  blob(g, "#fff4c8", [368, 100, 388, 92, 404, 98, 402, 112, 380, 114, 366, 110]);
  blob(g, "#ffffff", [376, 100, 390, 96, 398, 102, 388, 108]);

  // Sparks: streaks flung up and out from the mouth.
  for (let i = 0; i < 120; i++) {
    const a = -Math.PI * (0.08 + rnd() * 0.85), r0 = 8 + rnd() * 30, r1 = r0 + 4 + rnd() * 14;
    const x0 = 386 + Math.cos(a) * r0 * 1.6, y0 = 104 + Math.sin(a) * r0;
    const x1 = 386 + Math.cos(a) * r1 * 1.6, y1 = 104 + Math.sin(a) * r1 + (r1 - r0) * 0.2;
    line(g, ["#fff6d0", "#ffd060", "#ff9a3a"][i % 3], 0.8 + rnd() * 0.8, [x0, y0, x1, y1]);
  }


  // The mill's foot melts into a ragged band of colour that drips down the wall.
  const colAt = (x: number) => (x < 300 ? "#2ab8c8" : x < 350 ? "#e0407a" : x < 430 ? "#ff9a3a" : x < 470 ? "#ffd27a" : "#5a78e8");
  g.fillStyle = "#140e2a"; g.fillRect(226, 120, 286, 40);
  for (let x = 222; x < 516;) {
    const w = 6 + rnd() * 16, y = 106 + rnd() * 12, h = 8 + rnd() * 10;
    g.globalAlpha = 0.75 + rnd() * 0.25;
    blob(g, colAt(x + (rnd() - 0.5) * 30), [x, y + h, x + w * 0.1, y + 2, x + w * 0.5, y, x + w, y + 3, x + w * 1.1, y + h, x + w * 0.5, 124]);
    x += w * (0.5 + rnd() * 0.4);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 60; i++) {
    const x = 228 + rnd() * 284, y0 = 120, y1 = y0 + 6 + rnd() * rnd() * 40, w = 1.2 + rnd() * 2.6;
    const c = colAt(x);
    line(g, c, w, [x, y0, x, y1]);
    g.fillStyle = c; g.beginPath(); g.arc(x, y1, w * 0.75, 0, Math.PI * 2); g.fill();
  }

  // Behind her head: a cool teal disc, so the silhouette stands off the night ground.
  const disc = g.createRadialGradient(140, 70, 10, 140, 70, 110);
  disc.addColorStop(0, "#2e8ab0"); disc.addColorStop(0.75, "#1a4a8a"); disc.addColorStop(1, "#14306a");
  g.fillStyle = disc; g.beginPath(); g.arc(142, 76, 104, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#ff9a4a"; g.lineWidth = 3; g.beginPath(); g.arc(142, 76, 102, -1.2, 0.9); g.stroke();

  // Her ponytail, falling behind her near shoulder.
  blob(g, "#1a1024", [94, 48, 102, 58, 98, 90, 96, 120, 92, 150, 76, 150, 80, 116, 84, 80]);
  for (let i = 0; i < 8; i++) curve(g, i % 2 ? "#3a3a7a" : "#2a1a40", 1, 96 + i * 0.6, 58 + i * 4, 92 - i * 0.4, 96 + i * 4, 84 + i, 140 + i);

  // Shoulders: a navy work jacket, rim-lit orange on her left and blue on her right.
  blob(g, "#1a2048", [6, 176, 12, 150, 44, 138, 102, 128, 124, 125, 170, 125, 194, 129, 242, 142, 268, 158, 272, 176]);
  poly(g, "#ff8a3a", [214, 134, 244, 146, 258, 160, 236, 160, 222, 144]);
  poly(g, "#c84a3a", [192, 130, 214, 134, 226, 148, 232, 160, 206, 160]);
  poly(g, "#3a5ac0", [24, 160, 30, 148, 60, 136, 76, 140, 56, 160]);
  // Collar points.
  poly(g, "#28306a", [104, 128, 128, 134, 116, 156]);
  poly(g, "#e0763a", [180, 128, 160, 134, 172, 156]);

  // Neck, shadowed violet under the jaw and warm down her lit side.
  poly(g, "#c07a78", [124, 96, 168, 100, 168, 138, 124, 138]);
  poly(g, "#4e3e94", [124, 96, 140, 110, 152, 118, 168, 112, 168, 124, 150, 128, 130, 124, 124, 120]);
  poly(g, "#ff9a5a", [158, 112, 168, 100, 170, 138, 158, 138]);
  curve(g, "#8a4a7a", 1.2, 136, 124, 138, 132, 134, 138);
  // A red neckerchief knotted at the throat.
  blob(g, "#c8202e", [118, 130, 142, 136, 172, 130, 168, 142, 142, 150, 120, 144]);
  poly(g, "#ff5a3e", [152, 134, 172, 130, 168, 140]);
  poly(g, "#8a1022", [120, 134, 140, 140, 126, 146]);

  // Ear on the near side, in the cool light, half under her hair.
  blob(g, "#8a6ac8", [110, 62, 99, 58, 96, 74, 101, 88, 112, 88]);
  blob(g, "#3a2e86", [106, 64, 101, 72, 105, 84, 109, 80]);
  curve(g, "#c08ad8", 1, 101, 62, 97, 70, 100, 82);
  g.fillStyle = "#ffd27a"; g.beginPath(); g.arc(103, 90, 1.6, 0, Math.PI * 2); g.fill();

  // The face: planes of colour clipped to its outline.
  g.save();
  blobPath(g, FACE); g.clip();
  g.fillStyle = "#e0906a"; g.fillRect(96, 36, 96, 90);
  poly(g, "#6c62c0", [96, 40, 120, 40, 117, 62, 120, 84, 132, 104, 150, 124, 96, 124]);              // cool near side
  poly(g, "#b46a9e", [120, 40, 132, 40, 128, 60, 130, 80, 140, 98, 156, 112, 150, 124, 132, 104, 120, 84, 117, 62]); // violet turn
  poly(g, "#ffa860", [160, 40, 190, 40, 190, 124, 156, 124, 166, 104, 164, 88, 162, 74]);            // warm far side
  poly(g, "#ffd896", [168, 70, 182, 64, 182, 90, 172, 92]);                                            // far cheekbone light
  poly(g, "#f3b07e", [134, 44, 158, 44, 156, 58, 138, 58]);                                            // forehead light
  poly(g, "#d06a6a", [124, 82, 136, 84, 140, 96, 128, 96]);                                            // flush on the near cheek
  // Shade under the brim.
  g.globalAlpha = 0.7;
  poly(g, "#2a1a5a", [96, 38, 192, 38, 192, 50, 160, 52, 140, 50, 120, 52, 96, 50]);
  g.globalAlpha = 1;
  // A swipe of soot across her near cheekbone, as if wiped with a glove.
  g.globalAlpha = 0.3;
  blob(g, "#1c1428", [106, 84, 112, 76, 124, 72, 138, 74, 132, 80, 120, 84, 110, 90]);
  g.globalAlpha = 0.5;
  blob(g, "#1c1428", [110, 82, 118, 77, 130, 75, 136, 76, 126, 80, 116, 84]);
  g.globalAlpha = 0.35;
  curve(g, "#1c1428", 1.6, 122, 84, 128, 83, 134, 80);
  g.globalAlpha = 1;
  g.restore();

  // Eyes, looking out past us to our right, with dark lashes winged at the outer corner.
  const eye = (cx: number, w: number, tilt: number) => {
    const x0 = cx - w, x1 = cx + w, y = 67;
    const almond = () => { g.beginPath(); g.moveTo(x0, y + tilt); g.quadraticCurveTo(cx - 1, y - 5.5, x1, y - tilt); g.quadraticCurveTo(cx, y + 4, x0, y + tilt); g.closePath(); };
    g.fillStyle = "#f6ece4"; almond(); g.fill();
    g.save(); almond(); g.clip();
    const ix = cx + w * 0.4;
    g.fillStyle = "#6a3e24"; g.beginPath(); g.arc(ix, y - 1, 3.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#140c18"; g.beginPath(); g.arc(ix, y - 1, 1.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(20,10,30,0.5)"; g.fillRect(x0, y - 6, w * 2, 2.6);
    g.restore();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ix + 1, y - 2, 0.9, 0, Math.PI * 2); g.fill();
    // Upper lid and lashes, flicked out at the outer corner.
    g.strokeStyle = "#140816"; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x0 - 0.5, y + tilt); g.quadraticCurveTo(cx - 1, y - 6, x1 + 1, y - tilt - 0.5); g.lineTo(x1 + 3, y - tilt - 2.5); g.stroke();
    // Lid crease above.
    curve(g, "#7a3a6a", 1, x0 + 1, y - 3 + tilt, cx, y - 8, x1, y - 3.5 - tilt);
  };
  eye(132, 7.5, 0.5);
  eye(163, 6, 0.8);
  // Brows: arched, dark, the far one lifted with the smile.
  blob(g, "#24121e", [121, 60, 130, 55, 141, 57, 141, 59, 130, 57.5, 122, 61.5]);
  blob(g, "#24121e", [156, 57, 164, 53, 173, 56, 173, 58, 164, 55.5, 157, 59]);

  // Nose in three-quarter: a lit ridge, a violet shadow side, a rounded tip and one nostril.
  poly(g, "#ffd0a0", [149, 64, 152, 64, 158, 84, 154, 86]);
  poly(g, "#8a5aa0", [146, 66, 149, 64, 152, 84, 144, 86]);
  blob(g, "#f09a70", [146, 88, 150, 82, 157, 82, 161, 87, 156, 91, 150, 91]);
  blob(g, "#ffd8a8", [153, 84, 157, 84, 158, 87, 154, 87]);
  curve(g, "#6a2a50", 1.4, 141, 85, 140, 90, 146, 90);
  blob(g, "#3a1638", [146, 89.5, 150, 88, 153, 90, 149, 91]);
  // The groove under the nose.
  curve(g, "#a85a70", 1, 152, 92, 151, 94, 151, 96);

  // Mouth: full lips, closed in a half-smile that lifts at her left corner.
  blob(g, "#c04858", [140, 99, 146, 96, 151, 97, 156, 96, 162, 97, 167, 94, 162, 100, 150, 101]);
  blob(g, "#d85a66", [142, 100, 150, 101, 162, 100, 160, 105, 150, 107, 144, 104]);
  blob(g, "#ff9a88", [148, 102, 155, 102, 158, 103.5, 151, 104.5]);
  curve(g, "#4a1428", 1.3, 139, 99.5, 152, 101, 166, 95);
  curve(g, "#8a3048", 0.9, 166, 95, 168, 95.5, 168.5, 97.5);
  // Chin highlight.
  blob(g, "#ffc890", [150, 110, 158, 108, 162, 112, 154, 115]);

  // Hair: dark wisps escaping under the hat at her near temple.
  blob(g, "#1a1024", [98, 44, 112, 44, 110, 54, 104, 62, 100, 74, 96, 66]);
  curve(g, "#1a1024", 1.6, 112, 46, 118, 52, 116, 60);
  curve(g, "#3a3a7a", 1, 104, 48, 101, 56, 100, 66);

  // The hard hat: a cream dome, cool on her right and burning orange on her left, with a ridge.
  const HAT = [94, 44, 96, 22, 114, 8, 146, 4, 178, 8, 194, 24, 194, 44, 146, 40];
  blob(g, "#e8dcc8", HAT);
  g.save(); blobPath(g, HAT); g.clip();
  poly(g, "#7a8ad8", [86, 0, 122, 0, 116, 50, 86, 50]);
  poly(g, "#b6b8e4", [120, 0, 138, 0, 132, 50, 114, 50]);
  poly(g, "#ffb060", [168, 0, 200, 0, 200, 50, 166, 50]);
  poly(g, "#ffe0a8", [152, 0, 170, 0, 168, 50, 150, 50]);
  line(g, "#c8b8a8", 5, [148, 2, 148, 44]);
  line(g, "#fff6e0", 2, [150, 2, 150, 44]);
  g.restore();
  // Brim, a thick lip over her brow that juts toward where she looks.
  blob(g, "#c8b8a8", [88, 46, 112, 38, 148, 36, 184, 38, 206, 46, 198, 52, 148, 46, 94, 52]);
  blob(g, "#ffc070", [152, 40, 184, 40, 204, 46, 178, 46]);
  blob(g, "#5a6ab8", [90, 47, 106, 42, 114, 46, 98, 51]);

  // Welding goggles pushed up onto the hat: a wide strap and two round cups flaring with the furnace.
  line(g, "#2a1a2a", 5, [95, 33, 194, 30]);
  line(g, "#5a4a5a", 1, [96, 31, 193, 28]);
  const lens = (x: number, y: number, r: number) => {
    g.fillStyle = "#1e1420"; g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#6a5a6a"; g.beginPath(); g.arc(x, y, r + 1.4, Math.PI * 1.1, Math.PI * 1.7); g.lineTo(x, y); g.fill();
    const lg = g.createLinearGradient(x - r, y - r, x + r, y + r);
    lg.addColorStop(0, "#2a3a9a"); lg.addColorStop(0.5, "#1a9aa8"); lg.addColorStop(1, "#ffb050");
    g.fillStyle = lg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff6e0"; g.beginPath(); g.ellipse(x + r * 0.3, y - r * 0.35, r * 0.3, r * 0.18, -0.6, 0, Math.PI * 2); g.fill();
  };
  lens(130, 30, 8);
  line(g, "#1e1420", 4, [138, 30, 152, 29]);
  lens(163, 29, 7.5);
}

// The mural "lockKeeper": an old lock keeper's portrait in planes of colour beside the lock at sunset.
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

// The face outline from the brim down to the jaw (the beard covers the chin).
const FACE = [96, 42, 142, 42, 162, 52, 166, 76, 162, 104, 146, 132, 120, 140, 94, 132, 78, 104, 74, 76, 78, 52];

export function paintLockKeeper(g: G) {
  const rnd = mulberry32(0x10c4);
  g.lineCap = "round"; g.lineJoin = "round";

  // Sunset sky over the whole wall.
  const sky = g.createLinearGradient(0, 0, 0, 96);
  sky.addColorStop(0, "#2c2f86"); sky.addColorStop(0.45, "#b8407a"); sky.addColorStop(0.8, "#f08a4b"); sky.addColorStop(1, "#ffc864");
  g.fillStyle = sky; g.fillRect(0, 0, 512, 160);

  // The low sun, set right behind the lock's far gates.
  const SX = 392, SY = 70;
  const sun = g.createRadialGradient(SX, SY, 4, SX, SY, 90);
  sun.addColorStop(0, "rgba(255,240,180,1)"); sun.addColorStop(0.25, "rgba(255,214,120,0.75)"); sun.addColorStop(1, "rgba(255,170,90,0)");
  g.fillStyle = sun; g.fillRect(290, 0, 222, 110);
  g.fillStyle = "#fff3c4"; g.beginPath(); g.arc(SX, SY, 15, 0, Math.PI * 2); g.fill();
  // Banded clouds across the sky.
  for (const [x, y, w, c] of [[262, 24, 110, "#d9568a"], [330, 40, 150, "#ec7878"], [244, 50, 80, "#f0866a"], [410, 16, 100, "#8a3c8e"], [440, 56, 70, "#ffb070"], [300, 10, 70, "#6a3488"]] as [number, number, number, string][]) {
    blob(g, c, [x, y + 4, x + w * 0.3, y - 2, x + w * 0.7, y - 3, x + w, y + 3, x + w * 0.6, y + 6, x + w * 0.2, y + 6]);
  }

  // The town below the lock, in plum silhouette against the sun.
  const far = "#6b2f6e";
  poly(g, far, [226, 90, 226, 66, 250, 66, 250, 58, 284, 58, 284, 72, 312, 62, 338, 72, 338, 66, 352, 66, 352, 90]);
  poly(g, far, [430, 90, 430, 70, 448, 62, 466, 70, 466, 64, 490, 64, 490, 58, 512, 58, 512, 90]);
  poly(g, far, [262, 58, 262, 34, 268, 34, 268, 58]);
  poly(g, far, [474, 64, 474, 40, 479, 40, 479, 64]);
  poly(g, "#83407a", [350, 90, 350, 80, 434, 80, 434, 90]);
  g.fillStyle = "#ffcf6e";
  for (let i = 0; i < 8; i++) g.fillRect(232 + i * 14 + (i % 2) * 3, 72 + (i % 3) * 5, 3, 4);
  for (let i = 0; i < 4; i++) g.fillRect(452 + i * 14, 72 + (i % 2) * 6, 3, 4);

  // The lock, seen down its length from the upper gates: towpaths on either side, brick walls
  // and the filled chamber running away to the lower gates, all toward a point under the sun.
  const VX = 392, VY = 88;
  const at = (x: number, slope: number) => VY + (x - VX) * slope;
  // Towpaths (the ground either side of the chamber).
  const path = g.createLinearGradient(0, 88, 0, 160);
  path.addColorStop(0, "#c96a5a"); path.addColorStop(1, "#7a2f52");
  g.fillStyle = path;
  g.fillRect(220, 88, 292, 72);
  // Paving joints on the towpaths, running away to the gates.
  g.globalAlpha = 0.35;
  for (let i = 0; i < 7; i++) {
    const x = 230 + i * 22;
    line(g, "#4a1a40", 1, [x, 160, VX - 40 + (x - 230) * 0.15, 92]);
    const x2 = 512 - i * 14;
    line(g, "#4a1a40", 1, [x2, 160, VX + 36 + (512 - x2) * -0.1, 92]);
  }
  g.globalAlpha = 1;
  // Brick walls: from the coping line down to the waterline.
  const brick = g.createLinearGradient(0, 92, 0, 150);
  brick.addColorStop(0, "#b8483e"); brick.addColorStop(1, "#5c1c38");
  g.fillStyle = brick;
  g.beginPath(); g.moveTo(220, at(220, -0.18)); g.lineTo(358, at(358, -0.18)); g.lineTo(358, at(358, -0.36)); g.lineTo(220, at(220, -0.36)); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(512, at(512, 0.18)); g.lineTo(426, at(426, 0.18)); g.lineTo(426, at(426, 0.36)); g.lineTo(512, at(512, 0.36)); g.closePath(); g.fill();
  // Brick courses, converging like the walls.
  g.globalAlpha = 0.4;
  for (let k = 1; k < 5; k++) {
    const s = -0.18 - k * 0.036;
    line(g, "#3a1030", 1, [220, at(220, s), 358, at(358, s)]);
    line(g, "#3a1030", 1, [512, at(512, -s), 426, at(426, -s)]);
  }
  g.globalAlpha = 1;
  // Coping stones, catching the sun along the chamber's edges.
  g.lineCap = "butt";
  line(g, "#ffd7a0", 3, [220, at(220, -0.18), 358, at(358, -0.18)]);
  line(g, "#ffd7a0", 3, [512, at(512, 0.18), 426, at(426, 0.18)]);
  g.lineCap = "round";

  // The chamber full of water, mirroring the sky, the sun's glitter running toward us.
  const water = g.createLinearGradient(0, 96, 0, 160);
  water.addColorStop(0, "#ffc070"); water.addColorStop(0.3, "#e0607a"); water.addColorStop(0.75, "#5a3590"); water.addColorStop(1, "#262a74");
  g.fillStyle = water;
  g.beginPath(); g.moveTo(358, at(358, -0.36)); g.lineTo(426, at(426, 0.36)); g.lineTo(512, at(512, 0.36)); g.lineTo(512, 160); g.lineTo(220, 160); g.lineTo(220, at(220, -0.36)); g.closePath(); g.fill();
  // Reflections of the walls, dark along each side.
  g.globalAlpha = 0.5;
  poly(g, "#3a1440", [220, at(220, -0.36), 358, at(358, -0.36), 352, 104, 220, 150]);
  poly(g, "#3a1440", [512, at(512, 0.36), 426, at(426, 0.36), 432, 104, 512, 138]);
  g.globalAlpha = 1;

  // The lower gates: two dark timber leaves meeting in the middle, white-capped.
  poly(g, "#2a1636", [358, 80, 392, 82, 392, 101, 358, 101]);
  poly(g, "#1e1030", [392, 82, 426, 80, 426, 101, 392, 101]);
  line(g, "#4a2c5c", 1, [360, 87, 424, 87]); line(g, "#4a2c5c", 1, [360, 94, 424, 94]);
  line(g, "#fff2d6", 1.6, [358, 80, 392, 82, 426, 80]);
  // Their balance beams swing out over the towpaths: black with white ends.
  const beam = (x0: number, y0: number, x1: number, y1: number, w: number, tip: number) => {
    g.lineCap = "butt";
    line(g, "#141020", w, [x0, y0, x1, y1]);
    line(g, "#ffffff", w, [x0 + (x1 - x0) * tip, y0 + (y1 - y0) * tip, x1, y1]);
    line(g, "#ffd08a", w * 0.3, [x0, y0 - w * 0.35, x1, y1 - w * 0.35]);
    g.lineCap = "round";
  };
  beam(362, 81, 292, 87, 5, 0.78);
  beam(422, 81, 494, 87, 5, 0.78);
  // Paddle gear posts on the gates.
  for (const x of [366, 418]) { poly(g, "#141020", [x - 2, 72, x + 2, 72, x + 2, 81, x - 2, 81]); poly(g, "#ffffff", [x - 2, 72, x + 2, 72, x + 2, 74, x - 2, 74]); }
  // The gates' reflection.
  g.globalAlpha = 0.6;
  poly(g, "#2a1636", [358, 101, 426, 101, 426, 112, 358, 112]);
  g.globalAlpha = 1;

  // Sun glitter: a column of bright dashes widening toward us.
  for (let i = 0; i < 70; i++) {
    const t = rnd(), y = 102 + t * 58, half = 6 + t * 40;
    const x = VX + (rnd() - 0.5) * 2 * half * (0.4 + rnd() * 0.6), w = 2 + t * 10 * rnd() + 1;
    line(g, ["#fff3c4", "#ffd27a", "#ff9a6a"][i % 3], 1 + t, [x - w / 2, y, x + w / 2, y]);
  }
  // Cooler ripples across the near water.
  for (let i = 0; i < 40; i++) {
    const t = rnd(), y = 110 + t * 50, x = 240 + rnd() * 260, w = 4 + t * 12;
    if (Math.abs(x - VX) < 20 + t * 30) continue;
    line(g, i % 2 ? "#8a5ab8" : "#e0709a", 1, [x, y, x + w, y]);
  }

  // The lock keeper's cottage on the left towpath, a lamp lit in its window.
  poly(g, "#5a2448", [296, 90, 296, 72, 316, 62, 336, 72, 336, 90]);
  poly(g, "#3a1638", [292, 73, 316, 59, 340, 73, 336, 74, 316, 63, 296, 74]);
  poly(g, "#3a1638", [324, 66, 324, 56, 330, 56, 330, 70]);
  g.fillStyle = "#ffd070"; g.fillRect(302, 78, 7, 6); g.fillRect(322, 78, 7, 6);
  // Bollards on the near towpaths.
  for (const [x, y, s] of [[250, 116, 1.3], [494, 118, 1.3], [330, 98, 0.7]]) {
    blob(g, "#141020", [x - 4 * s, y, x - 3 * s, y - 8 * s, x + 3 * s, y - 8 * s, x + 4 * s, y]);
    poly(g, "#f4f0e6", [x - 4 * s, y - 6 * s, x + 4 * s, y - 6 * s, x + 4 * s, y - 4.5 * s, x - 4 * s, y - 4.5 * s]);
  }
  // The near upper-gate beam crossing the foreground, with a red windlass left on it.
  g.lineCap = "butt";
  line(g, "#141020", 9, [452, 160, 512, 140]);
  line(g, "#ffffff", 9, [452, 160, 468, 154.7]);
  line(g, "#ffd08a", 2.5, [452, 157, 512, 137]);
  g.lineCap = "round";
  line(g, "#e0302e", 3, [476, 146, 488, 136, 500, 138]);
  line(g, "#e0302e", 3, [488, 136, 490, 126]);
  line(g, "#ff8a6a", 1, [477, 145, 488, 135.5, 499, 137.5]);

  // The portrait sits on a deep blue disc, the way muralists ground a head.
  const disc = g.createRadialGradient(120, 70, 20, 120, 82, 128);
  disc.addColorStop(0, "#2a5fb8"); disc.addColorStop(0.7, "#1d3486"); disc.addColorStop(1, "#151e5e");
  g.fillStyle = disc; g.beginPath(); g.arc(118, 82, 112, 0, Math.PI * 2); g.fill();
  // Fine rays radiating in the disc.
  g.globalAlpha = 0.18;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    poly(g, i % 2 ? "#5fb4e8" : "#0f1650", [118, 82, 118 + Math.cos(a) * 120, 82 + Math.sin(a) * 120, 118 + Math.cos(a + 0.13) * 120, 82 + Math.sin(a + 0.13) * 120]);
  }
  g.globalAlpha = 1;
  g.strokeStyle = "#ffc864"; g.lineWidth = 3; g.beginPath(); g.arc(118, 82, 110, -0.9, 0.95); g.stroke();

  // Shoulders: a teal work jacket with a red neckerchief.
  blob(g, "#145a6a", [4, 170, 8, 132, 40, 116, 78, 112, 160, 112, 196, 116, 230, 132, 236, 170]);
  poly(g, "#1f8290", [150, 116, 196, 118, 226, 136, 232, 160, 182, 160]);
  poly(g, "#3fb6b0", [196, 122, 222, 138, 228, 160, 214, 160]);
  poly(g, "#0c3446", [10, 160, 20, 130, 48, 118, 70, 128, 60, 160]);
  // Collar points.
  poly(g, "#0f4656", [70, 116, 96, 124, 86, 148]);
  poly(g, "#58c8bc", [168, 116, 142, 124, 152, 148]);
  // Neckerchief, peeping out at the throat beside the beard.
  poly(g, "#d8283e", [86, 120, 152, 120, 146, 136, 92, 136]);
  poly(g, "#ff5a4e", [130, 122, 152, 120, 146, 134]);

  // Ears.
  blob(g, "#c83a6a", [74, 66, 64, 62, 60, 76, 66, 94, 78, 98]);
  blob(g, "#5b2a86", [70, 70, 66, 78, 72, 90]);
  blob(g, "#ff9b52", [164, 66, 174, 62, 178, 76, 172, 94, 160, 98]);
  blob(g, "#d24a5a", [168, 70, 172, 78, 166, 90]);

  // The face: an orange ground, then planes of magenta, violet and blue in shadow (left) and
  // gold and cream where the sunset strikes it (right), all clipped to the face outline.
  g.save();
  blobPath(g, FACE); g.clip();
  g.fillStyle = "#ec7a3c"; g.fillRect(60, 30, 120, 120);
  poly(g, "#c6386c", [60, 40, 104, 40, 98, 60, 92, 84, 100, 104, 90, 130, 60, 130]);         // left cheek and temple
  poly(g, "#6a2a8e", [60, 40, 86, 40, 82, 62, 78, 90, 86, 116, 60, 120]);                    // far left edge
  poly(g, "#ffb25c", [128, 44, 168, 44, 170, 64, 152, 70, 132, 60]);                          // right brow
  poly(g, "#ffd27e", [146, 72, 170, 70, 168, 96, 150, 92]);                                   // right cheekbone
  poly(g, "#f59448", [124, 86, 152, 92, 166, 100, 150, 112, 128, 104]);                       // right cheek
  poly(g, "#e3566a", [92, 86, 112, 92, 110, 108, 92, 104]);                                   // left cheek apple
  poly(g, "#ff9850", [100, 44, 128, 44, 132, 58, 110, 60]);                                   // forehead
  poly(g, "#ffd88c", [112, 46, 132, 46, 134, 54, 116, 54]);                                   // forehead light
  // Shade under the brim.
  g.globalAlpha = 0.75;
  poly(g, "#3a2378", [60, 40, 180, 40, 180, 50, 150, 52, 120, 49, 90, 52, 60, 52]);
  g.globalAlpha = 1;
  // Wrinkles across the brow.
  g.globalAlpha = 0.55;
  curve(g, "#8a2a6a", 1.4, 100, 54, 118, 50, 136, 54);
  curve(g, "#8a2a6a", 1.2, 104, 58, 120, 55, 134, 58);
  g.globalAlpha = 1;
  // Eye sockets.
  blob(g, "#7a2a7e", [86, 64, 98, 60, 110, 64, 108, 72, 96, 74, 86, 72]);
  blob(g, "#b04060", [128, 64, 140, 60, 154, 64, 152, 72, 140, 74, 128, 72]);
  // Nose: a light bridge plane, a magenta shadow side and a bulbous tip.
  poly(g, "#ffc070", [118, 62, 126, 62, 132, 86, 124, 92]);
  poly(g, "#b83a6e", [112, 64, 118, 62, 122, 92, 108, 92]);
  blob(g, "#f07a48", [106, 90, 112, 84, 122, 84, 132, 84, 138, 90, 134, 98, 120, 100, 106, 98]);
  blob(g, "#ffcc80", [120, 86, 130, 86, 132, 92, 124, 93]);
  blob(g, "#5b2a86", [108, 96, 114, 93, 118, 98, 112, 100]);
  blob(g, "#7a2a6a", [124, 98, 130, 94, 134, 98, 128, 100]);
  // Nasolabial folds.
  curve(g, "#9a2e66", 1.5, 106, 96, 100, 104, 100, 112);
  curve(g, "#b8465e", 1.5, 136, 96, 142, 104, 142, 112);
  g.restore();

  // Eyes: almond-shaped and creased by a smile, pale blue irises glancing toward the lock.
  const eye = (cx: number, out: number) => {
    const x0 = cx - 8, x1 = cx + 8;
    const almond = () => { g.beginPath(); g.moveTo(x0, 68); g.quadraticCurveTo(cx, 62.5, x1, 67.5); g.quadraticCurveTo(cx, 72, x0, 68); g.closePath(); };
    // Under-eye bag and the lid fold, in the face's shadow colours.
    curve(g, "#9a2e66", 1.2, x0 + 1, 72.5, cx, 75.5, x1 - 1, 72);
    curve(g, "#8a2a6a", 1.4, x0 - 1, 65.5, cx, 60.5, x1 + 1, 65);
    g.fillStyle = "#fff1dc"; almond(); g.fill();
    g.save(); almond(); g.clip();
    g.fillStyle = "#3fa6e6"; g.beginPath(); g.arc(cx + 1.6, 67.2, 3.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1e6fb8"; g.beginPath(); g.arc(cx + 1.6, 65.4, 3.6, Math.PI, 0); g.fill();
    g.fillStyle = "#14123a"; g.beginPath(); g.arc(cx + 1.6, 67.2, 1.7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(cx + 2.8, 66.2, 0.9, 0, Math.PI * 2); g.fill();
    g.restore();
    // Upper lid, heavy and hooded toward the outer corner; lower lid lifted by the smile.
    curve(g, "#22103a", 2, x0 - 0.5, 68.2, cx, 62.6, x1 + 0.5, 67.8);
    curve(g, "#7a2458", 1, x0 + 1, 69, cx, 71.4, x1 - 1, 68.6);
    // Crow's feet fanning from the outer corner.
    const ox = out < 0 ? x0 - 1 : x1 + 1;
    for (const [dy, ey] of [[-1, -3], [1, 0.5], [3, 4]]) curve(g, "#9a2e66", 0.9, ox, 68 + dy, ox + out * 2.5, 68 + dy + ey * 0.3, ox + out * 5, 68 + dy + ey);
  };
  eye(97, -1);
  eye(141, 1);

  // Bushy white eyebrows: a soft mass, then hairs sweeping outward from the inner ends.
  for (const [xi, xo] of [[110, 82], [128, 157]]) {
    const s = xo > xi ? 1 : -1, xm = xi + (xo - xi) * 0.4;
    blob(g, "#e9e2f4", [xi, 61, xm, 55.5, xo, 59, xo + s * 1, 63, xm, 60.5, xi, 63]);
    for (let i = 0; i < 18; i++) {
      const t = i / 17, x = xi + (xo - xi) * t, y = 61 - Math.sin(t * Math.PI * 0.9) * 3.5 + rnd() * 2;
      curve(g, ["#ffffff", "#c8b8e6", "#fff3d0"][i % 3], 1.3, x - s * 2, y + 1.5, x + s * 2, y - 1.5, x + s * (5 + rnd() * 3), y - 0.5 + t * 3);
    }
  }

  // The beard: a white mass with lilac and blue shadow planes, hanging off the jaw.
  const BEARD = [72, 90, 80, 106, 96, 104, 120, 100, 144, 104, 160, 106, 168, 90, 172, 116, 162, 146, 140, 164, 100, 164, 78, 146, 68, 116];
  blob(g, "#efe8f2", BEARD);
  g.save(); blobPath(g, BEARD); g.clip();
  poly(g, "#b6a2d8", [60, 90, 92, 100, 96, 130, 104, 170, 60, 170]);
  poly(g, "#7f86d0", [60, 100, 80, 110, 84, 140, 90, 170, 60, 170]);
  poly(g, "#fff6dc", [134, 104, 170, 98, 176, 130, 150, 150, 138, 130]);
  poly(g, "#d9cdea", [104, 128, 134, 128, 140, 170, 100, 170]);
  // Strands.
  for (let i = 0; i < 150; i++) {
    const x = 70 + rnd() * 100, y = 102 + rnd() * 56;
    const left = x < 112, c = left ? ["#8f8ad6", "#c9b8e6", "#ffffff"][i % 3] : ["#ffffff", "#ffe6b0", "#c9b8e6"][i % 3];
    const lean = (x - 120) * 0.12;
    curve(g, c, 1.1, x, y, x + lean * 0.5, y + 6, x + lean + (rnd() - 0.5) * 3, y + 12 + rnd() * 6);
  }
  g.restore();
  // A smiling lower lip under the moustache.
  blob(g, "#d24868", [108, 112, 120, 114, 132, 112, 128, 117, 120, 119, 112, 117]);
  blob(g, "#ff8a8a", [114, 114.5, 122, 115, 126, 115.5, 120, 117]);
  curve(g, "#4a163e", 1.2, 107, 111.5, 120, 114.5, 133, 111.5);
  // Walrus moustache: two heavy wings drooping from under the nose.
  const wing = (s: number) => {
    blob(g, "#f8f2f6", [120, 97, 120 + s * 12, 95, 120 + s * 28, 100, 120 + s * 37, 113, 120 + s * 30, 114, 120 + s * 18, 109, 120, 108]);
  };
  wing(-1); wing(1);
  blob(g, "#a89ad4", [94, 106, 104, 103, 114, 105, 104, 110, 90, 113]);
  blob(g, "#fff0c8", [126, 99, 140, 100, 150, 108, 138, 104]);
  for (let i = 0; i < 40; i++) {
    const s = i % 2 ? 1 : -1, t = rnd(), x = 120 + s * (6 + t * 30), y = 101 + t * 11;
    curve(g, s < 0 ? (i % 4 ? "#b9a6d6" : "#ffffff") : (i % 4 ? "#fff0c8" : "#c9b8e6"), 1, 120 + s * 2, 99 + t * 3, x - s * 5, y - 2, x, y + 2);
  }

  // White hair curling out from under the cap above each ear.
  for (const s of [-1, 1]) {
    const x = s < 0 ? 74 : 164;
    blob(g, "#ebe4f4", [x - s * 2, 46, x + s * 8, 50, x + s * 7, 62, x + s * 1, 66, x - s * 4, 58]);
    for (let i = 0; i < 12; i++) {
      const y = 48 + rnd() * 12, x2 = x - s * 2 + rnd() * 4;
      curve(g, i % 3 ? "#ffffff" : "#a99ad6", 1, x2, y, x2 + s * (2 + rnd() * 3), y + 3, x2 + s * (3 + rnd() * 5), y + 4 + rnd() * 4);
    }
  }

  // The flat cap: a tweed crown in plum and violet, a band and a short brim over the brow.
  blob(g, "#4a2466", [64, 48, 60, 30, 84, 12, 120, 6, 160, 10, 184, 26, 180, 46, 120, 44]);
  g.save(); blobPath(g, [64, 48, 60, 30, 84, 12, 120, 6, 160, 10, 184, 26, 180, 46, 120, 44]); g.clip();
  poly(g, "#7a3a8e", [110, 0, 190, 0, 190, 40, 140, 36, 118, 20]);
  poly(g, "#b0569a", [130, 4, 170, 6, 184, 24, 156, 22]);
  poly(g, "#2c1650", [50, 0, 90, 0, 84, 50, 50, 50]);
  // Tweed flecks.
  g.globalAlpha = 0.55;
  for (let i = 0; i < 120; i++) {
    const x = 60 + rnd() * 126, y = 6 + rnd() * 42, a = rnd() * Math.PI;
    line(g, ["#d878b8", "#1e0c38", "#f0a0c8", "#6a3aa0"][i % 4], 1, [x, y, x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6]);
  }
  g.globalAlpha = 1;
  // The crease where the crown snaps onto the brim.
  curve(g, "#1e0c38", 2, 66, 40, 120, 30, 180, 38);
  g.restore();
  // Brim.
  blob(g, "#2e1452", [62, 46, 90, 38, 120, 36, 152, 38, 182, 44, 176, 54, 120, 50, 66, 54]);
  blob(g, "#7c4498", [128, 40, 160, 40, 178, 46, 150, 46]);
  curve(g, "#1a0a30", 1.6, 66, 53, 120, 47, 176, 53);
}

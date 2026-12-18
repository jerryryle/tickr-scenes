// The mural "nightShift": shift change at the lamplit mill gates at night, under a moon and the steam of the stacks.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function poly(g: G, fill: string, p: number[]) {
  g.fillStyle = fill;
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath(); g.fill();
}
function line(g: G, col: string, w: number, p: number[]) {
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
}
function disc(g: G, fill: string, x: number, y: number, r: number) {
  g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
// A soft round glow of light, fading to nothing at radius r, squashed to sy high.
function glow(g: G, x: number, y: number, r: number, rgb: string, a: number, sy = 1) {
  g.save(); g.translate(x, y); g.scale(1, sy);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
  q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.35, `rgba(${rgb},${a * 0.45})`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
}

const GROUND = 104; // Where the yard wall meets the street.
const SODIUM = "255,160,60";
const NIGHT = "#071219";

// A worker in silhouette, feet at (x, y), h tall, walking towards dir (1 right, -1 left), at
// stride phase s (-1 to 1), in a hard hat with a lunch pail in the trailing hand, rimmed with
// lamplight on the side facing a lamp at lx and casting a long shadow away from it.
function worker(g: G, x: number, y: number, h: number, dir: number, s: number, lx: number) {
  const away = x - lx, len = Math.min(64, 10 + Math.abs(away) * 0.55), sd = away >= 0 ? 1 : -1;
  g.fillStyle = "rgba(2,6,10,0.6)";
  g.beginPath(); g.moveTo(x - h * 0.08, y); g.lineTo(x + h * 0.08, y);
  g.lineTo(x + sd * len, y + 3 + len * 0.12); g.lineTo(x + sd * len - sd * h * 0.12, y + 5 + len * 0.14); g.closePath(); g.fill();
  const rim = lx > x ? 1 : -1;
  for (const pass of [0, 1]) {
    // Pass 0 lays a rim of lamplight a little towards the lamp; pass 1 the dark figure over it.
    const c = pass ? NIGHT : "#ffb45a";
    g.save(); g.translate(x + (pass ? 0 : rim * 0.9), y - (pass ? 0 : 0.4)); g.scale(dir * h, h);
    g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = c; g.fillStyle = c;
    // Legs, with shoes.
    g.lineWidth = 0.075;
    g.beginPath(); g.moveTo(0, -0.47); g.lineTo(0.13 * s, -0.03); g.lineTo(0.13 * s + 0.06, -0.02); g.stroke();
    g.beginPath(); g.moveTo(-0.01, -0.47); g.lineTo(-0.13 * s, -0.03); g.lineTo(-0.13 * s + 0.06, -0.02); g.stroke();
    // A work jacket.
    g.beginPath(); g.moveTo(-0.08, -0.79); g.lineTo(0.06, -0.8); g.lineTo(0.085, -0.64); g.lineTo(0.07, -0.45); g.lineTo(-0.08, -0.45); g.lineTo(-0.095, -0.66); g.closePath(); g.fill();
    // The leading arm swinging.
    g.lineWidth = 0.055;
    g.beginPath(); g.moveTo(0.02, -0.76); g.lineTo(0.06 + 0.05 * s, -0.62); g.lineTo(0.09 + 0.06 * s, -0.5); g.stroke();
    // The trailing arm and the pail with its handle.
    g.beginPath(); g.moveTo(-0.04, -0.76); g.lineTo(-0.1, -0.62); g.lineTo(-0.12, -0.52); g.stroke();
    g.lineWidth = 0.02;
    g.beginPath(); g.moveTo(-0.175, -0.46); g.quadraticCurveTo(-0.12, -0.56, -0.065, -0.46); g.stroke();
    g.beginPath(); g.moveTo(-0.18, -0.47); g.lineTo(-0.06, -0.47); g.lineTo(-0.07, -0.37); g.lineTo(-0.17, -0.37); g.closePath(); g.fill();
    // Neck, head and the hard hat with its short brim.
    g.lineWidth = 0.045;
    g.beginPath(); g.moveTo(0.005, -0.79); g.lineTo(0.015, -0.85); g.stroke();
    g.beginPath(); g.arc(0.02, -0.9, 0.052, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(0.015, -0.925, 0.066, 0.06, 0, Math.PI, TAU); g.fill();
    g.lineWidth = 0.022;
    g.beginPath(); g.moveTo(-0.06, -0.925); g.lineTo(0.1, -0.925); g.stroke();
    g.restore();
  }
}

export function paintNightShift(g: G) {
  const rnd = mulberry32(0x5f1f7);
  g.lineCap = "round"; g.lineJoin = "round";

  // Night sky: deep blue at the top, a sulphur-green haze over the mill.
  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#08162a"); sky.addColorStop(0.45, "#11304a"); sky.addColorStop(0.8, "#1e4a50"); sky.addColorStop(1, "#2e5a4e");
  g.fillStyle = sky; g.fillRect(0, 0, 512, GROUND);
  for (let i = 0; i < 40; i++) {
    const x = rnd() * 512, y = rnd() * 40;
    g.fillStyle = rnd() < 0.3 ? "#e8f0ff" : "#8aa4c0"; g.fillRect(x, y, 1, 1);
  }
  // The moon over the stacks.
  const MX = 452, MY = 22;
  glow(g, MX, MY, 70, "180,210,230", 0.35);
  const moon = g.createRadialGradient(MX - 3, MY - 3, 1, MX, MY, 11);
  moon.addColorStop(0, "#fbf8e6"); moon.addColorStop(0.8, "#e8ecd8"); moon.addColorStop(1, "#c8d4c4");
  disc(g, "#fff", MX, MY, 0); g.fillStyle = moon; g.beginPath(); g.arc(MX, MY, 11, 0, TAU); g.fill();
  g.globalAlpha = 0.2;
  disc(g, "#8aa0a0", MX - 3, MY - 2, 3.5); disc(g, "#8aa0a0", MX + 4, MY + 3, 2.5); disc(g, "#8aa0a0", MX - 1, MY + 5, 2);
  g.globalAlpha = 1;

  // Stacks and the steam they let out, drifting right and lit by the moon.
  const stack = "#0c1e28";
  for (const [x, top, w] of [[72, 12, 10], [104, 20, 8], [356, 14, 10], [392, 24, 8]]) {
    poly(g, stack, [x, 60, x + 1, top, x + w - 1, top, x + w, 60]);
    line(g, "#2c4a50", 1, [x + w - 1.5, top + 2, x + w - 0.5, 58]);
    line(g, "#1a3038", 2, [x + 0.5, top + 4, x + w - 0.5, top + 4]);
  }
  for (const [x0, y0, n] of [[77, 10, 9], [108, 18, 5], [361, 12, 8], [396, 22, 5]]) {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 11 + rnd() * 4, y = y0 - 3 - i * 1.3 + rnd() * 3, r = 7 + i * 1.8, a = 0.8 * (1 - (i / n) * 0.6);
      glow(g, x, y + r * 0.25, r, "70,100,112", a, 0.75);
      glow(g, x - r * 0.15, y - r * 0.2, r * 0.8, "200,215,220", a * 0.8, 0.75);
    }
  }
  g.globalAlpha = 1;

  // The mill: long sheds with saw-tooth roofs, a tall house over the gate.
  const mill = "#0e2630", millLit = "#24444a";
  poly(g, mill, [0, GROUND, 0, 56, 20, 44, 20, 56, 40, 44, 40, 56, 60, 44, 60, 56, 80, 44, 80, 56, 100, 44, 100, 56, 120, 44, 120, 56, 176, 56, 176, GROUND]);
  poly(g, mill, [176, GROUND, 176, 40, 250, 28, 324, 40, 324, GROUND]);
  poly(g, mill, [324, GROUND, 324, 54, 344, 42, 344, 54, 364, 42, 364, 54, 384, 42, 384, 54, 404, 42, 404, 54, 424, 42, 424, 54, 444, 42, 444, 54, 512, 54, 512, GROUND]);
  for (let x = 0; x < 120; x += 20) line(g, millLit, 1, [x, 56, x + 20, 44]);
  for (let x = 324; x < 444; x += 20) line(g, millLit, 1, [x, 54, x + 20, 42]);
  line(g, millLit, 1, [176, 40, 250, 28, 324, 40]);
  // Rows of tall lit windows, warm, with mullions; a few dark.
  const bank = (x0: number, y0: number, cols: number, rows: number, dx: number, dy: number, w: number, hh: number) => {
    glow(g, x0 + cols * dx / 2, y0 + rows * dy / 2, cols * dx * 0.6, "255,170,80", 0.22, 0.45);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = x0 + c * dx, y = y0 + r * dy, on = rnd() < 0.82;
      if (!on) { g.fillStyle = "#142e36"; g.fillRect(x, y, w, hh); continue; }
      const q = g.createLinearGradient(0, y, 0, y + hh);
      q.addColorStop(0, "#ffd890"); q.addColorStop(1, "#f08a3a");
      g.fillStyle = q; g.fillRect(x, y, w, hh);
      line(g, "rgba(60,30,20,0.6)", 0.8, [x + w / 2, y, x + w / 2, y + hh]);
      line(g, "rgba(60,30,20,0.6)", 0.8, [x, y + hh / 2, x + w, y + hh / 2]);
    }
  };
  bank(8, 62, 10, 2, 16, 14, 8, 9);
  bank(334, 60, 11, 2, 16, 14, 8, 9);
  bank(194, 46, 8, 1, 15, 12, 7, 8);

  // The yard wall, low brick, with a coping lit along its top.
  poly(g, "#1a2a2c", [0, GROUND, 0, 90, 196, 90, 196, GROUND]);
  poly(g, "#1a2a2c", [304, GROUND, 304, 90, 512, 90, 512, GROUND]);
  line(g, "#3e5650", 1.4, [0, 90, 196, 90]); line(g, "#3e5650", 1.4, [304, 90, 512, 90]);
  g.globalAlpha = 0.35;
  for (let y = 93; y < GROUND; y += 4) for (let x = (y % 8 ? 0 : 6); x < 512; x += 12) if (x < 196 || x > 304) line(g, "#0a1418", 0.7, [x, y, x, y + 4]);
  g.globalAlpha = 1;

  // Through the gate the yard is floodlit.
  const yard = g.createLinearGradient(0, 64, 0, GROUND);
  yard.addColorStop(0, "#2a3e3a"); yard.addColorStop(0.6, "#b0763a"); yard.addColorStop(1, "#f0b060");
  g.fillStyle = yard; g.fillRect(212, 64, 76, GROUND - 64);
  poly(g, "#1a2a2c", [212, 80, 240, 80, 240, 64, 212, 64]);
  poly(g, "#20302e", [262, 76, 288, 76, 288, 64, 262, 64]);

  // The gate: brick piers, an iron arch with a blank plaque, and open gate leaves.
  const brick = "#3a2420", brickLit = "#8a4a30";
  for (const px of [196, 288]) {
    poly(g, brick, [px, GROUND, px, 62, px + 16, 62, px + 16, GROUND]);
    poly(g, "#4a302a", [px - 2, 62, px + 18, 62, px + 18, 58, px - 2, 58]);
    const inner = px === 196 ? px + 16 : px;
    line(g, brickLit, 2, [inner + (px === 196 ? -1 : 1), 62, inner + (px === 196 ? -1 : 1), GROUND]);
  }
  g.strokeStyle = "#0a1418"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(212, 64); g.quadraticCurveTo(250, 38, 288, 64); g.stroke();
  g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(212, 70); g.quadraticCurveTo(250, 46, 288, 70); g.stroke();
  for (let x = 218; x < 286; x += 6) {
    const t = (x - 212) / 76, yTop = 64 - 52 * t * (1 - t) * 1.0;
    line(g, "#0a1418", 0.8, [x, yTop, x, yTop + 6]);
  }
  poly(g, "#0a1418", [236, 44, 264, 44, 264, 54, 236, 54]);
  poly(g, "#5a7a70", [238, 46, 262, 46, 262, 52, 238, 52]);
  // The gate leaves swung back against the wall.
  for (const [x0, x1] of [[172, 196], [304, 328]]) {
    line(g, "#0a1418", 1.4, [x0, 70, x1, 70]); line(g, "#0a1418", 1.4, [x0, GROUND - 2, x1, GROUND - 2]);
    for (let x = x0; x <= x1; x += 3) line(g, "#0a1418", 1, [x, 66, x, GROUND - 2]);
  }

  // The gatehouse, its window bright, the guard at his desk.
  poly(g, "#22302c", [380, GROUND, 380, 70, 436, 70, 436, GROUND]);
  poly(g, "#0e1a1c", [376, 70, 440, 70, 436, 64, 380, 64]);
  const gh = g.createLinearGradient(0, 76, 0, 96);
  gh.addColorStop(0, "#f8f0b8"); gh.addColorStop(1, "#d8c070");
  g.fillStyle = gh; g.fillRect(388, 76, 40, 18);
  poly(g, "#2a3428", [404, 96, 404, 84, 407, 80, 411, 80, 413, 84, 413, 96]);
  disc(g, "#2a3428", 409, 79, 3);
  line(g, "#2a3428", 1, [408, 76, 408, 94]);
  glow(g, 408, 104, 60, "240,220,140", 0.3, 0.35);

  // The street: wet asphalt, darkest near.
  const road = g.createLinearGradient(0, GROUND, 0, 160);
  road.addColorStop(0, "#1a2c30"); road.addColorStop(1, "#060e12");
  g.fillStyle = road; g.fillRect(0, GROUND, 512, 56);
  line(g, "#2a3c3a", 1, [0, GROUND + 0.5, 512, GROUND + 0.5]);
  // Pools of sodium light: out of the gate, and under two street lamps.
  glow(g, 250, GROUND + 6, 120, SODIUM, 0.85, 0.35);
  glow(g, 250, GROUND + 18, 70, "255,200,120", 0.5, 0.4);
  for (const lx of [64, 490]) glow(g, lx, 142, 90, SODIUM, 0.7, 0.3);
  // The lamps' reflections smeared down the wet street.
  for (const [x, a] of [[76, 0.45], [478, 0.45], [204, 0.35], [296, 0.35], [408, 0.25]] as [number, number][]) glow(g, x, 134, 9, "255,180,90", a, 3.2);
  // Lamps: globes on the gate piers, and two street lamps on posts.
  for (const px of [204, 296]) {
    glow(g, px, 50, 40, SODIUM, 0.75);
    line(g, "#0a1418", 2, [px, 58, px, 52]);
    disc(g, "#ffe0a0", px, 49, 4);
    disc(g, "#fff8e0", px - 1, 48, 2);
  }
  for (const lx of [64, 490]) {
    line(g, "#04090c", 2.6, [lx, 152, lx, 66]);
    line(g, "#04090c", 2, [lx, 66, lx + (lx < 256 ? 10 : -10), 62]);
    const hx = lx + (lx < 256 ? 12 : -12);
    glow(g, hx, 66, 46, SODIUM, 0.75);
    poly(g, "#04090c", [hx - 6, 66, hx + 6, 66, hx + 3, 61, hx - 3, 61]);
    g.fillStyle = "#ffd890"; g.beginPath(); g.ellipse(hx, 66.5, 5, 1.8, 0, 0, Math.PI); g.fill();
    // The cone of light falling from it.
    g.globalAlpha = 0.07;
    poly(g, "#ffc070", [hx - 4, 67, hx + 4, 67, hx + 34, 152, hx - 34, 152]);
    g.globalAlpha = 1;
  }

  // The shifts: the day shift streams out of the gate, the night shift walks in.
  const crowd: [number, number, number, number, number, number][] = [
    // x, feet y, height, direction, stride, nearest lamp x
    [238, 108, 19, -1, 0.6, 250], [247, 109, 19, -1, -0.5, 250], [262, 109, 19, 1, 0.4, 250],
    [222, 116, 22, -1, -0.7, 250], [205, 124, 25, -1, 0.7, 204], [216, 127, 26, -1, -0.4, 204],
    [182, 136, 29, -1, 0.6, 204], [150, 148, 34, -1, -0.6, 64], [276, 122, 24, 1, 0.6, 296],
    [300, 114, 22, -1, 0.5, 296], [330, 124, 26, -1, -0.6, 296], [344, 127, 27, -1, 0.4, 296],
    [380, 140, 32, -1, -0.7, 490], [436, 154, 37, -1, 0.6, 490], [86, 130, 30, 1, -0.6, 64],
  ];
  crowd.sort((a, b) => a[1] - b[1]);
  for (const [x, y, h, dir, s, lx] of crowd) worker(g, x, y, h, dir, s, lx);
}

// The mural "blastFurnace": Steelton's blast furnace at dusk, its cast house glowing as iron is tapped.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
// The ground line, the furnace's centre and the top of its shell.
const GY = 136, FX = 340, FT = 30;
const INK = "#1a1030", HOT = "#ffd27a";

// A billow of steam: the puffs are filled as one mass whose colour runs from lavender on top to the
// furnace's orange underneath, then each puff gets a shadow to its lower right and a pale crown up
// and to the left so the billows read as rounded forms.
function plume(g: G, pts: [number, number, number][], top: number, bottom: number, warm: boolean) {
  g.beginPath();
  for (const [x, y, r] of pts) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  const vg = g.createLinearGradient(0, top, 0, bottom);
  vg.addColorStop(0, "#9a86b8"); vg.addColorStop(0.35, "#b87a9c");
  vg.addColorStop(0.75, warm ? "#e8785a" : "#b0607e"); vg.addColorStop(1, warm ? "#ffb060" : "#8a4a78");
  g.fillStyle = vg; g.fill();
  g.save(); g.clip();
  g.fillStyle = "rgba(60,24,80,0.2)"; g.beginPath();
  for (const [x, y, r] of pts) { const cx = x + r * 0.4, cy = y + r * 0.35; g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU); }
  g.fill();
  for (const [x, y, r] of pts) {
    const cx = x - r * 0.22, cy = y - r * 0.3, cr = r * 0.8;
    const t = (y - top) / (bottom - top), low = warm && t > 0.6;
    const cg = g.createRadialGradient(cx - cr * 0.3, cy - cr * 0.3, 0, cx, cy, cr);
    cg.addColorStop(0, low ? "rgba(255,214,160,0.9)" : "rgba(255,222,236,0.8)");
    cg.addColorStop(1, low ? "rgba(255,150,90,0)" : "rgba(230,160,190,0)");
    g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill();
  }
  g.restore();
}

// A domed hot-blast stove: a tall cylinder dark on its left, rimmed with sky light on its right and
// warmed near the ground.
function stove(g: G, x: number, w: number, top: number) {
  const sg = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  sg.addColorStop(0, "#140c24"); sg.addColorStop(0.55, "#33204a"); sg.addColorStop(0.86, "#8a4660"); sg.addColorStop(1, "#24162e");
  g.fillStyle = sg; g.beginPath();
  g.moveTo(x - w / 2, GY); g.lineTo(x - w / 2, top + w / 2);
  g.arc(x, top + w / 2, w / 2, Math.PI, TAU); g.lineTo(x + w / 2, GY); g.closePath(); g.fill();
  g.strokeStyle = "rgba(10,6,20,0.45)"; g.lineWidth = 1; g.beginPath();
  for (let y = top + w / 2 + 10; y < GY; y += 12) { g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); }
  g.stroke();
  const wg = g.createLinearGradient(0, GY - 46, 0, GY);
  wg.addColorStop(0, "rgba(255,120,60,0)"); wg.addColorStop(1, "rgba(255,130,60,0.5)");
  g.fillStyle = wg; g.fillRect(x - w / 2, GY - 46, w, 46);
  g.strokeStyle = "rgba(255,180,160,0.6)"; g.lineWidth = 1.1; g.beginPath();
  g.moveTo(x + w / 2 - 0.7, GY); g.lineTo(x + w / 2 - 0.7, top + w / 2); g.arc(x, top + w / 2, w / 2 - 0.7, 0, -Math.PI / 2.5, true); g.stroke();
}

// A pipe stroked twice: a dark body and a thin warm highlight along its lower edge.
function pipe(g: G, w: number, path: (g: G) => void) {
  g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = INK; g.lineWidth = w; g.beginPath(); path(g); g.stroke();
  g.save(); g.translate(0.5, w * 0.3); g.strokeStyle = "rgba(255,150,110,0.65)"; g.lineWidth = Math.max(0.8, w * 0.22); g.beginPath(); path(g); g.stroke(); g.restore();
}

export function paintBlastFurnace(g: CanvasRenderingContext2D) {
  const rnd = mulberry32(7351);

  // Sky: deep violet overhead through magenta and rose to a hot band on the horizon.
  const sky = g.createLinearGradient(0, 0, 0, GY);
  sky.addColorStop(0, "#1a1240"); sky.addColorStop(0.3, "#422266"); sky.addColorStop(0.58, "#963a78");
  sky.addColorStop(0.8, "#d8646c"); sky.addColorStop(0.94, "#f4a462"); sky.addColorStop(1, "#ffd08a");
  g.fillStyle = sky; g.fillRect(0, 0, 512, GY + 2);
  // The set sun's afterglow low on the left.
  const ag = g.createRadialGradient(70, GY, 0, 70, GY, 170);
  ag.addColorStop(0, "rgba(255,226,160,0.85)"); ag.addColorStop(0.35, "rgba(255,160,110,0.35)"); ag.addColorStop(1, "rgba(255,120,120,0)");
  g.fillStyle = ag; g.fillRect(0, 0, 512, GY + 2);
  // Early stars in the violet.
  g.fillStyle = "rgba(255,235,225,0.85)"; g.beginPath();
  for (let i = 0; i < 30; i++) {
    const x = rnd() * 512, y = rnd() * 34, r = 0.4 + rnd() * 0.6;
    g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
  }
  g.fill();
  // Long streaks of dusk cloud, rose on their undersides.
  for (const [x, y, w, h] of [[-30, 70, 190, 3.5], [10, 82, 130, 2.5], [400, 44, 150, 4], [440, 56, 100, 2.5], [372, 22, 90, 2.5]]) {
    const cg = g.createLinearGradient(0, y - h, 0, y + h);
    cg.addColorStop(0, "rgba(110,46,110,0.5)"); cg.addColorStop(1, "rgba(255,170,150,0.8)");
    g.fillStyle = cg; g.beginPath(); g.ellipse(x + w / 2, y, w / 2, h, 0, 0, TAU); g.fill();
  }

  // Far bank: a low ridge, then the town's hazy roofs and stacks.
  g.fillStyle = "#86406c"; g.beginPath(); g.moveTo(0, GY);
  g.bezierCurveTo(60, 110, 120, 116, 180, 118); g.bezierCurveTo(260, 112, 420, 104, 512, 114); g.lineTo(512, GY); g.closePath(); g.fill();
  g.fillStyle = "#64305e"; g.beginPath();
  for (let x = 0; x < 512; x += 9 + rnd() * 10) {
    const h = 4 + rnd() * 10; g.rect(x, GY - h - 6, 7 + rnd() * 9, h + 7);
    if (rnd() < 0.14) g.rect(x + 2, GY - h - 26, 2.5, 26);
  }
  g.fill();

  // Hot-blast stoves to the left of the furnace, their chimney, and the blast main to the bustle pipe.
  const ch = g.createLinearGradient(118, 0, 128, 0); ch.addColorStop(0, INK); ch.addColorStop(1, "#4a2a50");
  g.fillStyle = ch; g.beginPath(); g.moveTo(117, GY); g.lineTo(119.5, 26); g.lineTo(126.5, 26); g.lineTo(129, GY); g.closePath(); g.fill();
  g.fillStyle = "#d07070"; g.fillRect(119, 30, 8, 1.5);
  for (const [x, top] of [[154, 54], [182, 50], [210, 54], [238, 58]] as [number, number][]) stove(g, x, 24, top);
  pipe(g, 5, (g) => { g.moveTo(140, 100); g.lineTo(FX - 34, 100); });

  // The skip incline: a lattice truss rising from the stock house to the furnace top.
  const sx0 = 486, sy0 = GY - 6, sx1 = FX + 14, sy1 = FT - 2;
  const nx = -(sy1 - sy0), ny = sx1 - sx0, nl = Math.hypot(nx, ny), ox = nx / nl * 7, oy = ny / nl * 7;
  g.strokeStyle = INK; g.lineWidth = 2.6; g.lineCap = "butt"; g.beginPath();
  g.moveTo(sx0, sy0); g.lineTo(sx1, sy1); g.moveTo(sx0 + ox, sy0 + oy); g.lineTo(sx1 + ox, sy1 + oy); g.stroke();
  g.lineWidth = 1.1; g.beginPath();
  for (let i = 0; i < 18; i++) {
    const t0 = i / 18, t1 = (i + 1) / 18;
    const ax = sx0 + (sx1 - sx0) * t0, ay = sy0 + (sy1 - sy0) * t0, bx = sx0 + (sx1 - sx0) * t1, by = sy0 + (sy1 - sy0) * t1;
    g.moveTo(ax, ay); g.lineTo(bx + ox, by + oy); g.moveTo(bx, by); g.lineTo(bx + ox, by + oy);
  }
  g.stroke();
  g.lineWidth = 2; g.beginPath();
  for (const t of [0.2, 0.42, 0.64]) {
    const x = sx0 + (sx1 - sx0) * t + ox, y = sy0 + (sy1 - sy0) * t + oy;
    g.moveTo(x, y); g.lineTo(x - 7, GY); g.moveTo(x, y); g.lineTo(x + 7, GY);
  }
  g.stroke();
  // A skip car partway up, catching the sky on its rim.
  { const t = 0.36, x = sx0 + (sx1 - sx0) * t, y = sy0 + (sy1 - sy0) * t;
    g.fillStyle = "#34203e"; g.beginPath(); g.moveTo(x - 6, y - 1); g.lineTo(x + 6, y + 3); g.lineTo(x + 5, y - 7); g.lineTo(x - 5, y - 10); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,170,150,0.8)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x - 5, y - 10); g.lineTo(x + 5, y - 7); g.stroke(); }
  g.fillStyle = INK; g.beginPath(); g.moveTo(466, GY); g.lineTo(466, 118); g.lineTo(492, 110); g.lineTo(512, 116); g.lineTo(512, GY); g.closePath(); g.fill();

  // The dust catcher: a tall cone-ended vessel fed by the downcomer.
  const DX = 280;
  const dg = g.createLinearGradient(DX - 12, 0, DX + 12, 0);
  dg.addColorStop(0, "#140c24"); dg.addColorStop(0.6, "#3a2450"); dg.addColorStop(0.9, "#9a5060"); dg.addColorStop(1, "#24162e");
  g.fillStyle = dg; g.beginPath();
  g.moveTo(DX - 4, 50); g.lineTo(DX - 12, 62); g.lineTo(DX - 12, 92); g.lineTo(DX - 3, 106); g.lineTo(DX - 3, GY);
  g.lineTo(DX + 3, GY); g.lineTo(DX + 3, 106); g.lineTo(DX + 12, 92); g.lineTo(DX + 12, 62); g.lineTo(DX + 4, 50); g.closePath(); g.fill();

  // The furnace: hearth, bosh, stack and the cone at its top, inside a frame of columns.
  const shell: [number, number][] = [[24, GY - 6], [32, 100], [28, 80], [19, FT + 8], [12, FT]];
  const fg = g.createLinearGradient(FX - 32, 0, FX + 32, 0);
  fg.addColorStop(0, "#120a20"); fg.addColorStop(0.45, "#2c1a44"); fg.addColorStop(0.76, "#743a5c"); fg.addColorStop(0.9, "#d87664"); fg.addColorStop(1, "#3a2040");
  g.fillStyle = fg; g.beginPath(); g.moveTo(FX - shell[0][0], shell[0][1]);
  for (const [w, y] of shell) g.lineTo(FX - w, y);
  for (let i = shell.length - 1; i >= 0; i--) g.lineTo(FX + shell[i][0], shell[i][1]);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(10,6,20,0.5)"; g.lineWidth = 1; g.beginPath();
  for (let y = FT + 14; y < 80; y += 8) { const w = 19 + 9 * (y - FT - 8) / (80 - FT - 8); g.moveTo(FX - w, y); g.lineTo(FX + w, y); }
  g.stroke();
  // Columns, the furnace-top platform, a mid platform and handrails.
  g.fillStyle = INK; g.beginPath();
  for (const dx of [-40, 36]) g.rect(FX + dx, FT, 4, GY - FT);
  g.rect(FX - 44, FT - 1, 88, 3.5); g.rect(FX - 40, 66, 80, 2.5);
  g.fill();
  g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath();
  g.moveTo(FX - 44, FT - 6); g.lineTo(FX + 44, FT - 6); g.moveTo(FX - 40, 62); g.lineTo(FX + 40, 62);
  for (let x = FX - 44; x <= FX + 44; x += 11) { g.moveTo(x, FT - 6); g.lineTo(x, FT); }
  for (let x = FX - 40; x <= FX + 40; x += 10) { g.moveTo(x, 62); g.lineTo(x, 66); }
  g.stroke();
  // The bustle pipe ringing the bosh, with tuyere stocks down to the hearth.
  pipe(g, 4.5, (g) => { g.moveTo(FX - 36, 100); g.lineTo(FX + 36, 100); });
  g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath();
  for (const dx of [-28, -16, -5, 6, 17, 28]) { g.moveTo(FX + dx, 101); g.lineTo(FX + dx * 0.8, 112); }
  g.stroke();

  // Uptakes rise from the top and join, and the downcomer sweeps down to the dust catcher.
  pipe(g, 4.5, (g) => {
    g.moveTo(FX - 9, FT); g.lineTo(FX - 9, 10); g.moveTo(FX + 9, FT); g.lineTo(FX + 9, 10);
    g.moveTo(FX - 9, 10); g.quadraticCurveTo(FX, 1, FX + 9, 10);
  });
  pipe(g, 6.5, (g) => { g.moveTo(FX - 6, 6); g.bezierCurveTo(FX - 40, 0, DX - 4, 22, DX, 50); });
  g.fillStyle = INK; g.beginPath();
  for (const dx of [-6, 6]) g.rect(FX + dx - 1.3, -4, 2.6, 10);
  g.fill();

  // A gas flare burning off a bleeder, small and hot against the violet.
  g.save(); g.globalCompositeOperation = "lighter";
  const fl = g.createRadialGradient(FX + 6, -3, 0, FX + 6, -2, 13);
  fl.addColorStop(0, "rgba(255,236,170,0.95)"); fl.addColorStop(0.4, "rgba(255,140,60,0.5)"); fl.addColorStop(1, "rgba(255,80,40,0)");
  g.fillStyle = fl; g.beginPath(); g.arc(FX + 6, -2, 13, 0, TAU); g.fill();
  g.restore();

  // The cast house: a long gabled shed across the furnace's foot, its bays open to the glow.
  const CX0 = 262, CX1 = 430, CR = 112, CE = 121;
  g.fillStyle = "#22143a"; g.beginPath();
  g.moveTo(CX0, GY); g.lineTo(CX0, CE); g.lineTo(CX0 + 30, CR); g.lineTo(CX1 - 30, CR); g.lineTo(CX1, CE); g.lineTo(CX1, GY); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,170,140,0.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(CX0, CE); g.lineTo(CX0 + 30, CR); g.lineTo(CX1 - 30, CR); g.stroke();
  const bay = g.createLinearGradient(CX0, 0, CX1, 0);
  bay.addColorStop(0, "#a03a28"); bay.addColorStop(0.3, "#ff9a3a"); bay.addColorStop(0.46, "#fff2c0"); bay.addColorStop(0.62, "#ffb048"); bay.addColorStop(1, "#902a28");
  g.fillStyle = bay; g.beginPath();
  for (let i = 0; i < 8; i++) g.rect(CX0 + 8 + i * 20.5, CE + 2, 15, GY - CE - 2);
  g.fill();
  g.fillStyle = "rgba(28,14,40,0.9)"; g.beginPath();
  for (let i = 0; i <= 8; i++) g.rect(CX0 + 3 + i * 20.5, CE, 5, GY - CE);
  g.fill();

  // The great plume: steam boiling off the cast house, lit orange from below, leaning on the wind
  // over the stoves and spreading into the dusk sky.
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 46; i++) {
    const t = Math.pow(i / 45, 0.85), u = 1 - t;
    const x = u * u * 300 + 2 * u * t * 280 + t * t * 20, y = u * u * 114 + 2 * u * t * 24 + t * t * 26;
    const r = 7 + 19 * t + rnd() * 6 * t;
    puffs.push([x + (rnd() - 0.5) * r * 0.9, y + (rnd() - 0.6) * r * 0.8, r * (0.7 + rnd() * 0.45)]);
  }
  plume(g, puffs, 4, 116, true);

  // Ground: slag-black yard, warmed around the cast house.
  const gr = g.createLinearGradient(0, GY, 0, 160);
  gr.addColorStop(0, "#2a1428"); gr.addColorStop(1, "#100818");
  g.fillStyle = gr; g.fillRect(0, GY, 512, 24);
  // River at the far left, reflecting the afterglow in broken strokes.
  const wv = g.createLinearGradient(0, GY, 0, 160);
  wv.addColorStop(0, "#f0a070"); wv.addColorStop(0.5, "#b8507a"); wv.addColorStop(1, "#3a2050");
  g.fillStyle = wv; g.beginPath(); g.moveTo(0, GY); g.lineTo(200, GY); g.bezierCurveTo(170, 150, 100, 156, 0, 158); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,226,170,0.75)"; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i < 16; i++) { const y = GY + 2 + rnd() * 16, x = 20 + rnd() * 110 - (y - GY) * 1.5, w = 5 + rnd() * 16; g.moveTo(x, y); g.lineTo(x + w, y); }
  g.stroke();
  g.strokeStyle = "rgba(70,30,80,0.5)"; g.beginPath();
  for (let i = 0; i < 10; i++) { const y = GY + 3 + rnd() * 14, x = rnd() * 150, w = 8 + rnd() * 20; g.moveTo(x, y); g.lineTo(x + w, y); }
  g.stroke();
  // A runner of molten iron out of the cast house to the torpedo car.
  g.save(); g.globalCompositeOperation = "lighter";
  const rg = g.createLinearGradient(0, GY, 0, 152);
  rg.addColorStop(0, "rgba(255,244,190,1)"); rg.addColorStop(1, "rgba(255,150,40,0.9)");
  g.fillStyle = rg; g.beginPath();
  g.moveTo(348, GY); g.bezierCurveTo(350, 143, 372, 145, 400, 146); g.lineTo(400, 148.5); g.bezierCurveTo(366, 148, 342, 144, 342, GY); g.closePath(); g.fill();
  g.restore();
  // Rails across the foreground.
  g.strokeStyle = "rgba(255,160,100,0.5)"; g.lineWidth = 1; g.beginPath();
  g.moveTo(170, 152); g.lineTo(512, 152); g.moveTo(150, 157); g.lineTo(512, 157); g.stroke();
  // The torpedo car, its mouth glowing.
  const TX = 434;
  const tg = g.createLinearGradient(0, 137, 0, 154);
  tg.addColorStop(0, "#7a3a44"); tg.addColorStop(0.45, "#24142e"); tg.addColorStop(1, "#140a1a");
  g.fillStyle = tg; g.beginPath(); g.ellipse(TX, 145, 34, 8.5, 0, 0, TAU); g.fill();
  g.fillStyle = INK; g.fillRect(TX - 40, 150, 80, 4);
  g.beginPath(); for (const dx of [-30, -20, 20, 30]) { g.moveTo(TX + dx + 3, 155); g.arc(TX + dx, 155, 3, 0, TAU); } g.fill();
  g.fillStyle = "#ffe08a"; g.beginPath(); g.ellipse(TX - 30, 140, 3, 4, 0.3, 0, TAU); g.fill();

  // The glow itself: light pouring out of the cast house over everything near it.
  g.save(); g.globalCompositeOperation = "lighter";
  const glow = g.createRadialGradient(345, GY, 0, 345, GY - 4, 160);
  glow.addColorStop(0, "rgba(255,200,110,0.7)"); glow.addColorStop(0.22, "rgba(255,120,50,0.32)"); glow.addColorStop(0.6, "rgba(180,50,60,0.1)"); glow.addColorStop(1, "rgba(120,30,60,0)");
  g.fillStyle = glow; g.fillRect(180, 0, 332, 160);
  g.restore();
  // Sparks thrown up from the taphole.
  g.fillStyle = HOT; g.beginPath();
  for (let i = 0; i < 80; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.4, d = 6 + rnd() * rnd() * 64;
    const x = 348 + Math.cos(a) * d, y = GY - 4 + Math.sin(a) * d * 0.75, r = 0.4 + rnd() * 0.8;
    if (y > GY + 1) continue;
    g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
  }
  g.fill();
}

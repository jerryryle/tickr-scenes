// The mural "pourer": a foundry worker tips a ladle of molten iron in a storm of sparks, WPA style.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
type P = number[];

// A closed polygon path through flat [x, y, x, y, ...] points.
function poly(g: G, p: P) {
  g.beginPath(); g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
}

// A closed smooth path: quadratic curves through the midpoints of the points.
function blob(g: G, p: P) {
  const n = p.length / 2;
  g.beginPath();
  g.moveTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2);
  for (let i = 1; i <= n; i++) {
    const a = i % n, b = (i + 1) % n;
    g.quadraticCurveTo(p[a * 2], p[a * 2 + 1], (p[a * 2] + p[b * 2]) / 2, (p[a * 2 + 1] + p[b * 2 + 1]) / 2);
  }
  g.closePath();
}

// A tapered limb: a capsule from (x1, y1) with radius r1 to (x2, y2) with radius r2.
function cap(g: G, x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) {
  const a = Math.atan2(y2 - y1, x2 - x1), h = Math.PI / 2;
  g.beginPath(); g.arc(x1, y1, r1, a + h, a - h); g.arc(x2, y2, r2, a - h, a + h); g.closePath();
}

// Fills a shape in three stepped tones lit from the right: a lit rim, a half-tone and the shadow.
function lit(g: G, path: () => void, rim: string, mid: string, dark: string, w1: number, w2: number) {
  g.save(); path(); g.clip();
  g.fillStyle = rim; g.fillRect(0, 0, 512, 160);
  g.translate(-w1, -w1 * 0.3); path(); g.fillStyle = mid; g.fill();
  g.translate(-w2, -w2 * 0.3); path(); g.fillStyle = dark; g.fill();
  g.restore();
}

export function paintPourer(g: G) {
  const rnd = mulberry32(1931);
  const LX = 356, LY = 112; // where the iron strikes the mould: the light source

  // The foundry: blue-black, warming towards the pour.
  const sky = g.createLinearGradient(0, 0, 0, 160);
  sky.addColorStop(0, "#0b1426"); sky.addColorStop(1, "#141c33");
  g.fillStyle = sky; g.fillRect(0, 0, 512, 160);
  const glow = g.createRadialGradient(LX, LY, 4, LX, LY, 330);
  glow.addColorStop(0, "#ffd77a"); glow.addColorStop(0.12, "#f39a35"); glow.addColorStop(0.32, "#a8401f");
  glow.addColorStop(0.6, "#3a1d2a"); glow.addColorStop(1, "rgba(20,24,48,0)");
  g.fillStyle = glow; g.fillRect(0, 0, 512, 160);

  // Rays of light fanning up from the pour.
  g.save(); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    const a0 = -Math.PI * (0.08 + i * 0.105), a1 = a0 - 0.05;
    g.beginPath(); g.moveTo(LX, LY);
    g.lineTo(LX + Math.cos(a0) * 420, LY + Math.sin(a0) * 420);
    g.lineTo(LX + Math.cos(a1) * 420, LY + Math.sin(a1) * 420);
    g.closePath(); g.fillStyle = "rgba(255,170,80,0.07)"; g.fill();
  }
  g.restore();

  // Roof trusses and a crane girder, dark against the glow.
  g.strokeStyle = "#0a0f1e"; g.lineCap = "butt";
  g.lineWidth = 5; g.beginPath(); g.moveTo(0, 14); g.lineTo(512, 6); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(0, 30); g.lineTo(512, 24); g.stroke();
  g.lineWidth = 2; g.beginPath();
  for (let x = 0; x < 512; x += 32) { g.moveTo(x, 14 - x / 64); g.lineTo(x + 16, 29 - x / 85); g.lineTo(x + 32, 14 - (x + 32) / 64); }
  g.stroke();
  // Columns at the back.
  g.fillStyle = "#0d1428";
  g.fillRect(452, 22, 12, 138);
  // A tall arched window at the back: cold night glass, with the chimneys of the works outside.
  g.save();
  g.beginPath(); g.moveTo(14, 132); g.lineTo(14, 70); g.arc(57, 70, 43, Math.PI, 0); g.lineTo(100, 132); g.closePath(); g.clip();
  const glass = g.createLinearGradient(0, 27, 0, 132);
  glass.addColorStop(0, "#5f86b8"); glass.addColorStop(0.6, "#2f4d80"); glass.addColorStop(1, "#1c2a52");
  g.fillStyle = glass; g.fillRect(0, 20, 110, 120);
  g.fillStyle = "#121a36";
  poly(g, [14, 132, 14, 104, 30, 100, 30, 60, 38, 60, 38, 100, 52, 98, 52, 76, 58, 76, 58, 98, 70, 96, 76, 84, 86, 92, 100, 88, 100, 132]); g.fill();
  g.fillStyle = "rgba(170,195,230,0.35)";
  g.beginPath(); g.arc(28, 50, 8, 0, Math.PI * 2); g.arc(22, 40, 6, 0, Math.PI * 2); g.arc(56, 66, 6, 0, Math.PI * 2); g.arc(62, 56, 8, 0, Math.PI * 2); g.fill();
  g.restore();
  g.strokeStyle = "#0b1022"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(14, 132); g.lineTo(14, 70); g.arc(57, 70, 43, Math.PI, 0); g.lineTo(100, 132); g.closePath();
  g.moveTo(57, 27); g.lineTo(57, 132); g.moveTo(14, 70); g.lineTo(100, 70); g.moveTo(14, 102); g.lineTo(100, 102);
  g.moveTo(35.5, 31); g.lineTo(35.5, 132); g.moveTo(78.5, 31); g.lineTo(78.5, 132); g.stroke();
  g.fillStyle = "#0b1022"; g.fillRect(8, 132, 98, 5);

  // Smoke rolling off the pour, lit underneath.
  for (let i = 0; i < 26; i++) {
    const x = 300 + rnd() * 200, y = 30 + rnd() * 60, r = 10 + rnd() * 22;
    const s = g.createRadialGradient(x, y + r * 0.4, 1, x, y, r);
    s.addColorStop(0, "rgba(255,170,90,0.20)"); s.addColorStop(1, "rgba(120,60,60,0)");
    g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }

  // The mould trough and the river of iron running off to the right.
  poly(g, [300, 160, 330, 118, 512, 112, 512, 160]);
  g.fillStyle = "#1a1220"; g.fill();
  poly(g, [300, 160, 330, 118, 512, 112, 512, 118, 340, 124, 316, 160]);
  g.fillStyle = "#c2552a"; g.fill();
  const river = g.createLinearGradient(330, 0, 512, 0);
  river.addColorStop(0, "#fff6c8"); river.addColorStop(0.35, "#ffc650"); river.addColorStop(1, "#e8641c");
  g.fillStyle = river;
  g.beginPath(); g.moveTo(336, 126);
  g.bezierCurveTo(380, 122, 430, 130, 512, 124);
  g.lineTo(512, 140); g.bezierCurveTo(440, 146, 380, 138, 330, 140); g.closePath(); g.fill();
  // Crust skinning the far end of the river.
  g.strokeStyle = "rgba(120,30,10,0.55)"; g.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) {
    const x = 400 + rnd() * 110, y = 127 + rnd() * 12;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 5, y - 2, x + 10 + rnd() * 6, y + rnd() * 2 - 1); g.stroke();
  }
  // Front lip of the trough in shadow.
  poly(g, [316, 160, 334, 142, 512, 144, 512, 160]);
  g.fillStyle = "#24161c"; g.fill();
  g.fillStyle = "#e07a30"; poly(g, [334, 142, 512, 144, 512, 146, 336, 144]); g.fill();

  // The glow pooled where the stream lands.
  const pool = g.createRadialGradient(LX, LY + 16, 2, LX, LY + 16, 60);
  pool.addColorStop(0, "rgba(255,255,230,1)"); pool.addColorStop(0.3, "rgba(255,210,110,0.7)"); pool.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = pool; g.fillRect(290, 60, 130, 100);

  // The ladle: a crucible hung from the crane on a bail, tipped about its trunnion towards the mould.
  const PX = 318, PY = 66, TILT = 0.6;
  g.fillStyle = "#0c101e"; g.fillRect(PX - 2.5, 24, 5, PY - 24);
  g.beginPath(); g.arc(PX, 26, 6, 0, Math.PI); g.strokeStyle = "#0c101e"; g.lineWidth = 3; g.stroke();
  g.save(); g.translate(PX, PY); g.rotate(TILT);
  const bucket = () => {
    g.beginPath(); g.moveTo(-27, -26); g.lineTo(28, -26); g.lineTo(34, -29); g.lineTo(31, -22);
    g.lineTo(20, 22); g.quadraticCurveTo(0, 30, -20, 22); g.closePath();
  };
  g.save(); bucket(); g.clip();
  const bg = g.createLinearGradient(-26, 0, 30, 6);
  bg.addColorStop(0, "#121729"); bg.addColorStop(0.5, "#33232c"); bg.addColorStop(0.82, "#c0582a"); bg.addColorStop(1, "#ffc070");
  g.fillStyle = bg; g.fillRect(-30, -32, 66, 66);
  g.strokeStyle = "rgba(5,5,15,0.45)"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-28, -16); g.lineTo(30, -16); g.moveTo(-26, 12); g.lineTo(26, 12); g.stroke();
  g.fillStyle = "rgba(255,200,120,0.5)";
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-18 + i * 9, -16, 1.2, 0, Math.PI * 2); g.arc(-16 + i * 8, 12, 1.2, 0, Math.PI * 2); g.fill(); }
  g.restore();
  // Trunnion boss and the stub the shank bolts to.
  g.fillStyle = "#0c101e"; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e08a40"; g.beginPath(); g.arc(1.5, -1, 2.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#0c101e"; g.fillRect(-34, -2, 10, 7);
  // Molten surface brimming at the lip.
  g.fillStyle = "#fff3c0"; g.beginPath(); g.ellipse(2, -26.5, 27, 3, 0, 0, Math.PI * 2); g.fill();
  g.restore();

  // Sparks: a fountain from the impact, flung out in arcs.
  g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  for (let i = 0; i < 210; i++) {
    const a = -Math.PI * (0.04 + rnd() * 0.92), v = 20 + rnd() * rnd() * 170;
    const x0 = LX + (rnd() - 0.5) * 8, y0 = LY + 8;
    const t = 0.4 + rnd() * 0.6;
    const x1 = x0 + Math.cos(a) * v * t, y1 = y0 + Math.sin(a) * v * t + 40 * t * t * (v / 100);
    const len = 0.08 + rnd() * 0.12;
    const x2 = x1 - Math.cos(a) * v * len, y2 = y1 - Math.sin(a) * v * len;
    const hot = rnd();
    g.strokeStyle = hot < 0.35 ? "rgba(255,250,220,0.95)" : hot < 0.75 ? "rgba(255,200,90,0.85)" : "rgba(255,120,40,0.75)";
    g.lineWidth = 0.6 + rnd() * 1.3;
    g.beginPath(); g.moveTo(x2, y2); g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 1, x1, y1); g.stroke();
  }
  g.restore();

  // The stream of iron: a heavy ribbon curling off the spout and thinning as it falls.
  const stream = (k: number, c: string) => {
    g.beginPath(); g.moveTo(350 - k, 66 - k * 0.5);
    g.bezierCurveTo(366 - k, 60, 362 - k * 0.6, 96, LX - k * 0.5, LY + 14);
    g.lineTo(LX + k * 0.5, LY + 14);
    g.bezierCurveTo(368 + k * 0.6, 96, 374 + k, 62, 352 + k, 60 - k);
    g.closePath(); g.fillStyle = c; g.fill();
  };
  stream(6, "rgba(255,150,50,0.35)"); stream(3, "#ff9a2e"); stream(1, "#ffd76a"); stream(-1.6, "#fffbe8");

  // The worker: in profile facing the pour, lunging forward on the front leg, arms out along the shank.
  const SK = "#ffc98a", SKM = "#c8683a", SKD = "#3a1e2a"; // skin: lit, half-tone, shadow
  const CL = "#e0874a", CLM = "#4a3550", CLD = "#121a34"; // trousers and shirt (blue denim)
  const LE = "#f09a48", LEM = "#8a4426", LED = "#2c1416"; // leather apron and gauntlets
  const BT = "#d0702e", BTM = "#3a1c1c", BTD = "#140c12"; // boots
  // Shank: from behind the rear hand to the stub on the crucible.
  g.save(); g.lineCap = "round";
  g.strokeStyle = "#0a0d1a"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(214, 101); g.lineTo(296, 51); g.stroke();
  g.strokeStyle = "#ffae55"; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(222, 97.5); g.lineTo(294, 53.5); g.stroke();
  g.restore();

  // Rear leg, pushing off with the heel raised.
  lit(g, () => cap(g, 178, 102, 11, 146, 126, 8), CLM, CLD, CLD, 3, 6);
  lit(g, () => cap(g, 146, 126, 8, 116, 148, 6), CLM, CLD, CLD, 3, 6);
  lit(g, () => blob(g, [106, 144, 122, 142, 132, 152, 132, 159, 100, 159, 98, 150]), BTM, BTD, BTD, 3, 6);
  // Rear arm, reaching under to the shank.
  lit(g, () => cap(g, 194, 62, 7.5, 204, 86, 6.5), CLM, CLD, CLD, 3, 6);
  lit(g, () => cap(g, 204, 86, 6.5, 226, 93, 5), LEM, LED, LED, 2, 5);
  lit(g, () => blob(g, [222, 87, 232, 86, 236, 96, 226, 100, 220, 96]), LEM, LED, LED, 2, 5);

  // Front leg: thigh driving forward, shin upright, boot planted.
  lit(g, () => cap(g, 186, 100, 11.5, 220, 120, 8.5), CL, CLM, CLD, 4, 9);
  lit(g, () => cap(g, 220, 120, 8.5, 224, 148, 6.5), CL, CLM, CLD, 4, 9);
  lit(g, () => blob(g, [214, 142, 230, 140, 244, 150, 248, 159, 212, 159]), BT, BTM, BTD, 3, 8);

  // A thick neck, under the collar.
  lit(g, () => poly(g, [205, 36, 217, 38, 218, 50, 200, 50]), SK, SKM, SKD, 3, 7);
  // Torso: a broad back and chest, leaning into the work.
  lit(g, () => blob(g, [194, 42, 210, 46, 224, 60, 216, 84, 208, 104, 180, 108, 172, 88, 180, 58]), CL, CLM, CLD, 4, 10);
  // Leather apron from chest to knee, swinging with the stance.
  lit(g, () => {
    g.beginPath(); g.moveTo(206, 52); g.quadraticCurveTo(222, 62, 216, 84);
    g.quadraticCurveTo(222, 104, 234, 130); g.lineTo(206, 140); g.quadraticCurveTo(196, 120, 186, 108);
    g.quadraticCurveTo(200, 82, 206, 52); g.closePath();
  }, LE, LEM, LED, 4, 11);
  // Apron neck strap, waist tie, and creases.
  g.lineCap = "round";
  g.strokeStyle = LED; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(206, 52); g.lineTo(198, 44); g.moveTo(178, 96); g.quadraticCurveTo(196, 96, 214, 88); g.stroke();
  g.strokeStyle = "rgba(40,10,10,0.55)"; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(214, 104); g.quadraticCurveTo(220, 120, 224, 134); g.moveTo(203, 110); g.quadraticCurveTo(208, 124, 214, 138); g.stroke();
  g.strokeStyle = "rgba(255,220,150,0.55)"; g.lineWidth = 0.8; g.setLineDash([2, 2]);
  g.beginPath(); g.moveTo(208, 138); g.lineTo(232, 129); g.stroke(); g.setLineDash([]);

  // Front arm: a heavy shoulder, the sleeve rolled to the elbow, a bare forearm and a gauntlet on the shank.
  lit(g, () => cap(g, 203, 58, 10.5, 224, 77, 7.5), CL, CLM, CLD, 4, 8);
  lit(g, () => cap(g, 224, 77, 7, 246, 80, 5), SK, SKM, SKD, 5, 7);
  g.strokeStyle = SKD; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(228, 74); g.quadraticCurveTo(236, 74, 242, 77); g.stroke();
  lit(g, () => blob(g, [241, 72, 253, 71, 258, 80, 252, 88, 240, 86]), LE, LEM, LED, 3, 7);
  g.fillStyle = LED; g.fillRect(239, 73, 2, 12);

  // Head: thick neck, a strong profile, and a hard hat with its visor tipped up.
  lit(g, () => {
    g.beginPath(); g.moveTo(202, 30); g.quadraticCurveTo(202, 18, 214, 18);
    g.quadraticCurveTo(226, 19, 226, 28); g.lineTo(230, 34); g.lineTo(226, 36);
    g.lineTo(227, 39); g.lineTo(225, 40); g.quadraticCurveTo(226, 45, 218, 46);
    g.lineTo(208, 46); g.quadraticCurveTo(200, 40, 202, 30); g.closePath();
  }, SK, SKM, SKD, 5, 7);
  // Ear, the eye in shadow under the brow, and a strap under the jaw.
  g.fillStyle = SKD; g.beginPath(); g.ellipse(209, 32, 2.2, 3.2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a1218"; g.beginPath(); g.ellipse(222, 29.5, 2.4, 1.2, 0.2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#2a1218"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(209, 35); g.quadraticCurveTo(212, 44, 220, 45); g.stroke();
  // Hard hat: dome, then the brim.
  lit(g, () => { g.beginPath(); g.moveTo(199, 27); g.quadraticCurveTo(200, 11, 214, 10); g.quadraticCurveTo(227, 11, 228, 25); g.closePath(); }, LE, LEM, LED, 3, 8);
  lit(g, () => poly(g, [196, 26, 230, 23, 231, 26, 197, 29]), LE, LEM, LED, 1, 3);
  // Visor tipped up on its pivot: a dark glass plate in a frame, catching the glow.
  g.save(); g.translate(224, 22); g.rotate(-1.05);
  g.fillStyle = "#0b1020"; g.fillRect(-1, -4, 17, 9);
  g.fillStyle = "#24506a"; g.fillRect(2, -2, 12, 5);
  g.fillStyle = "rgba(255,225,160,0.95)"; g.fillRect(2, 2, 12, 1.2);
  g.restore();
  // Warm rim light along the edges that face the pour.
  g.save(); g.globalCompositeOperation = "lighter";
  const rim = g.createRadialGradient(LX, LY, 20, LX, LY, 200);
  rim.addColorStop(0, "rgba(255,180,90,0.28)"); rim.addColorStop(1, "rgba(255,120,40,0)");
  g.fillStyle = rim; g.fillRect(90, 0, 300, 160);
  g.restore();

  // Embers drifting in the dark half of the hall.
  g.save(); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 40; i++) {
    const x = 40 + rnd() * 460, y = 20 + rnd() * 110, r = 0.5 + rnd() * 1.1;
    g.fillStyle = rnd() < 0.5 ? "rgba(255,200,110,0.8)" : "rgba(255,130,60,0.6)";
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();

  // Vignette pulling the corners into the dark.
  const vig = g.createRadialGradient(290, 90, 120, 290, 90, 340);
  vig.addColorStop(0, "rgba(5,8,20,0)"); vig.addColorStop(1, "rgba(5,8,20,0.7)");
  g.fillStyle = vig; g.fillRect(0, 0, 512, 160);
}

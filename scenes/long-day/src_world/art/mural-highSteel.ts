// The mural "highSteel": ironworkers on a beam high over Steelton as a skyscraper frame rises.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
// The horizon, and the top of the beam the ironworkers walk.
const HY = 104, BY = 88;
const RUST = "#8e3622", LIT = "#e0743e", DEEP = "#3e1a1c", NAVY = "#1c2840", HAT = "#f4c84a";

// An I-beam seen side on from x0 to x1 with its top flange at y: a sunlit flange, a shadowed web
// with rivet dots, and a lower flange.
function beam(g: G, x0: number, x1: number, y: number, h: number) {
  g.fillStyle = RUST; g.fillRect(x0, y, x1 - x0, h);
  g.fillStyle = LIT; g.fillRect(x0, y, x1 - x0, h * 0.2);
  g.fillStyle = DEEP; g.fillRect(x0, y + h * 0.8, x1 - x0, h * 0.2);
  g.fillStyle = "rgba(255,190,140,0.5)"; g.beginPath();
  for (let x = x0 + 5; x < x1 - 2; x += 7) { g.moveTo(x + 0.6, y + h * 0.5); g.arc(x, y + h * 0.5, 0.6, 0, TAU); }
  g.fill();
}

// An ironworker as a simple silhouette standing on y with the feet centred on x: overalls, a
// hard hat, and arms and legs posed by angles (radians from straight down, positive forward).
function worker(g: G, x: number, y: number, s: number, legA: number, legB: number, armA: number, armB: number, face: number) {
  g.save(); g.translate(x, y); g.scale(s * face, s);
  const hipY = -11, shY = -20;
  g.strokeStyle = NAVY; g.lineCap = "round"; g.lineJoin = "round";
  // Legs, the far one darker.
  g.lineWidth = 3.2;
  for (const [a, c] of [[legB, "#141c2e"], [legA, NAVY]] as [number, string][]) {
    g.strokeStyle = c; g.beginPath(); g.moveTo(0, hipY);
    const kx = Math.sin(a) * 5.5, ky = hipY + Math.cos(a) * 5.5;
    g.lineTo(kx, ky); g.lineTo(kx + Math.sin(a * 0.4) * 5.5, ky + Math.cos(a * 0.4) * 5.5); g.stroke();
  }
  // Far arm behind the body.
  g.strokeStyle = "#141c2e"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0.3, shY + 1);
  g.lineTo(Math.sin(armB) * 5, shY + 1 + Math.cos(armB) * 5); g.lineTo(Math.sin(armB * 1.1) * 9.5, shY + 1 + Math.cos(armB * 1.1) * 9.5); g.stroke();
  // Torso: a work shirt, lit along its back edge by the low sun.
  g.fillStyle = "#2e4466"; g.beginPath();
  g.moveTo(-2.3, hipY + 0.5); g.lineTo(-2.8, shY); g.quadraticCurveTo(0, shY - 1.6, 2.6, shY); g.lineTo(2.4, hipY + 0.5); g.closePath(); g.fill();
  g.fillStyle = NAVY; g.fillRect(-2.4, hipY - 1.5, 4.8, 2.5);
  g.strokeStyle = "rgba(255,200,150,0.75)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-2.7, shY + 0.5); g.lineTo(-2.3, hipY); g.stroke();
  // Near arm.
  g.strokeStyle = "#2e4466"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, shY + 1);
  g.lineTo(Math.sin(armA) * 5, shY + 1 + Math.cos(armA) * 5); g.lineTo(Math.sin(armA * 1.1) * 9.5, shY + 1 + Math.cos(armA * 1.1) * 9.5); g.stroke();
  // Head and hard hat.
  g.fillStyle = "#c88a64"; g.beginPath(); g.arc(0.6, shY - 3, 2.3, 0, TAU); g.fill();
  g.fillStyle = HAT; g.beginPath(); g.arc(0.3, shY - 4, 2.7, Math.PI, TAU); g.fill();
  g.fillRect(-2.8, shY - 4.2, 6.6, 1.1);
  g.restore();
}

export function paintHighSteel(g: CanvasRenderingContext2D) {
  const rnd = mulberry32(4417);

  // A huge morning sky: clear blue overhead fading to warm haze on the horizon.
  const sky = g.createLinearGradient(0, 0, 0, HY);
  sky.addColorStop(0, "#1f5a92"); sky.addColorStop(0.4, "#4d8cbc"); sky.addColorStop(0.75, "#a8cada"); sky.addColorStop(1, "#f4e2c0");
  g.fillStyle = sky; g.fillRect(0, 0, 512, HY + 1);
  // The low sun off to the left, and clean shafts of light fanning from it.
  const sx = 40, sy = 86;
  const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 120);
  sg.addColorStop(0, "rgba(255,246,214,1)"); sg.addColorStop(0.12, "rgba(255,236,190,0.85)"); sg.addColorStop(0.45, "rgba(255,220,170,0.25)"); sg.addColorStop(1, "rgba(255,220,170,0)");
  g.fillStyle = sg; g.fillRect(0, 0, 260, HY + 1);
  g.save(); g.globalAlpha = 0.12; g.fillStyle = "#fff6dc"; g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a0 = -1.25 + i * 0.16, a1 = a0 + 0.07;
    g.moveTo(sx, sy); g.lineTo(sx + 600 * Math.cos(a0), sy + 600 * Math.sin(a0)); g.lineTo(sx + 600 * Math.cos(a1), sy + 600 * Math.sin(a1)); g.closePath();
  }
  g.fill(); g.restore();
  // Streamlined banks of cloud, cream on top and blue-grey beneath.
  for (const [x, y, w, h] of [[90, 26, 150, 6], [150, 36, 90, 4], [300, 14, 120, 5], [10, 52, 80, 3.5], [250, 56, 110, 3.5]]) {
    const cg = g.createLinearGradient(0, y - h, 0, y + h);
    cg.addColorStop(0, "rgba(255,248,230,0.95)"); cg.addColorStop(1, "rgba(150,180,206,0.9)");
    g.fillStyle = cg; g.beginPath();
    g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.bezierCurveTo(x + w, y - h * 0.2, x + w * 0.8, y - h, x + w * 0.6, y - h);
    g.bezierCurveTo(x + w * 0.45, y - h * 1.8, x + w * 0.25, y - h * 1.6, x + w * 0.2, y - h * 0.4);
    g.bezierCurveTo(x + w * 0.08, y - h * 0.6, x, y, x, y + h); g.closePath(); g.fill();
  }

  // The town far below, seen from high up: hazy hills on the horizon, then streets of brick in
  // perspective with the river winding toward us through them, and the mills' chimneys smoking.
  // A row at depth z (1 at the bottom edge) sits at y = HY + (160 - HY) / z and is scaled by 1 / z.
  const zy = (z: number) => HY + (160 - HY) / z;
  const riverX = (y: number) => { const t = (y - HY) / (160 - HY); return 150 + Math.sin(t * 3.4 + 0.4) * 60 + t * 90; };
  const riverW = (y: number) => 3 + (y - HY) * 0.9;
  g.fillStyle = "#a8b8c8"; g.beginPath(); g.moveTo(0, HY + 1);
  g.bezierCurveTo(80, HY - 9, 160, HY - 4, 230, HY - 2); g.bezierCurveTo(320, HY - 11, 420, HY - 6, 512, HY - 2); g.lineTo(512, HY + 2); g.closePath(); g.fill();
  const land = g.createLinearGradient(0, HY, 0, 160);
  land.addColorStop(0, "#c4c0b4"); land.addColorStop(0.4, "#a89a8a"); land.addColorStop(1, "#7a6660");
  g.fillStyle = land; g.fillRect(0, HY, 512, 160 - HY);
  // Blocks of houses, far to near: a roof lit by the low sun over a shadowed front, each row's
  // roofs in two alternating colours.
  for (let z = 9; z > 1.0; z /= 1.1) {
    const y = zy(z), s = 1 / z, h = 22 * s, d = 30 * s;
    g.globalAlpha = 1 - Math.min(1, (z - 1) / 6) * 0.4;
    const blocks: [number, number][] = [];
    for (let x = -20 + rnd() * 40 * s; x < 512; ) {
      const w = Math.max(5, (24 + rnd() * 34) * s), rx = riverX(y), rw = riverW(y) + 6 * s;
      if (x + w > rx - rw && x < rx + rw) { x = rx + rw + 4 * s; continue; }
      blocks.push([x, w]); x += w + Math.max(1.5, (4 + rnd() * 6) * s);
    }
    g.fillStyle = "#5a3a44"; g.beginPath();
    for (const [x, w] of blocks) g.rect(x, y - h * 0.55, w, h * 0.55);
    g.fill();
    if (z < 3) {
      g.fillStyle = "rgba(255,226,170,0.55)"; g.beginPath();
      for (const [x, w] of blocks) for (let wx = x + 3 * s; wx < x + w - 4 * s; wx += 7 * s) g.rect(wx, y - h * 0.4, 2.5 * s, 3 * s);
      g.fill();
    }
    for (let k = 0; k < 2; k++) {
      g.fillStyle = k ? "#b0583c" : (z > 3 ? "#a88070" : "#d08a5a"); g.beginPath();
      blocks.forEach(([x, w], i) => { if ((i + Math.floor(x)) % 2 === k) g.rect(x, y - h * 0.55 - d * 0.5, w, d * 0.5); });
      g.fill();
    }
  }
  g.globalAlpha = 1;
  // The river, bright with reflected sky, winding out of the haze.
  const rv = g.createLinearGradient(0, HY, 0, 160);
  rv.addColorStop(0, "#f6e8cc"); rv.addColorStop(0.4, "#bcd4de"); rv.addColorStop(1, "#7aa4bc");
  g.fillStyle = rv; g.beginPath();
  for (let y = HY; y <= 160; y += 4) g.lineTo(riverX(y) - riverW(y), y);
  for (let y = 160; y >= HY; y -= 4) g.lineTo(riverX(y) + riverW(y), y);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,250,236,0.7)"; g.lineWidth = 0.8; g.beginPath();
  for (let i = 0; i < 10; i++) { const y = HY + 6 + rnd() * 50, x = riverX(y) + (rnd() - 0.5) * riverW(y), w = 2 + (y - HY) * 0.2; g.moveTo(x - w, y); g.lineTo(x + w, y); }
  g.stroke();
  // A bridge across it.
  { const y = zy(2.2), rx = riverX(y), rw = riverW(y) + 6;
    g.fillStyle = "#5a4050"; g.fillRect(rx - rw, y - 2, rw * 2, 2); }
  // The mills: long sawtooth sheds and their chimneys, smoke leaning away on the breeze.
  for (const [mx, z, n] of [[40, 3.2, 6], [370, 2.6, 7], [250, 6.5, 4]] as [number, number, number][]) {
    const y = zy(z), s = 1 / z;
    g.fillStyle = "#5a3a40"; g.beginPath(); g.moveTo(mx, y);
    for (let i = 0; i < n; i++) { const x = mx + i * 14 * s; g.lineTo(x, y - 12 * s); g.lineTo(x + 4 * s, y - 18 * s); g.lineTo(x + 14 * s, y - 12 * s); }
    g.lineTo(mx + n * 14 * s, y); g.closePath(); g.fill();
    for (const [dx, ch] of [[n * 4, 70], [n * 9, 60]]) {
      const x = mx + dx * s, top = y - ch * s, w = 2.6 * s;
      g.fillStyle = "rgba(244,240,230,0.6)"; g.beginPath();
      g.moveTo(x - w, top); g.bezierCurveTo(x, top - 12 * s, x + 40 * s, top - 14 * s, x + 90 * s, top - 10 * s);
      g.lineTo(x + 90 * s, top - 6 * s); g.bezierCurveTo(x + 40 * s, top - 6 * s, x + 6 * s, top - 4 * s, x + w, top); g.closePath(); g.fill();
      g.fillStyle = "#7a3e36"; g.fillRect(x - w, top, w * 2, y - top - 12 * s);
      g.fillStyle = "#e0a080"; g.fillRect(x - w, top + 2 * s, w * 0.7, y - top - 14 * s);
    }
  }
  // A veil of haze over all of it, thickest on the horizon.
  const hz = g.createLinearGradient(0, HY - 8, 0, 160);
  hz.addColorStop(0, "rgba(246,230,200,0.9)"); hz.addColorStop(0.35, "rgba(226,216,208,0.4)"); hz.addColorStop(1, "rgba(170,176,200,0.08)");
  g.fillStyle = hz; g.fillRect(0, HY - 8, 512, 168 - HY);

  // The skyscraper frame on the right: columns and floor beams of red-primed steel, the columns
  // leaning in as they fall away below, the unfinished top bristling with column stubs.
  const cols = [372, 404, 436, 468, 500, 532];
  const lean = (x: number, y: number) => x + (x - 440) * (y - 30) * -0.0011;
  // The far side of the frame, hazed by distance, shows through the near one.
  g.fillStyle = "rgba(130,80,80,0.55)"; g.beginPath();
  for (const cx of cols) { const x = lean(cx + 16, 40); g.moveTo(x - 2, 22); g.lineTo(x + 2, 22); g.lineTo(lean(cx + 16, 170) + 2, 170); g.lineTo(lean(cx + 16, 170) - 2, 170); g.closePath(); }
  for (let fy = 36; fy < 172; fy += 22) { const y = fy + (fy - 30) * 0.12; g.rect(lean(cols[0] + 8, y), y, 200, 3.5); }
  g.fill();
  for (let fy = 30; fy < 172; fy += 22) {
    const y = fy + (fy - 30) * 0.12;
    const x0 = lean(cols[0] - 8, y), x1 = lean(560, y);
    beam(g, x0, x1, y, 6);
  }
  for (const cx of cols) {
    const top = cx === 404 || cx === 500 ? 8 : 18;
    const tx = lean(cx, top), bx = lean(cx, 170);
    const cg = g.createLinearGradient(tx - 4, 0, tx + 4, 0);
    cg.addColorStop(0, LIT); cg.addColorStop(0.35, RUST); cg.addColorStop(1, DEEP);
    g.fillStyle = cg; g.beginPath(); g.moveTo(tx - 3.5, top); g.lineTo(tx + 3.5, top); g.lineTo(bx + 3.5, 170); g.lineTo(bx - 3.5, 170); g.closePath(); g.fill();
  }
  // Cross bracing in one bay.
  g.strokeStyle = DEEP; g.lineWidth = 1.2; g.beginPath();
  g.moveTo(lean(436, 54), 54); g.lineTo(lean(468, 80), 80); g.moveTo(lean(468, 54), 54); g.lineTo(lean(436, 80), 80); g.stroke();

  // The guy derrick on the frame: mast, boom reaching out over the void, and the falls to the hook.
  const mx = lean(436, 10), tipX = 236, tipY = 4;
  g.strokeStyle = "#2a1a22"; g.lineCap = "butt"; g.lineWidth = 3; g.beginPath(); g.moveTo(mx, 30); g.lineTo(mx, -4); g.stroke();
  // The boom is a lattice: two chords and a zigzag web.
  const bx0 = mx, by0 = 26, bdx = tipX - bx0, bdy = tipY - by0, bl = Math.hypot(bdx, bdy), px = -bdy / bl * 4, py = bdx / bl * 4;
  g.lineWidth = 1.6; g.beginPath();
  g.moveTo(bx0 + px, by0 + py); g.lineTo(tipX, tipY); g.moveTo(bx0 - px, by0 - py); g.lineTo(tipX, tipY);
  for (let i = 0; i < 14; i++) {
    const t0 = i / 14, t1 = (i + 1) / 14, w0 = 1 - t0 * 0.8, w1 = 1 - t1 * 0.8;
    g.moveTo(bx0 + bdx * t0 + px * w0, by0 + bdy * t0 + py * w0); g.lineTo(bx0 + bdx * t1 - px * w1, by0 + bdy * t1 - py * w1);
  }
  g.stroke();
  g.lineWidth = 0.8; g.strokeStyle = "rgba(40,30,40,0.8)"; g.beginPath(); g.moveTo(mx, -2); g.lineTo(tipX, tipY); g.stroke();
  // Falls down to the hook block, then a sling to the dangling girder.
  const hx = tipX + 2, hy = 34;
  g.strokeStyle = "#2a2028"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(tipX - 0.8, tipY); g.lineTo(hx - 0.8, hy); g.moveTo(tipX + 0.8, tipY); g.lineTo(hx + 0.8, hy); g.stroke();
  g.fillStyle = "#e8b040"; g.fillRect(hx - 2.5, hy - 2, 5, 5);
  g.strokeStyle = "#2a2028"; g.lineWidth = 1.6; g.beginPath(); g.arc(hx, hy + 6, 2.6, -0.3, Math.PI * 1.2); g.stroke();
  const gl = 74, ga = -0.06, gcx = hx, gcy = hy + 22;
  const gx0 = gcx - Math.cos(ga) * gl / 2, gy0 = gcy - Math.sin(ga) * gl / 2, gx1 = gcx + Math.cos(ga) * gl / 2, gy1 = gcy + Math.sin(ga) * gl / 2;
  g.lineWidth = 0.9; g.beginPath(); g.moveTo(gx0 + 10, gy0 - 0.5); g.lineTo(hx, hy + 8); g.lineTo(gx1 - 10, gy1 - 0.5); g.stroke();
  g.save(); g.translate(gcx, gcy); g.rotate(ga); beam(g, -gl / 2, gl / 2, -2.5, 6); g.restore();

  // The beam the ironworkers walk, cantilevered out from the frame over the drop.
  const BX0 = 104;
  beam(g, BX0, lean(cols[0], BY) + 2, BY, 8);
  // A column stub at the beam's far end, and a coil of rope on it.
  g.fillStyle = RUST; g.fillRect(BX0 - 2, BY - 2, 8, 2);
  // A tagline from the girder's end down to the worker who steadies it.
  g.strokeStyle = "rgba(60,40,40,0.9)"; g.lineWidth = 0.8; g.beginPath();
  g.moveTo(gx1 - 1, gy1 + 3); g.quadraticCurveTo(gx1 + 6, gy1 + 20, 291, BY - 26); g.stroke();
  // Three ironworkers: one steadying the girder on the tagline, one striding out along the beam
  // with arms out for balance, and one sitting at the end with legs over the drop.
  worker(g, 296, BY, 1.2, 0.15, -0.2, 2.6, 0.4, -1);
  worker(g, 196, BY, 1.2, 0.45, -0.4, 1.35, -1.25, 1);
  // The seated one: legs hang over the edge.
  g.save(); g.translate(128, BY); g.scale(1.15, 1.15);
  g.strokeStyle = NAVY; g.lineWidth = 3.2; g.lineCap = "round"; g.beginPath();
  g.moveTo(0, -1); g.lineTo(5, -1); g.lineTo(6, 9); g.moveTo(-1, -1); g.lineTo(3, 0); g.lineTo(2.5, 10); g.stroke();
  g.fillStyle = "#2e4466"; g.beginPath(); g.moveTo(-2.5, -1); g.lineTo(-3.2, -9.5); g.quadraticCurveTo(-0.6, -11, 2, -9.5); g.lineTo(2.4, -1); g.closePath(); g.fill();
  g.strokeStyle = "#2e4466"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, -8.5); g.lineTo(3.5, -5); g.lineTo(7, -6); g.stroke();
  g.fillStyle = "#c88a64"; g.beginPath(); g.arc(-0.2, -12.4, 2.3, 0, TAU); g.fill();
  g.fillStyle = HAT; g.beginPath(); g.arc(-0.4, -13.4, 2.7, Math.PI, TAU); g.fill(); g.fillRect(-3.3, -13.6, 6.6, 1.1);
  g.restore();

  // A pair of pigeons wheeling below the beam, to sell the height.
  g.strokeStyle = "rgba(60,60,80,0.8)"; g.lineWidth = 0.9; g.beginPath();
  for (const [x, y] of [[164, 124], [176, 130]]) { g.moveTo(x - 3, y - 1); g.quadraticCurveTo(x - 1, y - 2, x, y); g.quadraticCurveTo(x + 1, y - 2, x + 3, y - 1); }
  g.stroke();
}

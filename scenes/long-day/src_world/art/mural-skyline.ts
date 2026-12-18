// The mural "skyline": an Art Deco travel poster of Foundry Falls' canal, bridge and weir under a sunburst.
// (Plain Node: pack.ts imports this as it is.)

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
// One-point perspective: the canal runs to the vanishing point (VX, HY) on the horizon. A point at depth z
// (1 is where the canal meets the bottom band) is scaled by s = 1 / z about the vanishing point.
const VX = 256, HY = 72, GY = 146, BANK = 112, QUAY = 26;
const NAVY = "#14223e", TEAL = "#1f6e72", CREAM = "#f4e6c4", GOLD = "#e8b04a", ORANGE = "#d4612c";
const gy = (z: number) => HY + (GY - HY) / z;
// The x of a building face (side -1 left, 1 right) at depth z.
const fx = (side: number, z: number) => VX + side * (BANK + QUAY) / z;

function quad(g: G, p: number[]) {
  g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.lineTo(p[6], p[7]); g.closePath();
}

// A warehouse's long face along the quay from depth z0 (near) to z1 (far), H tall in near units, with
// its end wall facing the viewer, a stepped parapet and rows of windows.
function warehouse(g: G, side: number, z0: number, z1: number, H: number, rows: number, cols: number, lit: boolean) {
  const s0 = 1 / z0, s1 = 1 / z1, x0 = fx(side, z0), x1 = fx(side, z1), D = 70;
  // End wall, in shadow, with a stepped Deco top.
  const ex = x0 + side * D * s0, top = gy(z0) - H * s0, st = 7 * s0;
  const ew = g.createLinearGradient(0, top, 0, gy(z0));
  ew.addColorStop(0, "#5a2a34"); ew.addColorStop(1, "#22203a");
  g.fillStyle = ew; g.beginPath();
  g.moveTo(x0, gy(z0)); g.lineTo(x0, top); g.lineTo(x0 + side * D * s0 * 0.3, top);
  g.lineTo(x0 + side * D * s0 * 0.3, top + st); g.lineTo(x0 + side * D * s0 * 0.6, top + st);
  g.lineTo(x0 + side * D * s0 * 0.6, top + st * 2); g.lineTo(ex, top + st * 2); g.lineTo(ex, gy(z0)); g.closePath(); g.fill();
  // Tall vertical window strips on the end wall.
  g.fillStyle = lit ? "rgba(240,190,90,0.75)" : "rgba(20,30,60,0.7)"; g.beginPath();
  for (let k = 0; k < 3; k++) {
    const wx = x0 + side * D * s0 * (0.18 + k * 0.26), ww = side * D * s0 * 0.08;
    g.rect(Math.min(wx, wx + ww), top + st * 2 + 6 * s0, Math.abs(ww), (H - 30) * s0);
  }
  g.fill();
  // The long face, warm on the left (it catches the low sun), cool on the right.
  const face = [x0, gy(z0), x0, gy(z0) - H * s0, x1, gy(z1) - H * s1, x1, gy(z1)];
  const fg = g.createLinearGradient(x0, 0, x1, 0);
  if (side < 0) { fg.addColorStop(0, "#8a3420"); fg.addColorStop(0.6, ORANGE); fg.addColorStop(1, "#f0a060"); }
  else { fg.addColorStop(0, "#3a2440"); fg.addColorStop(0.6, "#6a3044"); fg.addColorStop(1, "#b0605a"); }
  g.fillStyle = fg; g.beginPath(); quad(g, face); g.fill();
  // A cream cornice along the top.
  const ct = 4;
  g.fillStyle = side < 0 ? CREAM : "#c89a78"; g.beginPath();
  quad(g, [x0, gy(z0) - H * s0, x1, gy(z1) - H * s1, x1, gy(z1) - (H - ct) * s1, x0, gy(z0) - (H - ct) * s0]);
  g.fill();
  // Windows: columns spaced evenly in depth, rows evenly in height.
  g.fillStyle = side < 0 ? "#1c2444" : "#f2c464"; g.beginPath();
  for (let c = 0; c < cols; c++) {
    const za = z0 + (z1 - z0) * (c + 0.25) / cols, zb = z0 + (z1 - z0) * (c + 0.7) / cols;
    const xa = fx(side, za), xb = fx(side, zb);
    for (let r = 0; r < rows; r++) {
      const h0 = 12 + (H - 22) * r / rows, h1 = h0 + (H - 22) / rows * 0.62;
      quad(g, [xa, gy(za) - h0 / za, xa, gy(za) - h1 / za, xb, gy(zb) - h1 / zb, xb, gy(zb) - h0 / zb]);
    }
  }
  g.fill();
  // A pilaster line between bays gives the face its rhythm.
  g.strokeStyle = side < 0 ? "rgba(90,20,10,0.5)" : "rgba(10,10,30,0.45)"; g.lineWidth = 1; g.beginPath();
  for (let c = 0; c <= cols; c++) {
    const z = z0 + (z1 - z0) * c / cols, x = fx(side, z);
    g.moveTo(x, gy(z)); g.lineTo(x, gy(z) - (H - ct) / z);
  }
  g.stroke();
}

function chimney(g: G, x: number, base: number, top: number, w: number, smokeDir: number) {
  const cg = g.createLinearGradient(x - w, 0, x + w, 0);
  cg.addColorStop(0, "#4a1e24"); cg.addColorStop(0.35, ORANGE); cg.addColorStop(0.55, "#f09a5a"); cg.addColorStop(1, "#3a1a2a");
  g.fillStyle = cg; g.beginPath();
  g.moveTo(x - w, base); g.lineTo(x - w * 0.72, top); g.lineTo(x + w * 0.72, top); g.lineTo(x + w, base); g.closePath(); g.fill();
  // Gold bands near the top.
  g.fillStyle = GOLD;
  g.fillRect(x - w * 0.82, top, w * 1.64, 2.2);
  g.fillRect(x - w * 0.78, top + 6, w * 1.56, 1.4);
  // A streamlined plume of smoke: it rises, then streams off level in the wind, cream over shadowed peach.
  const d = smokeDir, L = 120, y0 = top - 10;
  for (const [dy, c0] of [[3, "rgba(200,140,120,"], [0, "rgba(246,234,204,"]] as [number, string][]) {
    const sg = g.createLinearGradient(x, 0, x + d * L, 0);
    sg.addColorStop(0, c0 + "1)"); sg.addColorStop(0.6, c0 + "0.7)"); sg.addColorStop(1, c0 + "0)");
    g.fillStyle = sg; g.beginPath();
    g.moveTo(x - w * 0.6, top);
    g.bezierCurveTo(x - w * 0.6, y0 - 4 + dy, x + d * 10, y0 - 6 + dy, x + d * L, y0 - 5 + dy);
    g.lineTo(x + d * L * 0.8, y0 + 2 + dy);
    g.bezierCurveTo(x + d * 20, y0 + 3 + dy, x + w * 0.6, y0 + 4, x + w * 0.6, top);
    g.closePath(); g.fill();
  }
}

// A streamlined Deco cloud: stacked rounded bars with speed lines trailing behind.
function cloud(g: G, x: number, y: number, w: number, dir: number) {
  const bars: [number, number, number][] = [[0, 0, w], [w * 0.12, 7, w * 0.8], [-w * 0.1, 14, w * 0.62]];
  for (const [dx, dy, bw] of bars) {
    const h = 7, yy = y + dy, xx = x + dx * dir;
    const cg = g.createLinearGradient(0, yy, 0, yy + h);
    cg.addColorStop(0, CREAM); cg.addColorStop(1, "#e8a878");
    g.fillStyle = cg; g.beginPath();
    g.moveTo(xx, yy); g.lineTo(xx + bw - h / 2, yy); g.arc(xx + bw - h / 2, yy + h / 2, h / 2, -Math.PI / 2, Math.PI / 2);
    g.lineTo(xx, yy + h); g.arc(xx, yy + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); g.fill();
  }
  g.strokeStyle = "rgba(244,230,196,0.55)"; g.lineWidth = 1.2; g.beginPath();
  for (const [dy, l] of [[3.5, 60], [10.5, 42], [17.5, 30]]) {
    const xs = dir > 0 ? x - 6 : x + w + 6;
    g.moveTo(xs, y + dy); g.lineTo(xs - dir * l, y + dy);
  }
  g.stroke();
}

export function paintSkyline(g: CanvasRenderingContext2D) {
  // Sky: deep navy at the top through teal to burnt orange and gold at the horizon.
  const sky = g.createLinearGradient(0, 0, 0, HY);
  sky.addColorStop(0, NAVY); sky.addColorStop(0.35, TEAL); sky.addColorStop(0.75, "#e07a3a"); sky.addColorStop(1, "#f6cc6a");
  g.fillStyle = sky; g.fillRect(0, 0, 512, HY + 2);
  // Sunburst: alternating rays from the sun.
  g.save(); g.globalAlpha = 0.16; g.fillStyle = CREAM; g.beginPath();
  const nr = 28;
  for (let i = 0; i < nr; i++) {
    if (i % 2) continue;
    const a0 = Math.PI + (i / nr) * Math.PI, a1 = Math.PI + ((i + 1) / nr) * Math.PI;
    g.moveTo(VX, HY); g.lineTo(VX + 420 * Math.cos(a0), HY + 420 * Math.sin(a0)); g.lineTo(VX + 420 * Math.cos(a1), HY + 420 * Math.sin(a1));
    g.closePath();
  }
  g.fill(); g.restore();
  // The sun: concentric bands of gold and cream.
  const sun = g.createRadialGradient(VX, HY, 0, VX, HY, 52);
  sun.addColorStop(0, "rgba(255,240,190,0.9)"); sun.addColorStop(0.5, "rgba(255,210,120,0.45)"); sun.addColorStop(1, "rgba(255,200,100,0)");
  g.fillStyle = sun; g.beginPath(); g.arc(VX, HY, 52, 0, TAU); g.fill();
  for (const [r, c] of [[30, GOLD], [25, "#f6d27a"], [20, "#fbe6a8"], [15, "#fff4d2"]] as [number, string][]) {
    g.fillStyle = c; g.beginPath(); g.arc(VX, HY, r, Math.PI, TAU); g.fill();
  }
  // Chimneys stand behind the warehouses, so they go first, and the wind takes all their smoke west.
  chimney(g, 40, 90, 12, 9, -1);
  chimney(g, 172, 76, 34, 5, -1);
  chimney(g, 470, 90, 10, 9, -1);
  chimney(g, 352, 76, 40, 5, -1);
  cloud(g, 70, 12, 120, 1);
  cloud(g, 330, 16, 110, -1);
  cloud(g, 200, 2, 64, 1);
  // Distant town on the horizon: hazy stepped blocks and slim stacks.
  g.fillStyle = "rgba(190,110,90,0.55)"; g.beginPath();
  for (const [x, w, h] of [[214, 14, 10], [226, 10, 14], [236, 8, 8], [270, 9, 12], [279, 14, 8], [292, 8, 15]]) g.rect(x, HY - h, w, h + 1);
  g.rect(231, HY - 24, 2.4, 24); g.rect(285, HY - 22, 2.2, 22);
  g.fill();
  // The ground beyond the buildings and the far canal.
  const far = g.createLinearGradient(0, HY, 0, GY);
  far.addColorStop(0, "#c07a5a"); far.addColorStop(1, "#4a2a3a");
  g.fillStyle = far; g.fillRect(0, HY, 512, GY - HY);
  // Quays: pale stone wedges between the buildings and the water, with paving lines to the horizon.
  for (const side of [-1, 1]) {
    const qg = g.createLinearGradient(0, HY, 0, GY);
    qg.addColorStop(0, "#f0c890"); qg.addColorStop(1, side < 0 ? "#b88a6a" : "#6a5060");
    g.fillStyle = qg; g.beginPath();
    g.moveTo(VX, HY); g.lineTo(VX + side * (BANK + QUAY) * 3, HY + (GY - HY) * 3); g.lineTo(VX + side * BANK, GY); g.closePath(); g.fill();
  }
  // The canal.
  const water = g.createLinearGradient(0, HY, 0, GY);
  water.addColorStop(0, "#f6cc6a"); water.addColorStop(0.18, "#e08a4a"); water.addColorStop(0.45, "#2a8a88"); water.addColorStop(1, "#123a4a");
  g.fillStyle = water; g.beginPath(); g.moveTo(VX, HY); g.lineTo(VX - BANK, GY); g.lineTo(VX + BANK, GY); g.closePath(); g.fill();
  // The sun's glitter path down the middle of the water, and ripples.
  const gl = g.createLinearGradient(0, HY, 0, GY);
  gl.addColorStop(0, "rgba(255,240,190,0.9)"); gl.addColorStop(1, "rgba(255,220,140,0.1)");
  g.fillStyle = gl; g.beginPath(); g.moveTo(VX, HY); g.lineTo(VX - 18, GY); g.lineTo(VX + 18, GY); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,236,190,0.6)"; g.lineWidth = 1; g.beginPath();
  for (let i = 1; i < 16; i++) {
    const z = 9 / (i * 0.75), y = gy(z), half = BANK / z;
    for (const f of [-0.6, -0.15, 0.35]) {
      const c = VX + half * (f + ((i * 37) % 10) / 40), l = half * 0.22;
      g.moveTo(c - l, y); g.lineTo(c + l, y);
    }
  }
  g.stroke();
  // The weir: dark smooth water above the lip, a rolled cream crest, a curtain of falling water streaked
  // teal, and two rows of scalloped foam with spray.
  const zw = 1.6, yw = gy(zw), drop = 15, hw = BANK / zw, hb = (yw + drop - HY) / (GY - HY) * BANK;
  g.fillStyle = "rgba(14,60,80,0.55)"; g.fillRect(VX - hw, yw - 4, hw * 2, 4);
  const fall = g.createLinearGradient(0, yw, 0, yw + drop);
  fall.addColorStop(0, "#fff6dc"); fall.addColorStop(0.25, "#9fe0d4"); fall.addColorStop(0.7, "#3aa8a4"); fall.addColorStop(1, "#e8f6ee");
  g.fillStyle = fall; g.beginPath(); quad(g, [VX - hw, yw, VX + hw, yw, VX + hb, yw + drop, VX - hb, yw + drop]); g.fill();
  g.strokeStyle = "rgba(255,250,235,0.75)"; g.lineWidth = 1; g.beginPath();
  for (let f = -0.97; f < 1; f += 0.055) {
    g.moveTo(VX + hw * f, yw + 2); g.quadraticCurveTo(VX + hw * f * 1.01, yw + drop * 0.5, VX + hb * f, yw + drop - 3);
  }
  g.stroke();
  g.fillStyle = CREAM; g.fillRect(VX - hw, yw - 1, hw * 2, 2.2);
  for (const [dy, r, c] of [[0, 4.5, "#e4f4ee"], [3, 3.6, "#ffffff"]] as [number, number, string][]) {
    g.fillStyle = c; g.beginPath();
    for (let x = VX - hb + r; x < VX + hb; x += r * 1.8) { g.moveTo(x + r, yw + drop + dy); g.arc(x, yw + drop + dy, r, Math.PI, TAU); }
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath();
  for (let i = 0; i < 26; i++) {
    const x = VX - hb + ((i * 73) % 100) / 100 * hb * 2, y = yw + drop - 5 - ((i * 37) % 7), r = 0.8 + (i % 3) * 0.4;
    g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
  }
  g.fill();

  // Warehouses, far to near so the near ones overlap.
  const left: [number, number, number, number, number, boolean][] = [
    [6, 10, 96, 3, 3, false], [3.8, 6, 118, 4, 4, false], [2.2, 3.8, 100, 3, 4, false], [1.4, 2.2, 112, 4, 4, false], [0.9, 1.4, 104, 3, 4, false], [0.5, 0.9, 86, 3, 4, false],
  ];
  const right: [number, number, number, number, number, boolean][] = [
    [6, 10, 110, 3, 3, true], [4, 6, 92, 3, 3, true], [2.2, 4, 116, 4, 5, true], [1.4, 2.2, 96, 3, 3, true], [0.9, 1.4, 108, 4, 4, true], [0.5, 0.9, 84, 3, 4, true],
  ];
  for (let i = 0; i < left.length; i++) {
    for (const [side, w] of [[-1, left[i]], [1, right[i]]] as [number, typeof left[0]][]) warehouse(g, side, w[0], w[1], w[2], w[3], w[4], w[5]);
    if (i === 2) bridge(g, 2.2);
  }
  lamp(g, 118, 1);
  lamp(g, 394, 1);
  // Title band: navy with gold rules, a fan echoing the sun, and chevrons. No lettering.
  g.fillStyle = NAVY; g.fillRect(0, GY, 512, 160 - GY);
  g.fillStyle = GOLD; g.fillRect(0, GY, 512, 1.6); g.fillRect(0, GY + 3, 512, 0.8); g.fillRect(0, 158.4, 512, 1.6);
  g.fillStyle = GOLD; g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a0 = Math.PI + (i / 9) * Math.PI + 0.04, a1 = Math.PI + ((i + 1) / 9) * Math.PI - 0.04;
    g.moveTo(VX, 158); g.arc(VX, 158, 10, a0, a1); g.closePath();
  }
  g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 1.2; g.beginPath();
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const x = VX + side * (18 + k * 6); g.moveTo(x, 150); g.lineTo(x + side * 4, 153.5); g.lineTo(x, 157); }
    g.moveTo(VX + side * 40, 153.5); g.lineTo(VX + side * 240, 153.5);
  }
  g.stroke();
  g.fillStyle = TEAL; g.beginPath();
  for (const side of [-1, 1]) for (let k = 0; k < 6; k++) { const x = VX + side * (60 + k * 34); g.moveTo(x, 150.5); g.lineTo(x + 3, 153.5); g.lineTo(x, 156.5); g.lineTo(x - 3, 153.5); g.closePath(); }
  g.fill();
}

// The steel truss bridge across the canal at depth z: a camelback Warren truss between the quays.
function bridge(g: G, z: number) {
  const s = 1 / z, y = gy(z) - 4 * s, xa = fx(-1, z), xb = fx(1, z), h = 50 * s;
  const n = 8, top = (t: number) => y - h * (0.62 + 0.38 * Math.sin(Math.PI * t));
  // Abutments.
  g.fillStyle = "#3a2a40"; g.fillRect(VX - BANK * s - 6 * s, y, 12 * s, 7 * s); g.fillRect(VX + BANK * s - 6 * s, y, 12 * s, 7 * s);
  g.fillStyle = NAVY; g.fillRect(xa, y - 4 * s, xb - xa, 7 * s);
  g.strokeStyle = NAVY; g.lineWidth = 4.5 * s; g.lineJoin = "round"; g.beginPath();
  g.moveTo(xa, y);
  for (let i = 0; i <= n; i++) { const t = i / n, x = xa + (xb - xa) * t; g.lineTo(x, top(t)); }
  g.lineTo(xb, y);
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, xm = xa + (xb - xa) * (t0 + t1) / 2;
    g.moveTo(xa + (xb - xa) * t0, top(t0)); g.lineTo(xm, y); g.lineTo(xa + (xb - xa) * t1, top(t1));
  }
  g.stroke();
  g.strokeStyle = "rgba(250,210,120,0.9)"; g.lineWidth = 0.9; g.beginPath();
  for (let i = 0; i <= n; i++) { const t = i / n, x = xa + (xb - xa) * t; if (i) g.lineTo(x, top(t) - 1); else g.moveTo(x, top(t) - 1); }
  g.stroke();
}

// A narrowboat heading up the canal at depth z, off centre by f of the half-width, seen from astern.
function barge(g: G, z: number, f: number) {
  const s = 1 / z, x = VX + BANK * s * f, y = gy(z) - 2 * s, w = 26 * s, h = 9 * s;
  g.strokeStyle = "rgba(255,240,200,0.6)"; g.lineWidth = 1; g.beginPath();
  g.moveTo(x - w * 0.6, y + 3 * s); g.lineTo(x - w * 1.3, y + 10 * s); g.moveTo(x + w * 0.6, y + 3 * s); g.lineTo(x + w * 1.3, y + 10 * s);
  g.moveTo(x - w * 0.3, y + 5 * s); g.lineTo(x - w * 0.8, y + 13 * s); g.moveTo(x + w * 0.3, y + 5 * s); g.lineTo(x + w * 0.8, y + 13 * s);
  g.stroke();
  g.fillStyle = NAVY; g.beginPath();
  g.moveTo(x - w / 2, y - h * 0.2); g.lineTo(x + w / 2, y - h * 0.2); g.lineTo(x + w * 0.42, y + h * 0.4); g.lineTo(x - w * 0.42, y + h * 0.4); g.closePath(); g.fill();
  g.fillStyle = GOLD; g.fillRect(x - w / 2, y - h * 0.2, w, 1.4 * s);
  const cab = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  cab.addColorStop(0, "#f0884a"); cab.addColorStop(1, "#8a3420");
  g.fillStyle = cab; g.fillRect(x - w * 0.38, y - h * 1.15, w * 0.76, h * 0.95);
  g.fillStyle = CREAM; g.fillRect(x - w * 0.44, y - h * 1.3, w * 0.88, h * 0.2);
  g.fillStyle = TEAL; g.fillRect(x - w * 0.12, y - h * 0.9, w * 0.24, h * 0.7);
  g.fillStyle = NAVY; g.fillRect(x + w * 0.2, y - h * 1.9, 2.2 * s, h * 0.65);
}

// A Deco quay lamp: a fluted post with a glowing globe.
function lamp(g: G, x: number, z: number) {
  const s = 1 / z, base = gy(z) + 2;
  g.fillStyle = NAVY;
  g.fillRect(x - 2.2 * s, base - 70 * s, 4.4 * s, 70 * s);
  g.beginPath(); g.moveTo(x - 6 * s, base); g.lineTo(x - 3 * s, base - 8 * s); g.lineTo(x + 3 * s, base - 8 * s); g.lineTo(x + 6 * s, base); g.fill();
  const lg = g.createRadialGradient(x, base - 76 * s, 0, x, base - 76 * s, 16 * s);
  lg.addColorStop(0, "rgba(255,240,190,0.9)"); lg.addColorStop(1, "rgba(255,220,140,0)");
  g.fillStyle = lg; g.beginPath(); g.arc(x, base - 76 * s, 16 * s, 0, TAU); g.fill();
  g.fillStyle = "#fff2cc"; g.beginPath(); g.arc(x, base - 76 * s, 5 * s, 0, TAU); g.fill();
  g.fillStyle = GOLD; g.fillRect(x - 4 * s, base - 71 * s, 8 * s, 2 * s);
}

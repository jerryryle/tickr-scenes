// The mural "canalHeron": a great blue heron in the shallows of the canal at dawn, mills soft behind.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
type P = [number, number];
const W = 512, H = 160, HORIZON = 100, WATERLINE = 137;

function r1(v: number) { return Math.round(v * 10) / 10; }
function bez(p: P[], t: number): P {
  const u = 1 - t;
  return [
    u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
    u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
  ];
}
// A tapering band along a cubic centreline, w0 wide at its start and w1 at its end, as a path.
function tube(g: G, p: P[], w0: number, w1: number, n: number) {
  const L: P[] = [], R: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = bez(p, Math.max(0, t - 0.01)), b = bez(p, Math.min(1, t + 0.01)), c = bez(p, t);
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    L.push([c[0] - (dy / d) * w, c[1] + (dx / d) * w]); R.push([c[0] + (dy / d) * w, c[1] - (dx / d) * w]);
  }
  g.beginPath(); g.moveTo(r1(L[0][0]), r1(L[0][1]));
  for (const q of L.slice(1)) g.lineTo(r1(q[0]), r1(q[1]));
  for (const q of R.reverse()) g.lineTo(r1(q[0]), r1(q[1]));
  g.closePath();
}
function dab(g: G, x: number, y: number, dx: number, dy: number, bend: number, w: number, col: string) {
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(r1(x), r1(y)); g.quadraticCurveTo(r1(x + dx / 2 - dy * bend), r1(y + dy / 2 + dx * bend), r1(x + dx), r1(y + dy)); g.stroke();
}
function mix(a: number[], b: number[], t: number) { return a.map((v, i) => v + (b[i] - v) * t); }
function rgb(c: number[], a = 1) { return `rgba(${c.map((v) => Math.round(v)).join(",")},${a})`; }
// The sky's colour at height y, for the brushwork laid over the gradient.
const SKY: [number, number[]][] = [[0, [40, 52, 104]], [30, [110, 86, 140]], [62, [226, 128, 112]], [86, [250, 186, 120]], [100, [255, 222, 160]]];
function skyAt(y: number) {
  for (let i = 1; i < SKY.length; i++) if (y <= SKY[i][0]) return mix(SKY[i - 1][1], SKY[i][1], (y - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]));
  return SKY[SKY.length - 1][1];
}

// The heron's parts, each as a path, facing left with its legs in the water at WATERLINE.
const NECK: P[] = [[274, 78], [244, 66], [284, 46], [254, 27]];
function bodyPath(g: G) {
  g.beginPath(); g.moveTo(262, 80);
  g.bezierCurveTo(270, 66, 300, 64, 320, 76);
  g.bezierCurveTo(332, 84, 340, 96, 348, 108);
  g.bezierCurveTo(334, 106, 322, 104, 312, 103);
  g.bezierCurveTo(300, 106, 284, 106, 274, 101);
  g.bezierCurveTo(262, 96, 258, 88, 262, 80); g.closePath();
}
function neckPath(g: G) { tube(g, NECK, 19, 8.5, 16); }
// A point across the neck at t along it: f is -0.5 at its back edge and 0.5 at its front (throat).
function neckAt(t: number, f: number): P {
  const a = bez(NECK, Math.max(0, t - 0.01)), b = bez(NECK, Math.min(1, t + 0.01)), c = bez(NECK, t);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 19 + (8.5 - 19) * t;
  // (The normal (dy, -dx) points to the left of travel, which is the bird's front as the neck rises.)
  return [c[0] + ((b[1] - a[1]) / d) * w * f, c[1] - ((b[0] - a[0]) / d) * w * f];
}
// A strip of the neck between fractions f0 and f1 across it, filled.
function ribbon(g: G, _p: P[], _w0: number, _w1: number, f0: number, f1: number, col: string) {
  const n = 16, L: P[] = [], R: P[] = [];
  for (let i = 0; i <= n; i++) { L.push(neckAt(i / n, f0)); R.push(neckAt(i / n, f1)); }
  g.beginPath(); g.moveTo(r1(L[0][0]), r1(L[0][1]));
  for (const q of L.slice(1)) g.lineTo(r1(q[0]), r1(q[1]));
  for (const q of R.reverse()) g.lineTo(r1(q[0]), r1(q[1]));
  g.closePath(); g.fillStyle = col; g.fill();
}
function headPath(g: G) { g.beginPath(); g.ellipse(253, 25, 9, 6.5, -0.15, 0, Math.PI * 2); }
function billPath(g: G) { g.beginPath(); g.moveTo(246, 21.5); g.lineTo(212, 29.5); g.lineTo(246, 28.5); g.closePath(); }
const LEGS: P[][] = [[[284, 100], [283, 112], [281, 124], [280, 140]], [[296, 100], [298, 114], [301, 126], [303, 141]]];
function legPath(g: G, i: number) { tube(g, LEGS[i], 4.5, 2.6, 6); }

function heronSilhouette(g: G) {
  bodyPath(g); g.fill(); neckPath(g); g.fill(); headPath(g); g.fill(); billPath(g); g.fill();
  legPath(g, 0); g.fill(); legPath(g, 1); g.fill();
}

function paintHeron(g: G, rnd: () => number) {
  // Legs: olive-ochre, lit along their right edges.
  for (let i = 0; i < 2; i++) {
    legPath(g, i); g.fillStyle = i ? "#3b3330" : "#4a3f36"; g.fill();
    g.save(); g.clip(); g.globalAlpha = 0.7;
    for (let y = 102; y < 140; y += 6) dab(g, LEGS[i][0][0] + 1.6 + (y - 100) * (i ? 0.17 : -0.1), y, 0, 6, 0, 1.4, "#b89060");
    g.restore();
  }
  // Thigh feathers.
  g.fillStyle = "#6b4a42"; g.beginPath(); g.ellipse(290, 100, 10, 5, 0.2, 0, Math.PI * 2); g.fill();

  // Body: slate blue, darker flight feathers trailing to the back, warm rim light on the back.
  bodyPath(g); g.fillStyle = "#475576"; g.fill();
  g.save(); bodyPath(g); g.clip();
  const bg = g.createLinearGradient(280, 66, 300, 106);
  bg.addColorStop(0, "#6f7ea0"); bg.addColorStop(0.5, "#4a5879"); bg.addColorStop(1, "#262c44");
  g.fillStyle = bg; g.fillRect(256, 60, 100, 50);
  // The folded wing: long overlapping feather strokes swept back and down.
  for (let i = 0; i < 46; i++) {
    const t = rnd(), x = 272 + t * 52, y = 74 + t * 10 + rnd() * 20;
    const c = rnd() < 0.5 ? "#8090b4" : rnd() < 0.5 ? "#33395a" : "#5c6a90";
    dab(g, x, y, 14 + rnd() * 10, 4 + rnd() * 5, 0.08, 1.2 + rnd() * 1.6, c);
  }
  // Primaries: dark, almost black, at the wing tip.
  for (let i = 0; i < 7; i++) dab(g, 306 + i * 3, 84 + i * 1.6, 30, 14 + i, 0.05, 2.2, i % 2 ? "#1c2034" : "#272c45");
  // Breast plumes: pale streaks hanging from the front of the body.
  for (let i = 0; i < 14; i++) dab(g, 262 + rnd() * 16, 82 + rnd() * 6, 2 + rnd() * 6, 12 + rnd() * 8, 0.1, 1.2, rnd() < 0.5 ? "#c8c0cc" : "#8e8aa4");
  // Rim light from the sunrise behind.
  g.globalAlpha = 0.9;
  g.lineWidth = 2.4; g.strokeStyle = "#ffcf94"; g.lineCap = "round";
  g.beginPath(); g.moveTo(268, 70); g.bezierCurveTo(280, 64, 302, 64, 321, 76); g.bezierCurveTo(332, 84, 339, 95, 346, 106); g.stroke();
  g.globalAlpha = 1;
  g.restore();
  // Shoulder patch: the dark-and-rufous bend of the wing.
  g.fillStyle = "#5a3a40"; g.beginPath(); g.ellipse(272, 82, 4, 2.6, -0.6, 0, Math.PI * 2); g.fill();
  // Pale scapular plumes draped over the back towards the tail.
  for (let i = 0; i < 9; i++) dab(g, 300 + i * 3, 74 + i * 1.2, 22 + rnd() * 8, 12 + rnd() * 6, -0.08, 0.9, rnd() < 0.5 ? "rgba(214,214,230,0.8)" : "rgba(160,170,200,0.8)");

  // Neck: grey-lilac at the back, white at the throat with a dark streaked front.
  neckPath(g); g.fillStyle = "#8a7c96"; g.fill();
  g.save(); neckPath(g); g.clip();
  // Along the neck: a shaded back, a white throat, black streaks down the front, rim light behind.
  ribbon(g, NECK, 19, 8.5, -0.55, -0.22, "#62566f"); ribbon(g, NECK, 19, 8.5, 0.02, 0.36, "#f1ece6");
  ribbon(g, NECK, 19, 8.5, -0.55, -0.42, "#ffd29a");
  for (let i = 2; i < 17; i++) {
    const t = i / 22, a = neckAt(t, 0.16), b = neckAt(t + 0.025, 0.16);
    dab(g, a[0], a[1], b[0] - a[0], b[1] - a[1], 0, 1.5, "#22202e");
  }
  // Long plumes falling from the base of the neck over the breast.
  for (let i = 0; i < 10; i++) dab(g, 258 + rnd() * 10, 68 + rnd() * 6, -2 + rnd() * 4, 14 + rnd() * 6, 0.15, 1, "#e4dce2");
  g.restore();

  // Head: white face, black crown stripe running back into a trailing plume.
  headPath(g); g.fillStyle = "#f4f0ea"; g.fill();
  g.fillStyle = "#14141e";
  g.beginPath(); g.moveTo(247, 20.5); g.quadraticCurveTo(255, 16, 262, 20); g.lineTo(286, 26); g.lineTo(262, 23.5);
  g.quadraticCurveTo(255, 22.5, 247, 23); g.closePath(); g.fill();
  g.strokeStyle = "#14141e"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(262, 22); g.quadraticCurveTo(276, 24, 290, 30); g.stroke();
  // Bill: orange-yellow dagger, the lower mandible a little darker, lit along the top.
  billPath(g); g.fillStyle = "#e8a23a"; g.fill();
  g.fillStyle = "#b06a24"; g.beginPath(); g.moveTo(246, 26); g.lineTo(212, 29.5); g.lineTo(246, 28.5); g.closePath(); g.fill();
  g.strokeStyle = "#ffe0a0"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(245, 22.2); g.lineTo(216, 28.8); g.stroke();
  // Eye.
  g.fillStyle = "#f2c230"; g.beginPath(); g.arc(249, 24, 2, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#101010"; g.beginPath(); g.arc(248.6, 24, 1, 0, Math.PI * 2); g.fill();
}

export function paintCanalHeron(g: CanvasRenderingContext2D) {
  const rnd = mulberry32(0x4e60);
  g.lineCap = "round"; g.lineJoin = "round";

  // Sky: indigo overhead warming to a gold horizon, the sun low on the right.
  const sky = g.createLinearGradient(0, 0, 0, HORIZON);
  for (const [y, c] of SKY) sky.addColorStop(y / HORIZON, rgb(c));
  g.fillStyle = sky; g.fillRect(0, 0, W, HORIZON);
  const sun = g.createRadialGradient(404, 74, 4, 404, 74, 160);
  sun.addColorStop(0, "rgba(255,244,214,1)"); sun.addColorStop(0.12, "rgba(255,214,150,0.85)"); sun.addColorStop(1, "rgba(255,170,110,0)");
  g.fillStyle = sun; g.fillRect(0, 0, W, HORIZON);
  // Broad horizontal brushwork through the sky and a few lit cloud bands.
  for (let i = 0; i < 110; i++) {
    const y = rnd() * HORIZON, x = rnd() * W - 20, c = skyAt(y + (rnd() - 0.5) * 14);
    dab(g, x, y, 30 + rnd() * 50, (rnd() - 0.5) * 3, 0.02, 3 + rnd() * 6, rgb(mix(c, [255, 210, 180], rnd() * 0.2), 0.4));
  }
  for (let i = 0; i < 26; i++) {
    const y = 34 + rnd() * 40, x = 300 + rnd() * 230 - 60;
    dab(g, x, y, 30 + rnd() * 50, -1 + rnd() * 2, 0.01, 1.4 + rnd() * 2, rgb([255, 200 + rnd() * 40, 150 + rnd() * 50], 0.6));
    dab(g, x + 4, y + 2.5, 30 + rnd() * 40, 0, 0.01, 1.6, rgb([150, 90, 130], 0.35));
  }
  g.fillStyle = "#fff6de"; g.beginPath(); g.arc(404, 74, 11, 0, Math.PI * 2); g.fill();
  // A few birds crossing towards the sun.
  g.strokeStyle = "#4a3450"; g.lineWidth = 1.1;
  for (const [x, y, s] of [[332, 30, 4], [344, 36, 3.2], [326, 40, 3.4], [352, 26, 2.6]]) {
    g.beginPath(); g.moveTo(x - s, y - s * 0.4); g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.4); g.stroke();
  }

  // The town, soft and hazy: far mills and chimneys, a steel arch bridge on the left.
  const far = "#b37e8c", near = "#8e6078";
  g.fillStyle = far;
  g.fillRect(0, 84, W, 18);
  for (const [x, w, h] of [[8, 34, 12], [60, 26, 8], [96, 40, 14], [190, 30, 10], [344, 46, 16], [430, 30, 9], [470, 42, 13]]) g.fillRect(x, 84 - h, w, h + 2);
  // Saw-tooth mill roofs.
  g.beginPath(); g.moveTo(96, 70);
  for (let x = 96; x < 136; x += 10) { g.lineTo(x + 10, 62); g.lineTo(x + 10, 70); }
  g.closePath(); g.fill();
  g.fillStyle = near;
  for (const [x, w, top] of [[22, 5, 30], [118, 6, 22], [130, 4, 40], [356, 6, 26], [374, 5, 40], [452, 7, 18], [486, 5, 34]]) {
    g.beginPath(); g.moveTo(x, 96); g.lineTo(x + 0.6, top); g.lineTo(x + w - 0.6, top); g.lineTo(x + w, 96); g.closePath(); g.fill();
    g.fillRect(x - 0.8, top, w + 1.6, 2.5);
  }
  // Drifting smoke from the stacks, warm on the sun side.
  for (const [x, top] of [[24.5, 30], [121, 22], [359, 26], [455.5, 18], [488.5, 34]]) {
    for (let k = 0; k < 6; k++) {
      g.fillStyle = rgb([236, 184 + k * 8, 182], 0.2 - k * 0.022);
      g.beginPath(); g.ellipse(x + 2 + k * 5.5, top - 4 - k * 2, 3.5 + k * 1.8, 2.6 + k, -0.2, 0, Math.PI * 2); g.fill();
    }
  }
  g.fillRect(0, 90, W, 12);
  // The bridge: a tied arch with hangers, deck low over the water.
  g.strokeStyle = near; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(30, 92); g.quadraticCurveTo(110, 50, 190, 92); g.stroke();
  g.lineWidth = 0.8;
  for (let x = 42; x < 182; x += 9) { const t = (x - 30) / 160, y = 92 - 84 * t * (1 - t) * 0.5 * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, 92); g.stroke(); }
  g.fillRect(22, 90, 176, 3);
  // Haze in front of the town.
  const haze = g.createLinearGradient(0, 70, 0, HORIZON);
  haze.addColorStop(0, "rgba(255,200,160,0)"); haze.addColorStop(1, "rgba(255,206,160,0.55)");
  g.fillStyle = haze; g.fillRect(0, 60, W, HORIZON - 60);

  // Water: the sky mirrored, darkening towards the viewer.
  const water = g.createLinearGradient(0, HORIZON, 0, H);
  water.addColorStop(0, "#f2c493"); water.addColorStop(0.25, "#d68a86"); water.addColorStop(0.65, "#6e5a86"); water.addColorStop(1, "#2c3058");
  g.fillStyle = water; g.fillRect(0, HORIZON, W, H - HORIZON);
  // The heron's reflection, broken up by the ripples painted over it.
  g.save(); g.beginPath(); g.rect(0, HORIZON + 2, W, H); g.clip();
  g.translate(0, WATERLINE * 2); g.scale(1, -1); g.globalAlpha = 0.55; g.fillStyle = "#2a2848";
  heronSilhouette(g);
  g.restore();
  // Ripples: long horizontal strokes, lighter near the horizon and in the sun's path.
  for (let i = 0; i < 120; i++) {
    const t = rnd(), y = HORIZON + 1 + t * t * 58, x = rnd() * W - 20, len = 10 + (1 - t) * 50 * rnd() + 6;
    const inPath = Math.abs(x + len / 2 - 404) < 20 + t * 40 && rnd() < 0.8;
    const c = inPath ? [255, 232, 180] : rnd() < 0.5 ? mix([255, 214, 170], [150, 120, 170], t) : mix([200, 120, 120], [34, 36, 70], t);
    dab(g, x, y, len, 0, 0, 0.8 + t * 2.4, rgb(c, inPath ? 0.85 : 0.5));
  }
  // Ripple rings where the legs meet the water.
  g.strokeStyle = "rgba(255,226,180,0.6)"; g.lineWidth = 1;
  for (const [x, rx] of [[280, 7], [303, 8]]) { g.beginPath(); g.ellipse(x, WATERLINE + 1.5, rx, rx * 0.2, 0, 0.2, Math.PI - 0.2); g.stroke(); }

  // Reeds behind the heron on the far bank, a thin dark line of them.
  for (let i = 0; i < 18; i++) {
    const x = 150 + rnd() * 220, h = 10 + rnd() * 16, lean = (rnd() - 0.5) * 8;
    dab(g, x, HORIZON + 4, lean, -h, 0.05, 1.3, "rgba(80,56,86,0.8)");
  }

  paintHeron(g, rnd);
  // The water closes over the feet.
  g.fillStyle = "rgba(120,96,140,0.55)";
  g.beginPath(); g.ellipse(281, WATERLINE + 2.5, 4, 1.4, 0, 0, Math.PI * 2); g.ellipse(304, WATERLINE + 3.5, 4, 1.4, 0, 0, Math.PI * 2); g.fill();

  // Foreground reeds and bulrushes at both ends, dark against the light, lit along one edge.
  const banks: [number, number][] = [[-6, 96], [430, 88]];
  for (const [x0, span] of banks) {
    for (let i = 0; i < 22; i++) {
      const x = x0 + rnd() * span, top = 14 + rnd() * 70, bend = (rnd() - 0.5) * 50 + (x0 > 0 ? 10 : -6);
      const p: P[] = [[x, H + 2], [x + bend * 0.1, H - (H - top) * 0.4], [x + bend * 0.5, top + 18], [x + bend, top]];
      tube(g, p, 3.4 + rnd() * 2, 0.3, 8);
      g.fillStyle = rnd() < 0.5 ? "#1e2238" : "#2a2c3c"; g.fill();
      if (rnd() < 0.55) { tube(g, p.map(([a, b]) => [a + 1, b] as P), 1, 0.2, 8); g.fillStyle = "rgba(255,190,130,0.55)"; g.fill(); }
    }
    for (let i = 0; i < 4; i++) {
      const x = x0 + 10 + rnd() * (span - 20), top = 26 + rnd() * 44;
      dab(g, x, H, (rnd() - 0.5) * 6, top - H, 0, 1.6, "#272a3a");
      g.fillStyle = "#4a2e26"; g.beginPath(); g.ellipse(x + 0.5, top + 9, 3, 9, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(255,190,130,0.6)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2.6, top + 3); g.lineTo(x + 2.6, top + 15); g.stroke();
    }
  }
}

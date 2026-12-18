// The mural "scrapCrane": a great crane welded from scrap steel takes off over the river and the mill, among paper cranes.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = "#1b2a2e";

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
// A rivet: a dark dot with a bright glint.
function rivet(g: G, x: number, y: number, r: number) {
  disc(g, "#24312f", x, y, r); disc(g, "#f4e2b0", x - r * 0.35, y - r * 0.35, r * 0.45);
}
// A gear of n teeth: outer radius r, a hub hole, in fill with an ink rim.
function gear(g: G, x: number, y: number, r: number, n: number, fill: string, rot: number) {
  g.beginPath();
  for (let i = 0; i < n * 4; i++) {
    const a = rot + (i / (n * 4)) * TAU, rr = (i % 4 < 2) ? r : r * 0.8;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
  disc(g, "rgba(255,240,200,0.35)", x - r * 0.2, y - r * 0.2, r * 0.55);
  disc(g, INK, x, y, r * 0.28);
}
// A hex bolt head seen end-on.
function bolt(g: G, x: number, y: number, r: number) {
  const p: number[] = [];
  for (let i = 0; i < 6; i++) p.push(x + Math.cos(i * TAU / 6 + 0.3) * r, y + Math.sin(i * TAU / 6 + 0.3) * r);
  poly(g, "#9fb0ae", p); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke();
  disc(g, "#5c6c6a", x, y, r * 0.4);
}

// Metal finishes: [light edge, body, shadow edge].
const PATINA = ["#9fe0cc", "#3f9a8a", "#1d5552"];
const DEEP = ["#6fb8aa", "#2a6f6a", "#143a3c"];
const RUST = ["#f6b06a", "#c8582a", "#6e2a16"];
const STEEL = ["#dfe6e0", "#8fa3a2", "#4a5a5c"];

// One welded plate feather from (x, y), heading a, len long and w wide, with a cut tip, shaded as
// a curved plate across its width, rust creeping in from the tip when rusty.
function feather(g: G, x: number, y: number, a: number, len: number, w: number, m: string[], rusty: number, rnd: () => number) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath();
  g.moveTo(0, -w / 2); g.lineTo(len - w * 0.9, -w / 2); g.lineTo(len, -w * 0.05);
  g.lineTo(len - w * 0.5, w / 2); g.lineTo(0, w / 2); g.closePath();
  const q = g.createLinearGradient(0, -w / 2, 0, w / 2);
  q.addColorStop(0, m[0]); q.addColorStop(0.45, m[1]); q.addColorStop(1, m[2]);
  g.fillStyle = q; g.fill();
  if (rusty > 0) {
    const r = g.createLinearGradient(len * (1 - rusty), 0, len, 0);
    r.addColorStop(0, "rgba(200,88,42,0)"); r.addColorStop(0.5, "rgba(200,88,42,0.85)"); r.addColorStop(1, "rgba(120,46,20,0.95)");
    g.fillStyle = r; g.fill();
  }
  g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
  // A weld seam down the middle and a row of rivets.
  line(g, "rgba(20,40,40,0.45)", 0.8, [w * 0.6, w * 0.08, len - w * 1.1, w * 0.08]);
  for (let s = w * 0.8; s < len - w; s += 11 + rnd() * 4) rivet(g, s, -w * 0.2, 0.9);
  g.restore();
}
// A rounded covert plate, like a fish scale, overlapping its neighbours.
function scale(g: G, x: number, y: number, a: number, r: number, m: string[]) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(-r, -r * 0.6); g.lineTo(r * 0.2, -r * 0.6); g.arc(r * 0.2, 0, r * 0.6, -Math.PI / 2, Math.PI / 2); g.lineTo(-r, r * 0.6); g.closePath();
  const q = g.createLinearGradient(0, -r * 0.6, 0, r * 0.6);
  q.addColorStop(0, m[0]); q.addColorStop(0.5, m[1]); q.addColorStop(1, m[2]);
  g.fillStyle = q; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke();
  rivet(g, r * 0.35, -r * 0.05, 1);
  g.restore();
}

// A wing: feathers rooted along the arm from shoulder S to wrist W, fanning from angle a0 at the
// shoulder to a1 at the wrist, then primaries fanning on from a1 to a2, over a solid plate web so
// only the tips part like fingers; coverts in rows over the arm.
function wing(g: G, sx: number, sy: number, wx: number, wy: number, a0: number, a1: number, a2: number, far: boolean, rnd: () => number) {
  const metals = far ? [DEEP, STEEL, DEEP] : [PATINA, STEEL, PATINA];
  // The web: the arm, out along the feathers to two thirds of their length, and back.
  const NP = 6, NS = 7;
  const web: number[] = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, x = sx + (wx - sx) * t, y = sy + (wy - sy) * t, a = a0 + (a1 - a0) * t, l = (30 + 26 * t) * 0.7;
    web.push(x + Math.cos(a) * l, y + Math.sin(a) * l);
  }
  for (let i = 1; i < NP; i++) {
    const t = i / (NP - 1), a = a1 + (a2 - a1) * t;
    web.push(wx + Math.cos(a) * 44, wy + Math.sin(a) * 44);
  }
  web.push(wx, wy, sx, sy);
  poly(g, INK, web);
  // Primaries first, outermost at the back.
  for (let i = NP - 1; i >= 0; i--) {
    const t = i / (NP - 1), a = a1 + (a2 - a1) * t, len = 60 + 18 * Math.sin(t * Math.PI * 0.8);
    feather(g, wx, wy, a, len, 12, far ? (i % 2 ? STEEL : DEEP) : (i % 2 ? STEEL : PATINA), 0.3 + 0.15 * (i % 3), rnd);
  }
  // Secondaries along the arm, outer ones at the back.
  for (let i = NS - 1; i >= 0; i--) {
    const t = i / NS, x = sx + (wx - sx) * t, y = sy + (wy - sy) * t, a = a0 + (a1 - a0) * t;
    feather(g, x, y, a, 30 + 26 * t, 15, metals[i % 3], i % 2 ? 0.35 : 0, rnd);
  }
  // Coverts: rows of scales over the feather roots, the outer row longest.
  for (let row = 2; row >= 0; row--) {
    for (let i = 8; i >= 0; i--) {
      const t = i / 8, x = sx + (wx - sx) * t, y = sy + (wy - sy) * t, a = a0 + (a1 - a0) * t;
      const off = 5 + row * 8;
      scale(g, x + Math.cos(a) * off, y + Math.sin(a) * off, a, 8 - row, row === 0 ? (i % 2 ? RUST : STEEL) : row === 1 ? (far ? DEEP : PATINA) : (far ? STEEL : DEEP));
    }
  }
  g.lineCap = "round";
  line(g, INK, 7, [sx, sy, wx, wy]);
  line(g, RUST[1], 4.5, [sx, sy, wx, wy]);
  line(g, RUST[0], 1.4, [sx, sy - 1.2, wx, wy - 1.2]);
  for (let t = 0.15; t < 1; t += 0.25) bolt(g, sx + (wx - sx) * t, sy + (wy - sy) * t, 2.2);
}

// An origami paper crane in flight, wings up, facing dir (1 right, -1 left), s big.
function paperCrane(g: G, x: number, y: number, s: number, dir: number, light: string, shade: string) {
  g.save(); g.translate(x, y); g.scale(dir * s / 10, s / 10);
  g.lineJoin = "round";
  poly(g, shade, [-1, -1, -9, -17, 3, -1]);                 // far wing
  poly(g, light, [-7, 0, -15, -9, -3, -1]);                  // tail
  poly(g, light, [7, 0, 14, -10, 3, -1]);                    // neck
  poly(g, shade, [14, -10, 18, -7.5, 13, -8]);               // head
  poly(g, light, [-7, 0, 0, -2, 7, 0, 0, 5]);                // body
  poly(g, shade, [-7, 0, 0, 5, 0, 1]);
  poly(g, light, [-4, -1, 3, -21, 5, -1]);                   // near wing
  poly(g, shade, [2, -1, 3, -21, 5, -1]);
  g.restore();
}

export function paintScrapCrane(g: G) {
  const rnd = mulberry32(0x5c4a9);
  g.lineCap = "round"; g.lineJoin = "round";

  // A big pale-gold sky, warmest low down.
  const sky = g.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, "#f3dfa2"); sky.addColorStop(0.6, "#f7d488"); sky.addColorStop(1, "#f1b874");
  g.fillStyle = sky; g.fillRect(0, 0, 512, 130);
  // A sun behind the bird and its rays.
  const SX = 262, SY = 56;
  g.globalAlpha = 0.18;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, d = TAU / 72;
    poly(g, "#fff5d6", [SX, SY, SX + Math.cos(a - d) * 420, SY + Math.sin(a - d) * 420, SX + Math.cos(a + d) * 420, SY + Math.sin(a + d) * 420]);
  }
  g.globalAlpha = 1;
  const sun = g.createRadialGradient(SX, SY, 0, SX, SY, 60);
  sun.addColorStop(0, "rgba(255,250,228,1)"); sun.addColorStop(0.55, "rgba(255,244,200,0.9)"); sun.addColorStop(0.62, "rgba(255,236,180,0.35)"); sun.addColorStop(1, "rgba(255,230,170,0)");
  g.fillStyle = sun; g.fillRect(SX - 60, SY - 60, 120, 120);
  // A few flat stylised clouds.
  const cloud = (x: number, y: number, w: number) => {
    g.fillStyle = "#fbeecb";
    g.beginPath(); g.moveTo(x, y);
    g.bezierCurveTo(x + w * 0.1, y - 8, x + w * 0.25, y - 9, x + w * 0.35, y - 4);
    g.bezierCurveTo(x + w * 0.42, y - 13, x + w * 0.62, y - 13, x + w * 0.68, y - 5);
    g.bezierCurveTo(x + w * 0.78, y - 9, x + w * 0.92, y - 7, x + w, y);
    g.closePath(); g.fill();
    line(g, "#e9c27e", 1.4, [x + w * 0.1, y + 0.5, x + w * 0.9, y + 0.5]);
  };
  cloud(14, 96, 70); cloud(400, 70, 90); cloud(300, 104, 60); cloud(150, 22, 50);

  // The mill skyline in dusky mauve, hazed by distance.
  const far = "#c98e7a", near = "#9a5e5a";
  poly(g, far, [0, 130, 0, 112, 30, 112, 30, 104, 64, 104, 64, 114, 120, 114, 120, 100, 150, 100, 150, 112, 512, 112, 512, 130]);
  for (const [x, top, w] of [[44, 74, 6], [136, 82, 5], [380, 78, 6], [470, 86, 5]]) poly(g, far, [x, 112, x + 1, top, x + w - 1, top, x + w, 112]);
  poly(g, near, [0, 130, 0, 120, 60, 120, 60, 112, 74, 106, 88, 112, 102, 106, 116, 112, 130, 106, 144, 112, 144, 118, 210, 118, 210, 108, 250, 108, 250, 120, 330, 120, 330, 104, 344, 104, 344, 114, 400, 114, 420, 106, 440, 114, 460, 106, 480, 114, 512, 114, 512, 130]);
  poly(g, near, [222, 108, 224, 88, 230, 88, 232, 108]);
  // The blast furnace and its stove on the right.
  poly(g, near, [352, 114, 356, 92, 362, 84, 368, 92, 372, 114]);
  poly(g, near, [374, 114, 374, 96, 386, 96, 386, 114]);
  line(g, near, 2, [362, 84, 362, 72]);
  // Puffs from the stacks.
  g.globalAlpha = 0.55;
  for (const [x, y] of [[47, 70], [227, 84], [383, 74]]) {
    disc(g, "#fff3d8", x + 2, y - 4, 5); disc(g, "#fff3d8", x + 9, y - 9, 6); disc(g, "#fff3d8", x + 18, y - 12, 5);
  }
  g.globalAlpha = 1;

  // The river: teal bands with gold glints and stylised ripples.
  const river = g.createLinearGradient(0, 124, 0, 160);
  river.addColorStop(0, "#4fa3a0"); river.addColorStop(0.5, "#2f7f84"); river.addColorStop(1, "#1d5560");
  g.fillStyle = river; g.fillRect(0, 124, 512, 36);
  line(g, "#bde3cf", 1.4, [0, 124.5, 512, 124.5]);
  for (let y = 128; y < 160; y += 4) {
    for (let k = 0; k < 6; k++) {
      const x = rnd() * 512, w = 8 + rnd() * 26;
      g.globalAlpha = 0.55; line(g, k % 3 ? "#9fd8c8" : "#f6d68a", 1.3, [x, y, x + w * 0.5, y - 1.2, x + w, y]);
    }
  }
  g.globalAlpha = 1;
  // The sun's path on the water below the bird.
  for (let y = 127; y < 160; y += 3) {
    const w = 10 + (y - 124) * 1.2, x = SX - w / 2 + (rnd() - 0.5) * 10;
    line(g, "#ffe9a8", 1.6, [x, y, x + w * (0.4 + rnd() * 0.5), y]);
  }

  // The big crane: far wing, legs, body, neck and head, then the near wing on top.
  wing(g, 286, 74, 368, 44, -1.52, -0.9, -0.15, true, rnd);
  // Rebar legs trailing behind, with chain toes.
  for (const [dy, c] of [[0, "#7a3a20"], [6, RUST[1]]] as [number, string][]) {
    line(g, INK, 5, [196, 98 + dy, 120, 120 + dy]);
    line(g, c, 3, [196, 98 + dy, 120, 120 + dy]);
    for (let t = 0.1; t < 1; t += 0.12) {
      const x = 196 + (120 - 196) * t, y = 98 + dy + 22 * t;
      line(g, INK, 0.9, [x - 1, y - 2, x + 1, y + 2]);
    }
    for (const a of [2.6, 3.0, 3.4]) {
      g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath();
      g.ellipse(120 + Math.cos(a) * 4, 120 + dy + Math.sin(a) * 4, 2.4, 1.4, a, 0, TAU); g.stroke();
      g.strokeStyle = STEEL[1]; g.lineWidth = 1.2; g.beginPath();
      g.ellipse(120 + Math.cos(a) * 9, 120 + dy + Math.sin(a) * 9, 2.4, 1.4, a, 0, TAU); g.stroke();
    }
  }
  // Tail plates.
  for (const [a, l] of [[2.75, 34], [2.95, 38], [3.15, 32]]) feather(g, 200, 92, a, l, 10, a > 3 ? STEEL : PATINA, 0.4, rnd);
  // The body: a welded hull of plates.
  g.beginPath();
  g.moveTo(190, 90);
  g.bezierCurveTo(222, 68, 300, 62, 334, 78);
  g.bezierCurveTo(344, 90, 304, 108, 252, 107);
  g.bezierCurveTo(222, 106, 200, 100, 190, 90);
  g.closePath();
  const hull = g.createLinearGradient(0, 64, 0, 108);
  hull.addColorStop(0, "#bfe8d8"); hull.addColorStop(0.35, "#5fae9c"); hull.addColorStop(0.75, "#2a6f6a"); hull.addColorStop(1, "#173f42");
  g.fillStyle = hull; g.fill();
  g.save(); g.clip();
  // Plate seams and a rusty belly patch.
  const belly = g.createLinearGradient(0, 88, 0, 108);
  belly.addColorStop(0, "rgba(200,88,42,0)"); belly.addColorStop(1, "rgba(200,88,42,0.9)");
  g.fillStyle = belly; g.fillRect(180, 80, 170, 30);
  for (const x of [222, 252, 282, 310]) line(g, "rgba(20,40,40,0.6)", 1, [x, 60, x - 6, 110]);
  line(g, "rgba(20,40,40,0.5)", 1, [190, 88, 340, 84]);
  for (const x of [226, 256, 286]) for (let y = 70; y < 106; y += 6) rivet(g, x - (y - 70) * 0.12 - 4, y, 0.9);
  // A riveted patch plate.
  poly(g, RUST[1], [262, 92, 290, 90, 292, 102, 264, 104]); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
  for (const [x, y] of [[265, 94], [288, 92], [289, 100], [267, 102]]) rivet(g, x, y, 0.9);
  g.restore();
  g.beginPath();
  g.moveTo(190, 90);
  g.bezierCurveTo(222, 68, 300, 62, 334, 78);
  g.bezierCurveTo(344, 90, 304, 108, 252, 107);
  g.bezierCurveTo(222, 106, 200, 100, 190, 90);
  g.closePath(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();

  // The neck: a stack of nuts and washers on a threaded rod, reaching forward.
  const N0x = 326, N0y = 78, N1x = 424, N1y = 58;
  line(g, INK, 9, [N0x, N0y, N1x, N1y]);
  line(g, STEEL[2], 6, [N0x, N0y, N1x, N1y]);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, x = N0x + (N1x - N0x) * t, y = N0y + (N1y - N0y) * t, r = 7 - t * 2.5;
    g.save(); g.translate(x, y); g.rotate(-0.2);
    g.beginPath(); g.ellipse(0, 0, 2.6, r, 0, 0, TAU);
    g.fillStyle = i % 3 === 0 ? RUST[1] : i % 3 === 1 ? PATINA[1] : STEEL[1]; g.fill();
    g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
    line(g, "rgba(255,245,220,0.7)", 0.9, [-0.6, -r * 0.7, -0.6, -r * 0.1]);
    g.restore();
  }
  // The head: a steel plate with a red-rust crown, a gear eye and a long blade of a beak.
  poly(g, INK, [438, 54.5, 496, 66.5, 438, 68.5]);
  poly(g, "#d9c27a", [440, 56.5, 492, 66, 440, 62.5]);
  poly(g, "#7a5a2a", [440, 62.5, 492, 66, 440, 66.8]);
  g.beginPath(); g.ellipse(430, 58, 16, 11, -0.15, 0, TAU);
  const head = g.createLinearGradient(0, 48, 0, 68);
  head.addColorStop(0, STEEL[0]); head.addColorStop(0.5, STEEL[1]); head.addColorStop(1, STEEL[2]);
  g.fillStyle = head; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.ellipse(427, 51, 11, 6, -0.15, Math.PI, TAU); g.closePath();
  g.fillStyle = "#d8402a"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
  gear(g, 434, 58, 4.2, 8, "#f4c04a", 0.2);
  disc(g, "#ffffff", 433, 57, 1);
  bolt(g, 420, 62, 1.8);

  // The near wing, raised high, with a big gear at the shoulder.
  wing(g, 240, 80, 132, 50, -1.62, -2.3, -3.1, false, rnd);
  gear(g, 242, 80, 12, 10, RUST[1], 0.1);
  gear(g, 258, 90, 6.5, 8, "#e0a640", 0.3);
  bolt(g, 242, 80, 3);

  // Paper cranes keeping it company.
  paperCrane(g, 64, 100, 14, 1, "#ffffff", "#d9d2c4");
  paperCrane(g, 300, 22, 10, 1, "#e8553a", "#b23a26");
  paperCrane(g, 476, 104, 14, -1, "#ffffff", "#d9d2c4");
  paperCrane(g, 168, 142, 10, 1, "#ffffff", "#d9d2c4");
  paperCrane(g, 500, 38, 8, -1, "#e8553a", "#b23a26");
}

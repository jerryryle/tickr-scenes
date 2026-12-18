// The mural "trussBridge": Steelton's steel truss bridge from below, a Constructivist poster in red, cream, black and steel blue.
// (Plain Node: pack.ts imports this as it is.)

type G = CanvasRenderingContext2D;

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
function dot(g: G, col: string, x: number, y: number, r: number) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

const RED = "#c8302a", CREAM = "#efe2c4", BLACK = "#171416", STEEL = "#3b6688", PALE = "#8fb0c4";

// The bridge runs away from a near portal off the left edge to a vanishing point on the horizon.
const VX = 478, VY = 106;
// A point at fraction t of the way from (x, y) to the vanishing point.
const toward = (x: number, y: number, t: number): [number, number] => [x + (VX - x) * t, y + (VY - y) * t];
// Perspective fraction of panel i (panel 0 is the near portal).
const panelT = (i: number) => i / (i + 2.6);

export function paintTrussBridge(g: G) {
  g.lineCap = "butt"; g.lineJoin = "miter";

  // The whole poster leans a few degrees, horizon tilted, the way Constructivist photographs did.
  g.fillStyle = CREAM; g.fillRect(0, 0, 512, 160);
  g.save();
  g.translate(256, 80); g.rotate(-0.07); g.translate(-256, -80);
  // Cream sky with a steel-blue plane cutting down behind the sun and a black bar across it.
  g.fillStyle = CREAM; g.fillRect(-40, -40, 600, 240);
  poly(g, STEEL, [250, -40, 560, -40, 560, 104]);
  poly(g, PALE, [200, -40, 250, -40, 560, 104, 560, 128]);
  poly(g, BLACK, [-40, 40, 230, -40, 238, -40, -40, 48]);
  // The sun: a big red disc ringed in black.
  dot(g, RED, 318, 58, 50);
  g.strokeStyle = BLACK; g.lineWidth = 2; g.beginPath(); g.arc(318, 58, 56, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.arc(318, 58, 60, 0, Math.PI * 2); g.stroke();

  // Horizon: the far bank in black, with the mill's stacks small beside the vanishing point.
  poly(g, BLACK, [330, 106, 400, 101, 512, 101, 512, 108, 330, 108]);
  for (const [x, h] of [[420, 16], [432, 22], [446, 12], [496, 18], [510, 26]]) poly(g, BLACK, [x, 102, x + 1, 102 - h, x + 4, 102 - h, x + 5, 102]);

  // River in stylised bands, widening toward us.
  const bands = [[106, STEEL], [112, BLACK], [116, PALE], [122, STEEL], [131, CREAM], [134, STEEL], [146, BLACK], [151, STEEL]] as [number, string][];
  for (let i = 0; i < bands.length; i++) {
    const y0 = bands[i][0], y1 = i + 1 < bands.length ? bands[i + 1][0] : 160;
    g.fillStyle = bands[i][1]; g.fillRect(-40, y0, 600, (i + 1 < bands.length ? y1 : 220) - y0);
  }
  // Wave crests as rows of short cream and black chevrons.
  for (const [y, s, col] of [[119, 10, CREAM], [140, 16, CREAM], [155, 22, BLACK]] as [number, number, string][]) {
    g.strokeStyle = col; g.lineWidth = s * 0.16;
    g.beginPath();
    for (let x = -40; x < 560; x += s) { g.moveTo(x, y); g.lineTo(x + s / 2, y - s * 0.22); g.lineTo(x + s, y); }
    g.stroke();
  }
  // The sun's reflection: red bars shortening down the water.
  for (let k = 0; k < 6; k++) {
    const y = 109 + k * 7, hw = 30 - k * 4;
    g.fillStyle = RED; g.fillRect(318 - hw + k * 3, y, hw * 2, 2.4);
  }

  // Near and far trusses. Each is a top chord and a bottom chord running to the vanishing point.
  const nearTop: [number, number] = [-60, -46], nearBot: [number, number] = [-60, 66];
  const farTop: [number, number] = [-60, -14], farBot: [number, number] = [-60, 82];

  // The deck's underside: the black band between the two bottom chords, crossed by floor beams.
  const [nbx, nby] = nearBot, [fbx, fby] = farBot;
  poly(g, BLACK, [nbx, nby, VX, VY, fbx, fby + 10]);
  for (let i = 0; i < 30; i++) {
    const t = panelT(i + 0.5);
    const a = toward(nbx, nby, t), b = toward(fbx, fby + 10, t);
    line(g, STEEL, 3 * (1 - t), [a[0], a[1], b[0], b[1]]);
  }

  // The far truss, steel blue behind the near one.
  const truss = (top: [number, number], bot: [number, number], col: string, w: number, rivet: string | null) => {
    // The chords, heavy box girders.
    const ws = w * 1.3;
    poly(g, col, [top[0], top[1] - ws / 2, VX, VY, top[0], top[1] + ws / 2]);
    poly(g, col, [bot[0], bot[1] - ws / 2, VX, VY, bot[0], bot[1] + ws / 2]);
    for (let i = 0; i < 40; i++) {
      const t0 = panelT(i), t1 = panelT(i + 1);
      const a = toward(top[0], top[1], t0), b = toward(bot[0], bot[1], t0);
      const c = toward(top[0], top[1], t1), d = toward(bot[0], bot[1], t1);
      const s = 1 - t0;
      line(g, col, w * s * 0.8, [a[0], a[1], b[0], b[1]]);           // vertical
      line(g, col, w * s * 0.55, [a[0], a[1], d[0], d[1]]);          // diagonals cross in each panel
      line(g, col, w * s * 0.55, [b[0], b[1], c[0], c[1]]);
      if (rivet && s > 0.25) {
        // Gusset plates at the joints, and rivet rows down the vertical.
        for (const p of [a, b]) poly(g, RED, [p[0] - 8 * s, p[1] - 8 * s, p[0] + 8 * s, p[1] - 8 * s, p[0] + 8 * s, p[1] + 8 * s, p[0] - 8 * s, p[1] + 8 * s]);
        for (let k = 1; k < 8; k++) {
          const u = k / 8;
          dot(g, rivet, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 1.3 * s);
        }
      }
    }
  };
  truss(farTop, farBot, STEEL, 10, null);
  // Portal bracing between the trusses' tops: a row of X's overhead.
  for (let i = 0; i < 14; i++) {
    const t0 = panelT(i), t1 = panelT(i + 1), s = 1 - t0;
    const a = toward(nearTop[0], nearTop[1], t0), b = toward(farTop[0], farTop[1], t1);
    const c = toward(nearTop[0], nearTop[1], t1), d = toward(farTop[0], farTop[1], t0);
    line(g, STEEL, 3 * s, [a[0], a[1], b[0], b[1]]);
    line(g, STEEL, 3 * s, [d[0], d[1], c[0], c[1]]);
  }
  truss(nearTop, nearBot, BLACK, 14, CREAM);

  // Rivets in rows along the near chords.
  for (let i = 0; i < 60; i++) {
    const t = 1 - Math.pow(0.955, i);
    const s = 1 - t;
    if (s < 0.25) break;
    const p = toward(nearTop[0], nearTop[1], t), q = toward(nearBot[0], nearBot[1], t);
    dot(g, CREAM, p[0], p[1] - 4 * s, 1.4 * s); dot(g, CREAM, p[0], p[1] + 4 * s, 1.4 * s);
    dot(g, CREAM, q[0], q[1] - 4 * s, 1.4 * s); dot(g, CREAM, q[0], q[1] + 4 * s, 1.4 * s);
  }

  // A stone pier under the second panel point, standing in the river: red, its shadow face black.
  const pa = toward(nbx, nby, panelT(2)), pb = toward(fbx, fby + 10, panelT(2));
  const px = pa[0], top = pa[1] + 6;
  poly(g, BLACK, [px + 10, top, pb[0] + 14, pb[1], pb[0] + 20, 138, px + 20, 150]);
  poly(g, RED, [px - 22, top, px + 10, top, px + 20, 150, px - 32, 150]);
  // Stone courses and a cream cap and cutwater.
  for (let k = 1; k < 6; k++) {
    const y = top + (150 - top) * k / 6, f = k / 6;
    line(g, BLACK, 1.2, [px - 22 - 10 * f, y, px + 10 + 10 * f, y]);
  }
  poly(g, CREAM, [px - 25, top - 2, px + 13, top - 2, px + 13, top + 4, px - 25, top + 4]);
  poly(g, CREAM, [px - 32, 150, px + 20, 150, px + 16, 144, px - 28, 144]);
  // Its reflection, broken into bars.
  for (let k = 0; k < 4; k++) poly(g, k % 2 ? RED : BLACK, [px - 30 + k * 3, 152 + k * 2.4, px + 18 - k * 3, 152 + k * 2.4, px + 18 - k * 3, 153.6 + k * 2.4, px - 30 + k * 3, 153.6 + k * 2.4]);
  g.restore();
}

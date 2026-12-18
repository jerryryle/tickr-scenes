// The mural "nightBarge": a lit narrowboat gliding down the canal at night under festoon lights and a big moon.
// (Plain Node: pack.ts imports this as it is.)
import { mulberry32 } from "../../src/rng.ts";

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
function disc(g: G, fill: string, x: number, y: number, r: number) {
  g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
// A soft round glow of light, fading to nothing at radius r.
function glow(g: G, x: number, y: number, r: number, rgb: string, a: number) {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.4, `rgba(${rgb},${a * 0.35})`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
}

const WATER = 104; // The far edge of the canal, where the quay meets the water.

export function paintNightBarge(g: G) {
  const rnd = mulberry32(0xba4e);
  g.lineCap = "round"; g.lineJoin = "round";

  // Night sky, deepest at the top.
  const sky = g.createLinearGradient(0, 0, 0, WATER);
  sky.addColorStop(0, "#0c0a33"); sky.addColorStop(0.55, "#2a1d6e"); sky.addColorStop(1, "#5a3a9a");
  g.fillStyle = sky; g.fillRect(0, 0, 512, WATER);
  // A faint band of the Milky Way.
  g.globalAlpha = 0.07;
  for (let i = 0; i < 7; i++) {
    g.fillStyle = "#b0a0f0";
    g.beginPath(); g.ellipse(250 + i * 38, 14 + i * 7, 60 - i * 3, 9 + (i % 3) * 3, 0.24, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // Stars, a few of them twinkling.
  for (let i = 0; i < 150; i++) {
    const x = rnd() * 512, y = rnd() * 80, s = rnd();
    g.fillStyle = s > 0.85 ? "#fff6d0" : s > 0.5 ? "#e8e4ff" : "#a8a0e8";
    const r = s > 0.9 ? 1.6 : s > 0.6 ? 1.1 : 0.8;
    g.fillRect(x - r / 2, y - r / 2, r, r);
  }
  for (const [x, y, r] of [[200, 14, 5], [470, 26, 4], [30, 70, 3.5], [330, 8, 4], [262, 44, 3]]) {
    line(g, "#fff6d0", 0.8, [x - r, y, x + r, y]); line(g, "#fff6d0", 0.8, [x, y - r, x, y + r]);
    disc(g, "#ffffff", x, y, 1.2);
  }

  // The big moon, with its halo and soft blue seas.
  const MX = 92, MY = 40, MR = 25;
  glow(g, MX, MY, 90, "200,190,255", 0.45);
  const moon = g.createRadialGradient(MX - 7, MY - 7, 2, MX, MY, MR);
  moon.addColorStop(0, "#fffbea"); moon.addColorStop(0.7, "#fff0c8"); moon.addColorStop(1, "#f4d8a0");
  g.fillStyle = moon; g.beginPath(); g.arc(MX, MY, MR, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.22;
  for (const [x, y, rx, ry] of [[-8, -7, 8, 6], [5, 2, 6, 7], [-3, 11, 6, 4], [11, -9, 4, 3], [-14, 5, 3, 4]]) {
    g.fillStyle = "#b8a8d8"; g.beginPath(); g.ellipse(MX + x, MY + y, rx, ry, 0.4, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // Puffy clouds drifting past, lit silver along their tops.
  const cloud = (x: number, y: number, w: number, a: number) => {
    g.globalAlpha = a;
    for (const [c, dy] of [["#8a7ad8", -1.2], ["#4a3a96", 0]] as [string, number][]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y + dy);
      g.bezierCurveTo(x + w * 0.05, y - 7 + dy, x + w * 0.22, y - 8 + dy, x + w * 0.3, y - 4 + dy);
      g.bezierCurveTo(x + w * 0.36, y - 13 + dy, x + w * 0.58, y - 13 + dy, x + w * 0.62, y - 5 + dy);
      g.bezierCurveTo(x + w * 0.72, y - 9 + dy, x + w * 0.9, y - 8 + dy, x + w, y + dy);
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  };
  cloud(150, 34, 70, 0.75);
  cloud(54, 66, 90, 0.85);
  cloud(350, 24, 80, 0.6);

  // Far warehouses, chimneys and a crane in a hazy violet.
  const far = "#3a2a7a";
  poly(g, far, [0, WATER, 0, 70, 24, 70, 24, 62, 60, 62, 60, 74, 150, 74, 150, 66, 190, 66, 190, WATER]);
  poly(g, far, [300, WATER, 300, 64, 330, 52, 360, 64, 360, 58, 420, 58, 420, 70, 470, 70, 470, 60, 512, 60, 512, WATER]);
  poly(g, far, [112, 74, 112, 34, 118, 34, 118, 74]);
  poly(g, far, [396, 58, 396, 28, 401, 28, 401, 58]);
  line(g, far, 2, [250, WATER, 250, 40, 300, 40]); line(g, far, 1, [250, 46, 284, 40, 284, 60]);
  // Near warehouses: tall brick hulks in deep blue, saw-tooth roofs and a water tower.
  const near = "#1a1244";
  poly(g, near, [0, WATER, 0, 46, 30, 30, 60, 46, 60, 40, 74, 40, 74, 56, 98, 56, 98, WATER]);
  poly(g, near, [168, WATER, 168, 64, 186, 54, 186, 64, 204, 54, 204, 64, 222, 54, 222, 64, 240, 54, 240, WATER]);
  poly(g, near, [440, WATER, 440, 36, 476, 36, 476, 26, 512, 26, 512, WATER]);
  poly(g, near, [396, WATER, 396, 66, 440, 66, 440, WATER]);
  poly(g, near, [454, 36, 452, 22, 468, 22, 466, 36]);
  poly(g, near, [450, 22, 460, 14, 470, 22]);
  // Moonlit roof edges.
  line(g, "#6a5ac8", 1, [0, 46, 30, 30, 60, 46]);
  line(g, "#6a5ac8", 1, [168, 64, 186, 54]); line(g, "#6a5ac8", 1, [186, 64, 204, 54]); line(g, "#6a5ac8", 1, [204, 64, 222, 54]); line(g, "#6a5ac8", 1, [222, 64, 240, 54]);
  // Lit windows: warm, and a few cool.
  const win = (x: number, y: number, warm: boolean) => {
    if (warm) glow(g, x + 2, y + 3, 7, "255,200,110", 0.35);
    g.fillStyle = warm ? "#ffd27a" : "#3a3290"; g.fillRect(x, y, 4, 5);
  };
  for (const [x0, y0, cols, rows] of [[8, 52, 4, 4], [176, 70, 4, 3], [448, 44, 4, 5], [402, 72, 3, 3], [306, 70, 4, 3]] as number[][]) {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) win(x0 + c * 12, y0 + r * 10, rnd() < 0.45);
  }

  // The quay: a stone edge along the far bank, with gas lamps.
  poly(g, "#2a2060", [0, WATER - 4, 512, WATER - 4, 512, WATER, 0, WATER]);
  line(g, "#8a7ad8", 1, [0, WATER - 4, 512, WATER - 4]);
  for (const x of [130, 284, 380]) {
    line(g, "#0e0a2a", 1.6, [x, WATER - 4, x, WATER - 26]);
    glow(g, x, WATER - 28, 16, "255,190,100", 0.7);
    poly(g, "#0e0a2a", [x - 3, WATER - 31, x + 3, WATER - 31, x + 2, WATER - 25, x - 2, WATER - 25]);
    disc(g, "#ffe2a0", x, WATER - 28, 1.8);
  }

  // The canal: deep blue water lit by the moon and the lamps.
  const water = g.createLinearGradient(0, WATER, 0, 160);
  water.addColorStop(0, "#3a2c88"); water.addColorStop(0.5, "#1e1860"); water.addColorStop(1, "#0e0c36");
  g.fillStyle = water; g.fillRect(0, WATER, 512, 56);
  // Reflections of the far bank, the moon's path and the lamps, broken into ripples.
  for (let y = WATER + 1; y < 160; y += 2) {
    const t = (y - WATER) / 56, a = 0.75 - t * 0.4;
    const mw = 8 + t * 26;
    g.globalAlpha = a;
    for (let k = 0; k < 2; k++) {
      const x = MX + (rnd() - 0.5) * mw * 2, w = 3 + rnd() * mw * 0.6;
      line(g, k ? "#fff4d6" : "#c8c0ff", 1, [x - w / 2, y, x + w / 2, y]);
    }
    for (const x0 of [130, 284, 380]) {
      if (rnd() < 0.6) { const x = x0 + (rnd() - 0.5) * (4 + t * 16); line(g, "#ffc870", 1, [x - 2, y, x + 2 + rnd() * 3, y]); }
    }
    if (rnd() < 0.5) { const x = rnd() * 512; line(g, "#6a5ac8", 1, [x, y, x + 6 + rnd() * 10, y]); }
  }
  g.globalAlpha = 1;

  // Festoon lights strung across the canal: drooping wires with glowing bulbs.
  const COLS = ["255,214,120", "255,170,110", "255,236,170", "255,140,150", "255,214,120"];
  const festoon = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, n: number) => {
        g.strokeStyle = "#0a0820"; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n, u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const c = COLS[i % COLS.length];
      glow(g, x, y + 2, 9, c, 0.55);
      line(g, "#0a0820", 0.6, [x, y, x, y + 1.5]);
      disc(g, `rgb(${c})`, x, y + 2.6, 1.7);
      disc(g, "#fffbe8", x - 0.4, y + 2.2, 0.7);
    }
  };
  festoon(60, 40, 140, 92, 240, 54, 14);
  festoon(240, 54, 330, 96, 440, 36, 15);
  festoon(-10, 22, 110, 70, 240, 54, 15);
  festoon(440, 36, 490, 64, 520, 30, 6);

  // The narrowboat, gliding left: black hull, red cabin with cream panels, glowing windows.
  const BW = 136; // waterline
  const boat = (ref: boolean) => {
    // Hull.
    poly(g, "#0b0a1c", [150, BW - 14, 156, BW - 15, 446, BW - 15, 452, BW - 10, 444, BW, 176, BW]);
    if (!ref) {
      line(g, "#e8c070", 1, [156, BW - 13, 446, BW - 13]);
      line(g, "#3a2c70", 1, [170, BW - 4, 444, BW - 4]);
      // Rope fender at the bow.
      g.fillStyle = "#c8a070"; g.beginPath(); g.ellipse(151, BW - 11, 3, 4, 0, 0, Math.PI * 2); g.fill();
      line(g, "#8a6a40", 0.8, [149, BW - 13, 153, BW - 13]); line(g, "#8a6a40", 0.8, [149, BW - 10, 153, BW - 10]);
    }
    // Front deck and its cratch, a triangle of canvas over the well.
    poly(g, "#204a3a", [180, BW - 15, 206, BW - 32, 206, BW - 15]);
    if (!ref) line(g, "#e8d8b0", 1.2, [180, BW - 15, 206, BW - 32]);
    // Cabin: red sides, a cream band and gold lining, a slight crown to the roof.
    poly(g, "#8a1c3a", [206, BW - 15, 206, BW - 32, 214, BW - 34, 420, BW - 34, 428, BW - 32, 428, BW - 15]);
    poly(g, "#1e5a44", [206, BW - 34, 214, BW - 37, 420, BW - 37, 428, BW - 34]);
    if (!ref) {
      line(g, "#f0d890", 1, [208, BW - 31, 426, BW - 31]);
      line(g, "#f0d890", 1, [208, BW - 17, 426, BW - 17]);
      // Cabin windows, glowing, with lamps inside.
      for (let i = 0; i < 8; i++) {
        const x = 220 + i * 24;
        if (i === 4) { // The side doors.
          poly(g, "#1e5a44", [x - 2, BW - 30, x + 14, BW - 30, x + 14, BW - 17, x - 2, BW - 17]);
          line(g, "#f0d890", 0.8, [x + 6, BW - 30, x + 6, BW - 17]);
          continue;
        }
        glow(g, x + 6, BW - 24, 16, "255,200,110", 0.6);
        poly(g, "#ffd27a", [x, BW - 29, x + 12, BW - 29, x + 12, BW - 20, x, BW - 20]);
        poly(g, "#fff0c0", [x + 2, BW - 28, x + 6, BW - 28, x + 6, BW - 21, x + 2, BW - 21]);
        line(g, "#7a3a20", 0.8, [x + 6, BW - 29, x + 6, BW - 20]);
        line(g, "#f0d890", 1, [x - 1, BW - 30, x + 13, BW - 30, x + 13, BW - 19, x - 1, BW - 19, x - 1, BW - 30]);
      }
      // Painted roses and castles: small blooms on the cabin's cream band.
      for (const x of [212, 422]) { disc(g, "#e84a5a", x, BW - 24, 2.6); disc(g, "#ffd27a", x, BW - 24, 1); }
      // Roof clutter: flower pots, a water can, a coiled rope and the chimney.
      for (const [x, c] of [[232, "#e84a7a"], [244, "#ffb050"], [256, "#e84a7a"]] as [number, string][]) {
        poly(g, "#a04a2a", [x - 4, BW - 37, x + 4, BW - 37, x + 3, BW - 42, x - 3, BW - 42]);
        disc(g, "#2a7a4a", x, BW - 44, 4);
        disc(g, c, x - 2, BW - 45, 1.6); disc(g, c, x + 2, BW - 46, 1.6); disc(g, c, x + 1, BW - 43, 1.4);
      }
      poly(g, "#d84a3a", [300, BW - 37, 312, BW - 37, 311, BW - 44, 301, BW - 44]);
      line(g, "#ffd27a", 1, [301, BW - 41, 311, BW - 41]);
      g.strokeStyle = "#c8a070"; g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(340, BW - 39, 7, 2, 0, 0, Math.PI * 2); g.stroke();
      // Chimney with brass bands, and a curl of smoke drifting back.
      poly(g, "#0b0a1c", [380, BW - 37, 386, BW - 37, 386, BW - 52, 380, BW - 52]);
      line(g, "#ffd27a", 1.4, [380, BW - 50, 386, BW - 50]); line(g, "#ffd27a", 1.4, [380, BW - 41, 386, BW - 41]);
      g.globalAlpha = 0.4;
      for (let i = 0; i < 6; i++) disc(g, "#8a80c8", 388 + i * 8, BW - 56 - i * 4 - Math.sin(i) * 2, 3 + i * 1.3);
      g.globalAlpha = 1;
      // Headlamp at the bow, throwing a beam ahead.
      const beam = g.createLinearGradient(190, 0, 70, 0);
      beam.addColorStop(0, "rgba(255,232,160,0.35)"); beam.addColorStop(1, "rgba(255,232,160,0)");
      g.fillStyle = beam; g.beginPath(); g.moveTo(190, BW - 38); g.lineTo(70, BW - 50); g.lineTo(70, BW - 18); g.closePath(); g.fill();
      glow(g, 192, BW - 38, 14, "255,230,160", 0.9);
      poly(g, "#0b0a1c", [188, BW - 36, 196, BW - 36, 196, BW - 41, 188, BW - 41]);
      disc(g, "#fffbe0", 191, BW - 38.5, 2);
    }
    // Stern deck, tiller and the steerer with a lantern.
    poly(g, "#1e5a44", [428, BW - 15, 428, BW - 22, 446, BW - 20, 446, BW - 15]);
    if (!ref) {
      line(g, "#e8c070", 2, [440, BW - 22, 458, BW - 32]);
      // The steerer: hat, coat and a hand on the tiller.
      poly(g, "#0b0a1c", [432, BW - 22, 433, BW - 40, 438, BW - 46, 444, BW - 40, 446, BW - 22]);
      disc(g, "#0b0a1c", 438, BW - 50, 4.2);
      poly(g, "#0b0a1c", [432, BW - 52, 444, BW - 52, 442, BW - 56, 434, BW - 56]);
      line(g, "#0b0a1c", 2.4, [442, BW - 38, 452, BW - 30]);
      line(g, "#6a5ac8", 1, [433, BW - 40, 438, BW - 46]);
      // Lantern light catching the front of the steerer's coat and face.
      line(g, "#ffb060", 1, [432.5, BW - 24, 433, BW - 39]);
      g.strokeStyle = "#ffc878"; g.lineWidth = 1; g.beginPath(); g.arc(438, BW - 50, 4, 2.2, 3.6); g.stroke();
      glow(g, 430, BW - 30, 12, "255,200,110", 0.8);
      disc(g, "#ffd27a", 430, BW - 30, 1.8);
    }
  };
  // The boat is drawn at BW in its own frame, then enlarged about the middle of its waterline.
  const BS = 1.2, BX = 300, BY = 140;
  const bx = (x: number) => BX + (x - BX) * BS;
  const place = () => { g.translate(BX, BY); g.scale(BS, BS); g.translate(-BX, -BW); };
  g.save(); place(); boat(false); g.restore();
  // The boat's reflection, flipped below the waterline and broken by ripples.
  g.save();
  g.beginPath(); g.rect(0, BY, 512, 160 - BY); g.clip();
  g.translate(0, BY * 2); g.scale(1, -1); place();
  g.globalAlpha = 0.55;
  boat(true);
  g.restore();
  // The windows' glow in the water.
  for (let y = BY + 1; y < 160; y += 2) {
    g.globalAlpha = 0.85 - (y - BY) * 0.035;
    for (let i = 0; i < 8; i++) {
      if (i === 4 || rnd() < 0.3) continue;
      const x = bx(220 + i * 24) + (rnd() - 0.5) * 6;
      line(g, rnd() < 0.5 ? "#ffd27a" : "#ffb060", 1, [x, y, x + 7 + rnd() * 7, y]);
    }
  }
  g.globalAlpha = 1;
  // The wake: two silver lines spreading back from the bow.
  g.globalAlpha = 0.6;
  line(g, "#c8c0ff", 1, [bx(152), BY + 1, bx(210), BY + 8, bx(280), BY + 14]);
  line(g, "#8a7ad8", 1, [bx(160), BY + 1, bx(250), BY + 5]);
  g.globalAlpha = 1;
  for (let i = 0; i < 14; i++) {
    const x = 100 + rnd() * 360, y = BY + 2 + rnd() * 18;
    line(g, "#e8e4ff", 1, [x, y, x + 3 + rnd() * 6, y]);
  }
}

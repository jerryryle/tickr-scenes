// Crayon on a 2D canvas, as a child draws in Storybrook: a wobbly waxy line (pcrLine), and lettering
// in a child's capitals built from such lines (pcrLetters), for the truck's livery
// (popup-truck.ts) and the road's signs (signs.ts, popup-road.ts PRD_SIGN).
import { mulberry32 } from "../rng.ts";

// A crayon line along pts, w wide: rounded off as a hand draws it, wobbling about the line by up to
// `wobble` (in the canvas's current units; by default a floor, so thin writing wobbles too), its wax
// streaky. (Drawn in the canvas's current transform.)
export function pcrLine(g: CanvasRenderingContext2D, pts: number[][], w: number, r: () => number, wobble = Math.max(w * 0.18, 3.5)) {
  for (let k = 0; k < 2; k++) {   // (rounded off: two rounds of corner cutting, the ends kept)
    const q = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      if (pts.length > 2) q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    q.push(pts[pts.length - 1]); pts = q;
  }
  // (The wax: a pale pass the full width, then strands across it, each its own strength, that leave
  // the paper's grain showing between them.)
  const p1 = r() * 6, p2 = r() * 6, amp = wobble;
  const passes: number[][] = [[w, 0, 0.6]];
  for (let k = 0; k < 4; k++) passes.push([w * 0.34, (k / 3 - 0.5) * w * 0.7 + (r() - 0.5) * w * 0.1, 0.7 + r() * 0.3]);
  for (const [lw, off, al] of passes) {
    g.lineWidth = lw; g.globalAlpha = al; g.beginPath();
    let d = 0;
    const ph = r() * 6;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i], [nx, ny] = pts[Math.min(i + 1, pts.length - 1)], [px, py] = pts[Math.max(i - 1, 0)];
      const tx = nx - px, ty = ny - py, tl = Math.hypot(tx, ty) || 1;
      if (i) d += Math.hypot(x - px, y - py);
      const o = amp * (Math.sin(d * 0.045 + p1) * 0.6 + Math.sin(d * 0.12 + p2) * 0.4) + off + w * 0.06 * Math.sin(d * 0.5 + ph);
      const X = x - ty / tl * o, Y = y + tx / tl * o;
      if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}

// A child's capitals, one stroke list a glyph, in a cell 1 tall (y down, the top at 0) and its width
// (w) wide. Lower case is drawn as capitals; a character with no glyph takes a space.
const PCR_GLYPHS: Record<string, { w: number; s: number[][][] }> = (() => {
  const ring = (cx: number, rx: number) => Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 6; return [cx + Math.cos(a) * rx, 0.5 + Math.sin(a) * 0.5]; });
  const P = [[0, 1], [0, 0], [0.35, 0], [0.5, 0.13], [0.48, 0.38], [0.3, 0.5], [0, 0.5]];
  const C = [[0.55, 0.15], [0.4, 0], [0.18, 0.02], [0.03, 0.25], [0, 0.5], [0.04, 0.78], [0.2, 0.98], [0.42, 1], [0.57, 0.85]];
  return {
    A: { w: 0.6, s: [[[0, 1], [0.3, 0], [0.6, 1]], [[0.13, 0.6], [0.47, 0.6]]] },
    B: { w: 0.55, s: [[[0, 1], [0, 0], [0.35, 0], [0.5, 0.12], [0.48, 0.35], [0.3, 0.47], [0, 0.47]], [[0.3, 0.47], [0.52, 0.6], [0.55, 0.82], [0.38, 1], [0, 1]]] },
    C: { w: 0.6, s: [C] },
    D: { w: 0.58, s: [[[0, 0], [0, 1]], [[0, 0], [0.3, 0.02], [0.5, 0.2], [0.56, 0.5], [0.5, 0.8], [0.3, 0.98], [0, 1]]] },
    E: { w: 0.52, s: [[[0.5, 0], [0, 0], [0, 1], [0.52, 1]], [[0, 0.5], [0.4, 0.5]]] },
    F: { w: 0.5, s: [[[0.5, 0], [0, 0], [0, 1]], [[0, 0.48], [0.4, 0.48]]] },
    G: { w: 0.62, s: [[...C.slice(0, 8), [0.58, 0.85], [0.58, 0.55], [0.35, 0.55]]] },
    H: { w: 0.58, s: [[[0, 0], [0, 1]], [[0.55, 0], [0.55, 1]], [[0, 0.5], [0.55, 0.5]]] },
    I: { w: 0.2, s: [[[0.1, 0], [0.1, 1]]] },
    J: { w: 0.52, s: [[[0.45, 0], [0.45, 0.75], [0.35, 0.95], [0.18, 1], [0.03, 0.85]]] },
    K: { w: 0.56, s: [[[0, 0], [0, 1]], [[0.5, 0], [0, 0.55]], [[0.15, 0.42], [0.55, 1]]] },
    L: { w: 0.5, s: [[[0, 0], [0, 1], [0.48, 1]]] },
    M: { w: 0.72, s: [[[0, 1], [0.02, 0], [0.35, 0.6], [0.68, 0], [0.7, 1]]] },
    N: { w: 0.58, s: [[[0, 1], [0, 0], [0.55, 1], [0.55, 0]]] },
    O: { w: 0.62, s: [ring(0.31, 0.31)] },
    P: { w: 0.52, s: [P] },
    Q: { w: 0.64, s: [ring(0.31, 0.31), [[0.35, 0.7], [0.62, 1.02]]] },
    R: { w: 0.56, s: [P, [[0.25, 0.5], [0.55, 1]]] },
    S: { w: 0.57, s: [[[0.52, 0.12], [0.35, 0], [0.12, 0.03], [0.02, 0.2], [0.1, 0.4], [0.42, 0.55], [0.55, 0.75], [0.45, 0.95], [0.22, 1], [0, 0.88]]] },
    T: { w: 0.6, s: [[[0, 0], [0.6, 0]], [[0.3, 0], [0.3, 1]]] },
    U: { w: 0.6, s: [[[0, 0], [0, 0.75], [0.12, 0.95], [0.3, 1], [0.47, 0.95], [0.57, 0.75], [0.57, 0]]] },
    V: { w: 0.6, s: [[[0, 0], [0.3, 1], [0.6, 0]]] },
    W: { w: 0.78, s: [[[0, 0], [0.18, 1], [0.38, 0.35], [0.58, 1], [0.76, 0]]] },
    X: { w: 0.57, s: [[[0, 0], [0.55, 1]], [[0.55, 0], [0, 1]]] },
    Y: { w: 0.6, s: [[[0, 0], [0.3, 0.5], [0.6, 0]], [[0.3, 0.5], [0.3, 1]]] },
    Z: { w: 0.58, s: [[[0, 0], [0.55, 0], [0, 1], [0.57, 1]]] },
    "0": { w: 0.5, s: [ring(0.25, 0.25)] },
    "1": { w: 0.35, s: [[[0.05, 0.2], [0.22, 0], [0.22, 1]]] },
    "2": { w: 0.57, s: [[[0.02, 0.2], [0.15, 0.03], [0.35, 0], [0.5, 0.15], [0.45, 0.4], [0, 1], [0.55, 1]]] },
    "3": { w: 0.55, s: [[[0.03, 0.1], [0.25, 0], [0.45, 0.08], [0.48, 0.3], [0.25, 0.48]], [[0.25, 0.48], [0.5, 0.62], [0.52, 0.85], [0.3, 1], [0.02, 0.92]]] },
    "4": { w: 0.58, s: [[[0.4, 1], [0.4, 0], [0, 0.68], [0.57, 0.68]]] },
    "5": { w: 0.55, s: [[[0.5, 0], [0.08, 0], [0.04, 0.45], [0.3, 0.4], [0.5, 0.55], [0.52, 0.8], [0.32, 1], [0.02, 0.92]]] },
    "6": { w: 0.55, s: [[[0.45, 0.05], [0.25, 0.05], [0.06, 0.3], [0.02, 0.65], [0.12, 0.95], [0.32, 1], [0.5, 0.85], [0.48, 0.6], [0.28, 0.5], [0.05, 0.62]]] },
    "7": { w: 0.57, s: [[[0, 0], [0.55, 0], [0.2, 1]]] },
    "8": { w: 0.55, s: [[[0.27, 0.48], [0.08, 0.35], [0.08, 0.12], [0.27, 0], [0.46, 0.12], [0.46, 0.35], [0.27, 0.48], [0.04, 0.64], [0.04, 0.88], [0.27, 1], [0.5, 0.88], [0.5, 0.64], [0.27, 0.48]]] },
    "9": { w: 0.55, s: [[[0.5, 0.4], [0.3, 0.5], [0.08, 0.4], [0.05, 0.15], [0.25, 0], [0.47, 0.1], [0.5, 0.4], [0.45, 1]]] },
    ".": { w: 0.18, s: [[[0.06, 0.94], [0.1, 0.99]]] },
    ",": { w: 0.2, s: [[[0.1, 0.9], [0.03, 1.12]]] },
    "·": { w: 0.25, s: [[[0.1, 0.48], [0.14, 0.53]]] },
    "-": { w: 0.4, s: [[[0, 0.55], [0.35, 0.55]]] },
    "'": { w: 0.15, s: [[[0.06, 0], [0.06, 0.25]]] },
    " ": { w: 0.35, s: [] },
  };
})();
// `text` in a child's crayon capitals, `size` px tall about (cx, cy), shrunk to fit `width`: each
// letter a little bigger or smaller than the next, on its own baseline and at its own tilt, by a hash
// of the text, and drawn in the canvas's current stroke colour.
export function pcrLetters(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, width: number, size: number) {
  const chars = [...text.toUpperCase()], seed = chars.reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const glyph = (c: string) => PCR_GLYPHS[c] ?? PCR_GLYPHS[" "];
  const r0 = mulberry32(seed), jit = chars.map(() => [r0() - 0.5, r0() - 0.5, r0() - 0.5, r0() - 0.5]);
  const gap = 0.2, adv = (sz: number) => chars.reduce((w, c, i) => w + (glyph(c).w + gap + jit[i][3] * 0.08) * sz * (1 + jit[i][0] * 0.32), 0) - gap * sz;
  if (adv(size) > width) size *= width / adv(size);
  let x = cx - adv(size) / 2;
  const r = mulberry32(seed ^ 0x5eed), lw = Math.max(1.5, size * 0.14);
  g.save(); g.lineCap = "round"; g.lineJoin = "round";
  chars.forEach((c, i) => {
    const G = glyph(c), sz = size * (1 + jit[i][0] * 0.32), y0 = cy - sz / 2 + jit[i][1] * size * 0.24, rot = jit[i][2] * 0.4;
    const ox = x + G.w * sz / 2, oy = cy;
    for (const st of G.s) {
      const pts = st.map(([u, v]) => {
        const px = x + u * sz - ox, py = y0 + v * sz - oy;
        return [ox + px * Math.cos(rot) - py * Math.sin(rot), oy + px * Math.sin(rot) + py * Math.cos(rot)];
      });
      pcrLine(g, pts, lw, r, lw * 0.4);
    }
    x += (G.w + gap + jit[i][3] * 0.08) * sz;
  });
  g.restore();
}

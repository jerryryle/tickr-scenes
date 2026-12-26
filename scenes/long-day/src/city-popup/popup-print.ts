// The pop-up city's print (prototype): one atlas of painted tiles, the detail glued and drawn on its
// cards.
//
// A **tile** is a 128 px square painted on a canvas: windows, doors, shop fronts, wall and roof
// textures. Each building file registers the tiles it prints with ppTile, which gives a tile its
// number, and draws a printed face as a quad whose aux carries (u, v, tile) (popup-kit.ts ppPrint,
// Batch.quad). The card material (popup-cards.ts) shows a tile's colour over the vertex colour by
// the tile's alpha: where a tile is transparent the card's own colour shows, so one window tile
// serves every wall colour. The atlas is painted on the first frame, once the board's canvas class
// is known (canvas.ts), into PP.atlas; until then nothing prints.
//
// Every tile is painted with PpPaint, which paints in the craft table's materials:
//
// 1. A **cut piece** is a shape of coloured paper glued on: its straight edges a little irregular
//    and its curves in facets, as scissors leave them, and a soft drop shadow under it on the layer
//    below. A rect, disc or poly of an opaque colour is one. A translucent one is a piece of darker or
//    lighter paper over the card, with no shadow, and a sepia shadow or a glass glint is left out.
// 2. A **crayon line** is a waxy stroke a few pixels wide that wobbles a little and skips here and
//    there. A thin rect in ink, and a poly with an ink border and no fill, are drawn as one.
//
// Tiles follow the art direction's pixel budget: shapes that must read are 16 px or more, and
// nothing is per-pixel noise.
import * as THREE from "three@0.187.0";
import { makeCanvas } from "../canvas.ts";
import { mulberry32 } from "../rng.ts";

export const PP_TILE = 128, PP_ATLAS_COLS = 16, PP_ATLAS_ROWS = 8;
// The print's colours (the art direction's palette), as CSS.
export const PPC_INK = "#2a2438", PPC_SEPIA = "rgba(74,52,38,0.35)", PPC_PAPER = "#fbf6e9", PPC_TRIM = "#f4ead0", PPC_GLASS = "#2c4172", PPC_GLINT = "#8fb0d4";
// A cut piece's drop shadow, a darker band near it and a fainter one further out (PpPaint.piece).
const PPC_DROP = "rgba(40,28,36,0.3)", PPC_DROP_SOFT = "rgba(40,28,36,0.14)";
// How far a cut corner strays (px), and a crayon line's wobble (px).
const PP_CUT_JIT = 1.1, PP_WOBBLE = 0.7;

// (The alpha of a CSS colour: 1 unless it is rgba.)
const ppAlpha = (col: string) => { const m = /rgba\([^)]*,\s*([\d.]+)\)/.exec(col); return m ? +m[1] : 1; };

// A painter for one tile: coordinates in the tile's own pixels, (0, 0) at its top left, so the top
// of a face is at y = 0.
export class PpPaint {
  // (The scissors' and crayon's own random numbers, so a tile's picks from rnd stay as they were.)
  private cut: () => number;
  constructor(readonly g: CanvasRenderingContext2D, private ox: number, private oy: number, readonly rnd: () => number) { this.cut = mulberry32(ox * 7 + oy * 131 + 1); }
  private j(a: number) { return (this.cut() * 2 - 1) * a; }
  // Fills polygon pts (tile pixels) in `col`, with the drop shadow under it if `drop`.
  private piece(pts: number[][], col: string, drop: boolean) {
    const g = this.g, path = (dx: number, dy: number) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(this.ox + x + dx, this.oy + y + dy) : g.moveTo(this.ox + x + dx, this.oy + y + dy)); g.closePath(); };
    if (drop && g.globalCompositeOperation === "source-over") { g.fillStyle = PPC_DROP_SOFT; path(2.5, 3.5); g.fill(); g.fillStyle = PPC_DROP; path(1.2, 1.8); g.fill(); }
    g.fillStyle = col; path(0, 0); g.fill();
  }
  // The outline of a hand-cut rectangle: its corners strayed, a stray point along each long side.
  // (A side on the tile's edge runs on past it, so a strip that tiles meets its neighbour.)
  private cutRect(x: number, y: number, w: number, h: number): number[][] {
    if (x <= 0) { w += x + 4; x = -4; } if (y <= 0) { h += y + 4; y = -4; }
    if (x + w >= PP_TILE) w = PP_TILE + 4 - x; if (y + h >= PP_TILE) h = PP_TILE + 4 - y;
    const J = Math.min(PP_CUT_JIT, w / 6, h / 6), pts: number[][] = [];
    const side = (ax: number, ay: number, bx: number, by: number) => {
      pts.push([ax + this.j(J), ay + this.j(J)]);
      const L = Math.hypot(bx - ax, by - ay);
      if (L > 24) pts.push([ax + (bx - ax) * (0.35 + 0.3 * this.cut()) + this.j(J * 0.6), ay + (by - ay) * (0.35 + 0.3 * this.cut()) + this.j(J * 0.6)]);
    };
    side(x, y, x + w, y); side(x + w, y, x + w, y + h); side(x + w, y + h, x, y + h); side(x, y + h, x, y);
    return pts;
  }
  // A filled rectangle: a cut piece, or a crayon line if it is a thin one in ink. (`ink`, the old
  // print's border, now only says the shape must read: it is cut out with its shadow.)
  rect(x: number, y: number, w: number, h: number, col: string, ink = 0) {
    if (col === PPC_SEPIA || col === PPC_GLINT) return;
    if (col === PPC_INK && Math.min(w, h) <= 5) {
      const t = Math.min(w, h);
      this.crayon(w >= h ? [[x, y + t / 2], [x + w, y + t / 2]] : [[x + t / 2, y], [x + t / 2, y + h]], col, Math.max(2, t));
      return;
    }
    const a = ppAlpha(col);
    this.piece(this.cutRect(x, y, w, h), col, a >= 0.99 && (ink > 0 || Math.min(w, h) >= 3));
  }
  // A filled disc: a cut piece in facets.
  disc(cx: number, cy: number, r: number, col: string, ink = 0) {
    const n = Math.max(8, Math.min(22, Math.round(r * 0.55))), a0 = this.cut() * Math.PI;
    const pts = Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n, rr = r + this.j(Math.min(PP_CUT_JIT, r * 0.06)); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
    this.piece(pts, col, ppAlpha(col) >= 0.99 && (ink > 0 || r >= 3));
  }
  // A polygon through points (tile pixels): a cut piece, or a crayon outline if its fill is clear
  // and it has a border.
  poly(pts: number[][], col: string, ink = 0) {
    const a = ppAlpha(col);
    if (a < 0.02) { if (ink > 0) this.crayon([...pts, pts[0]], PPC_INK, ink + 1); return; }
    const J = Math.min(0.6, PP_CUT_JIT);
    this.piece(pts.map(([x, y]) => [x + this.j(J), y + this.j(J)]), col, a >= 0.99 && pts.length > 2);
  }
  // A crayon line through points, `w` px wide: dabs along it, each a little off the line and of
  // its own strength, now and then a skip, as wax leaves on paper.
  crayon(pts: number[][], col: string, w = 3) {
    const g = this.g, ph = this.cut() * 6.28;
    g.save(); g.fillStyle = col;
    let t = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
      for (let s = 0; s <= L; s += 1.5, t += 1.5) {
        if (this.cut() < 0.06) continue;
        const o = Math.sin(t * 0.09 + ph) * PP_WOBBLE + this.j(0.35), x = ax + (bx - ax) * s / (L || 1) + nx * o, y = ay + (by - ay) * s / (L || 1) + ny * o;
        g.globalAlpha = 0.6 + 0.35 * this.cut();
        g.fillRect(this.ox + x - w / 2, this.oy + y - w / 2, w, w);
      }
    }
    g.restore();
  }
  // Gouache patches, which the craft table has no use for: the card's own grain stands in for them
  // (popup-craft.ts). (Kept so the tiles that ask for them still draw.)
  patches(_n: number, _size: number, _alpha = 0.08) {}
  // A sepia shadow under a printed ledge: each cut piece now casts its own.
  shadow(_x: number, _y: number, _w: number, _h = 4) {}
  // A sash window as layered paper: a cream head strip, a white paper frame, a dark blue pane on it
  // (curtains of coloured paper either side if given), a cross of white strips, and a sill strip.
  // Each layer casts its shadow on the one below.
  window(x: number, y: number, w: number, h: number, curtain: string | null = null, f = 4) {
    this.rect(x - 3, y - 9, w + 6, 6, PPC_TRIM, 2);
    this.rect(x, y, w, h, PPC_PAPER, 2);
    this.rect(x + f, y + f, w - 2 * f, h - 2 * f, PPC_GLASS);
    if (curtain) { const cw = Math.round((w - 2 * f) * 0.3); this.rect(x + f, y + f, cw, h - 2 * f, curtain); this.rect(x + w - f - cw, y + f, cw, h - 2 * f, curtain); }
    this.rect(x + f, y + Math.round(h / 2) - 2, w - 2 * f, 4, PPC_PAPER);
    this.rect(x + Math.round(w / 2) - 2, y + f, 4, h - 2 * f, PPC_PAPER);
    this.rect(x - 4, y + h, w + 8, 5, PPC_TRIM, 2);
  }
}

type PpPainter = (p: PpPaint) => void;
const ppTiles: { name: string; paint: PpPainter }[] = [], ppLitTiles: { name: string; paint: PpPainter }[] = [];
// Registers a tile by name and gives its number. Building files call this as they load, so the
// numbers are fixed for a build; the atlas holds PP_ATLAS_COLS * PP_ATLAS_ROWS tiles.
export function ppTile(name: string, paint: PpPainter): number {
  if (ppTiles.length + ppLitTiles.length >= PP_ATLAS_COLS * PP_ATLAS_ROWS) throw new Error(`ppTile: the atlas is full (${name})`);
  ppTiles.push({ name, paint });
  return ppTiles.length - 1;
}
// Registers a window's tile, whose clear parts are panes that light up after dark (popup-cards.ts
// ppCardMaterial). These are numbered down from the atlas's last tile, so one number (ppLitFrom)
// tells them from the rest.
export function ppLitTile(name: string, paint: PpPainter): number {
  if (ppTiles.length + ppLitTiles.length >= PP_ATLAS_COLS * PP_ATLAS_ROWS) throw new Error(`ppLitTile: the atlas is full (${name})`);
  ppLitTiles.push({ name, paint });
  return ppLitFrom();
}
export const ppLitFrom = () => PP_ATLAS_COLS * PP_ATLAS_ROWS - ppLitTiles.length;

// Paints every registered tile into the atlas canvas.
export function ppPaintAtlas(): CanvasImageSource {
  const W = PP_TILE * PP_ATLAS_COLS, H = PP_TILE * PP_ATLAS_ROWS, c = makeCanvas(W, H), g = c.g;
  g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
  const one = (t: { paint: PpPainter }, i: number) => {
    const x = (i % PP_ATLAS_COLS) * PP_TILE, y = Math.floor(i / PP_ATLAS_COLS) * PP_TILE;
    g.save(); g.beginPath(); g.rect(x, y, PP_TILE, PP_TILE); g.clip();
    t.paint(new PpPaint(g, x, y, mulberry32(0x9091 + i * 7919)));
    g.restore();
  };
  ppTiles.forEach(one); ppLitTiles.forEach((t, i) => one(t, PP_ATLAS_COLS * PP_ATLAS_ROWS - 1 - i));
  return c.canvas;
}
// The atlas texture for the card material, painted once.
export function ppAtlasTexture(): THREE.Texture {
  const tx = new THREE.CanvasTexture(ppPaintAtlas() as any);
  tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
  return tx;
}

// ---- Tiles every building shares -----------------------------------------------------------------

// Render: nothing printed; the card's own paper shows (its grain is the finish's: popup-craft.ts).
export const PPT_RENDER = ppTile("render", () => {});
// Brick: a few clusters of bricks drawn in marker on the wall's paper, a darker brick filled in
// here and there, as a child hints at brickwork instead of drawing every course. Courses are 14 px.
export const PPT_BRICK = ppTile("brick", (p) => {
  const ink = "rgba(70,30,22,0.55)";
  for (const [cx, cy] of [[18, 20], [86, 34], [44, 76], [104, 96], [10, 112]]) {
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) {
      const x = cx + k * 22 + (r % 2 ? 11 : 0) - r * 4, y = cy + r * 14;
      if (p.rnd() < 0.25) p.rect(x + 1, y + 1, 19, 11, "rgba(90,30,20,0.16)");
      p.crayon([[x, y], [x + 21, y], [x + 21, y + 13], [x, y + 13], [x, y]], ink, 2);
    }
  }
});
// Ashlar: large stone blocks in staggered courses, their joints drawn in crayon.
export const PPT_ASHLAR = ppTile("ashlar", (p) => {
  const ink = "rgba(80,62,44,0.45)";
  for (let r = 0; r < 4; r++) {
    p.crayon([[0, r * 32 + 31], [128, r * 32 + 31]], ink, 2);
    for (let k = 0; k < 3; k++) { const x = k * 48 + (r % 2 ? 24 : 0); p.crayon([[x, r * 32], [x, r * 32 + 31]], ink, 2); }
  }
});
// Slate: rows of cut paper strips 32 px tall, each lapping the one below with a ragged lower edge
// and its shadow, alternate rows a shade lighter so each reads as its own strip.
export const PPT_SLATE = ppTile("slate", (p) => {
  for (let r = 0; r < 4; r++) {
    const y = r * 32, edge = Array.from({ length: 9 }, (_, k) => [k * 16, y + 28 + (k % 2 ? 1.2 : -0.6)]);
    p.poly([[-4, y - 4], [132, y - 4], [132, y + 28], ...edge.reverse(), [-4, y + 28]], r % 2 ? "rgba(255,255,255,0.10)" : "rgba(20,24,46,0.08)");
    p.rect(0, y + 28, 128, 4, "rgba(15,15,35,0.26)");
  }
});
// Clay tile: rows of scallops cut from paper strips 16 px tall, each scallop's shadow on the row
// below, alternate rows warmer.
export const PPT_CLAY = ppTile("clay", (p) => {
  for (let r = 0; r < 8; r++) {
    const y = r * 16 + 2, off = r % 2 ? 8 : 0;
    for (let k = -1; k < 8; k++) {
      const cx = k * 16 + 8 + off, arc = Array.from({ length: 7 }, (_, i) => { const a = Math.PI * i / 6; return [cx + 8 * Math.cos(a), y + 8 + 7 * Math.sin(a)]; });
      p.poly([[cx + 8, y + 1], ...arc, [cx - 8, y + 1]].map(([x, yy]) => [x + 1, yy + 2]), "rgba(60,18,8,0.22)");
      p.poly([[cx + 8, y], ...arc, [cx - 8, y]], r % 2 ? "rgba(255,190,140,0.22)" : "rgba(255,240,220,0.06)");
    }
  }
});
// Verdigris: pale paper strips standing up the roof every 21 px, each with its shadow.
export const PPT_VERDIGRIS = ppTile("verdigris", (p) => {
  for (let k = 0; k < 6; k++) p.rect(k * 21 + 9, 0, 4, 128, "#cfe9de");
});
// A floor of two sash windows across one 3 m bay pair (each window 1.2 x 1.8 m).
export const PPT_SASH = ppTile("sash pair", (p) => { p.window(12, 26, 40, 60); p.window(76, 26, 40, 60, p.rnd() < 0.5 ? "#e7d6b0" : null); });
// A panelled door with a fanlight, centred on a 3 m bay, and a sash window beside it.
export const PPT_DOOR = ppTile("door", (p) => {
  p.rect(18, 20, 44, 10, PPC_GLASS, 2); p.rect(20, 34, 40, 88, "#2f6b57", 3);
  for (const [x, y] of [[24, 40], [42, 40], [24, 80], [42, 80]]) p.rect(x, y, 14, 32, "rgba(0,0,0,0.18)");
  p.disc(52, 82, 4, "#d9a441"); p.rect(14, 122, 52, 6, "#d8cbb0", 2);
  p.window(80, 30, 36, 56);
});
// Awning stripes: white paper strips 26 px wide over the card's colour.
export const PPT_STRIPES = ppTile("stripes", (p) => { for (let k = 0; k < 3; k++) p.rect(k * 52 + 26, 0, 26, 128, PPC_PAPER); });

// What the scene keeps as code of src_world/designs/themes/popup-engineers.ts, which says what it
// draws: what is drawn most often, what other modules use, and what the design tables have no form
// for.
import "./popup-movers.ts";   // (its pictures come first in the atlas: popup-print.ts ppTile)
import { KG } from "./popup-palette.ts";
import { ppLitTile, ppTile } from "./popup-print.ts";

// (Colour `col` darkened to k of each channel, as a number and as CSS.)
export const peShade = (col: number, k: number) => [16, 8, 0].reduce((s, h) => s | Math.round(((col >> h) & 255) * k) << h, 0);
const peCss = (col: number, k: number) => `rgb(${[16, 8, 0].map((h) => (peShade(col, k) >> h) & 255).join(",")})`;

// ---- Honeycomb tissue ---------------------------------------------------------------------------------
// The tissue's colours, none of them the sky's, and a tile of each. A tile holds two ribs side by side,
// the second darker, each with a column of the lens-shaped cells that open tissue shows, staggered from
// one rib to the next. The cells are left mostly clear, so they show the facet's own darker colour by day
// and lamplight after dark.
export const PE_TISSUE = [KG.pink, KG.orange, KG.purple, KG.blue, KG.red, KG.yellow];
export const PE_T_TISSUE = PE_TISSUE.map((col, i) => ppLitTile(`pe tissue ${i}`, (p) => {
  p.rect(0, 0, 64, 128, peCss(col, 1)); p.rect(64, 0, 64, 128, peCss(col, 0.86));
  p.g.globalCompositeOperation = "destination-out";
  for (const [cx, cy] of [[32, 32], [32, 96], [96, 0], [96, 64], [96, 128]]) p.poly([[cx - 25, cy], [cx - 9, cy - 10], [cx + 9, cy - 10], [cx + 25, cy], [cx + 9, cy + 10], [cx - 9, cy + 10]], "rgba(0,0,0,0.8)");
  p.g.globalCompositeOperation = "source-over";
}));

// ---- The castle -----------------------------------------------------------------------------------------
// A castle's gate: a brown arch with a crayon outline, two crossbars and the crack between its two leaves.
// Its corners are clear, so that the wall's colour shows there.
export const PE_T_GATE = ppTile("pe gate", (p) => {
  const arch: number[][] = [[8, 132], [8, 62]];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); arch.push([64 + 56 * Math.cos(a), 62 - 54 * Math.sin(a)]); }
  arch.push([120, 132]);
  p.poly(arch, "#8a5528"); p.crayon(arch, "#2a2630", 12);
  p.crayon([[64, 12], [64, 128]], "#2a2630", 7); for (const y of [60, 98]) p.crayon([[12, y], [116, y]], "#2a2630", 7);
  for (const x of [48, 80]) p.disc(x, 79, 7, "#ffd02a");
});

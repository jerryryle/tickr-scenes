// This module paints the Ryder and Baton logos from their outlines on a 2D canvas. The signs and
// billboards (signs.ts) and the truck liveries (truck.ts) paint them at the size they are shown, so
// they come out as sharp as the lettering beside them. The outlines are in the world asset
// (src_world/art/logos.ts, packed by tools/pack.ts).
import { artItem } from "./artplay.ts";

export interface LogoOutline { ops: string; pts: number[]; fill?: string }
const logo = <K extends "RYDER" | "BATON">(k: K) => artItem<{ RYDER: LogoOutline[]; BATON: LogoOutline }>("logos")[k];

// paintOutline traces the outline as the current path, its units scaled by s from (x, y).
function paintOutline(g: CanvasRenderingContext2D, o: LogoOutline, x: number, y: number, s: number) {
  const p = o.pts;
  let k = 0;
  const X = () => x + p[k++] * s, Y = () => y + p[k++] * s;
  g.beginPath();
  for (const op of o.ops) {
    if (op === "M") g.moveTo(X(), Y());
    else if (op === "L") g.lineTo(X(), Y());
    else if (op === "Q") g.quadraticCurveTo(X(), Y(), X(), Y());
    else if (op === "C") g.bezierCurveTo(X(), Y(), X(), Y(), X(), Y());
    else g.closePath();
  }
}

// ---- Ryder ------------------------------------------------------------------------------------
// The brandmark has the swoosh, Ryder and the tagline. Its box is RYDER_W by RYDER_H units.
const RYDER_W = 1160, RYDER_H = 274.625;
export const RYDER_ASPECT = RYDER_W / RYDER_H;
// paintRyderLogo paints the brandmark h pixels tall with its top-left at (x, y): in its own red
// and black, or all in white for a coloured ground.
export function paintRyderLogo(g: CanvasRenderingContext2D, x: number, y: number, h: number, white = false) {
  const s = h / RYDER_H;
  for (const o of logo("RYDER")) { paintOutline(g, o, x, y, s); g.fillStyle = white ? "#ffffff" : o.fill!; g.fill(); }
}

// ---- Baton ------------------------------------------------------------------------------------
// The BATON wordmark is one outline. Its box is BATON_W by BATON_H units.
const BATON_W = 350, BATON_H = 96.75;
export const BATON_ASPECT = BATON_W / BATON_H;
// paintBatonWordmark paints the wordmark h pixels tall with its top-left at (x, y).
export function paintBatonWordmark(g: CanvasRenderingContext2D, x: number, y: number, h: number, color = "#ffffff") {
  paintOutline(g, logo("BATON"), x, y, h / BATON_H);
  g.fillStyle = color; g.fill();
}

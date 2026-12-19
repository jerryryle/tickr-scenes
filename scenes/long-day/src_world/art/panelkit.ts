// What the cities' panels (panels.ts) are painted with.
// (Plain Node: pack.ts imports this as it is.)
import { PANEL_H, PANEL_W } from "../../src/facadetiles.ts";

// This paints frame i of a cell (0 to 3: src/facadetiles.ts PANEL_W), clipped to it, its top left
// corner at the origin and FRAME_W by FRAME_H pixels.
export const FRAME_W = PANEL_W / 2, FRAME_H = PANEL_H / 2;
export function panelFrame(g: CanvasRenderingContext2D, i: number, paint: (g: CanvasRenderingContext2D) => void) {
  g.save();
  g.translate((i % 2) * FRAME_W, Math.floor(i / 2) * FRAME_H);
  g.beginPath(); g.rect(0, 0, FRAME_W, FRAME_H); g.clip();
  paint(g);
  g.restore();
}
// Lettering shrunk to fit a width w, centred on (cx, cy) (src/artplay.ts artFitText, which draws it
// as the recording plays back).
export function panelText(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, w: number, size: number, fill: string, outline: string | null = null, style = "bold") {
  (g as any).fitText(text, cx, cy, w, size, fill, outline, "sans-serif", style, 0.16, null);
}

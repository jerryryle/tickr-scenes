// Steelton's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: a construction sign
// with a tower crane and its suspended I-beam. (Plain Node: pack.ts imports this as it is.)
import { PANEL_H, PANEL_W } from "../../src/facadetiles.ts";

type G = CanvasRenderingContext2D;
const STE_INK = "#26343e", STE_YELLOW = "#e5aa32", STE_STEEL = "#a8b6bc", STE_CREAM = "#f4e7c1";

function steLine(g: G, x0: number, y0: number, x1: number, y1: number, w = 4) {
  g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}

export function paintStePanel(g: CanvasRenderingContext2D) {
  g.fillStyle = STE_INK; g.fillRect(0, 0, PANEL_W, PANEL_H);
  g.strokeStyle = STE_YELLOW; g.lineCap = "square";
  // The mast, its lattice and the jib.
  steLine(g, 65, 116, 65, 24, 7); steLine(g, 83, 116, 83, 24, 7);
  for (let y = 30; y < 108; y += 16) { steLine(g, 65, y, 83, y + 16, 3); steLine(g, 83, y, 65, y + 16, 3); }
  steLine(g, 30, 30, 220, 30, 7); steLine(g, 43, 18, 207, 18, 4);
  for (let x = 48; x < 204; x += 20) steLine(g, x, 18, x + 20, 30, 3);
  steLine(g, 74, 18, 74, 4, 4); steLine(g, 74, 4, 177, 18, 3); steLine(g, 74, 4, 37, 18, 3);
  g.fillStyle = STE_CREAM; g.fillRect(29, 30, 25, 17);
  // The trolley, two falls of cable and the beam's flanges and web.
  g.fillStyle = STE_YELLOW; g.fillRect(166, 30, 17, 9);
  g.strokeStyle = STE_CREAM; steLine(g, 174, 39, 158, 91, 2); steLine(g, 174, 39, 190, 91, 2);
  g.fillStyle = STE_STEEL; g.fillRect(143, 90, 63, 5); g.fillRect(143, 103, 63, 5); g.fillRect(171, 95, 7, 8);
  // The nameplate and the border are flat enough to read at sign size.
  g.fillStyle = STE_YELLOW; g.fillRect(94, 113, 137, 28);
  g.fillStyle = STE_INK; g.font = "bold 20px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("STEELTON", 162, 127);
  g.strokeStyle = STE_YELLOW; g.lineWidth = 6; g.strokeRect(3, 3, PANEL_W - 6, PANEL_H - 6);
}

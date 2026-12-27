// Golden Hollow's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: three fruit-crate labels with
// invented names, and a barn's double door. src_world/designs/dress/coastal-golden-hollow.ts golBoard shows them.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H, FRAME_W, panelFrame, panelText } from "./panelkit.ts";

const golDisc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const golFill = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// A label's border, and its name on a band along its foot.
function golLabel(g: CanvasRenderingContext2D, name: string, sky: string, band: string, ink: string) {
  golFill(g, "#f4e4bc", 0, 0, FRAME_W, FRAME_H); golFill(g, sky, 4, 4, FRAME_W - 8, FRAME_H - 8);
  return () => { golFill(g, band, 4, FRAME_H - 29, FRAME_W - 8, 25); panelText(g, name, FRAME_W / 2, FRAME_H - 16, FRAME_W - 16, 24, ink); };
}
export function paintGolPanel(g: CanvasRenderingContext2D) {
  panelFrame(g, 0, (g) => {
    const done = golLabel(g, "SUNCUP", "#1f6f8c", "#f4b02a", "#7a1f1a");
    golDisc(g, 64, 44, 34, "#f7d04a"); golDisc(g, 64, 46, 25, "#f07a1c"); golDisc(g, 56, 38, 8, "#ffb45a");
    g.fillStyle = "#3f8a34"; g.beginPath(); g.ellipse(80, 20, 16, 7, -0.4, 0, Math.PI * 2); g.fill();
    done();
  });
  panelFrame(g, 1, (g) => {
    const done = golLabel(g, "GOLD HILL", "#7b2444", "#f2dca0", "#7b2444");
    golDisc(g, 98, 22, 12, "#f7d04a");
    g.fillStyle = "#e0a02e"; g.beginPath(); g.moveTo(4, 50); g.quadraticCurveTo(58, 2, 124, 50); g.fill();
    g.strokeStyle = "#5f8a34"; g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(58, 24); g.lineTo(18 + i * 22, 50); g.stroke(); }
    done();
  });
  panelFrame(g, 2, (g) => {
    const done = golLabel(g, "HOLLOW", "#e8b83c", "#4a2260", "#f7e0a0");
    for (const [x, y] of [[50, 22], [64, 20], [78, 22], [57, 32], [71, 32], [64, 42]]) { golDisc(g, x, y, 9, "#6a2c94"); golDisc(g, x - 3, y - 3, 3, "#a868d0"); }
    g.fillStyle = "#3f7a30"; g.beginPath(); g.ellipse(92, 14, 16, 8, 0.3, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(36, 14, 16, 8, -0.3, 0, Math.PI * 2); g.fill();
    done();
  });
  panelFrame(g, 3, (g) => {
    golFill(g, "#f2e6c8", 0, 0, FRAME_W, FRAME_H);
    for (const x of [6, 67]) {
      golFill(g, "#8c3424", x, 6, 55, FRAME_H - 8);
      g.strokeStyle = "#f2e6c8"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 55, FRAME_H - 2); g.moveTo(x + 55, 6); g.lineTo(x, FRAME_H - 2); g.stroke();
      golFill(g, "#f2e6c8", x, 36, 55, 5);
    }
  });
}

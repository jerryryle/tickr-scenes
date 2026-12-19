// Gray Haven's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: its signs, as four frames.
// They are a chowder house's skipper, the fish market's catch on ice, a packer's silver fish and an oyster bar.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H, FRAME_W, panelFrame, panelText } from "./panelkit.ts";

type GryG = CanvasRenderingContext2D;
function gryPoly(g: GryG, c: string, pts: number[]) {
  g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fill();
}
function gryOval(g: GryG, c: string, x: number, y: number, rx: number, ry = rx, turn = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill(); }
function gryPanelGround(g: GryG, rim: string, ground: string) { g.fillStyle = rim; g.fillRect(0, 0, FRAME_W, FRAME_H); g.fillStyle = ground; g.fillRect(4, 4, FRAME_W - 8, FRAME_H - 8); }
function gryPaintFish(g: GryG, c: string, belly: string, x: number, y: number, k: number) {
  gryPoly(g, c, [x - 24 * k, y, x - 42 * k, y - 13 * k, x - 36 * k, y, x - 42 * k, y + 13 * k]);
  gryOval(g, c, x, y, 30 * k, 11 * k); gryOval(g, belly, x + 3 * k, y + 4 * k, 24 * k, 5 * k); gryOval(g, "#182024", x + 19 * k, y - 3 * k, 2.6 * k);
}
export function paintGryPanel(g: GryG) {
  panelFrame(g, 0, (q) => {
    gryPanelGround(q, "#f4f0e6", "#1c5468");
    gryOval(q, "#f0b890", 30, 38, 13, 15); gryPoly(q, "#ffffff", [15, 38, 30, 44, 45, 38, 42, 58, 30, 69, 18, 58]);
    gryPoly(q, "#ffc81e", [4, 32, 56, 32, 44, 22, 38, 8, 22, 8, 16, 22]); gryOval(q, "#182024", 25, 37, 2); gryOval(q, "#182024", 35, 37, 2);
    panelText(q, "OLD SALT", 87, 25, 64, 22, "#ffd84a", "#0e2c38"); panelText(q, "CHOWDER", 87, 50, 64, 22, "#ffffff", "#0e2c38");
  });
  panelFrame(g, 1, (q) => {
    gryPanelGround(q, "#f4f0e6", "#d8402c");
    panelText(q, "FRESH TODAY", 64, 21, 112, 26, "#ffffff", "#7a1c14");
    for (let i = 0; i < 9; i++) gryOval(q, "#d8f2fa", 10 + i * 13.5, 66, 10, 12);
    gryPaintFish(q, "#4ab0c8", "#f0f8fa", 44, 48, 0.86); gryPaintFish(q, "#ffa02c", "#ffe2b0", 92, 54, 0.8);
  });
  panelFrame(g, 2, (q) => {
    gryPanelGround(q, "#ffb52c", "#203038");
    gryPaintFish(q, "#c8dce4", "#ffffff", 68, 27, 1.35);
    panelText(q, "SILVER FIN", 64, 58, 114, 24, "#ffb52c", "#0c1418");
  });
  panelFrame(g, 3, (q) => {
    gryPanelGround(q, "#1c5468", "#f4ead2");
    for (const x of [26, 64, 102]) { gryOval(q, "#6a7a80", x, 28, 17, 15); gryOval(q, "#ffffff", x, 30, 13, 11); gryOval(q, "#ff9aa0", x + 2, 31, 5.5); }
    panelText(q, "OYSTERS", 64, 58, 112, 26, "#d8402c", "#ffffff");
  });
}

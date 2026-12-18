// Puget Point's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: its signs and billboards,
// as four frames. They are the town's name between firs, a leaping salmon, a bear's face and a round saw.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H, FRAME_W, panelFrame, panelText } from "./panelkit.ts";

type PugG = CanvasRenderingContext2D;
function pugPoly(g: PugG, c: string, pts: number[]) {
  g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fill();
}
function pugDisc(g: PugG, c: string, x: number, y: number, rx: number, ry = rx, turn = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill(); }
function pugPaintFir(g: PugG, c: string, x: number, y: number, h: number) { for (let k = 0; k < 3; k++) { const w = h * (0.2 + k * 0.08), t = y - h + k * h * 0.26; pugPoly(g, c, [x, t, x + w, t + h * 0.42, x - w, t + h * 0.42]); } }
function pugBoard(g: PugG, ground: string) {
  g.fillStyle = "#6b3f1f"; g.fillRect(0, 0, FRAME_W, FRAME_H);
  g.fillStyle = ground; g.fillRect(5, 5, FRAME_W - 10, FRAME_H - 10);
}
export function paintPugPanel(g: PugG) {
  panelFrame(g, 0, (q) => {
    pugBoard(q, "#1f6a4c");
    for (const [x, h] of [[18, 52], [110, 52], [34, 36], [94, 36]]) pugPaintFir(q, "#7fd08a", x, 68, h);
    panelText(q, "PUGET", 64, 25, 84, 30, "#fff2cc", "#0d3a28");
    panelText(q, "POINT", 64, 52, 84, 30, "#ffd257", "#0d3a28");
  });
  panelFrame(g, 1, (q) => {
    pugBoard(q, "#2a9db0");
    for (let i = 0; i < 5; i++) pugDisc(q, "#e9fbff", 12 + i * 26, 72, 17, 11);
    pugPoly(q, "#e8583c", [20, 54, 8, 38, 15, 66, 32, 58]);
    pugDisc(q, "#f2704c", 62, 38, 43, 15, -0.36); pugDisc(q, "#ffe3c8", 66, 43, 34, 8, -0.36);
    pugPoly(q, "#c9432e", [52, 27, 66, 10, 74, 22]);
    pugDisc(q, "#1a1a1a", 91, 24, 3.4);
  });
  panelFrame(g, 2, (q) => {
    pugBoard(q, "#f0b03c");
    for (const x of [38, 90]) { pugDisc(q, "#6b3a1c", x, 20, 13); pugDisc(q, "#c98a54", x, 21, 7); }
    pugDisc(q, "#6b3a1c", 64, 42, 35, 29); pugDisc(q, "#dda56c", 64, 53, 18, 13);
    pugDisc(q, "#20120a", 64, 46, 8, 5.5);
    for (const x of [49, 79]) { pugDisc(q, "#fff6e0", x, 34, 5); pugDisc(q, "#20120a", x, 34, 3); }
  });
  panelFrame(g, 3, (q) => {
    pugBoard(q, "#b8382a");
    const tooth: number[] = [];
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, r = i % 2 ? 24 : 31; tooth.push(64 + Math.cos(a) * r, 38 + Math.sin(a) * r); }
    pugPoly(q, "#f4efe2", tooth); pugDisc(q, "#b9c0c0", 64, 38, 17); pugDisc(q, "#6b3f1f", 64, 38, 6);
    for (const x of [18, 110]) pugPaintFir(q, "#ffd98a", x, 64, 50);
  });
}

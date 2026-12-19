// Red Rock's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: its four trail signs, each a
// picture of red rocks under its name.
// (Plain Node: pack.ts imports this as it is.)
import { FRAME_H, FRAME_W, panelFrame, panelText } from "./panelkit.ts";

// A picture's sky (top and foot), its ground, its rock and its words.
const RRK_SIGNS: [string, string, string, string, string, number[][]][] = [
  ["ARCH TRAIL", "#1d7f8c", "#f6d9a0", "#7a2f1e", "#c24a28", [[24, 62, 26, 30, 44, 20, 64, 16, 84, 20, 100, 32, 104, 62, 84, 62, 80, 42, 64, 33, 48, 42, 44, 62]]],
  ["GALLERY ROW", "#e8632c", "#ffd27a", "#1f5f66", "#f6ead0", [[18, 62, 18, 42, 46, 42, 46, 62], [50, 62, 50, 32, 78, 32, 78, 62], [82, 62, 82, 46, 110, 46, 110, 62]]],
  ["OLD THUMB", "#2a3f7a", "#f08a4a", "#5a2418", "#a83c22", [[14, 62, 30, 50, 52, 46, 54, 22, 60, 16, 70, 17, 76, 26, 76, 46, 98, 50, 114, 62]]],
  ["THE NARROWS", "#1a5ea8", "#ffe0a8", "#8a3a24", "#d2572e", [[0, 62, 0, 14, 34, 18, 44, 34, 52, 62], [128, 62, 128, 12, 96, 20, 82, 36, 70, 62]]],
];
export function paintRrkPanel(g: CanvasRenderingContext2D) {
  RRK_SIGNS.forEach(([name, top, low, land, rock, shapes], i) => panelFrame(g, i, (q) => {
    const sky = q.createLinearGradient(0, 0, 0, FRAME_H * 0.8);
    sky.addColorStop(0, top); sky.addColorStop(1, low);
    q.fillStyle = sky; q.fillRect(0, 0, FRAME_W, FRAME_H);
    q.fillStyle = "#fff3cf"; q.beginPath(); q.arc(i % 2 ? 64 : 104, 16, 8, 0, 7); q.fill();
    q.fillStyle = rock;
    for (const s of shapes) { q.beginPath(); for (let k = 0; k < s.length; k += 2) k ? q.lineTo(s[k], s[k + 1]) : q.moveTo(s[k], s[k + 1]); q.closePath(); q.fill(); }
    q.fillStyle = land; q.fillRect(0, 54, FRAME_W, 22);
    panelText(q, name, FRAME_W / 2, 65, FRAME_W - 10, 17, "#ffe9b8");
  }));
}

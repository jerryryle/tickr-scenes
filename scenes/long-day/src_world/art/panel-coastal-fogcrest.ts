// Fogcrest's cell of the facade atlas (panels.ts), PANEL_W by PANEL_H pixels: three wall paintings, and
// a frame with a long fourth one over four shop boards. (Plain Node: pack.ts imports this as it is.)
import { FRAME_H, FRAME_W, panelFrame, panelText } from "./panelkit.ts";

type G = CanvasRenderingContext2D;
const fopRect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const fopBall = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const fopOval = (g: G, c: string, x: number, y: number, rx: number, ry: number) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
const fopPoly = (g: G, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
function fopRays(g: G, x: number, y: number, n: number, a: string, b: string) { for (let i = 0; i < n * 2; i++) { const t = i * Math.PI / n, u = (i + 1) * Math.PI / n; fopPoly(g, i % 2 ? a : b, [x, y, x + 160 * Math.cos(t), y + 160 * Math.sin(t), x + 160 * Math.cos(u), y + 160 * Math.sin(u)]); } }
// A bank of mist: a row of white mounds along y.
function fopMist(g: G, c: string, y: number, r: number, step: number, off = 0) { for (let x = off - step; x < FRAME_W + step; x += step) fopBall(g, c, x, y + ((x * 7) % 5), r); fopRect(g, c, 0, y, FRAME_W, FRAME_H - y); }

export function paintFogPanel(g: CanvasRenderingContext2D) {
  // The red bridge over the mist at sunrise.
  panelFrame(g, 0, (g) => {
    fopRays(g, 64, 48, 12, "#ffb83a", "#ff8a3a"); fopBall(g, "#fff0b0", 64, 48, 17);
    for (const x of [30, 98]) { for (const k of [-4, 4]) fopRect(g, "#c8281c", x + k - 2, 10, 4, 66); for (const y of [12, 24, 38]) fopRect(g, "#c8281c", x - 6, y, 12, 4); }
    g.strokeStyle = "#c8281c"; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 50); g.lineTo(30, 11); g.quadraticCurveTo(64, 92, 98, 11); g.lineTo(134, 50); g.stroke();
    g.lineWidth = 1.2; for (let i = 0; i <= 16; i++) { const x = i * 8, u = (x - 64) / 34, y = Math.abs(u) < 1 ? 51 - 40 * (1 - u * u) + 40 * (1 - u * u) * 1 : 0; void y; g.beginPath(); g.moveTo(x, Math.abs(u) < 1 ? 11 + 40 * (1 - u * u) : 12 + (Math.abs(u) - 1) * 40); g.lineTo(x, 54); g.stroke(); }
    fopRect(g, "#c8281c", 0, 52, FRAME_W, 6); fopMist(g, "#ffd9c0", 64, 9, 15); fopMist(g, "#ffffff", 70, 8, 13, 5);
  });
  // A whale swimming in the mist over the roofs by moonlight.
  panelFrame(g, 1, (g) => {
    fopRect(g, "#1c2a6a", 0, 0, FRAME_W, FRAME_H); for (let i = 0; i < 22; i++) fopRect(g, "#ffe9a0", (i * 47) % FRAME_W, (i * 17) % 34, 2, 2); fopBall(g, "#ffe08a", 106, 17, 12);
    fopMist(g, "#4a62b4", 50, 10, 17);
    fopOval(g, "#2fc0c4", 56, 36, 36, 17); fopPoly(g, "#2fc0c4", [26, 30, 4, 16, 12, 30, 2, 40, 28, 40]); fopOval(g, "#f4f0dc", 62, 44, 27, 8); fopBall(g, "#1c2a6a", 78, 32, 2.6); fopPoly(g, "#1f9a9e", [56, 42, 44, 58, 66, 46]);
    g.strokeStyle = "#ffffff"; g.lineWidth = 2.4; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(66, 19); g.quadraticCurveTo(66 + k * 3, 6, 66 + k * 11, 8); g.stroke(); }
    ["#d84a3c", "#e0a536", "#8a559c", "#2a8a8c", "#e07a66"].forEach((c, i) => { const x = 2 + i * 26; fopRect(g, c, x, 62, 20, 16); fopPoly(g, "#101a48", [x - 2, 63, x + 22, 63, x + 10, 50]); fopRect(g, "#ffe08a", x + 4, 67, 4, 6); fopRect(g, "#ffe08a", x + 12, 67, 4, 6); });
  });
  // An octopus taking tea.
  panelFrame(g, 2, (g) => {
    fopRays(g, 64, 40, 10, "#1f8a90", "#2aa4a4");
    g.lineCap = "round"; g.strokeStyle = "#e8405a"; g.lineWidth = 9; for (const [a, b, c, d] of [[50, 58, 18, 78, ], [44, 50, 4, 60], [44, 44, 12, 24], [84, 44, 116, 24], [84, 50, 124, 60], [78, 58, 110, 78]]) { g.beginPath(); g.moveTo(64, 44); g.quadraticCurveTo(a, b + 12, c, d); g.stroke(); }
    fopOval(g, "#e8405a", 64, 30, 23, 25); fopOval(g, "#ff7a86", 57, 18, 8, 6); for (const x of [55, 73]) { fopBall(g, "#ffffff", x, 34, 6.5); fopBall(g, "#1c1c30", x + 1, 35, 3); } g.strokeStyle = "#8c1c34"; g.lineWidth = 2; g.beginPath(); g.arc(64, 43, 6, 0.2, 2.9); g.stroke();
    for (const x of [12, 116]) { fopPoly(g, "#ffffff", [x - 9, 10, x + 9, 10, x + 6, 23, x - 6, 23]); fopRect(g, "#ffc23a", x - 9, 13, 18, 3); }
    fopPoly(g, "#22284a", [46, 10, 82, 10, 82, 6, 76, 6, 74, -8, 54, -8, 52, 6, 46, 6]);
  });
  // The river's serpent by night, 32 pixels high, and under it four shop boards of 11, read from the
  // bottom one up (fogcrest-dress.ts fogFrieze and fogShop).
  panelFrame(g, 3, (g) => {
    ([["#7a1c34", "#ffd05a", "WHALE & CO."], ["#12585c", "#ffe9b0", "SUN TEA"], ["#2b2f55", "#ffb84a", "FOG BOOKS"], ["#5a2a70", "#ffe08a", "MOON PIES"]] as const).forEach(([b, c, w], i) => { const y = 32 + i * 11; fopRect(g, b, 0, y, FRAME_W, 11); fopRect(g, c, 0, y, FRAME_W, 1); g.save(); g.scale(1.45, 1); panelText(g, w, 44, y + 6.2, 82, 10.5, c); g.restore(); });
    g.save(); g.beginPath(); g.rect(0, 0, FRAME_W, 32); g.clip();
    fopRect(g, "#2a2a6e", 0, 0, FRAME_W, 32); fopRect(g, "#e8622c", 0, 13, FRAME_W, 9); fopRect(g, "#ffb83a", 0, 17, FRAME_W, 6); fopBall(g, "#fff0b0", 22, 17, 8);
    for (let i = 0; i < 9; i++) fopRect(g, "#ffe9a0", (i * 47) % FRAME_W, (i * 5) % 11, 1.5, 1.5);
    g.strokeStyle = "#22c08c"; g.lineWidth = 7; for (let i = 0; i < 4; i++) { const x = 32 + i * 18; g.beginPath(); g.arc(x, 24, 7.5 + i * 0.8, Math.PI, 0); g.stroke(); fopPoly(g, "#ffd05a", [x - 4, 13 - i, x + 4, 13 - i, x, 6 - i]); }
    fopPoly(g, "#22c08c", [98, 26, 99, 10, 107, 10, 108, 26]); fopOval(g, "#22c08c", 108, 9, 11, 6.5); fopBall(g, "#ffffff", 108, 7, 2.8); fopBall(g, "#1c1c30", 109, 7, 1.4); fopPoly(g, "#ff4a30", [118, 10, 126, 8, 124, 11, 126, 14]); fopPoly(g, "#22c08c", [6, 24, 14, 24, 8, 12, 3, 14]);
    fopRect(g, "#123c78", 0, 24, FRAME_W, 8); for (let i = 0; i < 12; i++) fopRect(g, "#58b8e8", (i * 23) % FRAME_W, 25.5 + (i % 3) * 2, 9, 1);
    g.restore();
  });
}

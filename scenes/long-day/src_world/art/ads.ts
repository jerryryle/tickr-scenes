// The billboard ads, which the sign atlas (src/signs.ts) shows: Ryder ads, Baton in-jokes and the
// values, a few faded ghost signs for painting on old brick, and the Victorian city's wall
// advertisements. tools/pack.ts records them into the world asset. Each draws into a 256x96 panel
// at the origin.
//
// Three parts are drawn live as the ads play back, as src/signs.ts gives them to playArt: the
// lettering (atlasText, signs.ts fitAtlasText), measured on the board's own fonts, and the logos
// (ryderLogo and batonMark, logos.ts), painted from their outlines.
//
// (Plain Node: pack.ts imports this as it is.)
type Ad = (g: CanvasRenderingContext2D) => void;
const AD_W = 256, AD_H = 96;
// (fitAtlasText letters centred bold text in the fill colour, shrunk to fit `width`.)
const fitAtlasText = (g: CanvasRenderingContext2D, text: string, cx: number, cy: number, width: number, size: number, weight = "bold", family = "sans-serif") =>
  (g as any).atlasText(text, cx, cy, width, size, weight, family);
const RED = "#ce1126";
const panel = (bg: string): Ad => (g) => { g.fillStyle = bg; g.fillRect(0, 0, AD_W, AD_H); };
const headline = (text: string, y: number, color: string, size: number, w = 236) => (g: CanvasRenderingContext2D) => { g.fillStyle = color; fitAtlasText(g, text, AD_W / 2, y, w, size); };
const ad = (...parts: Ad[]): Ad => (g) => parts.forEach((p) => p(g));
// These paint the logos (logos.ts) h tall with the top-left at (x, y). The Baton wordmark is
// always white.
const ryderLogo = (x: number, y: number, h: number, white = false): Ad => (g) => (g as any).ryderLogo(x, y, h, white);
const batonMark = (x: number, y: number, h: number): Ad => (g) => (g as any).batonMark(x, y, h);
// Small pictograms.
const tooth = (cx: number, cy: number, s: number, color = "#fffaf0"): Ad => (g) => {
  g.fillStyle = color; g.strokeStyle = "#333"; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx - s, cy - s * 0.6);
  g.quadraticCurveTo(cx - s, cy - s * 1.2, cx - s * 0.4, cy - s * 1.1);
  g.quadraticCurveTo(cx, cy - s * 0.85, cx + s * 0.4, cy - s * 1.1);
  g.quadraticCurveTo(cx + s, cy - s * 1.2, cx + s, cy - s * 0.6);
  g.quadraticCurveTo(cx + s * 0.9, cy + s * 0.2, cx + s * 0.6, cy + s * 1.1);
  g.lineTo(cx + s * 0.25, cy + s * 0.2); g.lineTo(cx - s * 0.25, cy + s * 0.2); g.lineTo(cx - s * 0.6, cy + s * 1.1);
  g.quadraticCurveTo(cx - s * 0.9, cy + s * 0.2, cx - s, cy - s * 0.6);
  g.fill(); g.stroke();
};
const frog = (cx: number, cy: number, s: number): Ad => (g) => {
  g.fillStyle = "#3fae49"; g.beginPath(); g.ellipse(cx, cy, s * 1.3, s * 0.9, 0, 0, Math.PI * 2); g.fill();
  for (const k of [-1, 1]) {
    g.fillStyle = "#3fae49"; g.beginPath(); g.arc(cx + k * s * 0.6, cy - s * 0.75, s * 0.45, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(cx + k * s * 0.6, cy - s * 0.8, s * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#111"; g.beginPath(); g.arc(cx + k * s * 0.6, cy - s * 0.78, s * 0.14, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "#1d5e24"; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy - s * 0.1, s * 0.6, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
};
const cup = (cx: number, cy: number, s: number, color = "#fff"): Ad => (g) => {
  g.fillStyle = color; g.fillRect(cx - s * 0.7, cy - s * 0.5, s * 1.4, s * 1.2);
  g.strokeStyle = color; g.lineWidth = s * 0.22; g.beginPath(); g.arc(cx + s * 0.8, cy, s * 0.35, -Math.PI / 2, Math.PI / 2); g.stroke();
  g.lineWidth = s * 0.14;
  for (const k of [-0.35, 0, 0.35]) { g.beginPath(); g.moveTo(cx + k * s, cy - s * 0.7); g.quadraticCurveTo(cx + k * s + s * 0.3, cy - s * 1.0, cx + k * s, cy - s * 1.4); g.stroke(); }
};
// Belle: a fluffy cream face, tan floppy ears, big dark eyes, a brown nose, a brown collar and tag.
const belle = (cx: number, cy: number, s: number): Ad => (g) => {
  g.fillStyle = "#d9b48c";
  for (const k of [-1, 1]) { g.beginPath(); g.ellipse(cx + k * s * 0.92, cy + s * 0.05, s * 0.36, s * 0.72, k * 0.25, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#5a3a26"; g.fillRect(cx - s * 0.6, cy + s * 0.78, s * 1.2, s * 0.18);                       // collar
  g.fillStyle = "#9aa0a6"; g.beginPath(); g.arc(cx, cy + s * 1.08, s * 0.13, 0, Math.PI * 2); g.fill();     // tag
  g.fillStyle = "#f4ead8"; g.beginPath(); g.arc(cx, cy, s * 0.9, 0, Math.PI * 2); g.fill();
  for (const [dx, dy, r] of [[-0.45, -0.75, 0.35], [0.1, -0.9, 0.38], [0.55, -0.7, 0.32]]) { g.beginPath(); g.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); g.fill(); }   // fluffy top
  g.fillStyle = "#1e1410";
  for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * s * 0.36, cy - s * 0.12, s * 0.16, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#ffffff";
  for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * s * 0.36 + s * 0.05, cy - s * 0.17, s * 0.04, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#3a2218"; g.beginPath(); g.ellipse(cx, cy + s * 0.2, s * 0.17, s * 0.12, 0, 0, Math.PI * 2); g.fill();   // nose
  g.fillStyle = "#3a2218"; g.beginPath(); g.ellipse(cx, cy + s * 0.48, s * 0.22, s * 0.13, 0, 0, Math.PI); g.fill();      // smile
  g.fillStyle = "#c98b7a"; g.beginPath(); g.ellipse(cx, cy + s * 0.53, s * 0.1, s * 0.07, 0, 0, Math.PI); g.fill();       // tongue
};
const critter = (cx: number, cy: number, s: number, kind: "panda" | "capy" | "dog"): Ad => (g) => {
  const fur = kind === "panda" ? "#c4502a" : kind === "capy" ? "#8a6a48" : "#e9e3d6";
  g.fillStyle = fur; g.beginPath(); g.arc(cx, cy, s, 0, Math.PI * 2); g.fill();
  for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * s * 0.75, cy - s * 0.75, s * (kind === "capy" ? 0.25 : 0.38), 0, Math.PI * 2); g.fill(); }
  if (kind === "panda") { g.fillStyle = "#fff"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(cx + k * s * 0.42, cy - s * 0.1, s * 0.3, s * 0.22, 0, 0, Math.PI * 2); g.fill(); } }
  if (kind === "capy") { g.fillStyle = "#6e5236"; g.beginPath(); g.ellipse(cx, cy + s * 0.35, s * 0.6, s * 0.45, 0, 0, Math.PI * 2); g.fill(); }
  if (kind === "dog") { g.fillStyle = "#7a5a3a"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(cx + k * s * 0.85, cy - s * 0.2, s * 0.28, s * 0.55, k * 0.3, 0, Math.PI * 2); g.fill(); } }
  g.fillStyle = "#111";
  for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * s * 0.38, cy - s * 0.15, s * 0.11, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.arc(cx, cy + s * 0.22, s * 0.13, 0, Math.PI * 2); g.fill();
};
const ghost = (lines: string[]): Ad => (g) => {
  g.fillStyle = "#8f4c36"; g.fillRect(0, 0, AD_W, AD_H);
  g.strokeStyle = "rgba(40,20,10,0.35)"; g.lineWidth = 1;
  for (let yy = 6; yy < AD_H; yy += 8) { g.beginPath(); g.moveTo(0, yy); g.lineTo(AD_W, yy); g.stroke(); }   // mortar
  g.fillStyle = "rgba(238,226,196,0.55)";
  lines.forEach((t, i) => fitAtlasText(g, t, AD_W / 2, AD_H / (lines.length + 1) * (i + 1), 232, i === 0 ? 30 : 20));
};
// A Victorian wall advertisement, freshly painted: a dark ground inside a cream line, the name in
// cream serif capitals over a smaller line of what it sells.
const vicWall = (bg: string, lines: [string, string]): Ad => (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, AD_W, AD_H);
  g.strokeStyle = "#e8dcbc"; g.lineWidth = 3; g.strokeRect(7, 7, AD_W - 14, AD_H - 14);
  g.fillStyle = "#efe4c6";
  fitAtlasText(g, lines[0], AD_W / 2, 38, 220, 34, "bold", "serif");
  fitAtlasText(g, lines[1], AD_W / 2, 70, 220, 17, "bold", "serif");
};

export const ADS: Ad[] = [
  // Ryder.
  ad(panel("#ffffff"), ryderLogo(28, 22.5, 33.5), headline("Trucks. Drivers. Done.", 82, "#222", 18)),
  ad(panel(RED), ryderLogo(73, 13.5, 22, true), headline("FLEET LEASING", 60, "#fff", 26), headline("from one truck to a thousand", 84, "#ffe4e4", 14)),
  ad(panel("#1d2a3a"), headline("DRIVE WITH US", 30, "#fff", 28), headline("Ryder is hiring drivers", 58, "#cfe0ff", 16), ryderLogo(90, 71.5, 14, true)),
  // Baton.
  ad(panel("#e8f4ff"), tooth(42, 52, 22), tooth(80, 58, 15), headline("ADDITIONAL TEETH", 32, "#0f3d6e", 24, 150), headline("Now in stock. Ask in the bathroom.", 64, "#333", 12, 150)),
  ad(panel("#1b4d2a"), frog(48, 54, 26), headline("FROG WEEK", 34, "#b6f5a0", 30, 150), headline("is next week", 66, "#fff", 18, 150)),
  ad(panel("#111111"), headline("BATON'S NEXT", 26, "#fff", 22), headline("TOP MODEL", 56, "#f5c542", 36), headline("now 97% accurate. Fierce.", 84, "#bbb", 13)),
  ad(panel("#d9f2e6"), (g) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { g.fillStyle = (r + c) % 2 ? "#2f8f4a" : "#3aa75a"; g.fillRect(14 + c * 14, 30 + r * 15, 11, 14); g.fillStyle = "#cfd8d4"; g.fillRect(14 + c * 14, 30 + r * 15, 11, 2); } },
     headline("THE WALLS OF JERRYCO", 18, "#1f3d2a", 18), headline("Built one can", 52, "#1f3d2a", 16, 130), headline("at a time.", 72, "#1f3d2a", 16, 130)),
  ad(panel("#f7e7c6"), headline("SMELL-O-DESK", 26, "#6b2d0f", 28), headline("garlic · leather · espresso · bread", 54, "#6b2d0f", 13), headline("Remote triggered. Welcome back from Italy.", 78, "#6b2d0f", 11)),
  ad(panel("#2b1a12"), cup(40, 54, 22, "#f2e6d0"), headline("18 GRAMS IN.", 34, "#f2e6d0", 20, 160), headline("36 GRAMS OUT.", 60, "#f5b041", 20, 160), headline("Respect the extraction.", 82, "#c8b8a0", 11, 160)),
  ad(panel("#3a6b4a"), critter(56, 54, 26, "panda"), critter(200, 54, 26, "capy"), headline("CHESS", 34, "#fff", 22, 90), headline("CLUB", 58, "#fff", 22, 90), headline("Tues · Conf room B", 80, "#e0f0e0", 10, 90)),
  ad(panel("#f2b8c6"), belle(50, 42, 26), (g) => { g.fillStyle = "#5a1a2a"; fitAtlasText(g, "BELLE", 170, 34, 140, 34); fitAtlasText(g, "Office Dog of the Year", 170, 66, 140, 15); }),
  // The values.
  ad(panel("#0f2742"), headline("RESPECT", 32, "#fff", 34), headline("THE PROBLEM", 66, "#7fc4ff", 30)),
  ad(panel("#7a1020"), headline("EXTREME", 32, "#fff", 34), headline("OWNERSHIP", 66, "#ffd1d8", 32)),
  ad(panel("#f5c542"), headline("TEAMWORK MAKES", 34, "#222", 26), headline("THE DREAM WORK", 66, "#222", 26)),
  ad(panel("#ffffff"), headline("LIVE ABOVE", 30, "#111", 30), (g) => { g.fillStyle = "#111"; g.fillRect(20, 52, 216, 5); }, headline("THE LINE", 76, "#888", 22)),
  // Products and the board.
  ad(panel("#0e5aa8"), headline("RyderShare", 38, "#fff", 34), headline("Know where it is. Right now.", 72, "#d6ecff", 15)),
  ad(panel("#202833"), headline("RADIUS", 34, "#5fd3ff", 36), headline("Tools for the people who run the fleet", 70, "#fff", 12)),
  // Baton.
  ad(panel("#000000"), batonMark(50.0, 16.3, 43.1), headline("Enabling Supply Chain on Autopilot", 78, "#ffffff", 14)),
  ad(panel("#181b27"), headline("Almost everything comes", 30, "#ffffff", 20), headline("from a truck*", 56, "#ffffff", 24),
     batonMark(169.0, 75.2, 17.7), (g) => { g.fillStyle = "#9aa3b8"; fitAtlasText(g, "*seriously", 52, 84, 80, 11, "normal"); }),
  ad(panel("#000000"), (g) => { g.fillStyle = "#ff8a00"; for (let c = 0; c < 48; c++) for (let r = 0; r < 4; r++) if ((c * 7 + r * 3) % 5 < 2) g.fillRect(8 + c * 5, 64 + r * 5, 3, 3); },
     headline("TICKR", 30, "#ff8a00", 34), headline("49,152 pixels of joy", 54, "#ffd08a", 13)),
  // Ghost signs, painted on brick long ago.
  ghost(["RYDER", "TRUCK RENTAL · EST. 1933"]),
  ghost(["ADDITIONAL TEETH", "5¢ · INQUIRE WITHIN"]),
  // Not a billboard: the BATON wordmark alone, for Baton Tower's crown.
  ad(panel("#000000"), batonMark(25.0, 17.4, 56.9)),
];
// The Victorian city's wall advertisements follow the rest (signs.ts AD_VIC_WALL).
ADS.push(vicWall("#1e2a22", ["RYDER & CO.", "CARRIERS · REMOVALS BY ROAD & RAIL"]), vicWall("#2a1612", ["STEAM BREWERY", "FINE ALES · PORTER · STOUT"]));

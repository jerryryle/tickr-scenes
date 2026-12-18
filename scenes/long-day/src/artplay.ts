// The player for the scene's 2D art (docs/long-day-cities.md, "The 2D art"): playArt makes a
// painting's recorded calls (tools/artrec.ts) on a real canvas, from its current transform and
// state, and artItem reads a painting's ops, or other art data, from the world asset.
import { unpackWorld } from "./worlddata.ts";

const artItems: Record<string, unknown> = {};
// An art item from the world asset (tools/pack.ts), unpacked once, on first use.
export function artItem<T>(id: string): T {
  if (!(id in artItems)) {
    const json = unpackWorld("art", id);
    if (json === null) throw new Error(`the world asset holds no art "${id}"`);
    artItems[id] = JSON.parse(json);
  }
  return artItems[id] as T;
}

// `live` gives the parts, beyond fitText, that the painting draws live, by name (tools/artrec.ts):
// each is called with the canvas and the part's arguments.
export function playArt(g: CanvasRenderingContext2D, ops: unknown[][], live: Record<string, (g: CanvasRenderingContext2D, ...a: any[]) => void> = {}) {
  const G = g as any, grads: CanvasGradient[] = [];
  for (const o of ops) {
    const name = o[0] as string;
    if (name.endsWith("=")) G[name.slice(0, -1)] = o[1];
    else if (name.endsWith("@")) G[name.slice(0, -1)] = grads[o[1] as number];
    else if (name === "grad") grads[o[1] as number] = g.createLinearGradient(o[2] as number, o[3] as number, o[4] as number, o[5] as number);
    else if (name === "rgrad") grads[o[1] as number] = g.createRadialGradient(o[2] as number, o[3] as number, o[4] as number, o[5] as number, o[6] as number, o[7] as number);
    else if (name === "stop") grads[o[1] as number].addColorStop(o[2] as number, o[3] as string);
    else if (name === "fitText") (artFitText as any)(g, ...o.slice(1));
    else if (live[name]) live[name](g, ...o.slice(1));
    else G[name](...o.slice(1));
  }
}

// artFitText letters `text` centred on (cx, cy) in `style size px font`, shrunk a pixel at a time to
// fit `w`. When given, a drop shadow and an outline (round-joined, `ol` of the size thick) go under
// it. It measures on the canvas it letters, so the fit follows that canvas's fonts.
function artFitText(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, w: number, size: number, fill: string,
  outline: string | null, font: string, style: string, ol: number, shadow: string | null) {
  g.textAlign = "center"; g.textBaseline = "middle";
  const f = (s: number) => `${style} ${s}px ${font}`;
  g.font = f(size);
  while (size > 8 && g.measureText(text).width > w) { size--; g.font = f(size); }
  if (shadow) { g.fillStyle = shadow; g.fillText(text, cx + size * 0.08, cy + size * 0.1); }
  if (outline) { g.strokeStyle = outline; g.lineWidth = size * ol; g.lineJoin = "round"; g.strokeText(text, cx, cy); }
  g.fillStyle = fill; g.fillText(text, cx, cy);
}

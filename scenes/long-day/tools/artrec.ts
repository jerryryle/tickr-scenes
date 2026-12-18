// The recorder for the scene's 2D art (docs/long-day-cities.md, "The 2D art"). artRecorder gives a
// stand-in for a CanvasRenderingContext2D that records the calls a painting makes on it as a list
// of ops (recordArt runs one painting on one), which tools/pack.ts packs into the world asset and
// src/artplay.ts plays back on a real canvas. Each op is an array:
//   [method, ...args]          a call, such as ["fillRect", 0, 0, 256, 96]
//   [property + "=", value]    a property set, such as ["fillStyle=", "#fff"]
//   [property + "@", id]       a property set to a gradient, such as ["fillStyle@", 0]
//   ["grad", id, x0, y0, x1, y1] and ["stop", id, offset, colour]   a linear gradient and its stops
//   ["rgrad", id, x0, y0, r0, x1, y1, r1]   a radial gradient, its stops as a linear one's
//   [live, ...args]            a part drawn live as it plays back: fitText, lettering shrunk to fit
//                              (artplay.ts artFitText), or a part the caller of playArt gives
// A property set to the value it already holds is left out. The stand-in tracks save and restore
// for that, and starts with every property unknown, since the painting may land on a canvas that
// other drawing has left in any state. A live part leaves every property unknown again.
//
// (Plain Node: pack.ts imports this as it is.)
export type ArtOps = unknown[][];

export function recordArt(paint: (g: CanvasRenderingContext2D) => void, live: string[] = []): ArtOps {
  const r = artRecorder(live);
  paint(r.g);
  return r.ops;
}

export function artRecorder(live: string[] = []): { g: CanvasRenderingContext2D; ops: ArtOps } {
  const ops: ArtOps = [];
  let state: Record<string, unknown> = {}, grads = 0;
  const stack: Record<string, unknown>[] = [];
  const special: Record<string, (...a: any[]) => unknown> = {
    save: () => { stack.push({ ...state }); ops.push(["save"]); },
    restore: () => { state = stack.pop() ?? {}; ops.push(["restore"]); },
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
      const id = grads++;
      ops.push(["grad", id, x0, y0, x1, y1]);
      return { artGradient: id, addColorStop: (o: number, c: string) => { ops.push(["stop", id, o, c]); } };
    },
    createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
      const id = grads++;
      ops.push(["rgrad", id, x0, y0, r0, x1, y1, r1]);
      return { artGradient: id, addColorStop: (o: number, c: string) => { ops.push(["stop", id, o, c]); } };
    },
    measureText: () => { throw new Error("a recorded painting measures no text: letter it with a live part"); },
    // (A call whose result the painting would use, which a recording cannot give.)
    ...Object.fromEntries(["createConicGradient", "createPattern", "getImageData", "getLineDash", "getTransform",
      "isPointInPath", "isPointInStroke"].map((m) => [m, () => { throw new Error(`a recorded painting cannot call ${m}`); }])),
  };
  const g = new Proxy({}, {
    get: (_t, name: string) => special[name] ?? ((...a: unknown[]) => {
      if (name === "fitText" || live.includes(name)) state = {};
      ops.push([name, ...a]);
    }),
    set: (_t, name: string, v: any) => {
      const grad = typeof v === "object" && v && "artGradient" in v, key = grad ? `grad ${v.artGradient}` : v;
      if (state[name] !== key || !(name in state)) { state[name] = key; ops.push(grad ? [`${name}@`, v.artGradient] : [`${name}=`, v]); }
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { g, ops };
}

// This tool reads the TICK lines of one or more render logs of whole visits to a flown town (a render made with
// `camlog`: tools/run/logs.ts) and looks for frames whose camera is somewhere that it should not be:
//   make camcheck ARGS="<log.txt> [<log.txt> ...]"
// While the truck is in the town, a frame is at fault where:
// 1. the camera's place, its turn or its lens is not a finite number;
// 2. the camera is more than FAR_M from the truck, and not in a shot that stands still by plan (CC_STANDS);
// 3. the town is built less than BUILT_M round the camera;
// 4. the haze stands at less than HAZE_K of how far the town is built.
// It also lists each shot of less than SHORT_S s between two cuts, which is a flicker and no fault of place.
// It counts each fault's frames, by whoever has the camera (the director, an ambush or a story), and prints where
// each run of them begins. It fails if there are any of 1 to 4.
const ccProc = (globalThis as any).process, ccFs = ccProc.getBuiltinModule("node:fs");
const CC_HZ = 30, FAR_M = 60, BUILT_M = 100, HAZE_K = 0.75, SHORT_S = 0.5, CUT_M = 5;
const CC_STANDS = ["under", "deck", "climb"];   // (the director's shots, by the last word of their names)

interface CcTick { k: number; cam: number[]; ship: number[]; shot: string; built: number; fog: number; by: string }
function ccRead(file: string): CcTick[] {
  const out: CcTick[] = [];
  for (const line of ccFs.readFileSync(file, "utf8").split("\n")) {
    const at = line.indexOf("TICK "); if (at < 0) continue;
    // (Out on the road the town is streamed further, r5: only the town's own frames are looked at.)
    const f = line.slice(at).split(" "), of = (w: string) => f[f.indexOf(w) + 1];
    if (!f.includes("r3") || !f.includes("built")) continue;
    out.push({ k: +f[1], cam: f.slice(2, 9).concat(f[15]).map(Number), ship: [+f[9], +f[16], +f[10]], shot: f[11], built: +of("built"), fog: +of("fog"), by: (f.find((w) => w.startsWith("by-")) ?? "by-director").slice(3) });
  }
  return out;
}

const ccTotal = new Map<string, number>();
let ccFrames = 0, ccFar = 0, ccLow = Infinity;
for (const file of ccProc.argv.slice(2).filter((a: string) => a.endsWith(".txt"))) {
  const T = ccRead(file), last = new Map<string, number>(); ccFrames += T.length;
  const fault = (t: CcTick, what: string) => {
    const key = `${what} (${t.by})`; ccTotal.set(key, (ccTotal.get(key) ?? 0) + 1);
    if (last.get(key) !== t.k - 1) console.log(`${file.split("/").pop()} ${(t.k / CC_HZ).toFixed(2)} s, ${t.shot}: ${key}, ${Math.hypot(...t.cam.slice(0, 3).map((v, i) => v - t.ship[i])).toFixed(0)} m from the truck, built ${t.built.toFixed(0)} m, haze ${t.fog.toFixed(0)} m`);
    last.set(key, t.k);
  };
  let from = 0;
  T.forEach((t, i) => {
    const p = T[i - 1], next = !!p && p.k === t.k - 1, d = Math.hypot(...t.cam.slice(0, 3).map((v, n) => v - t.ship[n]));
    if (!t.cam.every(Number.isFinite)) fault(t, "not a number");
    if (d > FAR_M && !(CC_STANDS.includes(t.shot.split("/")[1]) && t.by === "director")) fault(t, "far off");
    if (d > ccFar) ccFar = d; if (t.built < ccLow) ccLow = t.built;
    if (t.built < BUILT_M) fault(t, "not built round it");
    if (t.fog < HAZE_K * t.built) fault(t, "haze close");
    const cut = next && Math.hypot(...t.cam.slice(0, 3).map((v, n) => v - p.cam[n])) > CUT_M;
    if (!next) from = -1; else if (cut) { if (from >= 0 && i - from < SHORT_S * CC_HZ) for (let n = from; n < i; n++) fault(T[n], "short shot"); from = i; }
  });
}
console.log(`${ccFrames} frames in town, the camera at most ${ccFar.toFixed(0)} m from the truck and the town built at least ${ccLow.toFixed(0)} m round it`);
for (const [k, n] of [...ccTotal].sort()) console.log(`  ${k}: ${n} frames`);
if (!ccFrames) { console.log("  no frames of a town to look at"); ccProc.exitCode = 1; }
else if ([...ccTotal.keys()].every((k) => k.startsWith("short shot"))) console.log("  no faults of place"); else ccProc.exitCode = 1;

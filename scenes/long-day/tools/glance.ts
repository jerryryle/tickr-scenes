// What a glance at a city shows (make glance): N moments of the city, taken at random from six of its
// visits by day, dusk and night, each with the director's own camera. It tiles them into a labelled
// contact sheet, and reports for each what the frame drew and which of the city's own things it
// shows: a recipe, a mover, a landmark or the trim on a stock piece, counted only when it covers
// enough pixels to read. Then come the share of glances that show at least one, by day, dusk and
// night, the kinds that carry them, and the peak triangles and draw calls against the city's
// baseline, saved before it was dressed. Twice as many moments again are counted and not shown, and
// GL_EDGE a visit at the town's edge, where its heaviest frames are: those count for the peaks alone,
// and the sheet ends with the heaviest of all the moments.
// The counts and the choice of moments are tools/run/glance.ts's.
// Args: <city id> <N> <out dir> <the built test scene> <baseline dir> [save]
import { FRAME_CALLS, FRAME_SHORT_SECS, FRAME_SHORT_TRIS, FRAME_TRIS } from "./framelimits.ts";

const glProc = (globalThis as any).process, glFs = glProc.getBuiltinModule("node:fs"), glSh = glProc.getBuiltinModule("node:child_process"), glPath = glProc.getBuiltinModule("node:path");
const [glCity, glN, glOut, glScene, glBase, glSave] = glProc.argv.slice(2) as string[];
const GL_FONT = "/System/Library/Fonts/Supplemental/Arial.ttf";
const GL_HOURS: [string, number][] = [["day", 12], ["dusk", 19.6], ["night", 22]], GL_RUNS = 6, GL_JOBS = 3, GL_PER = 3;   // (GL_PER moments are counted for each one shown)
const GL_HOLD = 0.3, GL_EDGE = 20;   // (tools/run/glance.ts GLANCE_HOLD and GLANCE_EDGE)
// The most triangles and draw calls a frame may hold in town are tools/framelimits.ts's. These are the edge's: with the truck outside the
// town's limits or in its arrival or departure shot, where a whole side of the town is in view. GL_EDGE_SECS is the
// longest the triangles may stay over the town's limit at the edge.
const GL_EDGE_TRIS = 350_000, GL_EDGE_CALLS = 260, GL_EDGE_SECS = 20, GL_GAP = 15;   // (GL_GAP: the most seconds between two moments of one stretch)
// The pixels of a 384 x 128 frame from which a thing reads: a piece in the streets, and a landmark or
// a beam, which stands alone against the sky.
const GL_PX = 200, GL_PX_FAR = 60;
interface Glance { i: number; nth: number; t: number; edge: boolean; mode: string; shot: string; calls: number; tris: number; px: Record<string, number>; run: number; seed: number; part: string; png?: string }

// One visit's moments: its scene is the built one with its own run spec.
function glRun(k: number, each: number): Promise<Glance[]> {
  const [part, hour] = GL_HOURS[k % GL_HOURS.length], seed = 11 + k * 7, dir = `${glOut}/run${k}`, n = each * GL_PER, held = n + GL_EDGE;
  const spec = `seed=${seed} visit=city=${glCity} hour=${hour} clock="2026-06-21T12:00:00-07:00 America/Los_Angeles" glance=${n}`;
  glFs.mkdirSync(dir, { recursive: true });
  glFs.copyFileSync(`${glScene}/scene.json`, `${dir}/scene.json`);
  glFs.cpSync(`${glScene}/assets`, `${dir}/assets`, { recursive: true });
  glFs.writeFileSync(`${dir}/scene.ts`, glFs.readFileSync(`${glScene}/scene.ts`, "utf8").replace("GLANCE_SPEC", () => JSON.stringify(spec).slice(1, -1)));
  return new Promise((done, fail) => {
    const p = glSh.spawn(glProc.env.TICKR_BIN, ["render", dir, "--steps", `timeout none; render ${held * GL_HOLD} png ${GL_HOLD} to frames/`, "--out", "glance", "--clock", "2026-06-21T19:00:00Z", "--tz", "America/Los_Angeles"]);
    let log = ""; p.stdout.on("data", (d: unknown) => log += d); p.stderr.on("data", (d: unknown) => log += d);
    p.on("close", (code: number) => {
      glFs.writeFileSync(`${dir}/log.txt`, log);
      if (code) { fail(new Error(`${dir}: the render failed\n${log.split("\n").slice(-8).join("\n")}`)); return; }
      const got: Glance[] = [...log.matchAll(/GLANCE (\{.*\})/g)].map((m) => ({ ...JSON.parse(m[1]), run: k, seed, part }));
      const pngs: string[] = glFs.readdirSync(`${dir}/dist/glance/frames`).filter((f: string) => f.endsWith(".png"));
      for (const g of got) { const f = pngs.find((q) => Math.floor(parseFloat(q.slice(2)) / GL_HOLD + 1e-6) === g.i); if (f) g.png = `${dir}/dist/glance/frames/${f}`; }
      glFs.rmSync(`${dir}/assets`, { recursive: true });
      done(got);
    });
  });
}
const glK = (n: number) => `${Math.round(n / 1000)}k`, glMax = (l: number[]) => Math.max(0, ...l);
const glReads = (g: Glance) => Object.entries(g.px).filter(([k, n]) => n >= (/^(mark|beam) /.test(k) ? GL_PX_FAR : GL_PX)).sort((p, q) => q[1] - p[1]);
const glSeen = (g: Glance) => glReads(g).map(([k, n]) => `${k} ${n} px`).join(", ");

// The longest stretch of a visit's moments over the town's limit that begins at the edge, in seconds. An
// arrival runs on into the town, so the stretch's moments there count as the edge's. The moments are some
// seconds apart, so it is as rough as that.
function glStretch(l: Glance[]): number {
  let best = 0, from = 0, last = -Infinity;
  for (const g of l) {
    const on = g.t - last <= GL_GAP;
    if (g.tris <= FRAME_TRIS || !(g.edge || on)) { last = -Infinity; continue; }
    if (!on) from = g.t;
    g.edge = true; last = g.t; best = Math.max(best, last - from);
  }
  return best;
}

async function glMain() {
  const n = Number(glN), each = Math.ceil(n / GL_RUNS), all: Glance[][] = [];
  glFs.rmSync(glOut, { recursive: true, force: true });
  let next = 0;
  await Promise.all(Array.from({ length: GL_JOBS }, async () => { while (next < GL_RUNS) { const k = next++; all[k] = await glRun(k, each); } }));
  const secs = Math.round(glMax(all.map(glStretch)));   // (first, since it settles which moments are the edge's)
  const every = all.flat(), G = every.filter((g) => g.nth >= 0), top = every.reduce((a, g) => g.tris > a.tris ? g : a, every[0]), shown = [...G.filter((g) => g.png && g.nth % GL_PER === 1).slice(0, n), top];
  if (G.length !== each * GL_PER * GL_RUNS || every.length !== G.length + GL_EDGE * GL_RUNS || shown.length !== n + 1) throw new Error(`${every.length} moments counted, ${G.length} of them in town, and ${shown.length} shown, of ${(each * GL_PER + GL_EDGE) * GL_RUNS}, ${each * GL_PER * GL_RUNS} and ${n + 1}`);
  const cells: string[] = [];
  shown.forEach((g, i) => {
    const out = `${glOut}/cell${String(i).padStart(2, "0")}.png`;
    glSh.execFileSync("magick", [g.png!, "-background", "#111", "-fill", "#eee", "-font", GL_FONT, "-pointsize", "11", "-gravity", "South", "-splice", "0x30", "-gravity", "SouthWest",
      "-annotate", "+3+16", `${i + 1}  ${g.part} seed ${g.seed} at ${Math.round(g.t)} s  ${g.shot}  ${glK(g.tris)} tris, ${g.calls} calls`, "-annotate", "+3+3", (glSeen(g) || "nothing of its own").slice(0, 70), out]);
    cells.push(out);
  });
  glSh.execFileSync("magick", ["montage", "-font", GL_FONT, ...cells, "-tile", "4x", "-geometry", "+4+4", "-background", "#333", `${glOut}/sheet.png`]);
  for (const c of cells) glFs.rmSync(c);
  shown.forEach((g, i) => console.log(`${String(i + 1).padStart(3)}  ${g.part.padEnd(5)} seed ${g.seed} at ${String(Math.round(g.t)).padStart(4)} s  ${g.mode.padEnd(8)} ${g.shot.padEnd(18)} ${String(g.tris).padStart(7)} tris ${String(g.calls).padStart(4)} calls  ${glSeen(g) || "-"}`));
  const share = (l: Glance[]) => Math.round(100 * l.filter((g) => glReads(g).length).length / Math.max(1, l.length));
  const S = { city: glCity, n: G.length, tris: top.tris, calls: glMax(every.map((g) => g.calls)), meanTris: Math.round(G.reduce((a, g) => a + g.tris, 0) / G.length), share: share(G), moments: every.map((g) => [g.run, g.t, g.tris, g.calls]) };
  glFs.writeFileSync(`${glOut}/stats.json`, JSON.stringify(S));
  console.log(`${glCity}: ${S.share}% of ${G.length} glances hold something of its own (${GL_HOURS.map(([p]) => `${p} ${share(G.filter((g) => g.part === p))}%`).join(", ")})`);
  console.log(`${glCity}: at most ${S.tris} triangles (mean ${S.meanTris}) and ${S.calls} draw calls in a frame; the peak is ${top.edge ? "at the town's edge" : "in town"}, ${top.part} seed ${top.seed} at ${top.t} s, ${top.shot}`);
  const carry = new Map<string, [seen: number, alone: number]>();
  for (const g of G) { const l = glReads(g); for (const [k] of l) { const c = carry.get(k) ?? [0, 0]; c[0]++; if (l.length === 1) c[1]++; carry.set(k, c); } }
  if (carry.size) console.log(`carried by: ${[...carry].sort((p, q) => q[1][0] - p[1][0]).map(([k, [n, a]]) => `${k} ${Math.round(100 * n / G.length)}% (alone ${Math.round(100 * a / G.length)}%)`).join(", ")}`);
  const base = `${glBase}/${glCity}.json`;
  if (glSave === "save") { glFs.mkdirSync(glBase, { recursive: true }); glFs.writeFileSync(base, JSON.stringify(S)); console.log(`saved as its baseline: ${base}`); }
  else if (glFs.existsSync(base)) {
    const B = JSON.parse(glFs.readFileSync(base, "utf8")), d = (a: number, b: number) => `${a >= b ? "+" : ""}${a - b}`;
    // (The same moments of the same visits while the routes are the same, so each is set against its own.)
    const was = new Map<string, number>(B.moments.map((m: number[]) => [`${m[0]}/${m[1]}`, m[3]])), pairs = S.moments.filter((m) => was.has(`${m[0]}/${m[1]}`));
    const rise = pairs.length ? Math.max(...pairs.map((m) => m[3] - was.get(`${m[0]}/${m[1]}`)!)) : S.calls - B.calls;
    console.log(`against its baseline: ${d(S.tris, B.tris)} triangles at the peak, ${d(S.meanTris, B.meanTris)} on average, ${d(S.calls, B.calls)} calls at the peak; ${pairs.length ? `at most ${d(rise, 0)} calls in any one of the ${pairs.length} moments both hold` : "the visits differ, so no moments are paired"}`);
  } else console.log(`no baseline in ${base}`);
  for (const [where, l, tris, calls] of [["in town", every.filter((g) => !g.edge), FRAME_SHORT_TRIS, FRAME_CALLS], ["at the town's edge", every.filter((g) => g.edge), GL_EDGE_TRIS, GL_EDGE_CALLS]] as [string, Glance[], number, number][]) {
    const t = glMax(l.map((g) => g.tris)), c = glMax(l.map((g) => g.calls));
    console.log(`${where}: at most ${t} triangles and ${c} draw calls`);
    if (t > tris) console.log(`OVER BUDGET ${where}: ${t} triangles, over ${tris}`);
    if (c > calls) console.log(`OVER BUDGET ${where}: ${c} draw calls, over ${calls}`);
  }
  const short = every.filter((g) => !g.edge && g.tris > FRAME_TRIS && g.tris <= FRAME_SHORT_TRIS);
  if (short.length) console.log(`in town ${short.length} moments are over ${FRAME_TRIS} triangles, which may last ${FRAME_SHORT_SECS} s at most. The moments are too far apart to time it: ${short.map((g) => `${g.part} seed ${g.seed} at ${g.t} s`).join(", ")}`);
  if (secs) console.log(`over ${FRAME_TRIS} triangles at the town's edge for about ${secs} s in a row`);
  if (secs > GL_EDGE_SECS) console.log(`OVER BUDGET: about ${secs} s in a row over ${FRAME_TRIS} triangles, over ${GL_EDGE_SECS}`);
  console.log(`sheet -> scenes/long-day/${glOut}/sheet.png`);
}
glMain().catch((e) => { console.error(`glance: ${e.message}`); glProc.exit(1); });

// A test render's log lines (tools/run.ts), written through the scene's test hooks (longday.ts
// TestHooks). TICK: the camera, the truck and the shot at every presentation tick, which a scrub
// check compares played and replayed (scripts/scrubcheck.awk reads its fields, so their order is
// fixed). SNAP: a snapshot field left unsaved because it is not plain data (snap.ts). ROAD: the
// road shown, with its pieces and stops, as it switches. MEMLOG: GPU and heap counters every
// `memLog` scene seconds, and WORST: the heaviest frame of those seconds and what it was made of.
import type { SceneParts } from "../../src/parts.ts";
import type { RoadPick } from "../../src/longday.ts";
import { popupBlocks } from "../../src/citypopup.ts";
import { plateAtlas, signAtlas } from "../../src/signs.ts";

// memGc returns the isolate's collector, which the scene's own context lacks. It reaches Node's
// collector as the harness's report does (v8 --expose-gc, then gc read from a new context), and it
// returns null where the host has no process.getBuiltinModule.
let gcFn: (() => void) | null | undefined;
function memGc(): (() => void) | null {
  if (gcFn !== undefined) return gcFn;
  try {
    const get = (globalThis as any).process?.getBuiltinModule;
    get("node:v8").setFlagsFromString("--expose-gc");
    gcFn = get("node:vm").runInNewContext("gc");
  } catch { gcFn = null; }
  return gcFn ?? null;
}

export class RunLogs {
  readonly snapSkipped = new Set<string>();
  private tickLogged = -1; private skipLogged = new Set<string>(); private memSlot = -1;
  constructor(private readonly log: (line: string) => void, private readonly memLog = 0) {}
  tick(S: SceneParts) {
    if (S.tick === this.tickLogged) return;
    this.tickLogged = S.tick;
    for (const f of this.snapSkipped) if (!this.skipLogged.has(f)) { this.skipLogged.add(f); this.log(`SNAP skipped ${f} (not plain data: not saved)`); }
    const { engine, truck, journey, director, streamer, other } = S, c = engine.camera, p = truck.root.position;
    this.log(`TICK ${S.tick} ${c.position.x.toFixed(5)} ${c.position.y.toFixed(5)} ${c.position.z.toFixed(5)} ${c.quaternion.x.toFixed(6)} ${c.quaternion.y.toFixed(6)} ${c.quaternion.z.toFixed(6)} ${c.quaternion.w.toFixed(6)} ${p.x.toFixed(4)} ${p.z.toFixed(4)} ${director.beat}/${director.variant} ${journey.st.mode} ${journey.st.v.toFixed(2)} ${truck.heading.toFixed(4)} ${c.fov.toFixed(2)} ${p.y.toFixed(3)} fog ${S.fogClear.toFixed(3)} r${streamer.radius} built ${streamer.clearDistance(c.position.x, c.position.z).toFixed(1)}${(director as any).pos.distanceTo(c.position) > 0.01 ? journey.st.ambush ? " by-ambush" : " by-story" : ""} acc ${journey.accel.toFixed(3)}${journey.plan.style.theme?.id === "popup" ? ` pp ${popupBlocks(journey.plan).digest()}` : ""} ${truck.model}/${other?.model ?? "-"}`);
  }
  road(pr: RoadPick) {
    this.log(`ROAD ${pr.road.inp.kind}${pr.road.inp.toFreeway ? " to-freeway" : ""} c${pr.road.inp.city} at u${pr.u.toFixed(1)} s${pr.s.toFixed(0)}: ${pr.road.pieces.map((p) => `${p.kind}${p.open ? "(open)" : ""}@${p.s.toFixed(0)}`).join(" ")} stops ${pr.road.stops.map((x) => `${x.kind}@u${x.arrive.toFixed(1)}`).join(" ")}${pr.road.tractorRun ? ` tractor appear@u${pr.road.tractorRun.appear.toFixed(1)} pass@s${pr.road.tractorRun.pass0.toFixed(0)}-${pr.road.tractorRun.pass1.toFixed(0)}` : ""}`);
  }
  // What the frames since the last MEMLOG drew: the frame with the most triangles, and its parts by their mesh's name, else their material's program.
  private worst = { tris: 0, calls: 0, t: 0, parts: "" }; private drawn = new Map<string, [number, number]>(); private watched = false;
  private watch(S: SceneParts) {
    const r = S.engine.renderer as any, draw = r.renderBufferDirect.bind(r); this.watched = true;
    r.renderBufferDirect = (cam: any, scene: any, g: any, m: any, o: any, group: any) => {
      const all = Math.min(g.drawRange.count, g.index ? g.index.count : g.attributes.position.count), key = o.name || o.parent?.name || ((k: string) => k.startsWith("scifi-walls") ? "walls" : [...k.matchAll(/\|([a-z]+)/g)].map((q) => q[1]).join("+"))(m.customProgramCacheKey?.() ?? "") || `${o.type} ${m.type}`, d = this.drawn.get(key) ?? [0, 0];
      d[0] += (group ? Math.min(group.count, all) : all) / 3 * (o.isInstancedMesh ? o.count : 1); d[1]++; this.drawn.set(key, d);
      draw(cam, scene, g, m, o, group);
    };
  }
  frame(S: SceneParts, t: number) {
    if (!(this.memLog > 0)) return;
    if (!this.watched) this.watch(S);
    const last = S.engine.renderer.info.render;
    if (last.triangles > this.worst.tris) this.worst = { tris: last.triangles, calls: last.calls, t, parts: [...this.drawn].sort((a, b) => b[1][0] - a[1][0]).slice(0, 9).map(([k, [n, c]]) => `${k} ${Math.round(n)}/${c}`).join(", ") };
    this.drawn.clear();
    if ( Math.floor(t / this.memLog) === this.memSlot) return;
    this.memSlot = Math.floor(t / this.memLog);
    const { engine, journey, streamer } = S;
    memGc()?.();   // (measure what is actually retained)
    let objs = 0, sceneAB = 0; const seenG = new Set<any>(), seenA = new Set<any>();
    engine.scene.traverse((o: any) => {
      objs++;
      const g = o.geometry; if (!g || seenG.has(g)) return; seenG.add(g);
      for (const a of [...Object.values(g.attributes), g.index] as any[]) { const arr = a?.array; if (arr && !seenA.has(arr.buffer)) { seenA.add(arr.buffer); sceneAB += arr.buffer.byteLength; } }
    });
    this.log(`WORST ${JSON.stringify(this.worst)}`); this.worst = { tris: 0, calls: 0, t: 0, parts: "" };
    const mi = engine.renderer.info.memory, pm = (globalThis as any).process?.memoryUsage?.();
    const ri = engine.renderer.info.render;
    this.log("MEMLOG " + JSON.stringify({ t: Math.round(t), city: journey.st.city, mode: journey.st.mode, tris: ri.triangles, calls: ri.calls, geo: mi.geometries, tex: mi.textures, prog: engine.renderer.info.programs?.length ?? 0, objs, heap: pm ? Math.round(pm.heapUsed / 1e6) : -1, ext: pm ? Math.round(pm.external / 1e6) : -1, ab: pm ? Math.round(pm.arrayBuffers / 1e6) : -1, sceneAB: Math.round(sceneAB / 1e6), gc: typeof memGc(), rss: pm ? Math.round(pm.rss / 1e6) : -1, chunks: streamer.chunks.size, cached: streamer.cache.size, cacheMB: Math.round(streamer.cacheBytes / 1e6), restored: streamer.restored, prefetched: streamer.prefetched, pfPending: streamer.prefetchPending, plateFree: plateAtlas.freeSlots, built: streamer.built, signsFree: signAtlas.freeSlots }));
  }
}

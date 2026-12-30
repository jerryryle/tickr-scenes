// The clay prototype's scene (README.md beside it). It draws one version of the look on the city of
// world.ts, chosen by env, or with BENCH=1 times every version and logs BENCH lines (bench below).
//
// VERSION   plain, baked (the default) or baked-shadow
// CAMERA    travel (the default), wide, close or crossing
// NIGHT     1 for night
// LAMPS     how much of Long Day's lamplight is compiled in (lamps.ts): 0 none, 1 the lamp map, 2 the
//           headlights too, 3 the dome lights too. Set at all, it stands more lamps on the cross streets
// TWOS      1 holds the camera to twos too, 12 positions a second
// HOLD      1 also draws only on a new pose, and shows the finished frame again until the next
// LOD       how far near models are drawn, in clay units
// SHADERS   a program's name, such as baked: logs its fragment source
// BENCH     1 runs the timing cases, and lamps runs those of the lamplight; ONLY keeps the cases whose name contains it
import * as THREE from "three";
import { readPack, type Model } from "./pack.ts";
import { VIEW, World, type CameraName } from "./world.ts";
import { lampStats } from "./lamps.ts";
import { makeVersion, VERSIONS, type Version, type VersionName } from "./materials.ts";
import { watch } from "./watch.ts";

const FPS = 12;   // poses a second: on twos
export const LOD = 15;

export default function createScene({ sys, env, assets }: any) {
  const W = sys.width, H = sys.height, on = (k: string) => String(env[k] ?? "") === "1" || env[k] === true;
  const gl = sys.gl({ antialias: false }), lampBench = env.BENCH === "lamps", bench = on("BENCH") || lampBench, meter = bench || env.SHADERS ? watch(gl) : null;
  const renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl });
  renderer.setSize(W, H, false); renderer.info.autoReset = false;
  const pack: Map<string, Model> = readPack(new TextDecoder().decode(assets.claypack_json.bytes), assets.claypack_bin.bytes);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, W / H, 0.25, 90);
  const blank = new THREE.MeshBasicMaterial();
  const world = new World(pack, blank, blank, lampBench || String(env.LAMPS ?? "") !== ""); scene.add(world.group);
  world.lodDist = Number(env.LOD || LOD);
  let version: Version | null = null;
  const use = (name: VersionName, night: boolean, lamps = 0) => {
    if (version?.name !== name || version.lamps !== lamps) { version?.dispose(); version = makeVersion(name, renderer, scene, camera, W, H, lamps); world.setMaterials(version.stat, version.inst); }
    version.setNight(night);
  };
  const focus = new THREE.Vector3();
  const look = (cam: CameraName, t: number) => {
    const v = world.view(cam, t); camera.position.copy(v.pos); camera.fov = v.fov; camera.lookAt(v.at);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    focus.copy(v.pos).lerp(v.at, 1.2);
  };
  let posed = -1;
  // Draw time t: a new pose where one is due, then the frame. True when the pose was new.
  const draw = (cam: CameraName, t: number, twos = false) => {
    const frame = Math.floor(t * FPS + 1e-6), fresh = frame !== posed;
    look(cam, twos ? frame / FPS : t);
    if (fresh) { posed = frame; world.sun = version!.sun; world.pose(frame / FPS, camera, cam); version!.pose(frame, focus); }
    if (version!.lamps) world.lamplight();
    renderer.info.reset(); version!.render();
    return fresh;
  };

  if (!bench) {
    const cam = (env.CAMERA || "travel") as CameraName, hold = on("HOLD"), twos = hold || on("TWOS");
    use((env.VERSION || "baked") as VersionName, on("NIGHT"), Number(env.LAMPS || 0));
    let logged = false;
    return { render(ctx: any, f: any) {
      if (!hold || Math.floor(f.t * FPS + 1e-6) !== posed) draw(cam, f.t, twos);
      ctx.drawImage(gl.canvas, 0, 0);
      if (!logged && f.t >= 0) { logged = true; const i = renderer.info; sys.log(`CLAY ${version!.name} ${cam} draws=${i.render.calls} tris=${i.render.triangles} view=${world.tris} programs=${i.programs!.length} [${i.programs!.map((p) => p.name).join(" ")}]`); if (env.SHADERS) logShader(env.SHADERS); }
    } };
  }
  return benchmark();

  // Comments and indents are left out and the text goes in pieces: the harness cuts a line at 8 kB
  // and stops listening to a scene that logs too much.
  function logShader(name: string) {
    const p = meter!.sources().find((q) => q.name === name), text = (p?.frag ?? "").replace(/\/\*[^]*?\*\/|\/\/.*/g, "").replace(/\s*\n\s*/g, "\n");
    for (let i = 0; i < text.length; i += 6000) sys.log("SHADER " + JSON.stringify([name, i, text.slice(i, i + 6000)]));
  }

  // The timing cases. For each version: 20 frames to warm up, 90 real ones, then 40 split with
  // gl.finish() into CPU, GPU and readback. A slow case stops each part early, at MAX_MS. The scene's
  // clock runs at 30 frames a second, however fast the frames come, so every version draws the same.
  function benchmark() {
    type Case = { name: string; version: VersionName; camera: CameraName; night?: boolean; tris?: number; hold?: boolean; lamps?: number };
    let cases: Case[] = [];
    if (lampBench) cases = lampCases(); else for (const version of VERSIONS) {
      for (const camera of ["wide", "close", "crossing"] as CameraName[]) cases.push({ name: `${version}/${camera}`, version, camera });
      cases.push({ name: `${version}/wide-0.5x`, version, camera: "wide", tris: 0.5 }, { name: `${version}/wide-1.5x`, version, camera: "wide", tris: 1.5 });
      cases.push({ name: `${version}/wide-night`, version, camera: "wide", night: true });
    }
    if (!lampBench) cases.push({ name: "baked-shadow/wide-hold", version: "baked-shadow", camera: "wide", hold: true });
    // The lamplight's cases, by night but for one by day that comes first and last: the board's clock drifts, and the pair shows it.
    function lampCases(): Case[] {
      const out: Case[] = [{ name: "baked/wide-day-first", version: "baked", camera: "wide" }];
      const add = (version: VersionName, lamps: number, cameras: CameraName[]) => { for (const camera of cameras) out.push({ name: `${version}-L${lamps}/${camera}`, version, camera, lamps, night: true }); };
      const all: CameraName[] = ["wide", "close", "crossing"];
      for (const lamps of [0, 1, 2, 3]) add("baked", lamps, all);
      out.push({ name: "baked-L3/wide-1.5x", version: "baked", camera: "wide", lamps: 3, night: true, tris: 1.5 });
      for (const lamps of [0, 3]) add("baked-shadow", lamps, all);
      out.push({ name: "baked-shadow-L3/wide-1.5x", version: "baked-shadow", camera: "wide", lamps: 3, night: true, tris: 1.5 });
      for (const lamps of [0, 3]) add("plain", lamps, ["wide"]);
      out.push({ name: "baked/wide-day-last", version: "baked", camera: "wide" });
      return out;
    }
    if (env.ONLY) cases = cases.filter((c) => c.name.includes(env.ONLY));
    const WARM = 20, REAL = 90, SPLIT = 40, MAX_MS = 2600, now = () => performance.now(), started = now();
    const stats = (a: number[]) => {
      if (!a.length) return null;
      const s = [...a].sort((x, y) => x - y), q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
      return { mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p50: +q(0.5).toFixed(2), p90: +q(0.9).toFixed(2), max: +s[s.length - 1].toFixed(2) };
    };
    let ci = 0, frame = 0, clock = 0, phase = "build", began = 0, last = 0, result: any = {};
    let painted: boolean[] = [], work: number[] = [], interval: number[] = [], split: { cpu: number; gpu: number; read: number; fresh: boolean }[] = [];
    let baseTris = 0, most = { draws: 0, tris: 0 };
    const step = (ctx: any, c: Case, parts: boolean) => {
      const t0 = now(), t = clock++ / 30, before = lampStats.paints.length; let fresh = true;
      if (!c.hold || Math.floor(t * FPS + 1e-6) !== posed) draw(c.camera, t, c.hold); else fresh = false;
      if (!c.hold) fresh = clock % 5 === 1 || clock % 5 === 4;   // (which of 30 frames a second brings a new pose)
      const t1 = now(); if (parts) gl.finish(); const t2 = now();
      ctx.drawImage(gl.canvas, 0, 0); const t3 = now();
      const r = renderer.info.render; most.draws = Math.max(most.draws, r.calls); most.tris = Math.max(most.tris, r.triangles);
      if (parts) split.push({ cpu: t1 - t0, gpu: t2 - t1, read: t3 - t2, fresh }); else { work.push(t3 - t0); painted.push(lampStats.paints.length > before); }
    };
    // The reach of the near models that puts `share` times the usual triangles in the wide view.
    const reach = (share: number) => {
      const count = (d: number) => { world.lodDist = d; look("wide", 0); world.pose(0, camera, "wide"); return world.tris; };
      baseTris ||= count(Number(env.LOD || LOD));
      let best = LOD, err = Infinity;
      for (let d = 0; d <= 60; d += 1.5) { const e = Math.abs(count(d) - baseTris * share); if (e < err) { err = e; best = d; } }
      // (with every model far already, the view is cut short until the count fits)
      for (world.reach = VIEW; best === 0 && world.reach > 15 && count(0) > baseTris * share;) world.reach -= 1.5;
      return best;
    };
    return { render(ctx: any) {
      if (ci >= cases.length) { if (ci === cases.length) { sys.log("BENCH DONE"); ci++; } sys.done(); return; }
      const c = cases[ci];
      if (phase === "build") {
        const fresh = version?.name !== c.version || version.lamps !== (c.lamps ?? 0), t0 = now(); meter!.start();
        world.reach = VIEW; world.lodDist = c.tris ? reach(c.tris) : Number(env.LOD || LOD);
        lampStats.paints.length = meter!.uploads.length = 0; painted = []; use(c.version, !!c.night, c.lamps); posed = -1; clock = 0;
        const t1 = now(); draw(c.camera, 0); ctx.drawImage(gl.canvas, 0, 0);
        result = { case: c.name, lod: world.lodDist, reach: world.reach, setupMs: +(t1 - t0).toFixed(1), firstFrameMs: +(now() - t1).toFixed(1) };
        if (fresh) result.programs = meter!.stop();       // each program's link and first draw, once a version
        else meter!.stop();
        phase = "warm"; frame = 0; return;
      }
      const t = now(); if (last) interval.push(t - last); last = t;
      if (phase === "warm") {
        step(ctx, c, false); if (++frame >= WARM) { phase = "real"; frame = 0; work = []; painted = []; most = { draws: 0, tris: 0 }; interval = []; last = 0; began = now(); } return;
      }
      if (phase === "real") {
        step(ctx, c, false);
        if (++frame >= REAL || (frame >= 20 && now() - began > MAX_MS)) {
          const i = renderer.info; Object.assign(result, { frames: frame, work: stats(work), interval: stats(interval), draws: most.draws, tris: most.tris, viewTris: world.tris, nPrograms: i.programs!.length });
          phase = "split"; frame = 0; split = []; began = now();
        }
        return;
      }
      step(ctx, c, true);
      if (++frame >= SPLIT || (frame >= 10 && now() - began > MAX_MS / 2)) {
        const pick = (k: "cpu" | "gpu" | "read", f?: boolean) => stats(split.filter((s) => f === undefined || s.fresh === f).map((s) => s[k]));
        Object.assign(result, { cpu: pick("cpu"), gpu: pick("gpu"), read: pick("read"), poseCpu: pick("cpu", true)?.mean, restCpu: pick("cpu", false)?.mean, poseGpu: pick("gpu", true)?.mean, restGpu: pick("gpu", false)?.mean });
        // The lamp map over the whole case: how often it was painted and sent, and how long each took. The first is
        // the case's own first painting. paintWork and plainWork are the 90 real frames, with a painting and without.
        if (c.lamps) result.lampMap = { frames: clock, paints: lampStats.paints.length, paintMs: stats(lampStats.paints), uploads: meter!.uploads.length, uploadMs: stats(meter!.uploads), paintWork: stats(work.filter((_, i) => painted[i])), plainWork: stats(work.filter((_, i) => !painted[i])) };
        result.fps = +(1000 / Math.max(1000 / 60, result.interval.mean)).toFixed(1);
        sys.log("BENCH " + JSON.stringify(result));
        const done = ++ci, el = (now() - started) / 1000;
        sys.log(`PROGRESS [${done}/${cases.length}] ${c.name}  elapsed ${el.toFixed(0)} s, about ${((el / done) * (cases.length - done)).toFixed(0)} s left`);
        phase = "build"; last = 0;
      }
    } };
  }
}

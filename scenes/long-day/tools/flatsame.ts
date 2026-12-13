// Format-1 cities stay byte-identical while hill towns are added (docs/long-day-cities.md, "Hill
// towns"); run by `make flatsame`. It lives in tools/ because its baseline is a
// local file in the git-ignored build folder, which `make test` could not rely on. It hashes every chunk of one catalogue city of each style
// (the hill towns, Millbrook and Ravensgate, excepted, so the Victorian style has none): each mesh's buffers and transform, its lamp sites,
// its rental lots' stalls, every block's pavement obstacles and parked cars, and each kerb door's
// format-1 fields in a fixed order. It also hashes a 20-minute journey for seeds 0, 2 and 7: the
// truck's pose, truckLift and pathY each second, one hash per city visited.
// Args: [--write <file>] writes the hashes there; else it compares them with <file> (by default
// build/hill/baseline/flatsame.json) and fails on any difference. A journey's visit to a city whose
// file is not format 1 is skipped, since a hill town plays differently by design.
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder, kerbDoors, pavementObstacles, parkedObstacles } from "../src/city.ts";
import type { StallPose } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { STYLES } from "../src/styles.ts";
import { RING } from "../src/grid.ts";
import { LAMP_SITES } from "../src/atmosphere.ts";
import { cityById } from "../src/visits.ts";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const fs = proc.getBuiltinModule("node:fs");
const write = argv[0] === "--write" ? argv[1] : null, basePath = write ?? argv[0] ?? "build/hill/baseline/flatsame.json";
if (!write && !fs.existsSync(basePath)) { console.log(`FAIL: no baseline at ${basePath}; write one from the base commit with --write`); proc.exit(1); }
const CITIES = ["brick-foundry-falls", "coastal-bayview", "desert-palm-vista", "mainstreet-elm-grove", "metro-midtown", "port-north-harbor",
  "fair-futura", "storybook-fizzlebury", "popup-storybrook", "sketch-inkwell"];
const SEEDS = [0, 2, 7], MINUTES = 20;

// (FNV-1a over 32-bit words.)
class Hash {
  h = 0x811c9dc5 | 0;
  private f = new Float64Array(1); private u = new Uint32Array(this.f.buffer);
  word(w: number) { this.h = Math.imul(this.h ^ (w | 0), 0x01000193); }
  num(x: number) { this.f[0] = x; this.word(this.u[0]); this.word(this.u[1]); }
  str(s: string) { for (let i = 0; i < s.length; i++) this.word(s.charCodeAt(i)); this.word(-1); }
  bytes(a: ArrayBufferView) {
    const b = a.byteLength % 4 === 0 ? new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4) : new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    this.word(b.length); for (let i = 0; i < b.length; i++) this.word(b[i]);
  }
  hex() { return (this.h >>> 0).toString(16).padStart(8, "0"); }
}

const out: Record<string, string> = {};
const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
for (const id of CITIES) {
  const F = cityById(id);
  if (!F) throw new Error(`no city ${id}`);
  const plan = new CityPlan(F.key, STYLES[F.style]);
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  let stalls: StallPose[] = [];
  const build = makeCityChunkBuilder(mat, plan, (st) => { stalls = st; return null; });
  const H = new Hash(), S = new Hash();
  let chunks = 0;
  for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
    if (cityDistance(cx, cz) > RING) continue;
    stalls = [];
    const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
    const g = r.value as THREE.Object3D | null;
    H.word(cx); H.word(cz);
    if (!g) { H.word(-2); continue; }
    chunks++;
    g.updateMatrixWorld(true);
    g.traverse((o: any) => {
      H.str(o.type);
      for (const v of o.matrixWorld.elements) H.num(v);
      if (!o.isMesh && !o.isLineSegments && !o.isPoints) return;
      const geo = o.geometry as THREE.BufferGeometry;
      for (const name of Object.keys(geo.attributes).sort()) { H.str(name); H.bytes((geo.attributes[name] as THREE.BufferAttribute).array as ArrayBufferView); }
      if (geo.index) H.bytes(geo.index.array as ArrayBufferView);
      if (o.isInstancedMesh) { H.word(o.count); H.bytes(o.instanceMatrix.array); if (o.instanceColor) H.bytes(o.instanceColor.array); }
    });
    const lamps = LAMP_SITES.get(g as THREE.Object3D) ?? [];
    S.str("lamps"); S.word(lamps.length); for (const v of lamps) S.num(v);
    S.str("stalls"); for (const p of stalls) { S.str(p.model); S.num(p.x); S.num(p.z); S.num(p.h); }
    g.userData.onDispose?.();
    g.traverse((o: any) => o.geometry?.dispose?.());
  }
  const G = plan.graph, P = new Hash(), D = new Hash();
  for (const b of G.blocks) {
    if (!b.inCity) continue;
    P.word(b.kx); P.word(b.kz);
    for (const o of pavementObstacles(plan, b.kx, b.kz)) { P.num(o.x); P.num(o.z); P.num(o.r); P.num(o.kind ?? -1); }
    P.str("parked");
    for (const o of parkedObstacles(plan, b.kx, b.kz)) for (const k of Object.keys(o).sort()) { P.str(k); const v = (o as any)[k]; typeof v === "number" ? P.num(v) : P.str(String(v)); }
    D.word(b.kx); D.word(b.kz);
    for (const d of kerbDoors(plan, b.kx, b.kz)) {
      if (!d) { D.word(-3); continue; }
      for (const v of [d.side, d.a, d.n, d.x, d.z, d.nx, d.nz, d.frame, d.panel, d.half, d.h, d.plain ? 1 : 0, d.wide ? 1 : 0, d.y ?? -999]) D.num(v);
    }
  }
  out[`chunks ${id}`] = H.hex(); out[`sides ${id}`] = S.hex(); out[`pavement ${id}`] = P.hex(); out[`doors ${id}`] = D.hex();
  console.log(`${id}: ${chunks} chunks, ${H.hex()} ${S.hex()} ${P.hex()} ${D.hex()}`);
}

// (Each visit's hash, keyed by its place in the journey and its city.)
const skip = new Set<string>();
for (const seed of SEEDS) {
  const j = new Journey(readConfig({ seed } as unknown as SceneEnv), 0, "autumn");
  const DT = 0.1, n = Math.round(MINUTES * 60 / DT);
  let city = -1, H = new Hash(), key = "";
  const flush = () => { if (key) out[key] = H.hex(); };
  for (let i = 0; i < n; i++) {
    if (j.st.city !== city) {
      flush(); city = j.st.city; H = new Hash();
      key = `journey ${seed} visit ${city} ${j.plan.file?.id ?? j.plan.name}`;
      if ((j.plan.full ?? j.plan.file as any)?.format !== undefined && (j.plan.full ?? j.plan.file as any).format !== 1) skip.add(key);
    }
    j.step();
    if (i % 10 === 9) {
      const L = j.truckLift();
      for (const v of [j.pose.x, j.pose.z, j.pose.h, L.y, L.grade, j.pathY(j.st.s)]) H.num(v);
      H.str(j.st.mode);
    }
  }
  flush();
}

if (write) {
  fs.mkdirSync(write.replace(/\/[^/]*$/, ""), { recursive: true });
  fs.writeFileSync(write, JSON.stringify(out, null, 1) + "\n");
  console.log(`wrote ${Object.keys(out).length} hashes to ${write}`);
} else {
  const base = JSON.parse(fs.readFileSync(basePath, "utf8")) as Record<string, string>;
  let bad = 0;
  for (const k of Object.keys(base)) {
    if (k.startsWith("journey") && (skip.has(k) || !(k in out))) { console.log(`skipped ${k}${skip.has(k) ? " (not format 1)" : " (not reached)"}`); continue; }
    if (out[k] !== base[k]) { console.log(`FAIL ${k}: ${out[k] ?? "missing"} (baseline ${base[k]})`); bad++; }
  }
  for (const k of Object.keys(out)) if (!(k in base) && !skip.has(k)) console.log(`new ${k} (not in the baseline)`);
  console.log(bad ? `FAIL: ${bad} hashes differ from ${basePath}` : `ok: every format-1 hash matches ${basePath}`);
  if (bad) proc.exit(1);
}

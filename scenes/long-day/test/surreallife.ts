// Test: the surreal town's people stand on the ground and pass through nothing. It places the town's vignettes
// (src/city-surreal/surreal-life-scenes.ts) on real cities' block sides, one of each at a time as the town has them, steps them for a minute and
// a half, and looks at all that is drawn, five times a second.
// 1. A foot that is planted stays where it is while its owner walks, and no foot goes under the ground (`surrealWalk`).
// 2. Everybody of a scene has a foot on the pavement or on what the scene stands them on, but for the men in the air.
// 3. Nothing reaches into the buildings, nor out over the road lower than a lorry is high.
// 4. All that is lower than a head is within what the scene tells the crowd to walk round (`foot`), and no two scenes share a place, nor does
//    one stand in a tree, a lamp or a bench.
// 5. A scene drawn from its saved state, as after a seek, is the same scene.
// 6. Every kind finds a place somewhere.
// 7. No piece of the street is made of more triangles than it may have, near or from afar.
// Args (optional): how many streets for each city (10).
import * as THREE from "three@0.187.0";
import { CityPlan } from "../src/cityplan.ts";
import { STYLES } from "../src/styles.ts";
import { citiesOfStyle } from "../src/visits.ts";
import { cityDress } from "../src/citydress.ts";
import { pavementObstacles } from "../src/city.ts";
import { cityPavement, PK } from "../src/cityprobes.ts";
import { Figures } from "../src/figure.ts";
import { CURB_H } from "../src/grid.ts";
import { mulberry32 } from "../src/rng.ts";
import type { FurniturePiece } from "../src/decor.ts";
import { Batch } from "../src/geom.ts";
import { SURREAL_PIECES } from "../src/city-surreal/surreal-street.ts";
import { SIM_DT } from "../src/sim.ts";
import { faceSpan, kerbOf, nk, setVigGraph } from "../src/vignettekit.ts";
import type { Ctx, DrawCtx, Vig, Vignettes } from "../src/vignettes.ts";
import { SURREAL_VIG } from "../src/city-surreal/surreal-life-scenes.ts";
import type { SurrealVK } from "../src/city-surreal/surreal-life-scenes.ts";
import { SURREAL_STRIDE, surrealPoint, surrealPose, surrealWalk } from "../src/city-surreal/surreal-folk.ts";
import { surrealBegin, surrealEnd } from "../src/city-surreal/surreal-shapes.ts";

const sltProc = (globalThis as any).process, sltStreets = Number(sltProc.argv[2] ?? 10), SLT_KINDS = Object.keys(SURREAL_VIG) as SurrealVK[];
const sltFaults = new Map<string, number>(), sltFirst = new Map<string, string>();
const sltFault = (what: string, where: string) => { sltFaults.set(what, (sltFaults.get(what) ?? 0) + 1); if (!sltFirst.has(what)) sltFirst.set(what, where); };

// 1. The walk, for several sizes, from a standing start to a stop and on and on.
let sltSlid = 0;
for (const s of [0.7, 1, 1.17, 1.35]) for (const legs of [Infinity, 6]) {
  const p = surrealPose(), S = SURREAL_STRIDE * s, end = legs === Infinity ? 9 : legs * S, was: ([number, number] | null)[] = [null, null];
  for (let d = 0; d <= end; d += 0.004) {
    surrealWalk(p, d, 0, 0, 0, s, d, legs === Infinity ? {} : { from: 0, to: end });
    let down = 0;
    for (const i of [0, 1] as const) {
      // (The ball of the foot, which it turns about, and the heel.)
      const a = p.toes[i], c = Math.cos(a), n = Math.sin(a), f = p.feet[i], ball = surrealPoint(p, f[0] + 0.13 * c + 0.08 * n, f[1] + 0.13 * n - 0.08 * c, 0), heel = surrealPoint(p, f[0] - 0.07 * c + 0.08 * n, f[1] - 0.07 * n - 0.08 * c, 0), on = a <= 0 ? ball : heel;
      if (Math.min(ball[1], heel[1]) < -0.012 * s) sltFault("a foot is under the ground in the walk", `size ${s}, ${d.toFixed(2)} m, ${Math.min(ball[1], heel[1]).toFixed(3)} m`);
      if (on[1] < 0.002 * s) { down++; const w = was[i]; if (w && w[1] === Math.sign(a)) sltSlid = Math.max(sltSlid, Math.abs(on[0] - w[0])); was[i] = [on[0], Math.sign(a)]; } else was[i] = null;
    }
    if (!down) sltFault("nobody's foot is down in the walk", `size ${s}, ${d.toFixed(2)} m`);
  }
}
if (sltSlid > 0.004) sltFault("a planted foot slides", `${sltSlid.toFixed(4)} m in 4 mm of walking`);

// 7. The street's pieces, whole and from afar: at most so many triangles each.
const sltPiece = (name: string, near: number, far: number, draw: (b: Batch) => void) => {
  const b = new Batch(); draw(b); const all = b.vertexCount / 3, F = (b as unknown as { fine: number[] }).fine; let some = all; for (let i = 0; i < F.length; i += 2) some -= (F[i + 1] - F[i]) / 3;
  console.log(`  ${name.padEnd(14)} ${all} triangles, ${some} from afar`); if (all > near || some > far) sltFault(`${name}: has more than ${near} triangles, or ${far} from afar`, `${all}, ${some}`);
};
sltPiece("tree", 180, 45, (b) => SURREAL_PIECES.tree!(b, 0, 0, 0, 7, 3, "round", 0x5d6a50, mulberry32(1)));
sltPiece("lamp", 260, 24, (b) => SURREAL_PIECES.lamp!(b, 0, 0, 0.01, 0));
for (const [name, k] of [["bench", PK.bench], ["letter box", PK.mailbox], ["bin", PK.trash], ["bollard", PK.hydrant], ["shelter", PK.shelter], ["rack", PK.rack]] as const) sltPiece(name, 220, 36, (b) => (SURREAL_PIECES.furniture as Record<number, FurniturePiece>)[k](b, 0, 0, 0, 1, 0));

// 2 to 6. The scenes on the streets.
const sltPlaced = new Map<string, number>(), sltCost = new Map<string, [number, number, number]>();
const SLT_AIR = new Set<string>(["hangingMen", "skyBirds"]), SLT_PERCHED = new Set<string>(["postClimber", "tallChair", "stairUp", "cloudGardener", "skyPuddle"]);   // (whose sltPeople are over the street; and those who stand, sit or climb on something)
const SLT_LORRY = 4.2, sltM4 = new THREE.Matrix4(), sltV3 = new THREE.Vector3(), sltCorner = new THREE.Vector3(), sltInk = new THREE.Color(), SLT_SHOE = 0x141416;
let sltLooks = 0, sltPeople = 0;
for (const [ci, style] of (["metro", "brick", "mainstreet", "port"] as const).entries()) {
  const town = citiesOfStyle(style)[0]; cityDress(town.id);
  const real = new CityPlan(town.key, STYLES[style]), G = real.graph, r = mulberry32(911 + ci);
  const plan = Object.create(real, { style: { value: { ...real.style, theme: { id: "surreal" } } } }) as CityPlan;
  // (The street's furniture is the real city's, whose places are the same whatever theme draws it.)
  const sltProbes = { doors: () => [], pavement: (_p: CityPlan, bx: number, bz: number) => pavementObstacles(real, bx, bz) } as unknown as NonNullable<Ctx["probes"]>;
  setVigGraph(G);
  const scene = new THREE.Scene(), F = new Figures(scene, new THREE.MeshLambertMaterial({ vertexColors: true }), 2400, 48), blocks = G.blocks.filter((b) => b.inCity);
  for (let street = 0; street < sltStreets; street++) {
    const night = street % 2 === 1, dark = { hour: night ? 22 : 13, night }, B = blocks[Math.floor(r() * blocks.length)], list: Vig[] = [];
    const V = { clashes(bx: number, bz: number, side: number, a0: number, a1: number, n0: number, n1: number) { return list.some((v) => { if (v.bx !== bx || v.bz !== bz || v.side !== side) return false; const f = SURREAL_VIG[v.k as SurrealVK].foot?.(v) ?? [v.a - 2, v.a + 2, -3, 0]; return f[1] > a0 && f[0] < a1 && f[3] > n0 && f[2] < n1; }); } } as unknown as Vignettes;
    const c = { plan, probes: sltProbes, busy: new Set<string>(), truck: [], hour: dark.hour, w: { rain: 0, snow: 0 }, season: "summer", snow: false } as unknown as Ctx;
    const side0 = Math.floor(r() * B.sides.length);
    // (As many as fit on two sides of the block, the kinds in turn.)
    for (let i = 0; i < SLT_KINDS.length; i++) {
      const k = SLT_KINDS[(i + street * 5 + ci * 3) % SLT_KINDS.length], v: Vig = { k: k as Vig["k"], bx: B.kx, bz: B.kz, side: (side0 + i % 2) % B.sides.length, a: 0, n: -1, t: 0, pt: 0, on: true, seed: 1, c: [], st: [0, 0], pst: [0, 0], rel: 0 };
      v.a = faceSpan(G, B.sides[v.side]).mid; if (list.length < 8 && SURREAL_VIG[k].place(v, c, r, V)) { list.push(v); sltPlaced.set(k, (sltPlaced.get(k) ?? 0) + 1); }
    }
    const obs = cityPavement(sltProbes, plan, B.kx, B.kz);
    for (let step = 0; step < 90 / SIM_DT; step++) {
      for (const v of list) { v.t += SIM_DT; SURREAL_VIG[v.k as SurrealVK].step?.(v, c, V); }
      if (step % Math.round(0.2 / SIM_DT)) continue;
      for (const [vi, v] of list.entries()) {
        const k = v.k as SurrealVK, K = SURREAL_VIG[k], face = B.sides[v.side], kerb = kerbOf(face), D: DrawCtx = { time: v.t, ...dark, st: v.st }, foot = K.foot?.(v) ?? null, at = `${style} ${B.kx},${B.kz} side ${v.side}, ${v.t.toFixed(1)} s`;
        F.begin(); surrealBegin(F); K.draw(v, F, v.t, D); F.end_(); surrealEnd(F); sltLooks++;
        const sets = scene.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && o.count > 0 && o.visible);
        let tris = 0; const shoes: number[] = [], sum: number[] = [];
        for (const M of sets) {
          const g = M.geometry; g.computeBoundingBox(); tris += (g.index ? g.index.count : g.getAttribute("position").count) / 3 * M.count; const { min, max } = g.boundingBox!;
          for (let i = 0; i < M.count; i++) {
            M.getMatrixAt(i, sltM4); sum.push(sltM4.elements[12], sltM4.elements[13], sltM4.elements[14]); if (M.name === "surreal-cone") continue;
            let low = Infinity, out = 0, n0 = Infinity, n1 = -Infinity, a0 = Infinity, a1 = -Infinity, high = -Infinity;
            for (let q = 0; q < 8; q++) { sltCorner.set(q & 1 ? max.x : min.x, q & 2 ? max.y : min.y, q & 4 ? max.z : min.z).applyMatrix4(sltM4); const [a, n] = G.toFace(face, sltCorner.x, sltCorner.z), w = nk(n, kerb); low = Math.min(low, sltCorner.y - CURB_H); if (sltCorner.y < SLT_LORRY) out = Math.max(out, -3 - w); high = Math.max(high, sltCorner.y - CURB_H); a0 = Math.min(a0, a); a1 = Math.max(a1, a); n0 = Math.min(n0, w); n1 = Math.max(n1, w); }
            if (M === F.mesh && (M.getColorAt(i, sltInk), sltInk.getHex() === SLT_SHOE)) shoes.push(low);
            if (SLT_AIR.has(k) || high < 0) { if (SLT_AIR.has(k) && low < SLT_LORRY) sltFault(`${k}: something in the air is lower than a lorry`, `${at}, ${low.toFixed(2)} m`); continue; }
            if (n1 > 0.06) sltFault(`${k}: reaches into a building`, `${at}, ${n1.toFixed(2)} m`);
            if (out > 0.06 && M !== F.glowMesh) sltFault(`${k}: reaches out over the road`, `${at}, ${out.toFixed(2)} m`);
            if (foot && low < 1.6 && (a0 < foot[0] - 0.15 || a1 > foot[1] + 0.15 || n0 < foot[2] - 0.12 || n1 > foot[3] + 0.12)) sltFault(`${k}: is outside what the crowd walks round`, `${at}: ${a0.toFixed(2)} to ${a1.toFixed(2)} along of ${foot[0].toFixed(2)} to ${foot[1].toFixed(2)}, ${n0.toFixed(2)} to ${n1.toFixed(2)} across of ${foot[2]} to ${foot[3]}`);
          }
        }
        sltPeople += shoes.length / 2; const was = sltCost.get(k) ?? [0, 0, 0]; sltCost.set(k, [Math.max(was[0], F.n), Math.max(was[1], tris), Math.max(was[2], sets.length)]);
        for (let i = 0; i + 1 < shoes.length; i += 2) { const low = Math.min(shoes[i], shoes[i + 1]); if (!SLT_AIR.has(k) && !SLT_PERCHED.has(k) && k !== "twoDoorways" && (low < -0.04 || low > 0.04)) sltFault(`${k}: stands off the ground`, `${at}, ${low.toFixed(3)} m`); }
        if (step % 100 === 0) { const w = JSON.parse(JSON.stringify(v)) as Vig; F.begin(); surrealBegin(F); K.draw(w, F, w.t, { ...D, st: w.st }); F.end_(); surrealEnd(F); let i = 0; for (const M of scene.children) if (M instanceof THREE.InstancedMesh && M.visible) for (let q = 0; q < M.count; q++) { M.getMatrixAt(q, sltM4); sltV3.setFromMatrixPosition(sltM4); if (sltV3.x !== sum[i] || sltV3.y !== sum[i + 1] || sltV3.z !== sum[i + 2]) { sltFault(`${k}: is not the same after a seek`, at); break; } i += 3; } }
        if (!foot || SLT_AIR.has(k)) continue;
        for (const w of list.slice(vi + 1)) { const f = w.side === v.side && !SLT_AIR.has(w.k) ? SURREAL_VIG[w.k as SurrealVK].foot?.(w) : null; if (f && Math.min(f[1], foot[1]) - Math.max(f[0], foot[0]) > 0.02 && Math.min(f[3], foot[3]) - Math.max(f[2], foot[2]) > 0.02) sltFault(`${k} and ${w.k} share a place`, at); }
        for (const o of obs) { if (k === "postClimber" && o.kind === PK.lamp) continue; const [a, n] = G.toFace(face, o.x, o.z), w = nk(n, kerb), R = o.r * 0.8; if (n < -kerb || n > 0) continue; if (a + R > foot[0] && a - R < foot[1] && w + R > foot[2] && w - R < foot[3]) sltFault(`${k}: stands in the street's furniture (${Object.entries(PK).find((e) => e[1] === o.kind)?.[0]})`, at); }
      }
    }
  }
}
for (const k of SLT_KINDS) { const [n, t, d] = sltCost.get(k) ?? [0, 0, 0]; console.log(`  ${k.padEnd(14)} placed ${String(sltPlaced.get(k) ?? 0).padStart(3)} times, at most ${String(n).padStart(4)} boxes, ${String(Math.round(t)).padStart(6)} triangles, ${d} draws`); if (!sltPlaced.get(k)) sltFault(`${k}: found no place anywhere`, ""); }
for (const [k, n] of [...sltFaults].sort((a, b) => b[1] - a[1])) console.log(`FAIL ${n} times: ${k} (first: ${sltFirst.get(k)})`);
console.log(`surreallife: ${sltLooks} looks at ${Math.round(sltPeople)} people, a planted foot moves at most ${(sltSlid * 1000).toFixed(1)} mm in 4 mm of walking, ${sltFaults.size} kinds of fault`);
if (sltFaults.size) sltProc.exit(1);

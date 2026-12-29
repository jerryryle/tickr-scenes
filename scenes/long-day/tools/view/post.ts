// The viewer's subjects of Overpost's movers (tools/view.ts): its hover vehicles, the riders in their tube, the parcel balloon, and a tube's socket.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { HOVER_KINDS } from "../../src/vehiclekinds.ts";
import { hoverRigs } from "../../src/city-post/hover.ts";
import { RIDER_KINDS, riderRigs } from "../../src/city-post/riders.ts";
import { TubeView, tubeFrame } from "../../src/city-post/tubeview.ts";
import type { WhimsyRig } from "../../src/whimsyvehicles.ts";
import { ParcelBalloon } from "../../src/city-post/post-balloon.ts";
import { postMaterials } from "../../src/city-post/post-walls.ts";
import { RIDER_V, TubeLine, riderSize } from "../../src/city-post/tubes.ts";
import type { TubePlace } from "../../src/city-post/tubes.ts";
import { makeCityChunkBuilder } from "../../src/city.ts";
import { CityPlan } from "../../src/cityplan.ts";
import { cityStyleOf } from "../../src/citylooks.ts";
import { BLOCK } from "../../src/grid.ts";
import { catalogue } from "../../src/world.ts";
import { applyLampGlow } from "../../src/atmosphere.ts";
import { RIG_LIT } from "../../src/trafficview.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";

// Rigs in a row, `gap` m apart (each `len` long), each in its tint, moving where they stand.
function vpRow(ctx: ViewCtx, list: { rig: WhimsyRig; tint: number; x: number; flip?: boolean }[], y: number, k = 0): { root: THREE.Group; frame(t: number): void } {
  const root = new THREE.Group(), tmp = Array.from({ length: 4 }, () => new THREE.Matrix4());
  const rows = list.map((o) => {
    const at = new THREE.Group(); at.position.set(o.x, y, 0); if (o.flip) at.rotation.x = Math.PI; root.add(at);
    const meshes = o.rig.parts.map((build) => {
      const b = new Batch(); build(b); const m = b.build(vpLit())!, col = m.geometry.getAttribute("color"), tint = new THREE.Color(o.tint);
      for (let v = 0; v < col.count; v++) if (col.getX(v) > 0.999 && col.getY(v) > 0.999 && col.getZ(v) > 0.999) col.setXYZ(v, tint.r, tint.g, tint.b);
      m.matrixAutoUpdate = false; at.add(m); return m;
    });
    return { ...o, meshes };
  });
  return { root, frame(t) { rows.forEach((r, i) => { r.rig.pose({ odo: 0, v: 9, t, seed: i * 1.7, ...(k ? { k } : {}) } as any, tmp); r.meshes.forEach((m, j) => { m.matrix.copy(tmp[j]); m.matrixWorldNeedsUpdate = true; }); }); } };
}
// A plain material with the light that the traffic's own gives its tags after dark.
let vpLitMade: THREE.Material | null = null;
function vpLit(): THREE.Material {
  if (vpLitMade) return vpLitMade;
  const mat = vpLitMade = new THREE.MeshLambertMaterial({ vertexColors: true }); applyLampGlow(mat);
  const lamps = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, r) => { lamps.call(mat, shader, r); shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", RIG_LIT); };
  mat.customProgramCacheKey = () => key + "|riglit"; return mat;
}
const vpHover: Subject = {
  about: "Overpost's hover vehicles in a row: id= some of them, with commas between; tint=n, their nth colour; turn=k, turning at that curvature",
  make(ctx, p): Built {
    const ids = p.id?.split(","); let x = 0;
    const list = hoverRigs().filter((r) => !ids || ids.includes(r.id)).map((rig, i) => { const at = x + rig.len / 2; x += rig.len + 1.2; const c = HOVER_KINDS.find((k) => k.id === rig.id)!.colors; return { rig, tint: c[(i + num(p, "tint", 0)) % c.length], x: at }; });
    const { root, frame } = vpRow(ctx, list, 0, num(p, "turn", 0));
    return { root, focus: new THREE.Vector3((x - 1.2) / 2, 1.6, 0), size: x / 2, ground: false, frame };
  },
};
const vpRiders: Subject = {
  about: "the riders of Overpost's people tubes in a tube: id= some of them, with commas between; glass=0 without the tube",
  make(ctx, p): Built {
    const ids = p.id?.split(",") ?? RIDER_KINDS.slice(0, 8).map((k) => k.id), GAP = 2.9;
    const list = ids.map((id, i) => { const flip = id.endsWith("!"), rig = riderRigs().find((r) => r.id === id.replace("!", ""))!, c = RIDER_KINDS.find((k) => k.id === rig.id)!.colors; return { rig, tint: c[(i + num(p, "tint", 0)) % c.length], x: (i + 0.5) * GAP, flip }; });
    const { root, frame } = vpRow(ctx, list, 1.7);
    if (p.glass !== "0") {
      const T = new TubeView(root as any, [{ at: [[-2, 1.7, 0], [list.length * GAP + 2, 1.7, 0]] }], 0, vpLit(), 0);
      T.draw({ intersectsSphere: () => true } as any, new THREE.Vector3(), () => {});
    }
    return { root, focus: new THREE.Vector3(list.length * GAP / 2, 1.7, 0), size: list.length * GAP / 2, ground: false, frame };
  },
};
const vpBalloon: Subject = {
  about: "Overpost's parcel balloon: seed=n for its advert",
  make(ctx, p): Built {
    const B = new ParcelBalloon(), root = new THREE.Group(); root.add(B.root);
    const frame = (t: number) => { B.place(0, 9, -45, t, num(p, "seed", 1)); };
    return { root, focus: new THREE.Vector3(0, 21, 9), size: 12, ground: false, frame };
  },
};
const VP_RIDE = 7;   // m: how much of a tube a rider goes along by its socket
// A tube's socket where it stands in Overpost, seen from `back` m along the tube, `off` m to one side and `up` m over it.
const vpSocket: Subject = {
  about: "the socket at an end of one of Overpost's people tubes, with the blocks round it: tube=n (the nth in its file) end=0|1; back= off= up= move the camera (m), at= looks that far along the tube from it; ride=id sends that rider through it over and over, as fast as in the town",
  make(ctx, p): Built {
    const city = catalogue().find((c) => c.flown)!, plan = new CityPlan(city.key, cityStyleOf(city), city.key, city), F = plan.flown!, root = new THREE.Group();
    plan.climate = { season: "autumn", weather: "clear", snowCover: false };
    const L = new TubeLine(F.tubes![num(p, "tube", 0)], F.lanes), last = num(p, "end", 0) === 1, q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }, m = L.mouths[last ? 1 : 0];
    L.at(last ? L.length - m : m, q); const way = last ? -1 : 1, at = new THREE.Vector3(q.x, q.y, q.z), out = new THREE.Vector3(q.tx * way, 0, q.tz * way).normalize();
    // (On the first frame: the walls' tiles are painted on a canvas.)
    let there = false; const fill = () => { there = true; const build = makeCityChunkBuilder({ ...postMaterials(), lamp: ctx.mats.glow } as any, plan), cx = Math.floor(q.x / BLOCK), cz = Math.floor(q.z / BLOCK);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const g = build(cx + i, cz + j); let r = g.next(); while (!r.done) r = g.next(); if (r.value) { r.value.position.set((cx + i) * BLOCK, 0, (cz + j) * BLOCK); root.add(r.value); } } };
    new TubeView(root as any, F.tubes!, F.lanes, vpLit(), 0).draw({ intersectsSphere: () => true } as any, at, () => {});
    const rig = p.ride ? riderRigs().find((r) => r.id === p.ride)! : null, row = rig && vpRow(ctx, [{ rig, tint: RIDER_KINDS.find((k) => k.id === rig.id)!.colors![0], x: 0 }], 0), one = row?.root.children[0];
    if (row) { root.add(row.root); one!.matrixAutoUpdate = false; }
    const ride = (t: number) => {
      const went = (t * RIDER_V) % VP_RIDE - 0.5, s = last ? L.length - m - VP_RIDE + 1 + went : m + went, size = riderSize(L, s);
      row!.frame(t); one!.visible = size >= 0.05; if (one!.visible) { tubeFrame(L.at(s, q), one!.matrix).scale(new THREE.Vector3().setScalar(size)); one!.matrixWorldNeedsUpdate = true; }
    };
    if (p.at) at.addScaledVector(out, num(p, "at", 0));
    return { root, focus: at, size: 4, ground: false, frame(t: number) { if (!there) fill(); if (row) ride(t); }, camera(cam) { cam.position.copy(at).addScaledVector(out, num(p, "back", 6)).add(new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(num(p, "off", 5))); cam.position.y += num(p, "up", 2); cam.up.set(0, 1, 0); cam.lookAt(at); return true; } };
  },
};
export const SUBJECTS_POST: Record<string, Subject> = { posthover: vpHover, postriders: vpRiders, postballoon: vpBalloon, postsocket: vpSocket };

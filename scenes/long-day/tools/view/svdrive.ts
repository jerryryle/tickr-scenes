// The viewer's subject of the surreal town's continuous drive (tools/view.ts): one truck, one road, and all three districts.
//   make view VIDEO=1 VIEW='svdrive secs=139; svdrive cam=low secs=139'
// svroute.ts says where the truck is and when each thing happens. Every district is built with materials of its own, since each
// one lights the viewer's shared ones in its own way, and only the district the truck is in is shown.
import * as THREE from "three@0.187.0";
import { makeFacadeMaterial } from "../../src/facade.ts";
import { HEAD_LIGHTS, HEAD_Y, updateHeadDirs } from "../../src/atmosphere.ts";
import { LAMPS_ON, NIGHT_GLOW } from "../../src/nightlight.ts";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import { SVDA_SECS, SVDA_X, svdaArch } from "./svdarch.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svblStreet } from "./svblock.ts";
import { svdnStreet } from "./svdown.ts";
import { SVRT_END, SVRT_LANE, SVRT_SUN, svrtAt, svrtGone, svrtWhen } from "./svroute.ts";
import type { SvrtAt, SvrtDistrict } from "./svroute.ts";
import { svleTown } from "./svlens.ts";
import { svplPlain, svplState } from "./svplain.ts";
import { svelGlow, svelKitSun } from "./stilts.ts";
import { svspDelivery, svspSun } from "./svstops.ts";
import { svfiAll } from "./svfill.ts";
import { svwkStreet } from "./svwork.ts";

// A district as the drive holds it: what it draws, its pose at time t of its own (SvrtAt's `since`), and its light at `night` (0 to 1).
export interface SvdrPart { root: THREE.Object3D; frame(t: number, at: SvrtAt): void; light(night: number, x?: number): void }
// The viewer's context with materials of its own, as the viewer first made them.
function svdrOwn(ctx: ViewCtx, facades: THREE.MeshLambertMaterial[]): ViewCtx {
  const from = ctx.mats.solid, solid = new THREE.MeshLambertMaterial({ vertexColors: true }); solid.onBeforeCompile = from.onBeforeCompile; solid.customProgramCacheKey = from.customProgramCacheKey;
  let facade: THREE.MeshLambertMaterial | null = null;
  return { ...ctx, mats: { solid, glow: ctx.mats.glow, facade: () => { if (!facade) facades.push(facade = makeFacadeMaterial()); return facade; } } };
}
const svdrDrive: Subject = {
  about: "the surreal town's continuous drive through its three districts: from= the time it starts at (s), or start= a moment by name (delivery open1 sun hop1 shut1 open2 hop2 shut2) with lead= the seconds before it; cam=drive (the follow camera, with the stops' own shots), follow, low; day=1 keeps it day throughout",
  make(ctx, p): Built {
    const root = new THREE.Group(), facades: THREE.MeshLambertMaterial[] = [], first = ctx.mats.facade() as THREE.MeshLambertMaterial;
    const T0 = Date.now(), own = { houses: svdrOwn(ctx, facades), downtown: svdrOwn(ctx, facades), works: svdrOwn(ctx, facades), arch: svdrOwn(ctx, facades) }, parts: Record<SvrtDistrict, SvdrPart> = { houses: svblStreet(own.houses, { far: false, from: SVDA_X }), downtown: svdnStreet(own.downtown), works: svwkStreet(own.works) };
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch(), parcel = svspDelivery(own.houses, truck), taking = svspSun(ctx); parts.houses.root.add(parcel.root); root.add(taking.root);
    for (const [name, q] of Object.entries(parts)) q.root.add(svfiAll(own[name as SvrtDistrict], name as SvrtDistrict).root);
    for (const q of Object.values(parts)) root.add(q.root);
    ctx.sys.log(`svdrive: the districts took ${Date.now() - T0} ms`);
    const lens = Object.fromEntries(Object.entries(parts).map(([k, q]) => [k, svleTown(q.root, (m) => ctx.sys.log(`${k}: ${m}`))])) as Record<SvrtDistrict, ReturnType<typeof svleTown>>;
    const passes = [1, 2].map((n) => ({ open: svrtWhen(n === 1 ? "open1" : "open2"), shut: svrtWhen(n === 1 ? "shut1" : "shut2"), openAt: svrtGone(`open${n}`), shutAt: svrtGone(`shut${n}`) })), plain = svplPlain(ctx, passes); root.add(plain.root);
    under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!);
    const paints = [kit.paint, kit.paintInstanced, ...Object.values(kit.livery)], arch = svdaArch(own.arch, paints), rig = new THREE.Group(); rig.add(truck.root, arch.dark.mesh); root.add(rig, arch.root);
    for (const m of paints) svelKitSun.on(m);
    // The truck's lights: its headlights' pool on the plain (the towns' own materials light their roads), and what leaks from the shut box once the sun is in it.
    const round = (u: number, v: number) => Math.max(0, 1 - u * u - v * v) ** 1.5, beam = svelGlow((u, v) => [17 + u * 12, 0.09, v * (2.6 + (u + 1) * 1.6)], 0xffe2ae, (u, v) => 0.5 * Math.max(0, 1 - v * v) ** 2.5 * Math.min(1, (u + 1) * 2.5) ** 2 * Math.max(0, 1 - (u + 1) / 2) ** 2);
    const leak = svelGlow((u, v) => [E.rear + 1.6 + u * 4.6, 0.07, v * 2.6], 0xffa53c, (u, v) => 0.75 * round(u, v)); beam.renderOrder = leak.renderOrder = 3; truck.root.add(beam, leak);
    // The light round the edge of the shut door, as the sun's delivery leaves it.
    const D = { ...truck.doorGeom()! }, HW = 1.03, high = D.lv - 0.2, rim = new THREE.Group(), line = new THREE.MeshBasicMaterial({ color: 0xffdc9a, fog: false }); truck.root.add(rim);
    for (const [y, z, h, w] of [[D.floor, 0, 0.13, 2 * HW], [D.floor + high, 0, 0.13, 2 * HW], [D.floor + high / 2, -HW, high, 0.13], [D.floor + high / 2, HW, high, 0.13]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, w), line); bar.position.set(D.x - 0.06, y, z);
      const tall = h > w, soft = svelGlow((u, v) => [D.x - 0.1, y + u * (tall ? h / 2 + 0.3 : 0.38), z + v * (tall ? 0.38 : w / 2 + 0.3)], 0xffa53c, (u, v) => 0.5 * (1 - Math.abs(tall ? v : u)) ** 2 * Math.min(1, (1 - Math.abs(tall ? u : v)) * 8)); soft.renderOrder = 4; rim.add(bar, soft);
    }
    const start = p.start ? svrtWhen(p.start as Parameters<typeof svrtWhen>[0]) - num(p, "lead", 2) : num(p, "from", 0), sunAt = svrtWhen("sun"), sun = sunAt + 4, handed = svrtWhen("delivery");
    const aside = new THREE.Vector3(), dusk = new THREE.Color(0xe2b283), eye = new THREE.PerspectiveCamera(); let peak = [0, 0, 0], most = 0, q = svrtAt(start), now = start, atSun = false, said = -1, state = svplState(passes[0], start); ctx.sys.log(`svdrive: ${SVRT_END.toFixed(1)} s; ${(["delivery", "open1", "sun", "hop1", "shut1", "open2", "hop2", "shut2"] as const).map((n) => `${n} ${svrtWhen(n).toFixed(2)}`).join(", ")}`);
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false,
      frame(time, shot) {
        // (The viewer paints one facade atlas, for its own material. The districts' take the same one.)
        const from = first.userData.facade; for (const m of facades) { m.userData.facade.uFacade.value = from.uFacade.value; m.userData.facade.uMask.value = from.uMask.value; }
        const t = now = time + start; q = svrtAt(t); atSun = t >= sunAt && t < sunAt + SVRT_SUN.secs; const night = num(shot.params, "night", 0) > 0 ? 1 : shot.params.day ? 0 : t < sun ? 0 : 1; ctx.night.value = LAMPS_ON.value = NIGHT_GLOW.value = night;   // (the viewer lights them by the shot's own night= alone)
       
        kit.paintLiveries(); truck.setPose(q.x, q.z, q.yaw); truck.distance = q.gone; truck.speed = q.v; truck.headlights = night > 0; if (q.at === "houses") parcel.frame(t - handed); truck.update(0, t);
        // (The arch, which has the truck to itself until it opens into the houses' street.)
        const early = t < SVDA_SECS; arch.root.visible = arch.dark.mesh.visible = arch.on(t); if (!early) { rig.position.setScalar(0); rig.rotation.set(0, 0, 0); rig.scale.setScalar(1); arch.dark.mesh.position.set(q.x, 0, q.z); arch.dark.turn(q.yaw); arch.dark.mesh.rotation.y = q.yaw; } else arch.dark.mesh.position.setScalar(0);
        if (arch.on(t)) { const at = arch.frame(t, rig); if (early) { truck.setPose(0, 0, 0); truck.distance = at.distance; truck.speed = at.speed; truck.update(0, t); } }
        // The sun is taken in the prototype's own scene, with everything else hidden. Its camera is a cut, at the stop and at the truck's leaving.
        taking.root.visible = atSun; truck.root.visible = !atSun; if (atSun) { for (const part of Object.values(parts)) part.root.visible = false;
          // (The elephants walk on behind the driver, where the drive has them. The stop has its truck's middle at x = -1 and its lane at z = 0.)
          parts.houses.light(0, q.x + 30); plain.alone(aside.set(-1 - q.x, 0, -SVRT_LANE)); plain.frame(t, 0, svplState(passes[0], t), q.x, q.gone, eye.position, 0, 1); taking.frame(t - sunAt);
          (ctx.scene.fog as THREE.Fog).color.setHex(0x2a3858).lerp(dusk, taking.root.userData.day); return; }
        const n = Math.abs(t - (passes[0].open + passes[0].shut) / 2) < Math.abs(t - (passes[1].open + passes[1].shut) / 2) ? 0 : 1; state = svplState(passes[n], t); this.camera!(eye, shot, time); eye.updateMatrixWorld();
        LAMPS_ON.value = night * (1 - state.k);   // (the town's lamps go with it, or they would light the truck on the empty plain)
        const lamp = HEAD_LIGHTS.value[0]; lamp.set(q.x + 13, q.z, q.yaw, night * (1 - state.k)); HEAD_Y.value[0] = 0; updateHeadDirs();
        beam.visible = night > 0 && state.k > 0; (beam.material as THREE.MeshBasicMaterial).opacity = state.k; leak.visible = rim.visible = night > 0 && t > sun;
        for (const [name, part] of Object.entries(parts)) if (name === q.at) { part.root.visible = true; part.frame(q.since, q); part.light(night, q.x + 30); lens[q.at].set(state.bend, eye.position); part.root.visible = !state.bend.away && (!early || arch.open(t)); } else part.root.visible = false;
        if (arch.on(t)) arch.light(!parts.houses.root.visible);
        plain.alone(null); plain.frame(t, n, state, q.x, q.gone, eye.position, night, n ? 0 : THREE.MathUtils.smoothstep(t, passes[0].open + 0.5, sunAt - 0.4));
        { const i = ctx.renderer.info.render; if (i.triangles > peak[0]!) peak = [i.triangles, i.calls, t]; most = Math.max(most, i.calls); }
        if (Math.floor(t / 5) !== said) { if (peak[0]) ctx.sys.log(`svdrive: peak to ${t.toFixed(1)} s: ${peak[0]} triangles with ${peak[1]} draws at ${peak[2]!.toFixed(2)} s; most draws ${most}`); peak = [0, 0, 0]; most = 0; said = Math.floor(t / 5); const i = ctx.renderer.info.render; if (i.triangles) ctx.sys.log(`svdrive: ${t.toFixed(1)} s, ${q.at} ${q.x.toFixed(0)}: ${i.calls} draws, ${i.triangles} triangles in the last frame`); }
      },
      camera(cam, shot) {
        const c = shot.params.cam, low = c === "low"; cam.up.set(0, 1, 0); if (atSun) { taking.camera(cam, now - sunAt); return true; }
        // (On the plain it draws back and looks up, so that the elephants are whole in its view.)
        const o = state.view, mix = (a: number, b: number) => a + (b - a) * o, back = E.rear;
        if (low) { cam.position.set(q.x - 14, mix(3, 3.4), mix(SVRT_LANE - 1.2, SVRT_LANE)); cam.lookAt(q.x + mix(20, 30), mix(4.4, 11), mix(0.4, SVRT_LANE * 0.7)); } else { cam.position.set(q.x + back - mix(11, 23), mix(13, 7.5), SVRT_LANE); cam.lookAt(q.x + mix(24, 40), mix(0, 14.5), SVRT_LANE * mix(0.5, 0.7)); }
        if (shot.params.fov === undefined) cam.fov = low ? 48 : 50; if (c === "drive" && q.at === "houses") parcel.camera(cam, now - handed); if (arch.on(now)) arch.camera(cam, now, q.x, q.z); return true;
      },
    };
  },
};
export const SUBJECTS_SVDRIVE: Record<string, Subject> = { svdrive: svdrDrive };

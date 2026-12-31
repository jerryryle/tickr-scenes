// The viewer's subject of the surreal town's first test block (tools/view.ts): a quiet street of terrace houses with
// its planting, people and one landmark, and a Ryder box truck driving through it.
//   make view VIEW='svblock cam=follow t=4; svblock cam=low t=4 night=1'
// Blocks A and B run along x from -60 to 0 and from 18 to 78, with a crossing between them. The truck drives towards +x.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svstHall } from "./surreal-stair.ts";
import { svhoBlock } from "./svhouses.ts";
import { SVGR_OTHER, SVGR_SKY, svgrLight, svgrStreet } from "./svground.ts";
import { svmoMore } from "./svmore.ts";
import { svpePeople } from "./svpeople.ts";

const SVBL_LANE = 3, SVBL_V = 9;   // m, the truck's lane from the road's middle; m/s
const SVBL_HALL = [27, 18];        // the hall's middle, x and z
// The street and all that is on it: its pose at time t, and its light at `night` (0 to 1). The continuous drive holds it too (svdrive.ts), with `far` false
// since its road goes on past the last crossing. `light` takes the x that the lit lamps are nearest to.
export function svblStreet(ctx: ViewCtx, look: { far?: boolean; from?: number } = {}) {
  const root = new THREE.Group(), street = svgrStreet(ctx, { from: look.from }), houses = svhoBlock(ctx, look), people = svpePeople(ctx), hall = svstHall(ctx), more = svmoMore(ctx, houses.hat);
  root.add(street.root, houses.root, people.root, hall.root, more.root);
  hall.root.position.set(SVBL_HALL[0], 0.13, SVBL_HALL[1]); hall.root.rotation.y = Math.PI;   // (its front to the road)
  // (The hall's plot, whose ground the street leaves open.)
  const plot = new Batch(); plot.span(18, -0.1, 9, 36, 0.13, 27, 0x8f897c); root.add(plot.build(ctx.mats.solid)!);
  const O = SVGR_OTHER, C = O.uSvC.value.clone(), U = O.uSvU.value.clone(), V = O.uSvV.value.clone(), lamp = O.uSvLamp.value.clone();
  return {
    root,
    frame(t: number) { people.frame(t); hall.walk(t); more.frame(t); },
    // (The canvas and the odd lamp are uniforms that every quiet street reads, so they are set again where another street took them away.)
    light(night: number, x?: number) { O.uSvC.value.copy(C); O.uSvU.value.copy(U); O.uSvV.value.copy(V); O.uSvLamp.value.copy(lamp); svgrLight(ctx, night, ctx.scene, x); },
  };
}
const svblBlock: Subject = {
  about: "the surreal town's first test block: from= the truck's rear axle at the start (m), v= its speed (m/s); cam=follow (13 m up), low, front (a house front from across the road, at x=), corner (the hall and its stair), spot (from x=, ey=, ez= to ax=, ay=, az2=), above",
  make(ctx, p): Built {
    const root = new THREE.Group(), street = svblStreet(ctx); root.add(street.root);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
    under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!); root.add(truck.root);
    const from = num(p, "from", -52), v = num(p, "v", SVBL_V); let x = from, told = false;
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        const night = num(shot.params, "night", 0);
        x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVBL_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        street.frame(t); street.light(night);
        if (told) return; if (t > 0.3 || shot.params.count) { told = true; const i = ctx.renderer.info; ctx.sys.log(`svblock: ${i.render.calls} draws, ${i.render.triangles} triangles in the last frame`); }
      },
      camera(cam, shot) {
        const q = shot.params, at = num(q, "x", 0); cam.up.set(0, 1, 0);
        const set = (e: [number, number, number], a: [number, number, number], fov: number) => { cam.position.set(...e); cam.lookAt(...a); if (q.fov === undefined) cam.fov = fov; return true; };
        if (q.cam === "low") return set([x - 14, 3, SVBL_LANE - 1.2], [x + 20, 4.4, 0.4], 48);
        if (q.cam === "front") return set([at, 3.2, num(q, "side", 1) * -7.5], [at + num(q, "look", 0), 4.6, num(q, "side", 1) * 10], 52);
        if (q.cam === "spot") return set([at, num(q, "ey", 5), num(q, "ez", 0)], [num(q, "ax", 0), num(q, "ay", 5), num(q, "az2", 0)], 46);
        if (q.cam === "corner") return set([2, 14, -5], [28, 4, 17], 40);
        if (q.cam === "above") return set([-52, 34, -34], [12, 0, 4], 44);
        return set([x + E.rear - 11, 13, SVBL_LANE], [x + 24, 0, SVBL_LANE * 0.5], 50);
      },
    };
  },
};
export const SUBJECTS_SVBLOCK: Record<string, Subject> = { svblock: svblBlock };

// The viewer's subject of the surreal town's works test block (tools/view.ts): soft and propped-up works that thin out into
// a bare plain, and a Ryder box truck driving through them. The frame is the houses' block's (svblock.ts).
//   make view VIEW='svwork cam=follow t=4; svwork cam=low t=4 night=1'
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svwbBlock } from "./svwbuild.ts";
import { svwlLife, svwlLight } from "./svwlife.ts";

const SVWK_LANE = 3, SVWK_V = 9;   // m, the truck's lane from the road's middle; m/s
// The works and the plain beyond them: the pose at time t, with the truck at x and z, and the light at `night` (0 to 1). `meet` is the time at
// which the truck is at x 87, where an elephant steps over it. The continuous drive holds them too (svdrive.ts).
export function svwkStreet(ctx: ViewCtx, meet = (87 + 52) / SVWK_V) {
  const root = new THREE.Group(), life = svwlLife(ctx, { meet }), works = svwbBlock(ctx);
  root.add(life.root, works.root);
  return { root, frame(t: number, at: { x: number; z: number }) { life.frame(t, at); works.frame(t); }, light(night: number, x?: number) { svwlLight(ctx, night, ctx.scene, x); } };
}
const svwkBlock: Subject = {
  about: "the surreal town's works test block: from= the truck's rear axle at the start (m), v= its speed (m/s); cam=follow (13 m up), low",
  make(ctx, p): Built {
    const root = new THREE.Group(), from = num(p, "from", -52), v = num(p, "v", SVWK_V), street = svwkStreet(ctx, (87 - from) / v); root.add(street.root);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
    under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!); root.add(truck.root);
    let x = from, told = false;
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false,
      frame(t, shot) {
        const night = num(shot.params, "night", 0);
        x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVWK_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        street.frame(t, { x, z: SVWK_LANE }); street.light(night);
        if (told) return; if (t > 0.3 || shot.params.count) { told = true; const i = ctx.renderer.info; ctx.sys.log(`svwork: ${i.render.calls} draws, ${i.render.triangles} triangles in the last frame`); }
      },
      camera(cam, shot) {
        const q = shot.params; cam.up.set(0, 1, 0);
        const low = q.cam === "low", rear = x + E.rear;
        if (low) { cam.position.set(x - 14, 3, SVWK_LANE - 1.2); cam.lookAt(x + 20, 4.4, 0.4); } else { cam.position.set(rear - 11, 13, SVWK_LANE); cam.lookAt(x + 24, 0, SVWK_LANE * 0.5); }
        if (q.fov === undefined) cam.fov = low ? 48 : 50; return true;
      },
    };
  },
};
export const SUBJECTS_SVWORK: Record<string, Subject> = { svwork: svwkBlock };

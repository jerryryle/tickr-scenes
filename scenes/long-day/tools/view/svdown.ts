// The viewer's subject of the surreal town's downtown test block (tools/view.ts): offices, landmarks and street life that
// break the laws of building, and a Ryder box truck driving through them. The frame is the houses' block's (svblock.ts).
//   make view VIEW='svdown cam=follow t=4; svdown cam=low t=4 night=1'
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { LOT_TOP } from "../../src/grid.ts";
import { hash2 } from "../../src/rng.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svdbBlock } from "./svdbuild.ts";
import { svdfLife } from "./svdlife.ts";
import { svdlLandmarks } from "./svdland.ts";
import { SVGR_OTHER, SVGR_SKY, svgrLight } from "./svground.ts";

const SVDN_LANE = 3, SVDN_V = 9;   // m, the truck's lane from the road's middle; m/s
// Downtown and all that is on it: its pose at time t, and its light at `night` (0 to 1). The continuous drive holds it too (svdrive.ts).
export function svdnStreet(ctx: ViewCtx) {
  const root = new THREE.Group(), life = svdfLife(ctx), marks = svdlLandmarks(ctx), offices = svdbBlock(ctx);
  root.add(life.root, marks.root, offices.root);
  // (The square that the mill and the tower stand in: big flags of three close tones.)
  const flags = new Batch(); for (let i = 0; i < 20; i++) for (let j = 0; j < 6; j++) flags.span(18 + i * 3, LOT_TOP, 9.02 + j * 3, 21 + i * 3, LOT_TOP + 0.012, 12.02 + j * 3, [0x958f82, 0x9d978a, 0x8c867a][Math.floor(hash2(i, j) * 3)]);
  root.add(flags.build(ctx.mats.solid)!);
  return {
    root,
    frame(t: number) { life.frame(t); marks.frame(t); offices.frame(t); },
    // (No canvas and no odd lamp stand here, and both are uniforms that every quiet street reads.)
    light(night: number, x?: number) { SVGR_OTHER.uSvLamp.value.set(0, -1e4, 0, 0); SVGR_OTHER.uSvU.value.set(0, 0, 0); SVGR_OTHER.uSvC.value.set(0, -1e4, 0); svgrLight(ctx, night, ctx.scene, x); },
  };
}
const svdnBlock: Subject = {
  about: "the surreal town's downtown test block: from= the truck's rear axle at the start (m), v= its speed (m/s); cam=follow (13 m up), low",
  make(ctx, p): Built {
    const root = new THREE.Group(), street = svdnStreet(ctx); root.add(street.root);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
    under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!); root.add(truck.root);
    const from = num(p, "from", -52), v = num(p, "v", SVDN_V); let x = from, told = false;
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        const night = num(shot.params, "night", 0);
        x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVDN_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        street.frame(t); street.light(night);
        if (told) return; if (t > 0.3 || shot.params.count) { told = true; const i = ctx.renderer.info; ctx.sys.log(`svdown: ${i.render.calls} draws, ${i.render.triangles} triangles in the last frame`); }
      },
      camera(cam, shot) {
        const q = shot.params; cam.up.set(0, 1, 0);
        const low = q.cam === "low", rear = x + E.rear;
        if (low) { cam.position.set(x - 14, 3, SVDN_LANE - 1.2); cam.lookAt(x + 20, 4.4, 0.4); } else { cam.position.set(rear - 11, 13, SVDN_LANE); cam.lookAt(x + 24, 0, SVDN_LANE * 0.5); }
        if (q.fov === undefined) cam.fov = low ? 48 : 50; return true;
      },
    };
  },
};
export const SUBJECTS_SVDOWN: Record<string, Subject> = { svdown: svdnBlock };

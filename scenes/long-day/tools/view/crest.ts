// The viewer's hill drive (tools/view.ts): a truck driven over a country road's hill on its own and filmed side
// on, to show how its pitch follows the road's grade. The road is r24 (src_world/roads/road-r24.ts), driven from
// VC_FROM for VC_LEN metres at VC_V m/s and drawn as a ribbon on an embankment. With hill=1 a tractor-trailer
// drives up Millbrook's steepest street instead (VC_UP), along a route planned on the town's graph as the journey
// plans a tractor's (wide) and drawn as a ribbon at the route's height (Path.yAt). It stands on the road as
// longday.ts stands it (Truck.standOn with the town's ground), so the trailer's own pitch over each vertical curve shows.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { RoadGeo, ROAD_DS } from "../../src/country.ts";
import type { Pose } from "../../src/route.ts";
import { ROAD_R24 } from "../../src_world/roads/road-r24.ts";
import { CityPlan, fileOf } from "../../src/cityplan.ts";
import { cityStyleOf } from "../../src/citylooks.ts";
import { cityById } from "../../src/visits.ts";
import { Path, planRoute } from "../../src/route.ts";
import type { Subject } from "./subject.ts";

const VC_FROM = 1960, VC_LEN = 270, VC_V = 20, VC_HILL_V = 8, VC_DT = 1 / 30;
// (Millbrook's climb: north along Second Terrace, left up Alder Rise at 19.4%, with Beech Rise its
// steepest street, and right along Third Terrace, each point with its heading.)
const VC_UP = [[448, 235, Math.PI / 2], [376, 150, Math.PI / 2]];
function vcHill() {
  const F = fileOf(cityById("brick-millbrook")!), plan = new CityPlan(F.key, cityStyleOf(F)), G = plan.graph, [a, b] = VC_UP.map(([x, z, h]) => G.locate(x, z, h));
  const r = planRoute(G, a.d, a.before, [{ d: b.d, after: G.faceLen(b.d) - b.before }], 6000, (e) => G.drivable(e));
  if (!r) throw new Error("crest: no route up Millbrook's terraces");
  r.wide = true;
  return { plan, path: new Path(G, r) };
}
export const SUBJECTS_CREST: Record<string, Subject> = {
  crest: {
    about: "a box truck over a country road's hill, side on; hill=1 a tractor-trailer up Alder Rise, Millbrook's steepest street (a video of 14 s)",
    make(ctx, p) {
      const root = new THREE.Group(), road = new RoadGeo(ROAD_R24), hill = p.hill === "1" ? vcHill() : null, pose: Pose = { x: 0, z: 0, h: 0, k: 0 }, b = new Batch();
      // Each piece of road is a slab of asphalt on a grass bank that reaches below the lowest point.
      const slab = (y0: number, y1: number, len: number, top: number, bank: number, deep: number) => {
        const pitch = Math.atan((y1 - y0) / len), y = (y0 + y1) / 2;
        b.boxR(pose.x, y - 0.05, pose.z, len + 0.05, 0.1, 7, top, 0, pose.h, pitch); b.boxR(pose.x, y - 0.1 - deep / 2, pose.z, len + 0.05, deep, 9, bank, 0, pose.h, pitch);
      };
      if (hill) for (let s = 0; s < hill.path.length; s++) { hill.path.eval(s + 0.5, pose); slab(hill.path.yAt(s), hill.path.yAt(Math.min(s + 1, hill.path.length)), 1, Math.floor(s / 10) % 2 ? 0x3a3c40 : 0x45474c, 0x5f8a3e, 10); }
      else for (let s = VC_FROM - 120; s < VC_FROM + VC_LEN + 120; s += ROAD_DS) { road.center(s + ROAD_DS / 2, pose); slab(road.baseAt(s), road.baseAt(s + ROAD_DS), ROAD_DS, 0x3a3c40, Math.floor(s / 10) % 2 ? 0x5f8a3e : 0x557d38, 8); }
      root.add(b.build(ctx.mats.solid)!);
      const kit = new TruckKit(), truck = new Truck(kit, hill ? "tractor" : "box26", null), wb = truck.wheelbase, at = new THREE.Vector3(); root.add(truck.root);
      const start = hill ? 0 : VC_FROM, end = hill ? hill.path.length - wb : VC_FROM + VC_LEN, v = hill ? VC_HILL_V : VC_V;
      let last = Infinity, lastS = start;
      const step = (t: number) => {
        const dt = t - last, s = Math.min(start + t * v, end), moved = s - lastS; last = t; lastS = s;
        if (hill) hill.path.eval(s, pose); else road.center(s, pose);
        truck.follow(pose.x, pose.z, pose.h, pose.k, moved);
        if (hill) { const P = hill.path, s1 = Math.min(s + wb, P.length); truck.standOn(P.yAt(s), (P.yAt(s1) - P.yAt(s)) / (s1 - s), hill.plan.ground); }
        else truck.setGrade(road.baseAt(s), (road.baseAt(s + wb) - road.baseAt(s)) / wb);
        truck.speed = dt > 0 ? moved / dt : 0; truck.update(dt);
        at.set(pose.x, (hill ? hill.path.yAt(Math.max(0, s - 4)) : road.baseAt(s + wb / 2)) + 1.6, pose.z);
      };
      return {
        root, focus: new THREE.Vector3(), size: 10, ground: false,
        // (Driven from the start, and again from there whenever the time goes back.)
        frame(t) { kit.paintLiveries(); if (t < last) { last = 0; lastS = start; step(0); } while (last + VC_DT <= t + 1e-9) step(last + VC_DT); },
        // The camera stands out on the truck's left, a little above its middle (a tractor-trailer's further back, by its fifth wheel), and follows it.
        camera(cam, shot) {
          const back = hill ? -4 : wb / 2, out = hill ? 34 : 26, x = at.x + Math.cos(pose.h) * back, z = at.z - Math.sin(pose.h) * back;
          if (!shot.params.fov) cam.fov = 30;
          cam.up.set(0, 1, 0); cam.position.set(x - Math.sin(pose.h) * out, at.y + 1, z - Math.cos(pose.h) * out); cam.lookAt(x, at.y, z);
          return true;
        },
      };
    },
  },
};

// `rolling`: the street ahead of the truck curls up until its far blocks stand on end and hang overhead. The truck drives on up the curve and out on to the
// flat street that hung there, and the one that it came by is overhead. The truck and the camera stay level, so it is the streets that turn about them.
//
// The street is the marvel's own, and the lens (marvel-lens.ts) bends it as it is drawn. Once it is up it keeps its shape, and is turned as one piece by as much as the line
// through the truck's axles slopes on the road's middle line (marvel-rolling-way.ts), so the truck's wheels stay on the road. By the time the camera is back over the truck
// it sees nothing but the flat street, which is where the street of the town has it, and the town is there round it again.
import * as THREE from "three@0.187.0";
import { LAMP_SITES } from "../atmosphere.ts";
import { Lens, lensAir, lensEase, lensMix, lensPlots, lensShade, lensSoft, lensStreet, lensStreetGone, lensUnit } from "./marvel-lens.ts";
import type { MarvelMaker } from "./marvel-show.ts";
import { ROLLING_AXLES, ROLLING_BACK, ROLLING_LANDS, ROLLING_R, ROLLING_RISES, ROLLING_SLID, ROLLING_UP, ROLLING_FOOT, rollingLine, rollingWay } from "./marvel-rolling-way.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";

const ROLLING_BEFORE = 235, ROLLING_OVER = 60;       // m: how much farther than the town's street this one goes at its start and at its end, for as long as the town is not seen
const ROLLING_FAR = 330, ROLLING_BEHIND = 50;       // m: how far off the street is drawn, and how far behind the camera
const ROLLING_LIT = 60;                             // m: how far ahead of the truck the middle of the lit stretch is, which then reaches as far up the curve as the camera sees
const ROLLING_FOG = 3, ROLLING_CLOSES = 1.8;        // how many times as far off the haze is as in the town as the truck comes to the curve, and as it leaves it, when the street overhead goes off into the haze

export const rollingShow: MarvelMaker = function* (mats, seed) {
  const lens = new Lens(mats), root = new THREE.Group(), last = rollingWay.length - MARVEL_MOUTH, slid = ROLLING_SLID;
  // (The town's street begins at the first of `starts` and ends at the first of `ends` before the curve, and at the second of each after it.)
  const street = yield* lensStreet(lens, seed, { x0: MARVEL_MOUTH - ROLLING_BEFORE, x1: slid + last + ROLLING_OVER, starts: [MARVEL_MOUTH, slid + MARVEL_MOUTH], ends: [last, slid + last], far: true, lots: 112 });
  const set = street.root, lamps = new THREE.Object3D(); root.add(set, lamps); let from = -Infinity, to = Infinity;
  // (The lamps light the street as if it lay flat, marvel-lens.ts, so they are kept apart from the group that turns.)
  LAMP_SITES.delete(set); LAMP_SITES.set(lamps, street.lamps); lamps.userData.lampLit = (i: number) => street.lamps[3 * i] > from && street.lamps[3 * i] < to;
  // (A stretch shows its fine parts by how far off its middle is, geom.ts, and that is where the street then has it. What hangs overhead counts as three times as far off: its trim is too small there to be drawn without a twinkle.)
  const middles = street.plots.map((p) => { p.mesh.geometry.boundingSphere ?? p.mesh.geometry.computeBoundingSphere(); return { at: p.mesh.geometry.boundingSphere!.center, x: p.mesh.geometry.boundingSphere!.center.x, y: p.mesh.geometry.boundingSphere!.center.y }; });
  const away = (t: number) => lensSoft((t / ROLLING_LANDS - 0.4) / 0.45), shows = (t: number) => lensEase(lensUnit((t - ROLLING_RISES) / ROLLING_UP) * 1.15) - lensEase((t - ROLLING_LANDS + 0.2) / (ROLLING_BACK - ROLLING_LANDS));   // how far the haze has closed in, and how much of the picture the marvel's camera has
  return {
    way: rollingWay, root,
    frame(t, truck, eye, sky) {
      const up = lensEase(lensUnit((t - ROLLING_RISES) / ROLLING_UP)), on = up > 0 && t < ROLLING_BACK, R = ROLLING_R / Math.max(up, 1e-4); lens.shade.value = lensShade(sky);
      if (!on) {
        const x = t < ROLLING_BACK ? 0 : slid; set.rotation.z = 0; set.position.set(-x, 0, 0); lens.rest(); for (const m of middles) { m.at.x = m.x; m.at.y = m.y; } lensPlots(street, x + MARVEL_MOUTH, x + last, false);
        for (const p of street.plots) p.mesh.visible &&= p.x0 >= x + MARVEL_MOUTH - 0.01 && p.x1 <= x + last + 0.01;
        lamps.position.x = -x; from = x + MARVEL_MOUTH; to = x + last;
        return;
      }
      const s = rollingWay.from + truck.rolled, a = rollingLine(s, R), f = rollingLine(s + ROLLING_AXLES, R), turn = Math.atan2(f[1] - a[1], f[0] - a[0]), c = Math.cos(turn), n = Math.sin(turn);
      set.rotation.z = -turn; set.position.set(truck.x - (c * a[0] + n * a[1]), n * a[0] - c * a[1], 0); lamps.position.x = truck.x - s; from = -Infinity; to = Infinity;
      lens.roll(ROLLING_FOOT, R, lensEase(4 * up), turn, truck.x - s - set.position.x, -set.position.y);
      for (const m of middles) { const [x, y, slope] = rollingLine(m.x, R), k = Math.cos(slope - turn) < 0 ? 3 : 1; m.at.x = a[0] + k * (x - Math.sin(slope) * m.y - a[0]); m.at.y = a[1] + k * (y + Math.cos(slope) * m.y - a[1]); }
      // (By night the haze is paler than the sky, so the street overhead would end as a pale shape in it. It stays farther off then.)
      const fog = lensAir(root)?.scene.fog as THREE.Fog | null | undefined; if (fog) { const k = (ROLLING_FOG / ROLLING_CLOSES) ** (away(t) * shows(t) * sky.night); fog.near *= k; fog.far *= k; }
      // (Where a place on the road is, from the truck's rear axle.)
      const off = (at: number): [number, number, number] => { const [x, y, slope] = rollingLine(at, R), dx = x - a[0], dy = y - a[1]; return [c * dx + n * dy, c * dy - n * dx, slope - turn]; };
      const back = eye.x - truck.x - ROLLING_BEHIND, seen = (at: number) => { const [x, y] = off(at); return x > back && Math.hypot(x, y) < ROLLING_FAR; };
      for (const p of street.plots) { p.mesh.visible = seen(p.x0) || seen((p.x0 + p.x1) / 2) || seen(p.x1); p.mesh.frustumCulled = false; }
    },
    town: (t) => ({ shown: t <= ROLLING_RISES || t >= ROLLING_BACK, past: t > ROLLING_LANDS / 2 }),
    // (The lit stretch moves on before the street rises, and lets the truck catch up with it, by less than the truck drives, as it comes off the curve. So no lamp in sight goes out.)
    lampsAhead: (t) => ROLLING_LIT * (lensUnit((t + 5) / (ROLLING_RISES + 5)) - lensUnit((t - ROLLING_LANDS + 5) / 7)),
    // The camera drops from over the truck to behind its wheels, to look up at where the road goes, and comes back up once the truck is on the flat.
    camera(t, look) {
      const x = rollingWay.along(t); look.eye.set(x - 11, 2.2, MARVEL_LANE - 2.2); look.aim.set(x + 14, 13, MARVEL_LANE + 1); look.fov = 72; look.fog = lensMix(ROLLING_FOG, ROLLING_CLOSES, away(t));
      return shows(t);
    },
    dispose() { LAMP_SITES.delete(lamps); lensStreetGone(street); lens.dispose(); },
  };
};

// The way of the shadow that carries (marvel-shade.ts): a street that ends at a sea wall, a viaduct over the sands with a stretch missing, and a street on the far bank.
import type { MarvelWay } from "./marvels.ts";
import type { MvPlace } from "./marvel-view-way.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { MV_TRUCK_MID, mvDrive, mvEase, mvPath, mvPlaced, mvShorter, mvWhen } from "./marvel-view-way.ts";

// The viaduct's own frame: the missing stretch lies along x from 0 to SHADE_GAP with the road's middle at z = 0. The road is straight from -48 to 40 m of its length, and bent by SHADE_TURN before and after that, so that it ends on the heading that it began on.
export const SHADE_GAP = 30, SHADE_LANE = 1.5, SHADE_TURN = 0.87;      // m, m to the right of the viaduct's middle, rad
const SHADE_LENGTH = 360, SHADE_FROM = 40, SHADE_TO = SHADE_LENGTH - 55, SHADE_V = 9;
export const SHADE_NEAR = -122, SHADE_FAR = 66;                        // m along the road: the near bank's edge, and where the viaduct ends on the far bank
export const SHADE_ENDS = [-206, 188] as const, SHADE_STREETS = [-140, 92] as const;   // m along the road: the marvel's two junctions, and where the first street ends and the second begins
const SHADE_REACH = 300;
// The road's middle, by the metre from 0 at the edge of the gap. `side` is how far to the right of it a place lies.
export const shadeRoad = (() => {
  const head = (a: number) => -SHADE_TURN * (1 - mvEase(a, -92, -44)) - SHADE_TURN * mvEase(a, 36, 82), D = 0.25, n = SHADE_REACH / D, list = [[0, 0]];
  for (let i = 0; i < n; i++) { const [x, z] = list[i], h = head((i + 0.5) * D); list.push([x + D * Math.cos(h), z + D * Math.sin(h)]); }
  const back = [[0, 0]]; for (let i = 0; i < n; i++) { const [x, z] = back[i], h = head(-(i + 0.5) * D); back.push([x - D * Math.cos(h), z - D * Math.sin(h)]); }
  return (a: number, side = 0) => { const L = a < 0 ? back : list, s = Math.abs(a) / D, i = Math.min(n - 1, Math.floor(s)), f = s - i, h = head(a); return { x: L[i][0] + (L[i + 1][0] - L[i][0]) * f - Math.sin(h) * side, z: L[i][1] + (L[i + 1][1] - L[i][1]) * f + Math.cos(h) * side, h }; };
})();
// The truck's line on it, which leaves the kerb lane for the middle of the viaduct's right half.
export const shadeLine = mvPath(Array.from({ length: 101 }, (_, i): [number, number] => { const a = -210 + i * 4.2, q = shadeRoad(a, MARVEL_LANE + (SHADE_LANE - MARVEL_LANE) * (mvEase(a, -150, -114) - mvEase(a, 62, 104))); return [q.x, q.z]; }));
const shadeStart = SHADE_ENDS[0] + SHADE_FROM + 210, shadeDrive = mvDrive(shadeStart, [{ t: 0, v: 10.8 }, { t: 3, v: 10.8 }, { t: 7, v: SHADE_V }, { t: 50, v: SHADE_V }]);
export const shadeRear = (t: number) => shadeDrive.at(t);              // m along that line
export const shadeMiddle = (t: number) => shadeLine.at(shadeRear(t) + MV_TRUCK_MID);
export const SHADE_CUT = mvWhen((t) => shadeMiddle(t).x, 0, 0, 40);    // s: when the truck's middle is at the edge of the gap
// Where that frame stands along the street, before and after one moment in which none of the town is seen. The set, the truck and the camera all move together then.
const shadeStand = (a: number, x: number): MvPlace => { const turn = -SHADE_TURN, q = shadeRoad(a), [px, pz] = mvPlaced({ x: 0, z: 0, turn }, q.x, q.z); return { x: x - px, z: -pz, turn }; };
const SHADE_COMES = shadeStand(SHADE_ENDS[0], 0), SHADE_GOES = shadeStand(SHADE_ENDS[1], SHADE_LENGTH);
export const shadePlace = (t: number) => t < SHADE_CUT ? SHADE_COMES : SHADE_GOES;
const SHADE_SECS = mvWhen((t) => { const p = shadeLine.at(shadeRear(t)); return mvPlaced(SHADE_GOES, p.x, p.z)[0]; }, SHADE_TO, SHADE_CUT, 50);
export const shadeWay: MarvelWay = {
  id: "shade", length: SHADE_LENGTH, from: SHADE_FROM, to: SHADE_TO, secs: SHADE_SECS,
  along: mvShorter((t) => SHADE_FROM + shadeRear(t) - shadeStart, shadeRear(SHADE_SECS) - shadeStart - (SHADE_TO - SHADE_FROM), 3, SHADE_SECS - 3),
  pose(t, out) {
    const p = shadeLine.at(shadeRear(t)), at = shadePlace(t); [out.x, out.z] = mvPlaced(at, p.x, p.z); out.y = 0; out.yaw = p.yaw + at.turn; out.pitch = out.roll = 0; out.scale = 1; out.rolled = shadeRear(t) - shadeStart; out.speed = shadeDrive.speed(t); return out;
  },
};

// The way of the street on the wall (marvel-wall.ts): a street that comes slantwise into a square, and the street beyond the house that closes it.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mvDrive, mvEase, mvPath, mvShorter } from "./marvel-view-way.ts";

// The square's own frame: the street beyond runs along x with its middle at z = 0, and the house that closes the road stands from x = 0, its painted end facing -x.
export const WALL_NOSE = 5.15, WALL_LANE = 3;   // m: from a box truck's rear axle to its front, and its line on the square, to the right of the road's middle
// The street that the truck comes by is straight, on the slant: `s` metres back along it from the square's corner, and `k` to its left.
const WALL_CORNER = [-36, 20] as const, WALL_SLANT = Math.atan2(0.714, 0.7);
export const wallSlant = (s: number, k = 0): [number, number] => [WALL_CORNER[0] - Math.cos(WALL_SLANT) * s + Math.sin(WALL_SLANT) * -k, WALL_CORNER[1] + Math.sin(WALL_SLANT) * s - Math.cos(WALL_SLANT) * k];
export const WALL_ROAD: readonly (readonly [number, number])[] = [wallSlant(160), wallSlant(110), wallSlant(70), wallSlant(40), wallSlant(14.3), [-32, 11], [-20, 1.4], [-9, 0], [2, 0]];
export const WALL_IN = 120;                     // m: where the square's corner lies along the street as the truck comes to it
const WALL_LENGTH = 240, WALL_FROM = 40, WALL_TO = WALL_LENGTH - 55, WALL_V = 9;
// The truck's line: in the kerb lane at both ends, WALL_LANE from the road's middle between them, and straight on through the wall.
export const wallLine = (() => {
  const mid = mvPath(WALL_ROAD), P: [number, number][] = [], off = (a: number) => MARVEL_LANE + (WALL_LANE - MARVEL_LANE) * mvEase(a, 84, 112);
  for (let a = 0; a < mid.len - 18; a += 6) { const q = mid.at(a); P.push([q.x + Math.sin(q.yaw) * off(a), q.z + Math.cos(q.yaw) * off(a)]); }
  for (let x = -13; x < 260; x += 14) P.push([x, WALL_LANE + (MARVEL_LANE - WALL_LANE) * mvEase(x, 40, 82)]);
  return mvPath(P);
})();
const WALL_START = 160 - (WALL_IN - WALL_FROM);   // m along the truck's line
const WALL_MEETS = (() => { let a = 0, b = wallLine.len; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (wallLine.at(m).x < -WALL_NOSE) a = m; else b = m; } return a; })();   // where its nose is at the wall
const wallDrive = mvDrive(WALL_START, [{ t: 0, v: 10 }, { t: 3, v: WALL_V }, { t: 30, v: WALL_V }]);
export const wallAt = (t: number) => wallDrive.at(t);                  // the truck's rear axle along its line
export const WALL_T0 = wallDrive.when(WALL_MEETS), WALL_SECS = WALL_T0 + 12;   // s
export const WALL_OUT = WALL_TO - wallLine.at(wallAt(WALL_SECS)).x;    // m: where the house's painted end lies along the street as the truck leaves
const WALL_EXTRA = wallAt(WALL_SECS) - WALL_START - (WALL_TO - WALL_FROM);

// The truck comes on the slant and leaves along x, so the whole square is turned under it and the camera while none of the town is seen. It is turned in steps too small to show in its light, a few frames
// apart, because the lamps' light is worked out anew whenever they move.
const WALL_STEP = 0.8 * Math.PI / 180, wallTurned = (t: number) => { const n = Math.round(WALL_SLANT / WALL_STEP); return Math.round(n * mvEase(t, 4, WALL_T0 + 8)) / n; };
export interface WallPlace { x: number; z: number; turn: number }
// Where the square's own frame stands along the street at `t`: its origin, and how far it is turned to the left.
export function wallPlace(t: number): WallPlace {
  const w = wallTurned(t), turn = -WALL_SLANT * (1 - w), p = wallLine.at(wallAt(t)), spun = (a: number, x: number, z: number) => [Math.cos(a) * x + Math.sin(a) * z, -Math.sin(a) * x + Math.cos(a) * z];
  // (The truck is put where the one way of standing and the other would have it, by turns, and the square round it.)
  const [cx, cz] = spun(-WALL_SLANT, p.x - WALL_CORNER[0], p.z - WALL_CORNER[1]), [ox, oz] = spun(turn, p.x, p.z);
  return { x: (WALL_IN + cx) * (1 - w) + (WALL_OUT + p.x) * w - ox, z: cz * (1 - w) + p.z * w - oz, turn };
}
export const wallWay: MarvelWay = {
  id: "wall", length: WALL_LENGTH, from: WALL_FROM, to: WALL_TO, secs: WALL_SECS,
  along: mvShorter((t) => WALL_FROM + wallAt(t) - WALL_START, WALL_EXTRA, 3, WALL_T0 + 8),
  pose(t, out) {
    const a = wallAt(t), p = wallLine.at(a), { x, z, turn } = wallPlace(t), c = Math.cos(turn), s = Math.sin(turn);
    out.x = x + c * p.x + s * p.z; out.y = 0; out.z = z - s * p.x + c * p.z; out.yaw = p.yaw + turn; out.pitch = out.roll = 0; out.scale = 1; out.rolled = a - WALL_START; out.speed = wallDrive.speed(t); return out;
  },
};

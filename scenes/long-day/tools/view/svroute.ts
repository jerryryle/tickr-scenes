// The route of the surreal town's continuous drive (tools/view/svdrive.ts): where the truck is at every moment, and when each thing on the way happens.
//
// The drive has three **districts**: the houses' street, downtown and the works. Each keeps its own coordinates, with its crossing at
// x 0 to 18, and only one is ever in the scene. The town leaves through the lens, the truck crosses the plain, and the next district
// comes in. The truck's x changes from one district's coordinates to the next's at a **hop**, while only the plain is in sight. What
// stands on the plain has coordinates of its own (`plain`), which run on through the hop.
//
// The drive begins with the arch (svdarch.ts), which has a town and a clock of its own and lasts SVDA_SECS. It opens into the houses' street, where the legs below begin.
//
// Everything is worked out once, from the legs below, and is a pure function of the time.
import { SVDA_X, SVDA_ENTER, SVDA_SECS } from "./svdarch.ts";
export type SvrtDistrict = "houses" | "downtown" | "works";
// A leg of the drive at an even change of speed from v0 to v1 (m/s), or a stop of `wait` seconds.
interface SvrtLeg { at: SvrtDistrict; x0: number; x1: number; v0: number; v1: number; wait?: number; name?: string }
const SVRT_V = 9, SVRT_FAST = 11;   // m/s: in the streets, and through the lens, whose movement was made for that speed
export const SVRT_LANE = 3, SVRT_KERB = 4.55;   // m: the truck's middle from the road's, driving and beside the kerb
// The two stops: the ordinary delivery in the houses' street, and the sun on the plain.
export const SVRT_DELIVERY = { x: 62, secs: 16.5 }, SVRT_SUN = { x: 379, secs: 13.45 };
const SVRT_LEGS: SvrtLeg[] = [
  { at: "houses", x0: SVDA_X, x1: -30, v0: SVDA_ENTER, v1: SVRT_V },
  { at: "houses", x0: -30, x1: 40, v0: SVRT_V, v1: SVRT_V },
  { at: "houses", x0: 40, x1: SVRT_DELIVERY.x, v0: SVRT_V, v1: 0 },
  { at: "houses", x0: SVRT_DELIVERY.x, x1: SVRT_DELIVERY.x, v0: 0, v1: 0, wait: SVRT_DELIVERY.secs, name: "delivery" },
  { at: "houses", x0: SVRT_DELIVERY.x, x1: 90, v0: 0, v1: SVRT_V },
  { at: "houses", x0: 90, x1: 262, v0: SVRT_V, v1: SVRT_V },
  { at: "houses", x0: 262, x1: 287, v0: SVRT_V, v1: SVRT_FAST },
  { at: "houses", x0: 287, x1: 297, v0: SVRT_FAST, v1: SVRT_FAST },
  { at: "houses", x0: 297, x1: 349, v0: SVRT_FAST, v1: SVRT_FAST, name: "open1" },
  { at: "houses", x0: 349, x1: SVRT_SUN.x, v0: SVRT_FAST, v1: 0 },
  { at: "houses", x0: SVRT_SUN.x, x1: SVRT_SUN.x, v0: 0, v1: 0, wait: SVRT_SUN.secs, name: "sun" },
  { at: "houses", x0: SVRT_SUN.x, x1: 409, v0: 0, v1: SVRT_FAST },
  { at: "downtown", x0: -175, x1: -120, v0: SVRT_FAST, v1: SVRT_FAST, name: "hop1" },
  { at: "downtown", x0: -120, x1: -90, v0: SVRT_FAST, v1: SVRT_FAST, name: "shut1" },
  { at: "downtown", x0: -90, x1: -70, v0: SVRT_FAST, v1: SVRT_V },
  { at: "downtown", x0: -70, x1: 60, v0: SVRT_V, v1: SVRT_V },
  { at: "downtown", x0: 60, x1: 82, v0: SVRT_V, v1: SVRT_FAST },
  { at: "downtown", x0: 82, x1: 135, v0: SVRT_FAST, v1: SVRT_FAST, name: "open2" },
  { at: "works", x0: -150, x1: -115, v0: SVRT_FAST, v1: SVRT_FAST, name: "hop2" },
  { at: "works", x0: -115, x1: -90, v0: SVRT_FAST, v1: SVRT_FAST, name: "shut2" },
  { at: "works", x0: -90, x1: -70, v0: SVRT_FAST, v1: SVRT_V },
  { at: "works", x0: -70, x1: 235, v0: SVRT_V, v1: SVRT_V },
];
const svrtSecs = (l: SvrtLeg) => l.wait ?? 2 * (l.x1 - l.x0) / (l.v0 + l.v1);
// When each leg begins (s), and the metres driven by then.
const SVRT_FROM: number[] = [], SVRT_GONE: number[] = [];
export const SVRT_END = SVRT_LEGS.reduce((t, l, i) => { SVRT_FROM.push(t); SVRT_GONE.push(i ? SVRT_GONE[i - 1] + SVRT_LEGS[i - 1].x1 - SVRT_LEGS[i - 1].x0 : 0); return t + svrtSecs(l); }, SVDA_SECS);
// The moments of the drive (s). open1, shut1, open2 and shut2 are the middles of the lens's four movements.
export const svrtWhen = (name: "delivery" | "open1" | "sun" | "hop1" | "shut1" | "open2" | "hop2" | "shut2") => SVRT_FROM[SVRT_LEGS.findIndex((l) => l.name === name)];
// The truck at time t: its rear axle's place in its district, its turn (rad) and speed, the metres it has driven, its place along the plain, and
// the seconds since it was at x -52 in its district (less than 0 before), which is the time the districts' own happenings go by.
// The places, in metres driven, of the lens's movements.
export const svrtGone = (name: string) => SVRT_GONE[SVRT_LEGS.findIndex((l) => l.name === name)];
export interface SvrtAt { at: SvrtDistrict; x: number; z: number; yaw: number; v: number; gone: number; plain: number; since: number }
const svrtZero = (at: SvrtDistrict) => { const i = SVRT_LEGS.findIndex((l) => l.at === at && l.x1 > -52 && l.v0 === l.v1), l = SVRT_LEGS[i]; return SVRT_FROM[i] + (-52 - l.x0) / l.v0; };   // (as if it had driven at that leg's even speed since then)
const SVRT_ZERO = { houses: svrtZero("houses"), downtown: svrtZero("downtown"), works: svrtZero("works") };
export function svrtAt(t: number): SvrtAt {
  let i = SVRT_LEGS.length - 1; while (i > 0 && t < SVRT_FROM[i]) i--;
  const l = SVRT_LEGS[i], T = svrtSecs(l), s = Math.max(0, Math.min(T, t - SVRT_FROM[i])), a = l.wait ? 0 : (l.v1 - l.v0) / T, x = l.x0 + l.v0 * s + a * s * s / 2, gone = SVRT_GONE[i] + x - l.x0;
  // (It draws in to the kerb over the 20 m before the delivery, and out again over the 20 m after it.)
  const side = (q: number) => { const c = Math.max(0, 1 - Math.abs(q - SVRT_DELIVERY.x) / 20), k = c * c * c * (c * (6 * c - 15) + 10); return SVRT_LANE + (SVRT_KERB - SVRT_LANE) * k; }, home = l.at === "houses";
  // (It comes through the arch in the middle of the road, and goes over to its lane.)
  const out = (q: number) => { const c = Math.max(0, Math.min(1, (q - SVDA_X - 4) / 26)); return SVRT_LANE * c * c * c * (c * (6 * c - 15) + 10); }, across = (q: number) => q < 0 ? out(q) : side(q);
  return { at: l.at, x, z: home ? across(x) : SVRT_LANE, yaw: home ? -Math.atan2(across(x + 1.5) - across(x - 1.5), 3) : 0, v: l.v0 + a * s, gone, plain: gone, since: t - SVRT_ZERO[l.at] };
}

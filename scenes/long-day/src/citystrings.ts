// Strings hung across a street or along a frontage: pennants, floats, lanterns, kites and bulbs on a
// sagging wire, for the cities' own recipes (docs/long-day-cities.md, "A city's own dressing"). All
// of it is drawn into the chunk's solid batch, so a string costs no draw call, and one across a 12 m
// road with eight pieces on it is about 90 triangles. Lanterns and bulbs shine in their own colour
// after dark, through the tag facade.ts gives a thing that glows (aux.z -6).
import { Batch } from "./geom.ts";
import { overhead, pavementObstacle } from "./decor.ts";
import { CURB_H } from "./grid.ts";

export type Hung = "pennant" | "float" | "lantern" | "kite" | "bulb";
export interface CityString {
  hang: Hung | Hung[];   // what hangs on it, in turn
  colors: number[];      // and their colours, in turn
  every?: number;        // m between them (1.6)
  size?: number;         // a piece's height in m (0.7 for most, 0.22 for a bulb)
  sag?: number;          // m the wire hangs at its middle (0.5)
  wire?: number;         // the wire's colour
}
// An eight-sided bead of half height h and half width r.
function bead(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, tagged: boolean) {
  const ring = [[r, 0], [0, r], [-r, 0], [0, -r]];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % 4];
    for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h, z, c, [ax + bx, k * 0.5, az + bz], tagged);
  }
}
// A string from (ax, ay, az) to (bx, by, bz) in the drawer's own frame. It stands on nothing: the
// recipe draws what holds its ends (stringAcross does).
export function cityString(s: Batch, ax: number, ay: number, az: number, bx: number, by: number, bz: number, o: CityString) {
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, sag = o.sag ?? 0.5, every = o.every ?? 1.6, kinds = Array.isArray(o.hang) ? o.hang : [o.hang];
  const y = (u: number) => ay + (by - ay) * u - sag * 4 * u * (1 - u), wire = o.wire ?? 0x2b2d31;
  // Something flat along the string, drawn from both sides.
  const flat = (p: number[][], c: number) => { for (const k of [-1, 1]) for (let i = 1; i + 1 < p.length; i++) s.tri(p[0][0], p[0][1], p[0][2], p[i][0], p[i][1], p[i][2], p[i + 1][0], p[i + 1][1], p[i + 1][2], c, [-uz * k, 0, ux * k]); };
  for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4; flat([[ax + ux * L * a, y(a), az + uz * L * a], [ax + ux * L * b, y(b), az + uz * L * b], [ax + ux * L * b, y(b) - 0.06, az + uz * L * b], [ax + ux * L * a, y(a) - 0.06, az + uz * L * a]], wire); }
  const n = Math.max(1, Math.floor((L - 0.8) / every)), at0 = (L - (n - 1) * every) / 2;
  for (let i = 0; i < n; i++) {
    const d = at0 + i * every, u = d / L, x = ax + ux * d, z = az + uz * d, top = y(u) - 0.04, c = o.colors[i % o.colors.length], kind = kinds[i % kinds.length], h = o.size ?? (kind === "bulb" ? 0.22 : 0.7);
    const P = (e: number, dy: number) => [x + ux * e, top - dy, z + uz * e];
    if (kind === "pennant") flat([P(-h * 0.36, 0), P(h * 0.36, 0), P(0, h)], c);
    else if (kind === "kite") { flat([P(0, 0), P(h * 0.42, h * 0.4), P(0, h), P(-h * 0.42, h * 0.4)], c); flat([P(-0.05, h), P(0.05, h), P(0.16, h * 1.7)], o.colors[(i + 1) % o.colors.length]); }
    else {
      const lit = kind !== "float";
      if (lit) s.aux.set(0, 0, -6);
      bead(s, x, top - h / 2, z, kind === "lantern" ? h * 0.4 : h * 0.5, h / 2, c, lit);
      if (lit) s.aux.set(0, 0, -1);
    }
  }
}
// A string across a street on a post at either kerb, in the frame tools/dress/kit.ts gantry gives:
// its posts stand at local z of -half and +half, and the wire leaves them `top` m over the pavement.
// The lowest thing on it has to stay 5.5 m over the road.
export function stringAcross(s: Batch, half: number, top: number, post: number, o: CityString) {
  for (const z of [-half, half]) { pavementObstacle(0, z, 0.15); s.cyl(0, CURB_H + top / 2, z, 0.08, top, post, 6); }
  cityString(s, 0, CURB_H + top - 0.1, -half, 0, CURB_H + top - 0.1, half, o);
  overhead(-0.5, -half + 0.4, 0.5, half - 0.4, true);
}

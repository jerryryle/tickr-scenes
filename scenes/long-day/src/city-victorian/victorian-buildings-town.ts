// What the scene keeps as code of src_world/designs/themes/victorian-buildings-town.ts, which says
// what it draws: what is drawn most often, what other modules use, and what the design tables have no
// form for.
import { Batch } from "../geom.ts";

// The palette: stock brick, red brick, stucco, Portland stone, slate, soot, cast iron painted
// green or black, gilt, and the gas lamps' warm light.
export const VIC = {
  stock: 0xb8a27a, red: 0x8e3b2a, stucco: 0xdcd2b8, stone: 0xd2c7ac, slate: 0x4a5058, soot: 0x3a3632,
  iron: 0x23302a, black: 0x1c1d20, green: 0x2e4a36, maroon: 0x6a1f2a, navy: 0x24324e, gilt: 0xc9a44a,
  timber: 0x6a4a30, cream: 0xefe6cf, lamp: 0xffd27a, chimneyPot: 0xa8583a, glass: 0x2a3440,
  slateDark: 0x3c4148, lead: 0x6a7078, brickDark: 0x6a3024, oak: 0x7a5434, coal: 0x222226, canvas: 0xd8ceb4,
  bronze: 0x3e5e4a, copper: 0x5e9a84, gravel: 0xbcae8e, flag: 0x9c968a, white: 0xeee8da, sack: 0xb8a078,
};
// A gas flame's tag (aux z): glass drawn with it glows a dim orange after dark (facade.ts), where
// another city's lamp heads (aux z -2) glow a bright white.
export const VIC_GASLIGHT = -5;

// ---- helpers ----------------------------------------------------------------------------------
// A quad of two flat triangles, corners in order round it, facing `face` (one of them dropped where
// two corners meet, as at a hip's end).
export type VicP3 = [number, number, number];
export function vicQuad(s: Batch, a: VicP3, b: VicP3, c: VicP3, d: VicP3, col: number, face: [number, number, number]) {
  const area = (p: VicP3, q: VicP3, r: VicP3) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); };
  if (area(a, b, c) > 1e-5) s.tri(...a, ...b, ...c, col, face);
  if (area(a, c, d) > 1e-5) s.tri(...a, ...c, ...d, col, face);
}

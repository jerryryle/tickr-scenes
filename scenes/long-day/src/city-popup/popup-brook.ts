// What the scene keeps as code of src_world/designs/themes/popup-brook.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import { KG } from "./popup-palette.ts";
import type { Batch } from "../geom.ts";

// m: the half widths of its bank and its water, and how far its middle wanders from the middle line.
export const PT_BANK = 4.1, PT_WATER = 3.0;
// Where the brook comes into the town and leaves it: it runs along x = `x`, and the town is between `n` and `s`.
export const PT_BROOK_LINE = { x: 639, n: -720, s: 678 };
// The brook's share of a 12 m cell of the outskirts (popup-build.ts ppOutskirtCell), a strip of bank and
// water that wanders east of its line and back as it goes from the town.
export function ptBrookCell(g: Batch, x: number, z: number, wx: number, wz: number) {
  const L = PT_BROOK_LINE;
  if (Math.abs(wx - L.x - 3) > 6 || (wz > L.n && wz < L.s)) return;
  const mid = (Z: number) => L.x + 3 * (1 - Math.cos((Z < 0 ? L.n - Z : Z - L.s) / 11)) - wx + x + 6;
  for (let i = 0; i < 4; i++) {
    const Z0 = i * 3, a = mid(wz - 6 + Z0), b = mid(wz - 3 + Z0);
    for (const [l, r, col] of [[-PT_BANK, -PT_WATER, KG.lime], [-PT_WATER, PT_WATER, KG.blue], [PT_WATER, PT_BANK, KG.lime]]) {
      g.tri(a + l, -0.06, z + Z0, b + r, -0.06, z + Z0 + 3, a + r, -0.06, z + Z0, col); g.tri(a + l, -0.06, z + Z0, b + l, -0.06, z + Z0 + 3, b + r, -0.06, z + Z0 + 3, col);
    }
  }
}

// What the scene keeps as code of src_world/designs/themes/sketch-build.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import { hash2 } from "../rng.ts";
import { InkBatch, skHash } from "../sketch.ts";

// A 12 m cell of the sketch city's outskirts at (x, z) in its tile (its middle (wx, wz) in the
// city), drawn as the country road near it draws its land (countryworld.ts skCell): its field's
// furrows one way or the other (a third of the fields), stubble, or a meadow's tufts (a field 48 m by
// 36 m, its kind hashed from its place).
export function skOutskirtCell(k: InkBatch, x: number, z: number, wx: number, wz: number, seed: number) {
  const y = -0.09, kind = [0, 1, 2, 2, 3, 3][Math.floor(hash2(Math.floor(wx / 48), Math.floor(wz / 36), seed, 0x5cf) * 6)];
  if (kind === 0) for (let d = 1.5; d < 12; d += 3) k.seg(x + 0.1, y, z + d, x + 11.9, y, z + d);
  else if (kind === 1) for (let d = 1.5; d < 12; d += 3) k.seg(x + d, y, z + 0.1, x + d, y, z + 11.9);
  else for (let i = 0, n = kind === 2 ? 26 : 6; i < n; i++) {
    const px = x + 12 * skHash(wx + i * 0.37, wz), pz = z + 12 * skHash(wz + i * 1.71, wx);
    if (kind === 2) k.seg(px, y, pz, px + 0.05, y + 0.22, pz);
    else { k.seg(px, y, pz, px - 0.12, y + 0.3, pz); k.seg(px, y, pz, px + 0.13, y + 0.27, pz); }
  }
}

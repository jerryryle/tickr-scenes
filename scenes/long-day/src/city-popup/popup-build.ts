// What the scene keeps as code of src_world/designs/themes/popup-build.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import { ptBrookCell } from "./popup-brook.ts";
import { PRD_FIELDS } from "./popup-road.ts";
import { Batch } from "../geom.ts";
import { toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";

// A 12 m cell of Storybrook's outskirts at (x, z) in its tile (its middle (wx, wz) in the city): its
// share of a field's construction-paper panel, as the road in has them (popup-road.ts prdField). A
// field is 48 m by 36 m, as the other towns' are; three in four are a panel in one of the road's
// paper colours, the rest left as the green table. A panel stops 1.5 m short of its field's edges,
// so green shows between fields, and each of its corners strays by up to 1.2 m, keyed to the
// corner's place in the city so the cells of one panel meet and its outline comes out crooked.
// The brook crosses the outskirts too, in from the north and out to the south in line with its blocks
// (popup-brook.ts PT_BROOK_LINE).
export function ppOutskirtCell(g: Batch, x: number, z: number, wx: number, wz: number, seed: number) {
  const fx = Math.floor(wx / 48), fz = Math.floor(wz / 36);
  ptBrookCell(g, x, z, wx, wz);
  if (hash2(fx, fz, seed, 0xf1f) > 0.75) return;
  const col = PRD_FIELDS[Math.floor(hash2(fx, fz, seed, 0xf20) * PRD_FIELDS.length)];
  const X0 = wx - 6, Z0 = wz - 6, F = [fx * 48, fz * 36, fx * 48 + 48, fz * 36 + 36];
  // (A corner at (cx, cz) in the city, pulled in where it is on the field's edge, then strayed.)
  const at = (cx: number, cz: number): [number, number, number] => {
    const ix = cx <= F[0] + 0.01 ? 1.5 : cx >= F[2] - 0.01 ? -1.5 : 0, iz = cz <= F[1] + 0.01 ? 1.5 : cz >= F[3] - 0.01 ? -1.5 : 0;
    const jx = (hash2(Math.round(cx), Math.round(cz), seed, 0xf21) - 0.5) * 2.4, jz = (hash2(Math.round(cx), Math.round(cz), seed, 0xf22) - 0.5) * 2.4;
    return [cx + ix + jx - wx + x + 6, -0.09, cz + iz + jz - wz + z + 6];
  };
  const a = at(X0, Z0), b = at(X0 + 12, Z0), d = at(X0 + 12, Z0 + 12), e = at(X0, Z0 + 12);
  g.tri(...a, ...d, ...b, col); g.tri(...a, ...e, ...d, col);
}
// A point of the frame being drawn in its tile, to the centimetre: a card's paper tone is keyed by
// where it stands (popup-craft.ts pcfSheet), so a thing drawn by the rules and from its file comes
// out the same.
export function popupTilePt(x: number, z: number): [number, number] {
  const [tx, tz] = toTile(x, z);
  return [Math.round(tx * 100) / 100, Math.round(tz * 100) / 100];
}

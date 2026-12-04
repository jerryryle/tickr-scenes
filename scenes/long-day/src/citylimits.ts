// The city's limits and gate slots, apart from the city builder (city.ts) so that the modules
// below it can read them without importing it.
import { BLOCK, STREET } from "./grid.ts";
import type { CGate } from "./citygraph.ts";
import type { CityStyle } from "./styles.ts";

// City limits: the city is the square of blocks [CITY_LO, CITY_HI] on both axes, ringed by RING
// blocks of countryside (the highway's own land takes over beyond). Its streets are those beside
// at least one block of the city, so the outermost ones run round its edge. The highway leaves
// and enters through gates: perimeter nodes with a street running straight out of town (the gate
// street), where the country road begins (country.ts). The way in is on one of GATE_SLOTS (three a
// side), chosen by the city's seed before the town is laid out; the ways out are wherever the
// town's own streets meet its edge (tools/citygen.ts trimToOutline), in its graph's gates.
export let CITY_LO = -12, CITY_HI = 11;
export interface Gate { ix: number; iz: number; dir: number }   // a gate slot: the perimeter node, and the way out of town
export const GATE_SLOTS: Gate[] = [];
// The generator's city size by how long a stay it is laid out for: 24 blocks square for 20
// minutes or more, 18 from 10, 12 below that. Catalogue cities (cityfile.ts) were all drafted at
// 24, and the scene keeps that size whatever its cityMinutes; tests of the generator set others.
export function setCityLimits(cityMinutes: number) {
  const half = cityMinutes >= 20 ? 12 : cityMinutes >= 10 ? 9 : 6, at = Math.round(half * 0.58);
  CITY_LO = -half; CITY_HI = half - 1;
  GATE_SLOTS.length = 0;
  for (const g of [-at, 0, at]) GATE_SLOTS.push({ ix: CITY_HI + 1, iz: g, dir: 0 }, { ix: g, iz: CITY_LO, dir: 1 }, { ix: CITY_LO, iz: g, dir: 2 }, { ix: g, iz: CITY_HI + 1, dir: 3 });
}
setCityLimits(30);
export const insideCity = (bx: number, bz: number) => bx >= CITY_LO && bx <= CITY_HI && bz >= CITY_LO && bz <= CITY_HI;
// Distance in blocks (Chebyshev) from block (bx, bz) to the city; 0 inside.
export const cityDistance = (bx: number, bz: number) => Math.max(CITY_LO - bx, bx - CITY_HI, CITY_LO - bz, bz - CITY_HI, 0);
// A gate street's outer end, where the country road starts (centre line), and the way out.
export function gateEnd(g: CGate): { x: number; z: number; h: number } {
  return { x: g.x - [1, 0, -1, 0][g.dir] * STREET / 2, z: g.z - [0, -1, 0, 1][g.dir] * STREET / 2, h: g.dir * Math.PI / 2 };
}
// (The same for a gate slot's: the way in, which the road in arrives at before the town is built.)
export function gateEndSlot(g: Gate): { x: number; z: number; h: number } {
  const d = BLOCK - STREET / 2;
  return { x: g.ix * BLOCK + STREET / 2 + [1, 0, -1, 0][g.dir] * d, z: g.iz * BLOCK + STREET / 2 + [0, -1, 0, 1][g.dir] * d, h: g.dir * Math.PI / 2 };
}

// Elevated rail over some east-west streets (metro); cable car tracks down some north-south
// streets (coastal). Both are functions of the grid so the moving trains find them.
const elevatedRow = (cz: number) => (((cz % 4) + 4) % 4) === 1;
export const cableColumn = (cx: number) => (((cx % 3) + 3) % 3) === 1;
// The rows an elevated line runs along in a metro city: every fourth row, but never within a block
// of a gate's row on the east or west side (the line runs straight out of town both ways, and
// there it would run out over or right beside the highway).
export function elevatedLine(style: CityStyle, cz: number) {
  return !!style.elevated && elevatedRow(cz) && cz >= CITY_LO && cz <= CITY_HI && !GATE_SLOTS.some((g) => (g.dir === 0 || g.dir === 2) && Math.abs(g.iz - cz) <= 1);
}

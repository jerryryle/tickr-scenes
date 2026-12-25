// This tool keeps a catalogue city's hanging blade signs (citykit.ts bladeSign) clear of its
// buildings. A facility's block has one on each side, and one whose post, arm or panel would stand
// in an awning, a cornice, a porch, a street tree or a door's way slides along its side to the nearest
// place that is clear of everything drawn there, of the doors and of a stand's counter. The place goes
// into the block's bladeSigns row in the city's contents file (its `along`), and a sign that hangs
// clear at the kit's own place (BLADE_A) needs none. A side with no clear place, such as one that is
// all under a canopy, gets no sign. Run tools/clearstops.ts afterwards, since the
// street's trees and furniture keep off the signs.
// Args: a city's id [--dry], or --list (every catalogue city's id, one a line).
import { doorsOf } from "./doorprobe.ts";
import { cityBatches } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { BLADE_A, bladeAlong } from "../src/citykit.ts";
import { CITY_HI, CITY_LO } from "../src/citylimits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import { siteLayout } from "../src/facilities.ts";
import { BLOCK, CURB_H } from "../src/grid.ts";
import { frameApply } from "../src/placed.ts";
import { frontPt } from "../src/shapes.ts";
import { catalogue } from "../src/world.ts";
import { cityPath } from "./cityfiles.ts";
import { atDoorOf, workAreasOf } from "./stopareas.ts";

const gnProc = (globalThis as any).process, gnFs = gnProc.getBuiltinModule("node:fs");
// A sign slides at most this far (m), in steps of this, and hangs this far (m) clear of what is drawn.
const SLIDE_MAX = 20, SLIDE_STEP = 0.25, CLEAR = 0.12;
// Its post stands this far (m) from the edge of a delivery door.
const DOOR_ROOM = 0.5;
// The boxes it fills in its side's frame, over the pavement: [half its width along the side, out from, out to, y from, y to].
// (Its post, then its arm and panel: citykit.ts bladeSign.)
const PARTS = [[0.07, -0.32, -0.18, 0.12, 4.8], [0.07, -2.6, -0.18, 4.11, 4.75]];

const gnArg: string = gnProc.argv[2] ?? "", gnDry = gnProc.argv.includes("--dry"), gnCity = catalogue().find((c) => c.id === gnArg);
if (gnArg === "--list") for (const F of catalogue()) console.log(F.id);
else if (!gnCity) { console.error(`usage: clearsigns <city id> [--dry] | --list (no city ${gnArg})`); gnProc.exit(2); }
else {
  const plan = new CityPlan(gnCity.key, cityStyleOf(gnCity)), G = plan.graph, signs = [...plan.contents!.blocks].flatMap(([id, rows]) => rows.filter((r) => r.k === "bladeSigns").map((r) => ({ B: G.blocks[id], r })));
  // The triangles drawn at a sign's height round the signs' blocks, by the metre square of their middles.
  // (Tiles built without signs: cityBatches with no sign slots draws no blade.)
  const cells = new Map<string, Float32Array[]>(), done = new Set<string>();
  const tile = (cx: number, cz: number) => {
    if (done.has(`${cx},${cz}`) || cx < CITY_LO - 1 || cz < CITY_LO - 1 || cx > CITY_HI + 1 || cz > CITY_HI + 1) return;
    done.add(`${cx},${cz}`);
    const { solid } = cityBatches(plan, cx, cz, null), P = solid.view().pos, n = solid.mark() * 3;
    for (let i = 0; i < n; i += 9) {
      const t = P.slice(i, i + 9) as Float32Array;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < 9; k += 3) { t[k] += cx * BLOCK; t[k + 2] += cz * BLOCK; x0 = Math.min(x0, t[k]); x1 = Math.max(x1, t[k]); z0 = Math.min(z0, t[k + 2]); z1 = Math.max(z1, t[k + 2]); }
      for (let x = Math.floor(x0 / 2); x <= x1 / 2; x++) for (let z = Math.floor(z0 / 2); z <= z1 / 2; z++) { const key = `${x},${z}`, l = cells.get(key); if (l) l.push(t); else cells.set(key, [t]); }
    }
  };
  const atDoor = atDoorOf(plan), { along } = workAreasOf(plan), found = new Map<unknown, (number | null | false)[]>();
  let slid = 0, none = 0;
  for (const { B, r } of signs) {
    const at = r.at ?? [B.kx * BLOCK, B.kz * BLOCK, 0], F = { ox: at[0], oz: at[1], rot: at[2] }, tx = Math.floor(at[0] / BLOCK), tz = Math.floor(at[1] / BLOCK);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) tile(tx + dx, tz + dz);
    const base = plan.ground.blockBase(B.id) + CURB_H, doors = doorsOf(plan, B.kx, B.kz), L = siteLayout(plan, B.kx, B.kz), to: (number | null | false)[] = [0, 1, 2, 3].map((side) => {
      const O = frameApply(F, ...frontPt(side, 0, 0)), A = frameApply(F, ...frontPt(side, 1, 0)), N = frameApply(F, ...frontPt(side, 0, 1));
      // Whether anything drawn reaches into the sign's boxes at `a` along.
      const free = (a: number) => {
        const seen = new Set<Float32Array>();
        for (const m of [-0.3, -1.2, -2, -2.8]) {
          const [qx, qz] = frameApply(F, ...frontPt(side, a, m));
          for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) for (const t of cells.get(`${Math.floor(qx / 2) + ix},${Math.floor(qz / 2) + iz}`) ?? []) seen.add(t);
        }
        for (const t of seen) {
          const u = [0, 3, 6].map((k) => (t[k] - O[0]) * (A[0] - O[0]) + (t[k + 2] - O[1]) * (A[1] - O[1]) - a), v = [0, 3, 6].map((k) => (t[k] - O[0]) * (N[0] - O[0]) + (t[k + 2] - O[1]) * (N[1] - O[1])), y = [1, 4, 7].map((k) => t[k] - base);
          if (PARTS.some(([w, n0, n1, y0, y1]) => Math.max(...u) > -w - CLEAR && Math.min(...u) < w + CLEAR && Math.max(...v) > n0 - CLEAR && Math.min(...v) < n1 && Math.max(...y) > y0 && Math.min(...y) < y1 + CLEAR)) return false;
        }
        return true;
      };
      const now = bladeAlong(r, side) ?? BLADE_A, door = doors[side], f = B.sides[side], stand = L.kind === "stand" && L.side === side;
      const clear = (a: number) => {
        const [x, z] = frameApply(F, ...frontPt(side, a, -0.25));
        return !(door && Math.abs(along(f, x, z).a - door.a) < door.half + DOOR_ROOM) && !atDoor({ x, z, r: 0.4, kind: -1 }) && free(a);
      };
      if (clear(now)) return now === BLADE_A ? null : now;
      for (let k = 1; k * SLIDE_STEP <= SLIDE_MAX; k++) for (const s of [1, -1]) {
        const a = Math.round((BLADE_A + s * k * SLIDE_STEP) * 100) / 100, [x, z] = frameApply(F, ...frontPt(side, a, -0.25));
        if (stand && s < 0) continue;   // (a stand's counter lies before its sign along the side)
        const p = along(f, x, z);
        if (Math.abs(p.d - 0.25) > 0.3 || p.a < G.faceA0(f) + 1.5 || p.a > G.faceA1(f) - 1.5) continue;
        if (!clear(a)) continue;
        slid++;
        return a;
      }
      none++;
      return false;
    });
    found.set(r, to);
  }
  // Into the contents file: each block's bladeSigns row, in the order the plan lists the blocks.
  const path = cityPath(gnCity).replace(/\.ts$/, "-contents.ts"), lines: string[] = gnFs.readFileSync(path, "utf8").split("\n"), rows = [...plan.contents!.blocks.values()].flat().filter((r) => r.k === "bladeSigns");
  let n = 0;
  lines.forEach((l, i) => {
    if (!/^ {6}\["bladeSigns"/.test(l)) return;
    const q = recipeOf(JSON.parse(l.trim().replace(/,$/, ""))), r = rows.find((o) => JSON.stringify(o.at) === JSON.stringify(q.at))!, to = found.get(r)!;
    if (to.some((a) => a !== null)) q.along = to; else delete q.along;
    lines[i] = `      ${JSON.stringify(rowOf(q)).replace(/,/g, ", ")},`; n++;
  });
  if (n !== rows.length) throw new Error(`${gnCity.id}: ${n} sign rows in the file, ${rows.length} in the plan`);
  if (!gnDry) gnFs.writeFileSync(path, lines.join("\n"));
  console.log(`${gnCity.id}: ${signs.length * 4} signs, slid ${slid}, left out ${none}`);
}

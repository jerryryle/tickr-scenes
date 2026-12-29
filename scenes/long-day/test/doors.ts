// Test: a kerb facility's block has a front door for the driver on at least one side (tools/
// doorprobe.ts), and a park's stand or an industrial yard's container has one on its own side, so
// no load appears from, or vanishes into, thin air. A park with no building, such as Storybrook's
// Bandstand, has no door, and its loads go on the pavement (facilities.ts doorlessPark). The truck stops along a side with a door when
// it can reach one (journey.ts, a kerb stop's goals). Checks every other block of the city, of any
// shape, with at most one door a side.
// And that no door the facades paint is left showing within a metre of one (DOOR_CLASHES).
// The doors are worked out from the city's buildings, as the drafting tool does (its file's own
// left out), and each must be where the file lists it, with the same width, leaves and way in.
// (A flown town's are put there by tools/overposttown.ts, and only that nothing stands in front of them is checked.)
// (Fizzlebury's file is older than its buildings' door widths, so only its doors' places are checked.)
// Args (all optional): a catalogue city id (by default every catalogue city).
import { kerbDoors } from "../src/city.ts";
import { DOOR_CLASHES, doorsOf, sameDoorKind, trimmedOver } from "../tools/doorprobe.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { cityById } from "../src/visits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { doorlessPark, facilityAt, holdsNoStop, siteLayout } from "../src/facilities.ts";
{
  const proc = (globalThis as any).process;
  DOOR_CLASHES.out = [];
  let sides = 0;
  const errs: string[] = [], cities = proc.argv[2] ? [cityById(proc.argv[2])!] : catalogue();
  for (const head of cities) {
    const F = fileOf(head), filed = new CityPlan(F.key, cityStyleOf(F));
    const bare = new CityPlan(F.key, filed.style, filed.dressing, { ...F, blocks: F.blocks.map(({ doors: _d, ...b }) => b) });
    const j = { plan: bare };
    for (const blk of j.plan.graph.blocks) {
      const bx = blk.kx, bz = blk.kz;
      if (!blk.inCity || ((bx + bz) & 1) || holdsNoStop(j.plan, bx, bz) || doorlessPark(j.plan, bx, bz)) continue;   // (every other block; not one with no building, where no job goes, nor a park, which has no door: facilities.ts)
      const L = siteLayout(j.plan, bx, bz);
      if (L.kind !== "kerb" && L.kind !== "stand") continue;
      const ds = F.flown ? kerbDoors(filed, bx, bz) : doorsOf(j.plan, bx, bz), bare: number[] = [];
      let doored = 0;
      for (let side = 0; side < blk.sides.length; side++) {
        if (!j.plan.graph.hasFrontage(blk.sides[side])) continue;   // (a sliver between close intersections: no frontage)
        if (L.kind === "stand" && side !== L.side) continue;
        sides++;
        if (ds[side]) doored++; else bare.push(side);
        const fd = kerbDoors(filed, bx, bz)[side], d = ds[side];
        if (!!fd !== !!d || (fd && d && (Math.abs(fd.a - d.a) > 0.02 || Math.abs(fd.n - d.n) > 0.02 || Math.abs(fd.x - d.x) > 0.03 || Math.abs(fd.z - d.z) > 0.03 || fd.panel !== d.panel || Math.abs(fd.h - d.h) > 0.02 || (F.id !== "whimsy-fizzlebury" && !sameDoorKind(fd, d)))))
          if (errs.length < 10) errs.push(`${F.id} block ${bx},${bz} side ${side}: the file's door is not where its buildings put one (${fd ? fd.a.toFixed(2) : "none"} against ${d ? d.a.toFixed(2) : "none"})`);
      }
      for (const side of trimmedOver(filed, bx, bz)) if (errs.length < 10) errs.push(`${F.id} block ${bx},${bz} side ${side}: the city's trim stands in front of the door`);
      if (!doored && bare.length && errs.length < 10) errs.push(`${F.id}: no door: ${facilityAt(j.plan, bx, bz)} (${j.plan.district(bx, bz)}) block ${bx},${bz} sides ${bare.join(", ")}`);
    }
  }
  const clashes = DOOR_CLASHES.out;
  console.log(`doors: ${cities.length} cities, ${sides} block sides checked, ${errs.length} problems (a block without a door, or a door off its place or behind trim), ${clashes.length} beside a painted door`);
  for (const c of clashes.slice(0, 10)) errs.push(c);
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}

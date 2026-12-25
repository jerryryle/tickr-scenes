// This tool keeps every kerb stop's pavement clear in a catalogue city. It moves the street
// furniture, street trees, lamp posts and the whimsy towns' bunting poles out of the stretch the
// crew works on, and off the pavement right before a building's own door, and writes them into the city's files.
// tools/stopareas.ts works out a stop's work area, the pavement its crew needs. atDoorOf there finds what stands
// before a door. Each item found in either is moved along its pavement to
// the nearest place clear of every work area and door, of what else stands there, and of the driveways,
// kept-clear stretches and signs (citystreets.ts buildStreet's keep marks); one with nowhere within
// SHIFT_MAX goes. A street tree whose crown grows into another tree's or round a lamp moves the same way,
// and nothing moved comes to stand that close. Signal poles, stop signs and an elevated line's or a freeway's columns stay, and
// are reported. Run tools/tractorturns.ts again afterwards: the furniture bounds a tractor's turns.
// With --doors it redrafts the city's facility doors instead: each block's doors as its buildings
// put them with the file's own left out (tools/doorprobe.ts, as test/doors.ts checks them), since
// what stands on the pavement steers where a door goes. The clearing and the redrafting each move
// what the other reads, so they are run in turn (make clearstops, then make clearstops DOORS=1, each
// of which repacks the cities first) until both change nothing.
// Args: a city's id [--dry] [--doors], or --list (every catalogue city's id, one a line).
import { doorsOf, sameDoorKind } from "./doorprobe.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { FIELDS } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { PK } from "../src/cityprobes.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { atDoorOf, pavementOf, workAreasOf } from "./stopareas.ts";
import type { PavedItem } from "./stopareas.ts";
import { cityFileOfPlan, cityPath, fileDoorsOf, fileItem } from "./cityfiles.ts";

const csProc = (globalThis as any).process, csFs = csProc.getBuiltinModule("node:fs");
// An item is moved at most this far (m) along its pavement, in steps of this; and kept this far
// (m) clear of what else stands there, beyond both their radii.
const SHIFT_MAX = 20, SHIFT_STEP = 0.25, GAP = 0.3;
// Street trees' trunks stand this far (m) apart, about a crown's width (a crown is up to 2 m in radius),
// and a lamp this far from a trunk. In the pop-up town a lamp stands further off, so that its paper circle
// clears the tree's lollipop (popup-collage.ts kgLolly: up to 1.7 m round).
const TREE_TREE = 3.2, LAMP_TREE = 2, POP_LAMP_TREE = 2.4;
const FURNITURE_NAME = Object.fromEntries(Object.entries(PK).map(([k, v]) => [v, k])) as Record<number, string>;

const csArg: string = csProc.argv[2] ?? "", csDry = csProc.argv.includes("--dry"), csDoors = csProc.argv.includes("--doors");
const csCity = catalogue().find((c) => c.id === csArg);
if (csArg === "--list") for (const F of catalogue()) console.log(F.id);
else if (!csCity) { console.error(`usage: clearstops <city id> [--dry] [--doors] | --list (no city ${csArg})`); csProc.exit(2); }
else if (csDoors) {
  // Each facility block's doors are worked out from its buildings and written over the file's where
  // they differ. (A block's line is found by its place in the file's blocks, the plan's block order.)
  const F = csCity, file = fileOf(F), bare = new CityPlan(F.key, cityStyleOf(F), F.key, { ...file, blocks: file.blocks.map(({ doors: _d, ...b }) => b) });
  const path = cityPath(F), lines: string[] = csFs.readFileSync(path, "utf8").split("\n");
  const blockLines = lines.flatMap((l, i) => (/^ {4}\{ at: /.test(l) ? [i] : []));
  let changed = 0, doors = 0, kept = 0, dirty = false;
  const blocks = file.blocks.map((b) => ({ ...b }));
  bare.graph.blocks.forEach((B, i) => {
    // (A river block lists none, though houseboats lie along it.)
    const own = file.blocks[i].doors, has = B.water ? undefined : fileDoorsOf(bare, B.kx, B.kz), now = has ?? [];
    // (A facility block with none listed that now has some, as one whose site has become a kerb
    // stop, gets them added at its line's end.)
    if (!own) {
      if (!now.length) return;
      changed += now.length; blocks[i].doors = now; dirty = true;
      lines[blockLines[i]] = lines[blockLines[i]].replace(/ \},?$/, (m) => `, doors: ${fileItem(now)}${m}`);
      return;
    }
    doors += own.length;
    // (A site with no doors lists none, as a courthouse square set on a park: the file's writer
    // leaves the field out, tools/cityfiles.ts.)
    if (!has) {
      changed += own.length; delete blocks[i].doors; dirty = true;
      lines[blockLines[i]] = lines[blockLines[i]].replace(/, doors: \[[^\]]*\]/, "");
      return;
    }
    // (A door counts as moved as test/doors.ts judges it: more than 2 cm along or out, or another
    // panel, height, width, kind of leaves or way in. The centimetre a curved face's rounding gives is let be. Both doors here are
    // rounded to the centimetre, where the test sees the buildings' door unrounded, so 1.5 cm here
    // stands for the test's 2.)
    type D = (typeof now)[number];
    const same = (d: D | undefined, e: D | undefined) => !!d && !!e && Math.abs(d.a - e.a) <= 0.015 && Math.abs(d.n - e.n) <= 0.015 && d.panel === e.panel && Math.abs(d.h - e.h) <= 0.015 && sameDoorKind(d, e);
    const n = [0, 1, 2, 3, 4, 5, 6, 7].filter((side) => (own.some((d) => d.side === side) || now.some((e) => e.side === side)) && !same(own.find((d) => d.side === side), now.find((e) => e.side === side))).length;
    if (!n) return;
    changed += n;
    blocks[i].doors = now; dirty = true;
    lines[blockLines[i]] = lines[blockLines[i]].replace(/doors: \[[^\]]*\]/, `doors: ${fileItem(now)}`);
  });
  // The furniture is kept off the doors as they now are, as the file's writer keeps it (tools/
  // cityfiles.ts cityFileOfPlan, clearDoors), so that the file reads back as written.
  {
    const streets = cityFileOfPlan(new CityPlan(F.key, cityStyleOf(F), F.key, { ...file, blocks }), F.id, F.name).streets;
    const streetLines = lines.flatMap((l, i) => (/^ {4}\{ id: \d+, a: \d+, b: \d+/.test(l) ? [i] : []));
    streets.forEach((st, i) => {
      const was = file.streets[i].furniture ?? [], now = st.furniture ?? [];
      if (fileItem(was) === fileItem(now)) return;
      kept += was.filter((w) => !now.some((x) => fileItem(x) === fileItem(w))).length; dirty = true;
      lines[streetLines[i]] = now.length ? lines[streetLines[i]].replace(/furniture: \[.*\]/, `furniture: ${fileItem(now)}`) : lines[streetLines[i]].replace(/, furniture: \[.*\]/, "");
    });
  }
  if (!csDry && dirty) csFs.writeFileSync(path, lines.join("\n"));
  console.log(`${F.id}: doors redrafted ${changed} of ${doors}, furniture kept off them ${kept}`);
}
else {
  const F = csCity;
  const t0 = Date.now(), plan = new CityPlan(F!.key, cityStyleOf(F!)), G = plan.graph;
  // What stands on the pavements and where nothing may go, and the work areas (tools/stopareas.ts).
  const { groups, fixed, keep, streetOf } = pavementOf(plan), { zones, along, inZone } = workAreasOf(plan), atDoor = atDoorOf(plan);
  const inWay = (o: PavedItem) => inZone(o) || atDoor(o);
  // Moved where needed: each item in a work area or before a building's door, the shortest shift along its
  // pavement that clears every work area, every door and what else stands there.
  const placed: PavedItem[] = [...fixed, ...[...groups.values()].flat()];
  // Whether item o, a tree or a lamp, stands in the crown of a tree among qs, or has one of them in its own.
  const lampRoom = plan.style.theme?.id === "popup" ? POP_LAMP_TREE : LAMP_TREE, isTree = (o: PavedItem) => o.kind === PK.tree;
  const inCanopy = (o: PavedItem, qs: PavedItem[]) => (isTree(o) || o.kind === PK.lamp) && qs.some((q) => {
    const room = isTree(q) ? (isTree(o) ? TREE_TREE : lampRoom) : isTree(o) && q.kind === PK.lamp ? lampRoom : 0;
    return q !== o && Math.hypot(q.x - o.x, q.z - o.z) < room;
  });
  const moves = new Map<unknown, { dx: number; dz: number } | null>();
  for (const [key, g] of groups) {
    const crowded = g.some((o) => isTree(o) && inCanopy(o, placed));
    if (!g.some(inWay) && !crowded) continue;
    // A group shifts along the kerb's line at its first piece in the way, taken from the nearest
    // face. A bunting's other pole may stand on a pavement with no work area, nearer a cross street.
    const ref = Math.max(0, g.findIndex(inWay));
    let face = -1, fa = 0, fd = Infinity;
    // (What moves only off a tree or a door may stand by no work area: then the nearest face of any street.)
    const faces = g.some(inZone) ? zones.map((Z) => Z.face) : G.streets.flatMap((_, i) => [2 * i, 2 * i + 1]).filter((f) => {
      if (!G.hasFrontage(f)) return false;
      const m = G.facePt(f, (G.faceA0(f) + G.faceA1(f)) / 2, 0);
      return Math.hypot(m.x - g[ref].x, m.z - g[ref].z) < (G.faceA1(f) - G.faceA0(f)) / 2 + 10;
    });
    for (const f of faces) { const r = along(f, g[ref].x, g[ref].z); if (r.d < fd) { fd = r.d; face = f; fa = r.a; } }
    const P0 = G.facePt(face, fa - 0.5, 0), P1 = G.facePt(face, fa + 0.5, 0), tl = Math.hypot(P1.x - P0.x, P1.z - P0.z), tx = (P1.x - P0.x) / tl, tz = (P1.z - P0.z) / tl;
    // (Only what stands within reach of some shift can be in the way.)
    const others = placed.filter((q) => !g.includes(q) && Math.hypot(q.x - g[ref].x, q.z - g[ref].z) < SHIFT_MAX + 10);
    // The reference piece keeps to `face`. Every other piece keeps to whichever side of the same
    // street it stands on, which for a bunting's far pole is the other side.
    const pave = g.map((o, i) => {
      if (i === ref) return { f: face, d: fd };
      const near = along(face, o.x, o.z), far = along(face ^ 1, o.x, o.z);
      return near.d <= far.d ? { f: face, d: near.d } : { f: face ^ 1, d: far.d };
    });
    let got: { dx: number; dz: number } | null = null;
    for (let k = 1; k * SHIFT_STEP <= SHIFT_MAX && !got; k++) for (const s of [1, -1]) {
      const dx = tx * s * k * SHIFT_STEP, dz = tz * s * k * SHIFT_STEP, moved = g.map((o) => ({ ...o, x: o.x + dx, z: o.z + dz }));
      // Every piece must stay on its own pavement, as far out from the block's edge as it was and within its face.
      if (moved.some((o, i) => { const r = along(pave[i].f, o.x, o.z); return Math.abs(r.d - pave[i].d) > 0.3 || r.a < G.faceA0(pave[i].f) + 1.5 || r.a > G.faceA1(pave[i].f) - 1.5; })) continue;
      if (moved.some(inWay)) continue;
      if (moved.some((o) => others.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r + GAP) || keep.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r) || inCanopy(o, others))) continue;
      got = { dx, dz };
      g.forEach((o, i) => { o.x = moved[i].x; o.z = moved[i].z; });
      break;
    }
    if (!got) for (const o of g) placed.splice(placed.indexOf(o), 1);   // (It goes, so nothing need keep clear of it.)
    moves.set(key, got);
  }
  const blocked = fixed.filter((o) => inZone(o)).length, shut = fixed.filter(atDoor);
  // Into the files: furniture along its street (its `at`), a tree's or lamp's place in its row.
  const cityFile = cityPath(F), contentsFile = cityFile.replace(/\.ts$/, "-contents.ts");
  const lines: string[] = csFs.readFileSync(cityFile, "utf8").split("\n"), clines: string[] = csFs.readFileSync(contentsFile, "utf8").split("\n");
  let moved = 0, gone = 0;
  // (Each street's line in the city file, and its rows in the contents file.)
  const streetLine = new Map<number, number>();
  lines.forEach((l, i) => { const m = /^ {4}\{ id: (\d+), a: \d+, b: \d+/.exec(l); if (m && !streetLine.has(Number(m[1]))) streetLine.set(Number(m[1]), i); });
  const rowLine = new Map<string, number>();
  { let inStreets = false, id = -1, n = 0;
    clines.forEach((l, i) => {
      if (l.startsWith("  streets: {")) { inStreets = true; return; }
      if (inStreets && l.startsWith("  },")) { inStreets = false; return; }
      const m = inStreets ? /^ {4}(\d+): \[/.exec(l) : null;
      if (m) { id = Number(m[1]); n = 0; return; }
      if (inStreets && /^ {6}\[/.test(l)) rowLine.set(`${id}:${n++}`, i);
    }); }
  const dropLines = new Set<number>();
  for (const [key, mv] of moves) {
    if (typeof key === "string") {
      // Furniture: [kind, side, at] on its street, at = along - 9 (city.ts fileFurniture).
      const t = JSON.parse(key) as { street: number; kind: number; p: number; inward: number }, li = streetLine.get(t.street)!;
      const S = G.streets[t.street], axis = Math.abs(Math.atan2(Math.sin(S.h0 + Math.PI / 2), Math.cos(S.h0 + Math.PI / 2))) < 1e-9 ? 1 : 0, side = (t.inward < 0) === (axis === 1) ? "r" : "l";
      const m = /furniture: (\[.*\])/.exec(lines[li])!, list = JSON.parse(m[1]) as [string, string, number][];
      const at = Math.round((t.p - 9) * 100) / 100, i = list.findIndex(([k, s, a]) => k === FURNITURE_NAME[t.kind] && s === side && Math.abs(a - at) < 0.011);
      if (i < 0) { console.error(`${F!.id}: no ${FURNITURE_NAME[t.kind]} ${side} at ${at} on street ${t.street}`); continue; }
      if (mv) {
        // (Its shift along the street: the world shift on the street's own line.)
        const P = G.streetPt(t.street, 1, 0), Q = G.streetPt(t.street, 2, 0), sx = Q.x - P.x, sz = Q.z - P.z, sl = Math.hypot(sx, sz);
        list[i][2] = Math.round((list[i][2] + (mv.dx * sx + mv.dz * sz) / sl) * 100) / 100; moved++;
      } else { list.splice(i, 1); gone++; }
      // (The list is written back as tools/cityfiles.ts cityFileOfPlan writes it: it is in order
      // along the street, and a street with none left has no list.)
      list.sort((p, q) => p[2] - q[2] || (p[1] < q[1] ? -1 : 1));
      lines[li] = list.length ? lines[li].replace(/furniture: \[.*\]/, `furniture: ${JSON.stringify(list).replace(/,/g, ", ")}`) : lines[li].replace(/, furniture: \[.*\]/, "");
    } else {
      // A tree, lamp or bunting moves its row's x and z, tile-local in the street's tile. A lamp also
      // moves its head and a bunting its far pole.
      const [sid, n] = streetOf.get(key as Recipe)!, li = rowLine.get(`${sid}:${n}`)!;
      if (!mv) { dropLines.add(li); gone++; continue; }
      // (In the row's own frame, [x, z, turn] or none: the world shift turned back into it, placed.ts frameApply.)
      const row = JSON.parse(clines[li].replace(/,\s*$/, "")) as unknown[], k = row[0] === "lamp" || row[0] === "bunting" ? [3, 4, 5, 6] : [3, 4];
      if (FIELDS[row[0] as string][0] !== "x") {   // (A row with no x and z of its own, as most of the towns' own trees have none: its frame moves, in the world.)
        const at = row[1] as number[]; at[0] = Math.round((at[0] + mv.dx) * 100) / 100; at[1] = Math.round((at[1] + mv.dz) * 100) / 100;
        clines[li] = `      ${JSON.stringify(row).replace(/,/g, ", ")},`; moved++; continue;
      }
      const rot = Array.isArray(row[1]) ? (row[1] as number[])[2] : 0, c = Math.cos(rot), sn = Math.sin(rot);
      const lx = c * mv.dx - sn * mv.dz, lz = sn * mv.dx + c * mv.dz;
      for (const j of k) row[j] = Math.round(((row[j] as number) + (j % 2 ? lx : lz)) * 100) / 100;
      clines[li] = `      ${JSON.stringify(row).replace(/,/g, ", ")},`;
      moved++;
    }
  }
  if (!csDry) {
    csFs.writeFileSync(cityFile, lines.join("\n"));
    // (A street with no rows left is dropped, since tools/cityfiles.ts contentsRowsOf lists none.)
    const kept = clines.filter((_, i) => !dropLines.has(i));
    csFs.writeFileSync(contentsFile, kept.filter((l, i) => !(/^ {4}\d+: \[$/.test(l) && kept[i + 1] === "    ],") && !(l === "    ]," && /^ {4}\d+: \[$/.test(kept[i - 1] ?? ""))).join("\n"));
  }
  for (const o of shut) console.log(`${F!.id}: a fixed ${(o.by as Recipe | undefined)?.k ?? "thing"} stands before a building's door at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
  const zl = zones.reduce((a, Z) => a + Z.hi - Z.lo, 0), fl = zones.reduce((a, Z) => a + G.faceA1(Z.face) - G.faceA0(Z.face), 0);
  console.log(`${F!.id}: work areas ${(100 * zl / fl).toFixed(0)}% of their sides' length, ${groups.size} movable items in all`);
  console.log(`${F!.id}: ${zones.length} stop sides; moved ${moved}, removed ${gone} (no room within ${SHIFT_MAX} m), ${blocked} fixed things left in work areas (poles, posts, columns, trees in a block's own ground) (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}

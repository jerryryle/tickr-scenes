// A city as the journey plans it: its street graph, districts and facilities (CityPlan), drawn by
// city.ts.
import * as THREE from "three@0.187.0";
import { hash2 } from "./rng.ts";
import { recipeOf } from "./contents.ts";
import { unpackWorld } from "./worlddata.ts";
import type { Recipe } from "./contents.ts";
import { linkSignals } from "./signals.ts";
import { STYLES } from "./styles.ts";
import { cityName, cityByKey } from "./visits.ts";
import type { CityStyle } from "./styles.ts";
import type { Climate } from "./climate.ts";
import { interchangeClear, interchangeFace, interchangeOpen } from "./interchange.ts";
import type { ExitKind } from "./route.ts";
import { Frame, FW_OFF_K, FW_STRAIGHT } from "./freewaygeom.ts";
import type { FwCurve } from "./freewaygeom.ts";
import { elevatedLine } from "./citylimits.ts";
import { siteLayout } from "./facilities.ts";
import type { FacilityId } from "./facilities.ts";
import { graphOfFile } from "./cityfile.ts";
import type { CityFile, CityFileContents, CityFileDoor, CityFileLot, CityHead, CityLayout } from "./cityfile.ts";
import { decodeField, FLAT, HillGround } from "./ground.ts";
import type { Ground } from "./ground.ts";
import { BLOCK, STREET } from "./grid.ts";
import { deckGround, laneGround } from "./flight.ts";
import type { FlownTown } from "./flight.ts";
import { CityGraph } from "./citygraph.ts";
import type { CStreet } from "./citygraph.ts";
import { drain } from "./slices.ts";
import type { Steps } from "./slices.ts";
import { CityOutline } from "./outline.ts";
import { CITY_HI, CITY_LO, insideCity } from "./citylimits.ts";
import type { Gate } from "./citylimits.ts";

export type District = "downtown" | "commercial" | "residential" | "industrial" | "park";
const CORE_CELL = 14; // blocks between downtown cores
export const at0 = (i: number) => i * BLOCK + STREET / 2;   // (the grid's line i, as world x or z)
export const ROUND_NAMES = ["Market Roundabout", "Town Roundabout", "Elm Roundabout", "Mill Roundabout"];   // (a roundabout's, warped or organic)
// A city's whole file: its head with its layout, as given or else unpacked from the world asset
// (worlddata.ts). (Not kept on the head: a long day would come to hold every city's.)
export function fileOf(F: CityHead): CityFile {
  if (F.nodes && F.streets && F.blocks) return F as CityFile;
  const layout = unpackWorld("layouts", F.id);
  if (!layout) throw new Error(`city ${F.id}: no layout`);
  return { ...F, ...(JSON.parse(layout) as CityLayout) };
}
export class CityPlan {
  readonly name: string;
  climate: Climate | null = null;   // the city's season and weather (journey.ts), for the countryside round it
  // A catalogue city's file (cityfile.ts), when the seed is one's key: the city is read from it.
  // Without one (the drafting tool, and tests of the generator), the city is generated from the seed.
  // The catalogue's is its head (cityfile.ts CityHead); its layout is unpacked as its graph is
  // built and held only by `full`, for as long as the plan lives.
  readonly file: CityHead | null;
  private fullFile: CityFile | null = null;
  get full(): CityFile | null { return this.fullFile; }
  // `dressing`: its visit's dressing seed (visits.ts), which the parked cars along its kerbs and the
  // boats moored on its river hash; the city itself is the same whatever it is.
  // (`file`: the catalogue's by default; a test may give one of its own.)
  constructor(readonly seed: number, readonly style: CityStyle = STYLES.coastal, readonly dressing: number = seed, file: CityHead | null = cityByKey(seed) ?? null) { this.file = file; this.name = file?.name ?? cityName(seed, style); }
  // The street graph (citygraph.ts): built on first use, from the city's limits and gates.
  protected g: CityGraph | null = null;
  get graph(): CityGraph { return this.g ?? drain(this.graphJob()); }
  // Building it ahead, a few pieces at a time (slices.ts), so no one frame takes it all: the
  // journey has the next city's built this way while the truck is still in this one. Whatever is
  // left is done at first use. True once it is built.
  get planned() { return !!this.g; }
  prepare(pieces: number): boolean {
    if (this.g) return true;
    const J = this.graphJob();
    for (let i = 0; i < pieces; i++) if (J.next().done) return true;
    return false;
  }
  protected job: Steps<CityGraph> | null = null;
  private graphJob(): Steps<CityGraph> {
    if (!this.job) {
      const self = this;
      this.job = (function* () {
        try {
          const F = self.file ? fileOf(self.file) : null;
          // (A hill town's height field, decoded in pieces of its own before the graph is built. The
          // plan keeps the decoded grid on its ground and lets the text go.)
          const field = F?.format === 2 && F.field ? yield* decodeField(F.field) : undefined;
          if (F) { const { field: _text, ...rest } = F; self.fullFile = rest; }
          const G = F ? yield* graphOfFile(F) : yield* self.generate();
          if (F) { self.ol = self.outlineAt(F.outline.scale, !!F.outline.seaOff); if (F.outline.seaOff) self.shoreOl = self.ol; yield; yield* self.fileBlocks(G, F); self.g = G; }
          linkSignals(G);
          // (A hill town's ground, with its index: ground.ts. Built with the graph, before `g` is
          // read by anyone: it is set above in this same piece.)
          if (F?.format === 2) G.ground = self.groundOf = new HillGround(G, { seed: self.seed, field, coast: self.ol });
          return G;
        } finally { self.job = null; }   // (done, or thrown: a throw is thrown again at the next use, as it was)
      })();
    }
    return this.job;
  }
  // The town's outline: as the graph was cut to (outline, after the graph), or as first drawn
  // (shore: the sea's line, which the layout's districts ask before there is a graph).
  protected ol: CityOutline | null = null;
  protected shoreOl: CityOutline | null = null;
  // A city with no file is laid out by the drafting tools' generator (tools/generatedplan.ts);
  // the scene has none.
  protected *generate(): Steps<CityGraph> { throw new Error(`city ${this.seed}: no city file, and no generator in the scene`); }
  get outline(): CityOutline { void this.graph; return this.ol!; }
  // The city's ground (ground.ts): a hill town's, from its file's heights, or FLAT.
  private groundOf: Ground = FLAT;
  get ground(): Ground { void this.graph; return this.groundOf; }
  // A flown town (flight.ts), or null. Its people, doors and docks stand on `decks` and its traffic
  // rides `lanes`; in every other town both are the ground.
  get flown(): FlownTown | null { return this.file?.flown ?? null; }
  private decksOf: Ground | null = null; private lanesOf: Ground | null = null;
  get decks(): Ground { void this.graph; return this.decksOf ?? this.groundOf; }
  get lanes(): Ground { return this.lanesOf ??= this.flown ? laneGround(this.flown.lanes) : this.ground; }
  get shoreLine(): CityOutline { return this.shoreOl ??= this.outlineAt(1); }
  // The town's sea, as its file holds it (outline.ts).
  protected outlineAt(_scale: number, _seaOff = false): CityOutline { return new CityOutline(this.file?.sea ?? null); }
  // Whether the town has gate i (its graph's gates: 0 the way in, then the ways out).
  gateOpen(i: number): boolean { return !!this.graph.gates[i]; }
  // Whether the town has a river across it (tools/citygen.ts: its blocks are water).
  private river?: boolean;
  get hasRiver(): boolean { return this.river ??= this.graph.blocks.some((b) => b.water); }
  // Whether the town has water below its streets' level in view: a river, or the sea (outline.ts).
  get lowWater(): boolean { return this.hasRiver || this.outline.sea !== null; }
  // The shore: the stretches of the town's outer edge (citygraph.ts outer, the backs of its
  // outermost sidewalks) with the sea beyond them, each with the way out to sea (nx, nz).
  private shoreE: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number }[] | undefined;
  get shore() {
    if (this.shoreE) return this.shoreE;
    const out: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number }[] = [], O = this.outline, poly = this.graph.outer;
    if (O.sea !== null && poly) for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5) continue;
      let nx = -(bz - az) / L, nz = (bx - ax) / L;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, sea = (k: number) => O.inSea(mx + nx * k, mz + nz * k);
      if (!sea(10)) { nx = -nx; nz = -nz; if (!sea(10)) continue; }
      if (sea(-6)) continue;   // (out in the sea both ways: not the shore)
      out.push({ ax, az, bx, bz, nx, nz });
    }
    return this.shoreE = out;
  }
  // The road's height beside the point (x, z) of stretch e of the shore.
  shoreHeight(e: { nx: number; nz: number }, x: number, z: number): number {
    return this.ground.flat ? 0 : this.ground.at(x - e.nx, z - e.nz);
  }
  // Whether an avenue (a two-way street named one) downtown or in the shops has a planted median:
  // in about half of a city's avenues, the whole avenue alike (by its name), at least 50 m long,
  // not under an elevated line, cable car or freeway. (At least 50 m: a grid block.)
  avenueMedian(st: CStreet, district: District): boolean {
    if (st.oneway || !st.inCity || st.len < 50 || st.tags.elevated || st.tags.cable || st.tags.freeway || !/ Ave$/.test(st.name)) return false;
    if (district !== "downtown" && district !== "commercial") return false;
    let h = 0;
    for (let i = 0; i < st.name.length; i++) h = (h * 31 + st.name.charCodeAt(i)) | 0;
    return hash2(h, 0xa7e, this.seed, 1) < 0.5;
  }
  // The whimsy city's knitting works (the Victorian city's steam brewery, the sketch city's printing works) stands on the block nearest the middle of town (industrial ones first,
  // then shops) whose shape fits a dock site against a face the truck can drive along. worksBlock is its block
  // id, or -1 in any other city or when none fits.
  private worksId: number | undefined;
  get worksBlock(): number {
    if (this.worksId !== undefined) return this.worksId;
    this.worksId = -1;
    if (!this.style.theme) return -1;
    const G = this.graph, works = this.style.theme.landmark;
    // (A catalogue city's is where its file has the works.)
    if (this.file) return this.worksId = G.blocks.find((B) => this.facilities?.get((B.kx + 4096) * 1e7 + (B.kz + 5e6)) === works)?.id ?? -1;
    let best = Infinity;
    for (const B of G.blocks) {
      // (A themed city's may be on one of the grid's square blocks, its dock on the grid block's site:
      // CityTheme.squareWorks.)
      if (this.style.theme.squareWorks ? !B.inCity || B.water || B.park || !B.square || this.interchangeAt(B.kx, B.kz)
        : !B.inCity || B.water || B.park || B.square || !B.anchor || !G.drivable(B.anchor.face) || this.interchangeAt(B.kx, B.kz)) continue;
      const d = this.district(B.kx, B.kz), pen = d === "industrial" ? 0 : d === "commercial" ? 4 : d === "residential" ? 8 : 12;
      const c = pen + this.coreDistance(B.kx, B.kz) + hash2(B.kx, B.kz, this.seed, 0x4417) * 0.5;
      if (c < best) { best = c; this.worksId = B.id; }
    }
    return this.worksId;
  }
  // The town's plaza, a whole block of paving with a fountain and trees in place of buildings: the
  // most central block downtown or in the shops whose facility is at the kerb (no site laid out on
  // it), in a city without a Main Street town square. Its block id, or -1. A city that lists its
  // contents has its plaza where they put one, and `listedPlaza` gives it for a city drawn by the
  // rules in its place (tools/restyle.ts), so a change of facilities never moves it.
  private plazaId: number | undefined;
  listedPlaza: number | undefined;
  get plaza(): number {
    if (this.plazaId !== undefined) return this.plazaId;
    this.plazaId = -1;
    if (this.style.townSquare) return this.plazaId;
    const G = this.graph;
    if (this.listedPlaza !== undefined) return this.plazaId = this.listedPlaza;
    if (this.contents) { for (const [id, rs] of this.contents.blocks) if (rs.some((r) => r.k === "plaza")) return this.plazaId = id; return this.plazaId; }
    let best = Infinity;
    for (const B of G.blocks) {
      if (!B.inCity || B.water || B.park || B.area < 1200 || B.area > 4000) continue;
      const d = this.district(B.kx, B.kz);
      if (d !== "downtown" && d !== "commercial") continue;
      if (this.interchangeAt(B.kx, B.kz) || siteLayout(this, B.kx, B.kz).kind !== "kerb") continue;
      const c = this.coreDistance(B.kx, B.kz) + hash2(B.kx, B.kz, this.seed, 0x91a) * 0.3;
      if (c < best) { best = c; this.plazaId = B.id; }
    }
    return this.plazaId;
  }
  // Whether a waterfall stands in the town (falls.ts draws it; a creek is none), so its air is clear further off than
  // elsewhere (longday.ts FALLS_HAZE).
  private falls: boolean | null = null;
  get hasFalls(): boolean {
    return this.falls ??= !this.ground.flat && !!this.contents && [...this.contents.blocks.values()].some((rs) => rs.some((r) => r.k === "falls" && !r.creek));
  }
  // How this city's streets were laid out, as its file says: the old square grid, one bent out of
  // square, or an organic town (tools/citygen.ts).
  get layout(): "grid" | "warp" | "organic" { return this.file?.layout ?? "grid"; }
  // How the town's outline was cut, as its file has it (the generator's own: tools/generatedplan.ts).
  get outlineCut(): { scale: number; seaOff: boolean } { return { scale: this.file?.outline.scale ?? 1, seaOff: !!this.file?.outline.seaOff }; }
  // The elevated lines: each the row it leaves town by to the west and to the east (ElevatedReach
  // runs it on from there), and its way through town from west to east (the trains): along the
  // streets tagged for it (straight along its row on a grid, bowed in an organic town).
  get elevatedLines(): { w: number; e: number; pts: [number, number][] }[] {
    if (this.elLines) return this.elLines;
    // (Each line's streets, from its west end, the end nearest its row's on the west edge.)
    const out: { w: number; e: number; pts: [number, number][] }[] = [], G = this.graph, row = (v: number) => Math.round((v - STREET / 2) / BLOCK);
    const sts = G.streets.filter((st) => st.inCity && st.tags.elevated), arms = new Map<number, number[]>();
    for (const st of sts) for (const n of [st.n0, st.n1]) arms.set(n, [...(arms.get(n) ?? []), st.id]);
    for (let r = CITY_LO; r <= CITY_HI; r++) {
      if (!this.style.elevated || !elevatedLine(this.style, r)) continue;
      let n = -1, bd = BLOCK;
      for (const [k, l] of arms) if (l.length === 1) { const N = G.nodes[k], d = Math.hypot(N.x - at0(CITY_LO), N.z - at0(r)); if (d < bd) { bd = d; n = k; } }
      const pts: [number, number][] = [], seen = new Set<number>();
      for (let prev = -1; n >= 0;) {
        pts.push([G.nodes[n].x, G.nodes[n].z]);
        const next = (arms.get(n) ?? []).find((id) => id !== prev && !seen.has(id));
        if (next === undefined) break;
        seen.add(next); prev = next; const st = G.streets[next]; n = st.n0 === n ? st.n1 : st.n0;
      }
      if (pts.length > 1) out.push({ w: row(pts[0][1]), e: row(pts[pts.length - 1][1]), pts });
    }
    return this.elLines = out;
  }
  private elLines: { w: number; e: number; pts: [number, number][] }[] | null = null;
  // The sides (-1 west, 1 east) an elevated line runs on out of town from row cz.
  elevatedSides(cz: number): number[] { return this.elevatedLines.flatMap((l) => [...(l.w === cz ? [-1] : []), ...(l.e === cz ? [1] : [])]); }
  // The block with key (bx, bz), its face on side `side`, and that face's frontage point.
  blockOf(bx: number, bz: number) { return this.graph.block(bx, bz); }
  face(bx: number, bz: number, side: number) { const b = this.graph.block(bx, bz); return b ? b.sides[side] ?? -1 : -1; }
  // How far along its face a block's site frontage is past the grid's (siteLayout's a, 9 to 51
  // on a grid block): 0 on the grid's own blocks, the anchor's offset on others.
  siteDelta(bx: number, bz: number) { const b = this.graph.block(bx, bz); return b && !b.square && b.anchor ? b.anchor.delta : 0; }
  // The gate whose street line the freeway runs along, if the city has one (freeway.ts).
  get freeway(): Gate | null { return this.file?.freeway?.gate ?? null; }
  get freewayMerge(): boolean { return !!this.freeway && !!this.file?.freeway?.merge; }
  // The kind of off-ramp its interchange has.
  protected exitKind(): ExitKind { return this.file?.freeway?.exit ?? "helix"; }
  // Where the truck comes off the freeway (interchange.ts), in a city it takes it into: the block
  // on the right a couple of blocks in (the grid's key), the side of it along the freeway, the node
  // the off-ramp leaves past and the way in, and the kind of off-ramp: a loop in that block, or
  // a slip ramp down beside the freeway across it and the next two (one superblock).
  private ic: { bx: number; bz: number; side: number; ix: number; iz: number; dir: number; kind: ExitKind } | null | undefined;
  get interchange() {
    if (this.ic !== undefined) return this.ic;
    const g = this.freeway;
    if (!g || !this.freewayMerge) return (this.ic = null);
    const d = (g.dir + 2) % 4, ix = g.ix + [1, 0, -1, 0][d] * FW_OFF_K, iz = g.iz + [0, -1, 0, 1][d] * FW_OFF_K;
    const [bx, bz] = d === 0 ? [ix, iz] : d === 2 ? [ix - 1, iz - 1] : d === 1 ? [ix, iz - 1] : [ix - 1, iz];
    const kind: ExitKind = this.exitKind();
    return (this.ic = { bx, bz, side: [0, 2, 1, 3][d], ix, iz, dir: d, kind });
  }
  // The interchange's block: the grid's own, or the superblock it is part of.
  private icKey: [number, number] | null | undefined;
  interchangeAt(bx: number, bz: number) {
    const c = this.interchange;
    if (!c) return false;
    if (this.icKey === undefined) {
      const P = this.graph.facePt(interchangeFace(this), 30, 21), b = this.graph.blockAt(P.x, P.z);
      this.icKey = b ? [b.kx, b.kz] : null;
    }
    return !!this.icKey && this.icKey[0] === bx && this.icKey[1] === bz;
  }
  // On the freeway's street beside the interchange (the chunk's street along `axis`): where along
  // it (street-local) the deck's parapet opens for the off-ramp (and on which side, as
  // buildFreewayStreet's k), and where the way down crosses the sidewalk (no bents there).
  interchangeStreet(axis: number, cx: number, cz: number): { open: [number, number]; clear: [number, number]; k: number; gantry: number | null; face: number } | null {
    const c = this.interchange;
    if (!c) return null;
    // The street from the node before the interchange's (the deceleration lane starts there) and
    // from its own: each in the chunk of the node it leaves (heading east or south) or arrives at.
    const d = c.dir, [dx, dz] = [[1, 0], [0, -1], [-1, 0], [0, 1]][d];
    for (const back of [1, 0, -1, -2]) {
      const ix = c.ix - dx * back, iz = c.iz - dz * back;
      const [sx, sz, sa] = d === 0 ? [ix, iz, 0] : d === 2 ? [ix - 1, iz, 0] : d === 1 ? [ix, iz - 1, 1] : [ix, iz, 1];
      if (sx !== cx || sz !== cz || sa !== axis) continue;
      const off = back * BLOCK, at = (a: number) => (d === 0 || d === 3 ? 9 + a + off : 69 - a - off);
      const span = (a0: number, a1: number): [number, number] => [Math.max(0, Math.min(at(a0), at(a1))), Math.min(BLOCK, Math.max(at(a0), at(a1)))];
      const cl = span(...interchangeClear(c.kind));
      const op = interchangeOpen(), g = at(op[0] + 4);
      // (The exit's gantry where its lane opens, facing the traffic coming along it.)
      const o = span(op[0], op[1]);
      return { open: o[1] > o[0] ? o : [-99, -99], clear: cl[1] > cl[0] ? cl : [-99, -99], k: d === 0 || d === 3 ? -1 : 1,
        gantry: g > 1 && g < BLOCK - 1 ? g : null, face: d === 0 || d === 3 ? -1 : 1 };
    }
    return null;
  }
  // The freeway's curve, if it may have one (whatever the layout), and if it has one (an organic town).
  protected fwc: FwCurve | null | undefined;
  protected fwCurveOf(): FwCurve | null { if (this.fwc === undefined) this.fwc = this.file?.freeway?.curve ?? null; return this.fwc; }
  get fwCurve(): FwCurve | null { return this.freeway && this.layout === "organic" ? this.fwCurveOf() : null; }
  private fwFrame: Frame | null | undefined;
  get freewayFrame(): Frame | null { if (this.fwFrame === undefined) this.fwFrame = this.freeway ? Frame.ofCity(this, this.freeway) : null; return this.fwFrame; }
  // Whether the street leaving node (ix, iz) along axis (0: east, 1: south) is under the freeway.
  freewayStreet(axis: number, ix: number, iz: number) {
    const g = this.freeway;
    if (!g || !insideCity(ix, iz)) return false;
    const on = axis === 0 ? (g.dir === 0 || g.dir === 2) && iz === g.iz : (g.dir === 1 || g.dir === 3) && ix === g.ix;
    // (In an organic town only along its straight, through the grid's patch: on round its curve,
    // its own streets carry it, tagged.)
    if (!on || !this.fwCurve) return on;
    const I = [[-1, 0], [0, 1], [1, 0], [0, -1]][g.dir], al = (x: number, z: number) => (x - g.ix) * I[0] + (z - g.iz) * I[1];
    const a0 = al(ix, iz), a1 = axis === 0 ? al(ix + 1, iz) : al(ix, iz + 1);
    return Math.min(a0, a1) >= 0 && Math.max(a0, a1) <= FW_STRAIGHT;
  }

  // Smooth value noise on a grid of `scale` blocks, in [0, 1).
  private noise(bx: number, bz: number, scale: number, salt: number) {
    const gx = bx / scale, gz = bz / scale, ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = gx - ix, fz = gz - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const h = (x: number, z: number) => hash2(x, z, this.seed, salt);
    const a = h(ix, iz) + (h(ix + 1, iz) - h(ix, iz)) * sx;
    const b = h(ix, iz + 1) + (h(ix + 1, iz + 1) - h(ix, iz + 1)) * sx;
    return a + (b - a) * sz;
  }

  // Where block (bx, bz) is, in blocks (a block's middle at bx + 0.5): its centroid once the street
  // graph has its blocks (a bowed, merged or cut block's middle isn't its old grid cell's), else
  // the grid cell's middle (for the layout, which asks before there is a graph).
  private blockPos(bx: number, bz: number): [number, number] {
    const B = this.g?.block(bx, bz);
    return B ? [(B.cx - 9) / BLOCK, (B.cz - 9) / BLOCK] : [bx + 0.5, bz + 0.5];
  }

  // Distance in blocks to the nearest downtown core (one jittered core per CORE_CELL square).
  coreDistance(bx: number, bz: number) { const [ux, uz] = this.blockPos(bx, bz); return this.coreDistanceAt(ux, uz); }
  // The same from a point in blocks (x / BLOCK).
  private coreDistanceAt(ux: number, uz: number) {
    const cx = Math.floor(ux / CORE_CELL), cz = Math.floor(uz / CORE_CELL);
    let best = Infinity;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const gx = cx + dx, gz = cz + dz;
        const px = (gx + 0.25 + 0.5 * hash2(gx, gz, this.seed, 21)) * CORE_CELL;
        const pz = (gz + 0.25 + 0.5 * hash2(gx, gz, this.seed, 22)) * CORE_CELL;
        best = Math.min(best, Math.hypot(ux - px, uz - pz));
      }
    return best;
  }

  // A block's district, judged where the block actually is (blockPos): how far its middle is from
  // the core, whether it's by the sea, the industrial noise there. (The dice for parks and mixes
  // are the block's own, by its key.) Cached once the graph is in: every lot, car and vignette asks.
  // (A catalogue city's are its file's, by block key, with its facilities: fileBlocks.)
  private districts = new Map<number, District>();
  private facilities: Map<number, FacilityId> | null = null;
  private lotsOf = new Map<number, CityFileLot[]>();
  private doorsOf = new Map<number, CityFileDoor[]>();
  // A city that lists its contents: each block's items, and the streets' and the countryside's by
  // the tile each stands in (contents.ts). Null for a city drawn by the rules.
  // (rowStreet: in a hill town, the street each of the streets' items belongs to, for its drape:
  // city.ts cityBatches.)
  contents: { blocks: Map<number, Recipe[]>; tiles: Map<string, Recipe[]>; streets: Map<number, Recipe[]>; outskirts: Recipe[]; rowStreet: Map<Recipe, number> } | null = null;
  private *fileBlocks(G: CityGraph, F: CityFile): Steps<void> {
    this.facilities = new Map();
    // (A city's contents as its contents file lists them, packed into the scene: unpacked here,
    // when the city is planned.)
    const packed = F.contents ? null : unpackWorld("contents", F.id), listed = F.contents ? F.contents() : packed ? JSON.parse(packed) as CityFileContents : null;
    if (listed) {
      yield; const C = this.contents = { blocks: new Map<number, Recipe[]>(), tiles: new Map<string, Recipe[]>(), streets: new Map(F.streets.map((st) => [st.id, (listed.streets[st.id] ?? []).map(recipeOf)])), outskirts: listed.outskirts.map(recipeOf), rowStreet: new Map<Recipe, number>() };
      if (F.format === 2) for (const [id, rs] of C.streets) for (const r of rs) C.rowStreet.set(r, id);
      for (const r of [...[...C.streets.values()].flat(), ...C.outskirts]) {
        const t = r.t as [number, number], key = `${t[0]},${t[1]}`;
        let a = C.tiles.get(key); if (!a) C.tiles.set(key, a = []); a.push(r);
      }
      yield;
    }
    if (F.flown) {
      const deck = new Array<number>(G.blocks.length).fill(0);
      F.blocks.forEach((L, i) => { deck[G.blockAt(L.at[0], L.at[1])!.id] = F.flown!.lanes + F.flown!.levels[i]; });
      this.decksOf = deckGround(G, deck, 0);
    }
    for (const [i, L] of F.blocks.entries()) {
      if (i % 40 === 39) yield;
      const B = G.blockAt(L.at[0], L.at[1])!, key = (B.kx + 4096) * 1e7 + (B.kz + 5e6);
      if (L.lots) this.lotsOf.set(B.id, L.lots);
      if (L.doors) this.doorsOf.set(B.id, L.doors);
      if (this.contents) this.contents.blocks.set(B.id, (listed!.blocks[i] ?? []).map(recipeOf));
      this.districts.set(key, L.district);
      if (L.facility) this.facilities.set(key, L.facility);
    }
  }
  // A hand-shaped block's lots, as its file lists them (tools/ruleblocks.ts buildLots), or undefined.
  fileLots(block: number): CityFileLot[] | undefined { void this.graph; return this.lotsOf.get(block); }
  // A block's facility's doors, as its file lists them (kerbDoors), or undefined.
  fileDoors(block: number): CityFileDoor[] | undefined { void this.graph; return this.doorsOf.get(block); }
  // A catalogue city's facility on block (bx, bz), as its file has it (facilities.ts facilityAt).
  fileFacility(bx: number, bz: number): FacilityId | undefined { void this.graph; return this.facilities?.get((bx + 4096) * 1e7 + (bz + 5e6)); }
  district(bx: number, bz: number): District {
    const key = (bx + 4096) * 1e7 + (bz + 5e6);   // (bz: a block key bumped by 1000s, citygraph.ts findBlocks)
    if (this.file) void this.graph;
    if (this.g) { const d = this.districts.get(key); if (d) return d; }
    const [ux, uz] = this.blockPos(bx, bz), d = this.districtAt(ux, uz, bx, bz);
    if (this.g) this.districts.set(key, d);
    return d;
  }
  private districtAt(ux: number, uz: number, bx: number, bz: number): District {
    const d = this.coreDistanceAt(ux, uz);
    const core = this.style.core;
    if (d < core) return "downtown";
    // (By the sea, outline.ts: a port's waterfront is its docks, a coastal town's its promenade.)
    if (this.shoreLine.nearShoreAt(ux * BLOCK + 9, uz * BLOCK + 9)) return this.style.id === "port" ? (hash2(bx, bz, this.seed, 15) < 0.85 ? "industrial" : "commercial") : hash2(bx, bz, this.seed, 15) < 0.55 ? "commercial" : "residential";
    if (d > core - 0.4 && hash2(bx, bz, this.seed, 11) < 0.07) return "park";
    if (d < core + 2.2) return hash2(bx, bz, this.seed, 12) < 0.8 ? "commercial" : "residential";
    const n = this.noise(ux - 0.5, uz - 0.5, 5, 13);
    if (n < this.style.industrial) return "industrial";
    return hash2(bx, bz, this.seed, 14) < 0.12 ? "commercial" : "residential";
  }

  // 0 at the edge of downtown, 1 at the core: drives tower heights.
  downtownHeight(bx: number, bz: number) { return THREE.MathUtils.clamp(1 - this.coreDistance(bx, bz) / this.style.core, 0, 1); }
}

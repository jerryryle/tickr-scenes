// What a city's dressing script is written with (docs/long-day-cities.md, "A city's own dressing").
// A script, tools/dress/<city id>.ts, opens its city with `dresser`, adds its own recipes, changes or
// drops stock ones, and writes the city's files with `write`. It is run by make dress CITY=<id>.
//
// The dresser starts every time from the stock files, the city as it was before it was dressed, read
// from git, so that a script run again writes the same files and never builds on its own last output.
// It repaints the stock recipes from the city's look (citylooks.ts) as it opens.
import * as THREE from "three@0.187.0";
import { kerbDoors, makeCityChunkBuilder } from "../../src/city.ts";
import { cityStyleOf, OWN_CITIES } from "../../src/citylooks.ts";
import type { CityFile, CityFileContents } from "../../src/cityfile.ts";
import type { CBlock, CityGraph, CStreet } from "../../src/citygraph.ts";
import { inPoly } from "../../src/citygraph.ts";
import { CityPlan } from "../../src/cityplan.ts";
import { PK } from "../../src/cityprobes.ts";
import { DRAW, recipeOf, rowOf, seedOf } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { PAVEMENT } from "../../src/decor.ts";
import { WAREHOUSE_WALLS } from "../../src/districts.ts";
import { readConfig } from "../../src/env.ts";
import { facilityAt, siteLayout } from "../../src/facilities.ts";
import { BLOCK } from "../../src/grid.ts";
import { Journey } from "../../src/journey.ts";
import { hash2 } from "../../src/rng.ts";
import { STYLES } from "../../src/styles.ts";
import { catalogue } from "../../src/world.ts";
import { cityPath, contentsFileText, contentsPath } from "../cityfiles.ts";
import { pavementOf, workAreasOf } from "../stopareas.ts";
import type { PavedItem } from "../stopareas.ts";

const dkProc = (globalThis as any).process, dkFs = dkProc.getBuiltinModule("node:fs"), dkPath = dkProc.getBuiltinModule("node:path"), dkSh = dkProc.getBuiltinModule("node:child_process");
// The commit whose files every city is dressed from, unless its script names its own.
export const DRESS_STOCK = "898507852";
const DK_USE_SEEDS = 10, DK_USE_MINUTES = 25;   // visits played to see where the truck drives (use)
const DK_GAP = 0.3;   // m kept between what stands on a pavement (as tools/clearstops.ts)

export type Place = [x: number, z: number, rot: number];   // a frame in the world: its origin, and its turn about y
export interface DressBlock {
  id: number; b: CBlock; x: number; z: number; district: string; facility: string | null;
  site: string;              // its site's kind (facilities.ts siteLayout): "kerb", "dock", "lot", ... or "" with none
  recipes: Recipe[];         // its recipes, which a script may push to or change in place
}
export interface TruckUse { secs: number; pts: [x: number, z: number, h: number][]; streets: Map<number, number> }

// The city's stock files: read from git commit `ref`, or from folder `ref` when there is one (a new
// street plan's drafts). Node runs TypeScript files as they are, so they are written out and imported.
async function dkStock(F: { id: string; style: string }, ref: string): Promise<{ file: CityFile; text: string; contents: CityFileContents }> {
  const dir = `build/dress/${F.id}/stock`, out: string[] = [], isDir = dkFs.existsSync(ref) && dkFs.statSync(ref).isDirectory();
  dkFs.mkdirSync(dir, { recursive: true });
  for (const p of [cityPath(F as any), contentsPath(F as any)]) {
    const text: string = isDir ? dkFs.readFileSync(dkPath.join(ref, dkPath.basename(p)), "utf8") : dkSh.execFileSync("git", ["show", `${ref}:./${p}`], { encoding: "utf8", maxBuffer: 1 << 28 });
    dkFs.writeFileSync(`${dir}/${dkPath.basename(p)}`, text); out.push(text);
  }
  const load = async (p: string) => Object.values(await import(`file://${dkPath.resolve(dir, dkPath.basename(p))}`))[0] as any;
  return { file: await load(cityPath(F as any)), text: out[0], contents: await load(contentsPath(F as any)) };
}

// The city with this id, opened on its stock files. `stock`: a commit, or a folder holding the two
// files, to start from in place of DRESS_STOCK.
export async function dresser(id: string, opts: { stock?: string } = {}): Promise<Dresser> {
  const F = catalogue().find((c) => c.id === id);
  if (!F || !OWN_CITIES[id]) throw new Error(`${id} is not a city with a dressing of its own (src/citylooks.ts)`);
  const { file, text, contents } = await dkStock(F, opts.stock ?? DRESS_STOCK);
  return new Dresser(file, text, contents);
}

export class Dresser {
  readonly id: string; readonly prefix: string;
  readonly plan: CityPlan;             // the stock city's plan: its streets, blocks and sites are the dressed city's too
  readonly G: CityGraph;
  readonly blocks: DressBlock[];       // in the city file's order
  readonly streets: CStreet[];
  readonly streetRecipes = new Map<number, Recipe[]>();
  readonly outskirts: Recipe[];
  private readonly scenicIds = new Set<number>();
  private areas: ReturnType<typeof workAreasOf> | null = null;
  private stands: PavedItem[] | null = null;
  private drivenAt: TruckUse | null = null;
  private tiles = new Map<string, Float32Array[]>();

  constructor(readonly file: CityFile, private readonly text: string, contents: CityFileContents) {
    this.id = file.id; this.prefix = OWN_CITIES[file.id].prefix;
    this.plan = new CityPlan(file.key, cityStyleOf(file), file.key, { ...file, contents: () => contents });
    const P = this.plan, G = this.G = P.graph;
    this.streets = G.streets;
    this.blocks = file.blocks.map((L, i) => {
      const b = G.blockAt(L.at[0], L.at[1])!, on = b.inCity && !b.water;
      return { id: b.id, b, x: b.cx, z: b.cz, district: P.district(b.kx, b.kz), facility: on ? facilityAt(P, b.kx, b.kz) : null, site: on ? siteLayout(P, b.kx, b.kz).kind : "", recipes: (contents.blocks[i] ?? []).map(recipeOf) };
    });
    for (const st of file.streets) this.streetRecipes.set(st.id, (contents.streets[st.id] ?? []).map(recipeOf));
    this.outskirts = contents.outskirts.map(recipeOf);
    for (const r of this.all()) if (this.own(r)) throw new Error(`${this.id}: its stock files hold a ${r.k}, which is its own: name an earlier commit as the stock`);
    this.repaint();
  }
  private own(r: Recipe) { return new RegExp(`^${this.prefix}[A-Z]`).test(r.k); }
  private *all(): Generator<Recipe> { for (const b of this.blocks) yield* b.recipes; for (const l of this.streetRecipes.values()) yield* l; yield* this.outskirts; }

  // ---- recipes ------------------------------------------------------------------------------------
  // A new recipe of kind `k` on a block, in the block's own mesh. `at` is a frame in the world.
  addToBlock(id: number, k: string, at: Place, fields: Record<string, unknown> = {}): Recipe {
    const B = this.blocks.find((x) => x.id === id);
    if (!B) throw new Error(`no block ${id}`);
    const r: Recipe = { k, at: dkAt(at), ...fields };
    rowOf(r);   // (which refuses a field its kind does not have)
    B.recipes.push(r);
    return r;
  }
  // A new recipe on a street (or over it), or out in the countryside (`street` null). The tile its
  // frame stands in draws it.
  addToStreet(street: number | null, k: string, at: Place, fields: Record<string, unknown> = {}): Recipe {
    const r: Recipe = { k, at: dkAt(at), t: [Math.floor(at[0] / BLOCK), Math.floor(at[1] / BLOCK)], ...fields };
    rowOf(r);
    (street === null ? this.outskirts : this.streetRecipes.get(street)!).push(r);
    return r;
  }
  // Every stock recipe handed to `fn`, with the block or street it stands on: it changes the recipe in
  // place, or returns false to drop it.
  edit(fn: (r: Recipe, where: { block?: DressBlock; street?: CStreet }) => boolean | void) {
    const keep = (l: Recipe[], w: { block?: DressBlock; street?: CStreet }) => { const k = l.filter((r) => this.own(r) || fn(r, w) !== false); l.splice(0, l.length, ...k); };
    for (const block of this.blocks) keep(block.recipes, { block });
    for (const [id, l] of this.streetRecipes) keep(l, { street: this.G.streets[id] });
    keep(this.outskirts, {});
  }
  // A number from 0 to 1 that is always the same for the same arguments, for choices a script makes.
  rand(a: number, b = 0, c = 0) { return hash2(Math.round(a * 100), Math.round(b * 100), this.file.key, Math.round(c * 100) ^ 0xd7e5); }

  // ---- streets and blocks -------------------------------------------------------------------------
  // The street with this name between its crossings nearest (x, z), or the nearest street of any name.
  streetNear(x: number, z: number, name?: string): CStreet {
    let best: CStreet | null = null, bd = Infinity;
    for (const st of this.streets) {
      if (!st.inCity || (name && st.name !== name)) continue;
      const [s, n] = this.G.toStreet(st.id, x, z), d = Math.hypot(Math.max(0, -s, s - st.len), n);
      if (d < bd) { bd = d; best = st; }
    }
    if (!best) throw new Error(`no street ${name ?? ""}`);
    return best;
  }
  blockAt(x: number, z: number): DressBlock | null { const b = this.G.blockAt(x, z); return b ? this.blocks.find((q) => q.id === b.id) ?? null : null; }
  // A frame on a street: `s` metres along it from its first crossing, `off` to the right of its
  // centre line; local +x runs along the street and local +z to its right.
  onStreet(id: number, s: number, off = 0): Place { const p = this.G.streetPt(id, s, off); return [p.x, p.z, p.h]; }
  // A frame on a face of a block (b.sides, b.faces): `a` metres along it, `out` metres from the block's
  // edge towards the road, so `out` runs from 0 at the buildings to the street's kerb (CStreet.kerb).
  // Local +x runs along the face, and local +z into the block: what faces the road faces local -z.
  onFace(f: number, a: number, out = 0): Place { const p = this.G.facePt(f, a, -out); return [p.x, p.z, p.h]; }
  // A block's faces that buildings and stops front on, straight and long enough, longest first.
  faces(id: number): number[] { const G = this.G; return G.blocks[id].faces.filter((f) => G.hasFrontage(f)).sort((p, q) => (G.faceA1(q) - G.faceA0(q)) - (G.faceA1(p) - G.faceA0(p)) || p - q); }
  // Along face f, where its sidewalk starts and ends between the corners.
  span(f: number): [number, number] { return [this.G.faceA0(f), this.G.faceA1(f)]; }

  // ---- keeping clear ------------------------------------------------------------------------------
  // Whether a round thing of radius r may stand on a pavement at (x, z): clear of the crews' work
  // areas, the doors, the driveways and kept-clear stretches, the corners and their crossings, and of
  // everything that stands there already, what this script has put down with `stand` included.
  clear(x: number, z: number, r: number): boolean {
    const G = this.G, A = this.areas ??= workAreasOf(this.plan), it = { x, z, r, kind: -1 };
    if (!this.stands) { const { groups, fixed, keep } = pavementOf(this.plan); this.stands = [...fixed, ...[...groups.values()].flat()]; this.keeps = keep; this.doors = this.doorsAll(); }
    if (A.inZone(it)) return false;
    if (this.stands.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + DK_GAP) || this.keeps.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) return false;
    if (this.doors.some((d) => { const u = (x - d.x) * d.nx + (z - d.z) * d.nz, v = Math.abs((x - d.x) * -d.nz + (z - d.z) * d.nx); return u > -0.5 && u < 6 + r && v < d.half + 0.6 + r; })) return false;
    // (On a pavement, past its corners' mouths, where the crossings and the sight of the signals are.)
    const st = this.streetNear(x, z), [s, n] = G.toStreet(st.id, x, z), f = 2 * st.id + (n > 0 ? 0 : 1), a = n > 0 ? s : st.len - s;
    return Math.abs(n) - r >= st.half - st.kerb && a - r > G.faceA0(f) + 1.5 && a + r < G.faceA1(f) - 1.5;
  }
  private keeps: PavedItem[] = [];
  private doors: { x: number; z: number; nx: number; nz: number; half: number }[] = [];
  private doorsAll() { return this.blocks.flatMap(({ b }) => b.inCity && !b.water ? kerbDoors(this.plan, b.kx, b.kz).filter((d) => !!d) as any[] : []); }
  // Takes up a place, so that `clear` and `kerbSpots` keep off it from now on.
  stand(x: number, z: number, r: number) { this.clear(x, z, r); this.stands!.push({ x, z, r, kind: -1 }); }
  // Places along face f's pavement, `out` m from the block's edge, that are clear for a thing of
  // radius r, at least `every` m apart, each taken up as it is given: [x, z, rot, a].
  kerbSpots(f: number, o: { r: number; out?: number; every?: number; max?: number }): [number, number, number, number][] {
    const [a0, a1] = this.span(f), st = this.G.streets[f >> 1], out = o.out ?? st.kerb - o.r - 0.25, got: [number, number, number, number][] = [];
    for (let a = a0 + o.r + 2; a < a1 - o.r - 2 && got.length < (o.max ?? Infinity); ) {
      const [x, z, rot] = this.onFace(f, a, out);
      if (!this.clear(x, z, o.r)) { a += 0.5; continue; }
      this.stand(x, z, o.r); got.push([x, z, rot, a]); a += Math.max(o.every ?? 0, 2 * o.r + DK_GAP);
    }
    return got;
  }
  // Where something may span a street on a post at either kerb: the place nearest `s` metres along it
  // where both posts, of radius r, are clear. Its frame is the street's (onStreet), its posts at local
  // z of -half and +half. Null when there is none within `reach` m.
  gantry(id: number, s: number, o: { r: number; reach?: number }): { at: Place; half: number } | null {
    const st = this.G.streets[id], half = st.half - st.kerb + o.r + 0.3;
    for (let k = 0; k <= (o.reach ?? 20) * 2; k++) for (const u of k ? [s + k / 2, s - k / 2] : [s]) {
      const P = [this.onStreet(id, u, -half), this.onStreet(id, u, half)];
      if (!P.every(([x, z]) => this.clear(x, z, o.r))) continue;
      for (const [x, z] of P) this.stand(x, z, o.r);
      return { at: this.onStreet(id, u), half };
    }
    return null;
  }
  // The height of the highest surface over (x, z) in the stock city (0: bare ground or road), as its
  // chunks draw it, for what stands on a roof.
  topAt(x: number, z: number): number {
    let top = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const P of this.tile(Math.floor(x / BLOCK) + dx, Math.floor(z / BLOCK) + dz)) for (let i = 0; i < P.length; i += 9) {
      const ax = P[i], az = P[i + 2], bx = P[i + 3], bz = P[i + 5], cx = P[i + 6], cz = P[i + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, u * P[i + 1] + v * P[i + 4] + (1 - u - v) * P[i + 7]);
    }
    return top;
  }
  private tile(cx: number, cz: number): Float32Array[] {
    const key = `${cx},${cz}`, have = this.tiles.get(key);
    if (have) return have;
    const mats = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() }, out: Float32Array[] = [];
    const gen = makeCityChunkBuilder(mats, this.plan)(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
    const g = r.value as THREE.Group | null;
    g?.updateMatrixWorld(true);
    // (A chunk's meshes are at its tile's corner, where the streamer puts the chunk.)
    g?.traverse((o: any) => {
      if (!o.isMesh || (o.material !== mats.solid && o.material !== mats.ground)) return;
      const p = o.geometry.toNonIndexed ? (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).getAttribute("position") : null, v = new THREE.Vector3(), P = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P[i * 3] = v.x + cx * BLOCK; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z + cz * BLOCK; }
      out.push(P);
    });
    g?.userData.onDispose?.();
    this.tiles.set(key, out);
    return out;
  }

  // ---- where the truck goes -----------------------------------------------------------------------
  // The truck's places in this city, a second apart, over DK_USE_SEEDS visits, and the seconds it spends
  // on each street. They are played headless once and kept in build/dress/<id>/use.json until the
  // scenic streets change.
  use(): TruckUse {
    if (this.drivenAt) return this.drivenAt;
    const path = `build/dress/${this.id}/use.json`, key = JSON.stringify([DK_USE_SEEDS, DK_USE_MINUTES, [...this.scenicIds].sort(), this.file.nodes.length, seedOf({ k: "use", t: [this.file.nodes, this.file.streets] as any })]);
    let pts: [number, number, number][] = [];
    const had = dkFs.existsSync(path) ? JSON.parse(dkFs.readFileSync(path, "utf8")) : null;
    if (had?.key === key) pts = had.pts;
    else {
      for (let seed = 1; seed <= DK_USE_SEEDS; seed++) {
        const j = new Journey(readConfig({ seed, weather: false } as unknown as SceneEnv), 0, "summer", { visits: { 0: { city: this.id } } });
        for (let i = 0; i < DK_USE_MINUTES * 600 && j.st.city === 0; i++) {
          j.step();
          if (i % 10 === 9 && j.st.mode !== "country" && j.st.mode !== "inbound") pts.push([Math.round(j.pose.x * 10) / 10, Math.round(j.pose.z * 10) / 10, Math.round(j.pose.h * 100) / 100]);
        }
      }
      dkFs.mkdirSync(dkPath.dirname(path), { recursive: true });
      dkFs.writeFileSync(path, JSON.stringify({ key, pts }));
    }
    const streets = new Map<number, number>();
    for (const [x, z] of pts) {
      let best = -1, bd = 12;
      const cx = Math.floor(x / BLOCK), cz = Math.floor(z / BLOCK);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const id of this.G.tile(cx + a, cz + b).streets) { const [s, n] = this.G.toStreet(id, x, z); if (s > -5 && s < this.G.streets[id].len + 5 && Math.abs(n) < bd) { bd = Math.abs(n); best = id; } }
      if (best >= 0) streets.set(best, (streets.get(best) ?? 0) + 1);
    }
    return this.drivenAt = { secs: pts.length, pts, streets };
  }
  // The streets the truck spends most time on, as [street, its share of the time], most first.
  busiest(n = 20): [CStreet, number][] {
    const U = this.use();
    return [...U.streets].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, n).map(([id, s]) => [this.G.streets[id], s / U.secs]);
  }
  // The share of its time in town that the truck is within r m of (x, z). The director looks down
  // on the truck from behind and above for most of a drive, so what stands within about 60 m is seen.
  nearShare(x: number, z: number, r = 60): number { const U = this.use(); return U.pts.filter((p) => Math.hypot(p[0] - x, p[1] - z) < r).length / Math.max(1, U.secs); }
  // Of `spots`, the n that together are near the truck for the largest share of its time: each in turn
  // the one that adds the most.
  bestSpots<T extends { x: number; z: number }>(spots: T[], n: number, r = 60): { picks: T[]; share: number } {
    const U = this.use(), near = spots.map((s) => U.pts.flatMap((p, i) => Math.hypot(p[0] - s.x, p[1] - s.z) < r ? [i] : [])), seen = new Uint8Array(U.pts.length), picks: T[] = [];
    let got = 0;
    for (let k = 0; k < n; k++) {
      let best = -1, bn = 0;
      near.forEach((l, i) => { let c = 0; for (const t of l) if (!seen[t]) c++; if (c > bn) { bn = c; best = i; } });
      if (best < 0) break;
      for (const t of near[best]) seen[t] = 1;
      got += bn; picks.push(spots[best]);
    }
    return { picks, share: got / Math.max(1, U.secs) };
  }
  // Streets the truck goes out of its way for (route.ts SCENIC_COST). It is the one change a script
  // makes to a city file, and it changes the routes, so make glance again after it.
  scenic(ids: number[]) { for (const id of ids) this.scenicIds.add(id); this.drivenAt = null; }

  // ---- repainting ---------------------------------------------------------------------------------
  // A recipe holds its colours and tiles, drawn from its style's lists when the city was drafted. Each
  // one that came from a list the city's look replaces is drawn again from the new list, by a hash of
  // what the recipe is and where; a colour from no list (a landmark's) stays. A repainted
  // building keeps its seed, so its doors and details stay where they are.
  private repaint() {
    const old = STYLES[this.file.style], look = OWN_CITIES[this.id].look, now = cityStyleOf(this.file);
    const w = look.walls ?? {}, swap = (from: readonly number[], to: readonly number[], v: unknown, h: number) => typeof v === "number" && from.includes(v) && to.length ? to[Math.floor(h * to.length)] : v;
    type District = "downtown" | "commercial" | "residential" | "industrial";
    const WALL: Record<string, District> = { tower: "downtown", shop: "commercial", pavilion: "commercial", house: "residential", works: "industrial" };
    for (const r of this.all()) {
      const seed = seedOf(r), was = JSON.stringify(r), h = (salt: number) => hash2(seed, salt, 0x4e9a, 0);
      const wall = (f: string, d: District, v = r[f]) => {
        // (An L-shaped block draws from more than one district's list; the district it is in comes first.)
        const ds = [d, ...(["downtown", "commercial", "residential", "industrial"] as District[]).filter((x) => x !== d)], from = ds.find((x) => old.walls[x].includes(v as number));
        return from && w[from] ? swap(old.walls[from], w[from]!, v, h(1)) : v;
      };
      const tile = (f: string, list: "towerTiles" | "upperTiles") => { if (look[list] && r[f] !== undefined) r[f] = swap(old[list], now[list], r[f], h(2)); };
      const gable = () => { if (look.gables && r.gable !== undefined) r.gable = swap(old.gables, now.gables, r.gable, h(3)); };
      const awning = () => { if (look.awnings && r.awning !== undefined) r.awning = swap(old.awnings, now.awnings, r.awning, h(4)); };
      switch (r.k) {
        case "tree":
          if (look.trees?.kinds) r.kind = Math.floor(h(5) * now.trees.kinds.length);
          if (look.trees?.greens && r.g !== undefined) r.g = Math.floor(h(6) * now.trees.greens.length);
          continue;
        case "lotBuilding": r.wall = wall("wall", WALL[r.use as string] ?? "commercial"); if (r.use === "tower") tile("tile", "towerTiles"); else tile("tile", "upperTiles"); awning(); break;
        case "shop":
          r.wall = wall("wall", "commercial"); tile("tile", "upperTiles"); awning();
          if (look.neon !== undefined && (r.side as number) >= 0) { if (h(7) < now.neon) r.neon = true; else delete r.neon; }
          break;
        case "podiumTower": { const same = r.wall === r.towerWall; r.wall = wall("wall", "downtown"); r.towerWall = same ? r.wall : (w.downtown ? swap(old.walls.downtown, w.downtown, r.towerWall, h(8)) : r.towerWall); tile("tile", "towerTiles"); break; }
        case "court": r.wall = wall("wall", "residential"); tile("tile", "upperTiles"); break;
        case "house": case "rowHouse": case "hillHouse": case "closeHouse": r.wall = wall("wall", "residential"); gable(); break;
        case "shed": r.wall = wall("wall", "residential"); break;
        case "garden": if (r.shed !== undefined) r.shed = wall("shed", "residential"); break;
        case "warehouse":
          if (!WAREHOUSE_WALLS.includes(r.wall as number) || w.industrial) r.wall = w.industrial && WAREHOUSE_WALLS.includes(r.wall as number) ? swap(WAREHOUSE_WALLS, w.industrial, r.wall, h(1)) : wall("wall", "industrial");
          if (r.annex) { const A = r.annex as { wall: number }; r.annex = { ...A, wall: wall("annex", "downtown", A.wall) }; }
          break;
        default: continue;
      }
      if (JSON.stringify(r) !== was) r.s = seed;
    }
  }

  // ---- writing ------------------------------------------------------------------------------------
  // The city's two files. It refuses a dressing that stands in a crew's work area or a driveway, and
  // prints what was put where.
  write() {
    const own = new Map<string, number>();
    for (const r of this.all()) if (this.own(r)) own.set(r.k, (own.get(r.k) ?? 0) + 1);
    const C = this.contents(), bad = this.blocked(C);
    for (const b of bad.slice(0, 12)) console.error(`${this.id}: ${b}`);
    if (bad.length) { console.error(`FAIL: ${bad.length} things stand where they may not; nothing written`); dkProc.exit(1); }
    const lines = this.text.split("\n");
    if (this.scenicIds.size) {
      const at = new Map<number, number>();
      lines.forEach((l, i) => { const m = /^ {4}\{ id: (\d+), a: \d+, b: \d+/.exec(l); if (m && !at.has(Number(m[1]))) at.set(Number(m[1]), i); });
      for (const id of this.scenicIds) {
        const i = at.get(id)!, l = lines[i], tags = /, tags: (\[[^\]]*\])/.exec(l), has: string[] = tags ? JSON.parse(tags[1]) : [];
        if (has.includes("scenic")) continue;
        // (The tags in the order tools/cityfiles.ts cityFileOfPlan writes them, before the furniture.)
        const order = ["elevated", "cable", "freeway", "monorail", "scenic", "lane", "boulevard"], next = `, tags: [${[...has, "scenic"].sort((p, q) => order.indexOf(p) - order.indexOf(q)).map((t) => JSON.stringify(t)).join(", ")}]`;
        lines[i] = tags ? l.replace(tags[0], next) : l.includes(", furniture: ") ? l.replace(", furniture: ", `${next}, furniture: `) : l.replace(/ \},?$/, (m) => next + m);
      }
    }
    dkFs.writeFileSync(cityPath(this.file), lines.join("\n"));
    dkFs.writeFileSync(contentsPath(this.file), contentsFileText(this.file, C));
    console.log(`${this.id}: ${own.size ? [...own].map(([k, n]) => `${n} ${k}`).join(", ") : "no recipes of its own"}; ${this.scenicIds.size} streets made scenic`);
    console.log(`wrote ${cityPath(this.file)} and ${contentsPath(this.file)}`);
  }
  private contents(): CityFileContents {
    return {
      blocks: Object.fromEntries(this.blocks.map((b, i) => [i, b.recipes.map(rowOf)] as const).filter(([, l]) => l.length)),
      streets: Object.fromEntries([...this.streetRecipes].filter(([, l]) => l.length).map(([k, l]) => [k, l.map(rowOf)])),
      outskirts: this.outskirts.map(rowOf),
    };
  }
  // What its own recipes stand in the way of: each pavement obstacle they register (decor.ts
  // pavementObstacle) that is in a crew's work area or on a kept-clear stretch.
  private blocked(contents: CityFileContents): string[] {
    const plan = new CityPlan(this.file.key, cityStyleOf(this.file), this.file.key, { ...this.file, contents: () => contents }), out: string[] = [];
    const kinds = Object.keys(DRAW).filter((k) => new RegExp(`^${this.prefix}[A-Z]`).test(k)), was = new Map(kinds.map((k) => [k, DRAW[k]]));
    for (const k of kinds) DRAW[k] = (r, g, s, rnd) => { const tag = PAVEMENT.tag; PAVEMENT.tag = r; try { was.get(k)!(r, g, s, rnd); } finally { PAVEMENT.tag = tag; } };
    try {
      const { fixed, keep } = pavementOf(plan), A = workAreasOf(plan);
      for (const o of fixed) {
        const r = o.by as Recipe | undefined;
        if (!r || !this.own(r) || o.kind === PK.tree) continue;
        if (A.inZone(o)) out.push(`a ${r.k} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)} stands in a crew's work area`);
        else if (keep.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r)) out.push(`a ${r.k} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)} stands on a driveway or a kept-clear stretch`);
      }
    } finally { for (const [k, d] of was) DRAW[k] = d; }
    return out;
  }
  // Whether (x, z) lies in a block's land, off every street.
  onLand(x: number, z: number) { return this.G.blocks.some((b) => inPoly(b.poly, x, z)); }
}
const dkCm = (v: number) => Math.round(v * 100) / 100;
const dkAt = ([x, z, rot]: Place): [number, number, number] => [dkCm(x), dkCm(z), Math.round(Math.atan2(Math.sin(rot), Math.cos(rot)) * 1e6) / 1e6];

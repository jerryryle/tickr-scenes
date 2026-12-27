// A city block drawn by the rules (drafting only): what city.ts buildBlockPart draws for a city with
// no contents file. Every catalogue city has one, so the scene never draws a block this way; the
// drafting tools do, recording each recipe made (contents.ts) to write a new city's contents file.
// Importing this module installs the rules in city.ts RULES.
import { hash2, irange, mulberry32, pick, range } from "../src/rng.ts";
import { CONTAINER_COLORS, CS, CT } from "../src/palette.ts";
import { place } from "../src/contents.ts";
import { DOOR_SPOTS, FACE_OF, cm2, frontRect, plantTree, standBox } from "../src/citykit.ts";
import { DC, billboardSpot } from "../src/decor.ts";
import { FACADE, FACADE_TILE, PAINTED_DOORS } from "../src/facadetiles.ts";
import { BLOCK, CURB_H, LOT_TOP, STREET } from "../src/grid.ts";
import { rectOf, standKeepOut } from "../src_world/designs/shared/districts.ts";
import { wantsMarquee } from "../src/districts.ts";
import { angleDiff, inPoly, polyDist } from "../src/citygraph.ts";
import { RULES, inFrame, lotGround, siteSquare } from "../src/city.ts";
import { FRONT_NODE, FWD, frontPt, inset, streetSide } from "../src/shapes.ts";
import { facilityAt, hasSign, onTownSquare, siteLayout } from "../src/facilities.ts";
import { PLACED, frameApply, toTile } from "../src/placed.ts";
import { BAY } from "../src/facade.ts";
import { facilitySign } from "../src/signs.ts";
import type { Batch } from "../src/geom.ts";
import type { Rect } from "../src/shapes.ts";
import type { Rand } from "../src/rng.ts";
import type { Frame2 } from "../src/placed.ts";
import type { CityPlan, District } from "../src/cityplan.ts";
import { lotFace } from "../src/cityfile.ts";
import type { Recipe } from "../src/contents.ts";
import type { CBlock, CityGraph } from "../src/citygraph.ts";
import type { StallPose } from "../src/city.ts";
import type { StandLayout } from "../src/facilities.ts";

// ruleBlock draws a block of a city with no contents file (tile-local), as city.ts buildBlockPart
// hands it over. A square grid block is drawn by the grid's builders in the tile's own axes, and
// any other by its lots.
function ruleBlock(ground: Batch, solid: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, district: District, rnd: Rand) {
  const cx = blk.kx, cz = blk.kz, seed = plan.seed;
  const x0 = Math.min(...blk.poly.map((p) => p[0])), z0 = Math.min(...blk.poly.map((p) => p[1]));
  // (A themed city may build its blocks its own way, but its works, which has the grid block's dock:
  // ThemeBuild.block.)
  if (CT?.block && facilityAt(plan, cx, cz) !== plan.style.theme!.landmark) {
    const dcx = DC.cx, dcz = DC.cz;
    DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz);
    if (!CT.block(ground, solid, plan, blk, ox, oz, district, rnd)) buildLots(ground, solid, plan, blk, ox, oz, "park", rnd);
    DC.cx = dcx; DC.cz = dcz;
    return { stalls: [] as StallPose[], site: siteLayout(plan, cx, cz) };
  }
  // (A themed city's blocks may all be built by their lots, whatever their shape
  // (ThemeBuild.lotsEverywhere); so is a hand-shaped block, square or not, but for a square one with
  // a site, which keeps the grid's.)
  if (!blk.square || CT?.lotsEverywhere || (plan.fileLots(blk.id) && siteLayout(plan, cx, cz).kind === "kerb")) {
    const dcx = DC.cx, dcz = DC.cz, site = siteLayout(plan, cx, cz);
    DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz);
    let stalls: StallPose[] = [];
    if (blk.anchor && (site.kind === "dock" || site.kind === "garage" || site.kind === "lot" || site.kind === "stand")) {
      // A site on its anchor: drawn as on the grid's block (its side 0 against the anchor's
      // face, `delta` along), in that frame; lots round it.
      const { face, delta } = blk.anchor, G = plan.graph, W = G.facePt(face, delta, 0), [rx, rz] = frameApply({ ox: 0, oz: 0, rot: W.h }, 9, 18);
      const fr: Frame2 = { ox: W.x - ox - rx, oz: W.z - oz - rz, rot: W.h }, real = blk.sides.indexOf(face);
      const keep = siteSquare(G, blk.anchor).map(([x, z]) => [x - ox, z - oz] as [number, number]);
      buildLots(ground, solid, plan, blk, ox, oz, district, rnd, keep);
      const L = { ...site, side: 0 } as typeof site;
      DOOR_SPOTS.map = (side, a) => (side === 0 ? [real, a + delta] : null);
      DC.stalls = [];
      try {
        inFrame(fr, [ground, solid, DC.lamps], () => {
          place("asphalt", {}, ground, solid, rnd);
          if (L.kind === "garage") place("garage", { side: 0, open: !CT?.closedGarages }, ground, solid, rnd);
          else if (L.kind === "dock") place("dock", { L: plainOf(L), district, hs: cm2(plan.downtownHeight(cx, cz)) }, ground, solid, rnd);
          else if (L.kind === "lot") place("rentalLot", { L: plainOf(L) }, ground, solid, rnd);
          else if (L.kind === "stand") {
            // (A stand stands in its district's ground, as on the grid's block: a park round it, or
            // an industrial yard with its warehouse behind; not on bare asphalt.)
            const B = { x0: STREET, z0: STREET, x1: BLOCK, z1: BLOCK };
            if (district === "industrial") buildIndustrial(ground, solid, B, rnd, L);
            else if (district === "park") buildPark(ground, solid, B, rnd, standKeepOut(L));
            place("stand", { L: plainOf(L) }, ground, solid, rnd);
          }
        });
      } finally { DOOR_SPOTS.map = null; }
      stalls = DC.stalls;
    } else buildLots(ground, solid, plan, blk, ox, oz, district, rnd);
    DC.cx = dcx; DC.cz = dcz;
    return { stalls, site };
  }
  const f: Frame2 = { ox: x0 - STREET - ox, oz: z0 - STREET - oz, rot: 0 };
  let stalls: StallPose[] = [];
  const site = siteLayout(plan, cx, cz);
  const dcx = DC.cx, dcz = DC.cz;
  DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz);
  DC.stalls = [];
  inFrame(f, [ground, solid, DC.lamps], () => {
    // Asphalt under the block (where its buildings leave it bare).
    place("asphalt", {}, ground, solid, rnd);
    const B = { x0: STREET, z0: STREET, x1: BLOCK, z1: BLOCK }, square: [number, number][] = [[B.x0, B.z0], [B.x1, B.z0], [B.x1, B.z1], [B.x0, B.z1]];
    if (site.kind === "garage") place("garage", { side: site.side, open: !CT?.closedGarages }, ground, solid, rnd);
    else if (site.kind === "dock") place("dock", { L: plainOf(site), district, hs: cm2(plan.downtownHeight(cx, cz)) }, ground, solid, rnd);
    else if (site.kind === "lot") place("rentalLot", { L: plainOf(site) }, ground, solid, rnd);
    else if (onTownSquare(plan, cx, cz)) place("townSquare", { rect: rectOf(B) }, ground, solid, rnd);
    else if (plan.graph.block(cx, cz)?.id === plan.plaza) { place("ground", { pts: square, top: LOT_TOP, c: "pavers" }, ground, solid, rnd); place("plaza", { pts: square }, ground, solid, rnd); }
    else {
      switch (district) {
        case "downtown": buildDowntown(ground, solid, B, plan.downtownHeight(cx, cz), rnd); break;
        case "commercial": buildCommercial(ground, solid, B, rnd); break;
        case "residential": buildResidential(ground, solid, B, rnd); break;
        case "industrial": buildIndustrial(ground, solid, B, rnd, site.kind === "stand" ? site : null); break;
        case "park": buildPark(ground, solid, B, rnd, site.kind === "stand" ? standKeepOut(site) : null); break;
      }
      if (site.kind === "stand") place("stand", { L: plainOf(site) }, ground, solid, rnd);
      if (facilitySign(plan, cx, cz)) place("bladeSigns", {}, ground, solid, rnd);
      // Main Street towns have a water tower with the town's name, over a back garden.
      if (CS.townSquare && district === "residential" && hash2(cx, cz, seed, 0x77e) < 0.06) place("waterTower", { x: 39, z: 39 }, ground, solid, rnd);
    }
    if ((district === "commercial" || district === "downtown" || district === "industrial") && rnd() < CS.billboards) {
      const sp = billboardSpot(B, rnd);
      if (sp) place("billboard", { r: rectOf(sp.r), top: cm2(sp.top), side: sp.side, ad: sp.ad }, ground, solid, rnd);
    }
  });
  stalls = DC.stalls;
  DC.cx = dcx; DC.cz = dcz;
  return { stalls, site };
}
RULES.block = ruleBlock;

// A polygon drawn d (2 cm) inside its edges: each edge moved in by d, its corners where the moved
// edges meet.
function pullIn(poly: [number, number][], d = 0.02): [number, number][] {
  const n = poly.length;
  let A = 0; for (let i = 0; i < n; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const sgn = A > 0 ? 1 : -1;
  // (The inward normal of the edge from corner i to the next.)
  const nrm = (i: number) => { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n], l = Math.hypot(x1 - x0, z1 - z0) || 1; return [-(z1 - z0) / l * sgn, (x1 - x0) / l * sgn]; };
  return poly.map(([x, z], i) => {
    const a = nrm((i + n - 1) % n), b = nrm(i), k = 1 + a[0] * b[0] + a[1] * b[1];
    return k < 0.2 ? [x + b[0] * d, z + b[1] * d] : [x + (a[0] + b[0]) / k * d, z + (a[1] + b[1]) / k * d];
  });
}

// A block of any shape (tile-local): its ground, then lots along each face, each a building of
// its district drawn in the face's frame (its frontage at the back of the sidewalk, as on the
// grid, so the door probe finds it), and what is left in the middle a yard or garden. Faces are
// lotted longest first, so where two meet at a corner the longer one gets it; a lot must fit inside
// the block and clear of the others.
const LOT_DEPTH: Record<District, number> = { downtown: 15, commercial: 13, residential: 11, industrial: 17, park: 0 };

const LOT_WIDTH: Record<District, [number, number]> = { downtown: [16, 26], commercial: [8, 14], residential: [9, 12], industrial: [18, 30], park: [0, 0] };

// `keep`: an area (a site's square, tile-local) the lots keep out of; their ground is laid round
// it, leaving the site's own ground (at street level) to show.
function buildLots(g: Batch, s: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, district: District, rnd: Rand, keep: [number, number][] | null = null) {
  const G = plan.graph, poly = blk.poly.map(([x, z]) => [x - ox, z - oz] as [number, number]);
  const groundC = district === "residential" || district === "park" ? CS.grass : CS.pavers;
  // (Their ground drawn 2 cm in from its edges, and a cm under a district's or a site's own ground
  // laid over it: where they met the kerb, a site's yard or that ground in one plane, upright or
  // flat, they flickered.)
  const top = LOT_TOP - 0.01;
  if (blk.id === plan.plaza) { place("ground", { pts: cmPts(pullIn(poly)), top, c: "pavers" }, g, s, rnd); place("plaza", { pts: cmPts(poly) }, g, s, rnd); return; }
  for (const piece of keep ? lotGround(poly, keep).pieces : [poly]) place("ground", { pts: cmPts(pullIn(piece)), top, c: groundC === CS.grass ? "grass" : "pavers" }, g, s, rnd);
  // A park: trees scattered clear of the edges, and (when a facility has its door here) a
  // pavilion on each side.
  const pavilions = district === "park" && hasSign(DC.fac);
  // (A themed park may be laid out over its whole ground: ThemeBuild.park.)
  if (district === "park" && CT?.park && !keep) place(CT.park, { pts: cmPts(pullIn(poly, 0.3)) }, g, s, rnd);
  if (district === "park") {
    for (let k = 0; k < Math.floor(blk.area / 90); k++) {
      const x = blk.cx - ox + range(rnd, -25, 25), z = blk.cz - oz + range(rnd, -25, 25);
      if (inPoly(poly, x, z) && polyDist(poly, x, z) > (pavilions ? 12 : 3) && !(keep && (inPoly(keep, x, z) || polyDist(keep, x, z) < 3))) plantTree(s, x, CURB_H, z, range(rnd, 5, 8), range(rnd, 1.5, 2.3), pick(rnd, CS.trees.greens), rnd);
    }
    if (!pavilions) return;
  }
  const depth = pavilions ? 6 : LOT_DEPTH[district], [w0, w1] = pavilions ? [7, 9] : LOT_WIDTH[district], hs = plan.downtownHeight(blk.kx, blk.kz);
  // (corner: a corner lot's building's outline, in its face's frame: cornerLots below.)
  type Lot = { f: number; a0: number; a1: number; d: number; pts: [number, number][]; floors?: number; wall?: number; corner?: [number, number][] };
  const lots: Lot[] = [];
  const corners = (f: number, a0: number, a1: number, d: number) => [[a0, 0.3], [a1, 0.3], [a1, d], [a0, d]].map(([a, n]) => { const p = G.facePt(f, a, n); return [p.x - ox, p.z - oz] as [number, number]; });
  const overlaps = (p: [number, number][], q: [number, number][]) => {
    for (const P of [p, q]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], nx = bz - az, nz = -(bx - ax);
      const pr = (R: [number, number][]) => R.map(([x, z]) => x * nx + z * nz);
      const A = pr(p), B = pr(q);
      if (Math.max(...A) <= Math.min(...B) + 0.05 || Math.max(...B) <= Math.min(...A) + 0.05) return false;
    }
    return true;
  };
  const faces = blk.faces.slice().sort((p, q) => (G.faceA1(q) - G.faceA0(q)) - (G.faceA1(p) - G.faceA0(p)) || p - q);
  // A cul-de-sac (a close) into a big block where people live, in about half of those with room:
  // off the middle of its longest side, a lane in to a turning circle, and houses round it facing
  // in. Its lane's span of that side has no lot. (A themed city may have none: ThemeBuild.noCloses.)
  const close = district === "residential" && !keep && !CT?.noCloses ? closeOf(G, blk, poly, ox, oz, faces[0], plan.seed) : null;
  // (A lot that won't fit is tried shallower, then narrower; a park's pavilion goes mid-side.)
  const tryLot = (f: number, a0: number, a1: number, d: number) => {
    for (const k of [1, 0.65, 0.4]) {
      const pts = corners(f, a0, a1, Math.max(5, d * k));
      if (pts.every(([x, z]) => inPoly(poly, x, z)) && !lots.some((l) => overlaps(l.pts, pts)) && !(keep && overlaps(keep, pts))) { lots.push({ f, a0, a1, d: Math.max(5, d * k), pts }); return true; }
    }
    return false;
  };
  // A themed city's streets may be built up to their corners (ThemeBuild.cornerLots): its shops,
  // offices and houses here, its industry and its parks' pavilions as any other city's.
  const cornerLots = !!CT?.cornerLots && !keep && (district === "residential" || district === "commercial" || district === "downtown");
  if (cornerLots) {
    // A corner where the block's side turns 15° to 125° between two straight streets is one
    // building fronting both (ThemeBuild.cornerLots). Its lot is bounded by the two streets and by two lines
    // square to them, each as far from the other street as the district's lots are deep, so the
    // rows on both streets end square against it. The rest of each side is cut into lots that fill
    // it: from corner to corner, to the corner itself where it turns too little to leave the
    // corner's lot 4 m along both streets, or to the node's line where it runs straight on past a
    // street opening opposite.
    const F = blk.faces, k = F.length, at = (f: number, a: number, n: number) => { const P = G.facePt(f, a, n); return [P.x - ox, P.z - oz] as [number, number]; };
    // (Point (a, n) of face f in face g's frame, past g's ends too, as CityGraph.toFace is not; and
    // the a along f's line n = n1 where g's n is n2.)
    const onG = (g: number, f: number, a: number, n: number): [number, number] => {
      const P = G.facePt(f, a, n), O = G.facePt(g, 0, 0), A = G.facePt(g, 1, 0), N = G.facePt(g, 0, 1), dx = P.x - O.x, dz = P.z - O.z;
      return [dx * (A.x - O.x) + dz * (A.z - O.z), dx * (N.x - O.x) + dz * (N.z - O.z)];
    };
    const meet = (f: number, n1: number, g: number, n2: number) => { const v0 = onG(g, f, 0, n1)[1]; return (n2 - v0) / (onG(g, f, 1, n1)[1] - v0); };
    const s0 = F.map((f) => G.faceA0(f) + 0.5), s1 = F.map((f) => G.faceA1(f) - 0.5), byStart = F.map(() => false), byEnd = F.map(() => false);
    for (let i = 0; i < k; i++) {
      const f = F[i], j = (i + 1) % k, g = F[j];
      if (G.streets[f >> 1].k !== 0 || G.streets[g >> 1].k !== 0) continue;
      const turn = angleDiff(G.facePt(g, 0, 0).h - G.facePt(f, 0, 0).h);
      if (Math.abs(turn) < 0.26) { s1[i] = G.faceLen(f) - 0.3; s0[j] = 0.3; continue; }
      if (turn > 0 || turn < -2.18) continue;
      const aC = meet(f, 0.3, g, 0.3), aCg = onG(g, f, aC, 0.3)[0];
      const af = meet(f, depth, g, depth), ag = onG(g, f, af, depth)[0], pts = [at(f, af, 0.3), at(f, aC, 0.3), at(g, ag, 0.3), at(f, af, depth)];
      if (aC - af < 4 || ag - aCg < 4) { s1[i] = aC - 0.05; s0[j] = aCg + 0.05; continue; }
      if (af < s0[i] || ag > s1[j] || !pts.every(([x, z]) => inPoly(poly, x, z)) || lots.some((l) => overlaps(l.pts, pts))) continue;
      // (The building's outline: its fronts 0.4 in from the streets' pavements, its walls 4 cm off
      // the rows' lot lines, as a row's buildings stand, vicLot.)
      const fa = af + 0.04, n0 = onG(g, f, fa, 0)[0], nq = (ag - 0.04 - n0) / (onG(g, f, fa, 1)[0] - n0);
      const corner = [[fa, nq], onG(f, g, ag - 0.04, 0.4), [meet(f, 0.4, g, 0.4), 0.4], [fa, 0.4]].map(([a, n]) => [cm2(a), cm2(n)] as [number, number]);
      lots.push({ f, a0: af, a1: aC, d: depth, pts, corner });
      s1[i] = af; s0[j] = ag; byEnd[i] = byStart[j] = true;
    }
    for (let i = 0; i < k; i++) {
      const f = F[i], L = s1[i] - s0[i];
      if (L < 3.5) continue;
      const n = Math.max(1, Math.round(L / ((w0 + w1) / 2))), ws = Array.from({ length: n }, () => range(rnd, w0, w1)), sum = ws.reduce((t, w) => t + w, 0);
      let a = s0[i];
      ws.forEach((w, m) => {
        const a1 = a + w * L / sum, d = depth * range(rnd, 0.8, 1.1), first = m === 0, last = m === n - 1;
        // (No deeper than a corner's lot beside it; one that won't fit, as against a row round a
        // corner with no corner building, is tried shorter at that end.)
        const dd = (first && byStart[i]) || (last && byEnd[i]) ? Math.min(d, depth) : d;
        for (let t = 0; t <= 3 && !tryLot(f, a + (first ? t : 0), a1 - (last ? t : 0), dd); t++);
        a = a1;
      });
    }
  }
  if (!cornerLots) for (const f of faces) {
    const A0 = G.faceA0(f), A1 = G.faceA1(f);
    if (pavilions) { const m = (A0 + A1) / 2, w = range(rnd, w0, w1); tryLot(f, m - w / 2, m + w / 2, depth); continue; }
    let a = A0 + 0.5;
    while (a + w0 <= A1 - 0.5) {
      const w = Math.min(range(rnd, w0, w1), A1 - 0.5 - a), d = depth * range(rnd, 0.8, 1.1);
      if (close && f === close.f && a + w > close.m - 5 && a < close.m + 5) { a = close.m + 5; continue; }
      // (Where it won't fit, as against a lot round a corner, narrower; failing that, a little on.)
      const fitW = [w, w * 0.66, w * 0.45].find((ww) => (ww === w || ww >= 5) && tryLot(f, a, a + ww, d));
      a += fitW ?? 2;
    }
    // Every side has a building at least (its facility's front door is on each).
    if (!lots.some((l) => l.f === f)) for (const w of [w0, 7, 5, 3.6]) { const m = (A0 + A1) / 2; if (A1 - A0 > w + 1 && tryLot(f, m - w / 2, m + w / 2, depth)) break; }
    // Still none: a small one mid-side, in place of corner lots of sides that have others.
    if (!lots.some((l) => l.f === f) && A1 - A0 > 7) {
      const m = (A0 + A1) / 2, pts = corners(f, m - 3, m + 3, 6);
      // (Trimmed shorter from either end until clear; dropped only if it can't be.)
      const hit = lots.filter((l) => overlaps(l.pts, pts));
      const trimmed = hit.map((h) => {
        for (let k = 1; h.a1 - h.a0 - k >= 5; k++) for (const [t0, t1] of [[h.a0 + k, h.a1], [h.a0, h.a1 - k]]) {
          const q = corners(h.f, t0, t1, h.d);
          if (!overlaps(q, pts)) return { ...h, a0: t0, a1: t1, pts: q };
        }
        return null;
      });
      if (pts.every(([x, z]) => inPoly(poly, x, z)) && !(keep && overlaps(keep, pts))) {
        hit.forEach((h, i) => { const t = trimmed[i]; lots.splice(lots.indexOf(h), 1, ...(t ? [t] : [])); });
        lots.push({ f, a0: m - 3, a1: m + 3, d: 6, pts });
      }
    }
  }
  // (A hand-shaped block's lots, as its file lists them, in place of those picked above. The picking
  // still ran, so the random draws after it are as they were.)
  const own = plan.fileLots(blk.id);
  if (own) lots.splice(0, lots.length, ...own.map((o): Lot => { const f = lotFace(o); return { f, a0: o.a0, a1: o.a1, d: o.depth, pts: corners(f, o.a0, o.a1, o.depth), floors: o.floors, wall: o.wall }; }));
  // The buildings, each in its face's frame: x along the face, z in from it (the street at z < 0),
  // each a recipe (lotBuilding) with its door.
  for (const L of lots) {
    for (const [x, z] of L.pts) PLACED.lots.push(...toTile(x, z));
    const P = G.facePt(L.f, 0, 0), fr: Frame2 = { ox: P.x - ox, oz: P.z - oz, rot: P.h }, side = blk.sides.indexOf(L.f);
    inFrame(fr, [g, s, DC.lamps], () => {
      const b: Rect = { x0: L.a0 + 0.3, z0: 0.4, x1: L.a1 - 0.3, z1: L.d - 0.3 }, rect = [cm2(b.x0), cm2(b.z0), cm2(b.x1), cm2(b.z1)];
      if (L.corner) { place(CT!.cornerLots!, { side, pts: L.corner, district, hs: cm2(hs) }, g, s, rnd); return; }
      if (CT?.lot && (CT.lot.all || (!pavilions && district !== "industrial"))) { place(CT.lot.recipe, { side, rect, district: pavilions ? "park" : district, hs: cm2(hs) }, g, s, rnd); return; }
      if (district === "downtown") {
        const w0 = pick(rnd, CS.walls.downtown), f0 = Math.max(3, Math.round((3 + hs * range(rnd, 4, 14)) * CS.towerScale));
        place("lotBuilding", { use: "tower", side, rect, wall: L.wall ?? w0, floors: L.floors ?? f0, ground: rnd() < 0.5 ? FACADE.LOBBY : FACADE.STOREFRONT, tile: pick(rnd, CS.towerTiles) }, g, s, rnd);
      } else if (district === "commercial") {
        const f0 = Math.min(CS.maxShopFloors, Math.max(1, 1 + Math.floor(rnd() * rnd() * 5))), w0 = pick(rnd, CS.walls.commercial), floors = L.floors ?? f0;
        const tile = floors > 1 ? pick(rnd, CS.upperTiles) : undefined, awn = rnd() < 0.7 ? pick(rnd, CS.awnings) : undefined;
        place("lotBuilding", { use: "shop", side, rect, wall: L.wall ?? w0, floors, ...(tile !== undefined ? { tile } : {}), ...(awn !== undefined ? { awning: awn } : {}) }, g, s, rnd);
      } else if (pavilions) {
        place("lotBuilding", { use: "pavilion", side, rect, wall: pick(rnd, CS.walls.commercial) }, g, s, rnd);
      } else if (district === "residential") {
        const set = range(rnd, 2.2, 3.2), w0 = pick(rnd, CS.walls.residential), f0 = irange(rnd, 1, 2);
        const h = [cm2(b.x0 + 0.8), cm2(b.z0 + set), cm2(b.x1 - 0.8), cm2(Math.min(b.z1, b.z0 + 10))];
        place("lotBuilding", { use: "house", side, rect: h, wall: L.wall ?? w0, floors: L.floors ?? f0 }, g, s, rnd);
        if (rnd() < 0.5) plantTree(s, (h[0] + h[2]) / 2 + range(rnd, -2, 2), CURB_H, h[3] + 2.5, range(rnd, 5, 7), 1.6, pick(rnd, CS.trees.greens), rnd);
      } else {
        place("lotBuilding", { use: "works", side, rect, wall: L.wall ?? pick(rnd, CS.walls.industrial), floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
      }
    });
  }
  // (A hand-shaped block has no close: its lots are the file's.)
  const extra = close && !own ? drawClose(g, s, G, close, poly, ox, oz, lots.map((l) => l.pts), rnd) : [];
  buildInfill(g, s, plan, blk, poly, ox, oz, district, lots, keep, hs, extra);
}

// (A polygon's corners to the centimetre.)
const cmPts = (pts: [number, number][]) => pts.map(([x, z]) => [cm2(x), cm2(z)] as [number, number]);

// A close into block blk off face f (its longest side), or null: where a turning circle (9 m, and
// a pavement round it) fits 20 to 40 m in from the middle of the side, 12 m clear of the block's
// edge, the side being 50 m long at least. m: the lane's place along the side; D: how far in its
// circle starts; (cx, cz): the circle's middle (tile-local).
type Close = { f: number; m: number; D: number; cx: number; cz: number };

function closeOf(G: CityGraph, blk: CBlock, poly: [number, number][], ox: number, oz: number, f: number, seed: number): Close | null {
  const A0 = G.faceA0(f), A1 = G.faceA1(f);
  if (A1 - A0 < 50 || hash2(blk.kx, blk.kz, seed, 0xc1d) >= 0.5) return null;
  const m = (A0 + A1) / 2;
  for (let D = 40; D >= 20; D -= 2) {
    const P = G.facePt(f, m, D + 9), cx = P.x - ox, cz = P.z - oz;
    if (inPoly(poly, cx, cz) && polyDist(poly, cx, cz) >= 12) return { f, m, D, cx, cz };
  }
  return null;
}

// The close's lane, its circle and the houses round it (each fitted inside the block, clear of the
// lots and each other); what it covers, for the block's infill to keep clear of.
function drawClose(g: Batch, s: Batch, G: CityGraph, c: Close, poly: [number, number][], ox: number, oz: number, lots: [number, number][][], rnd: Rand): [number, number][][] {
  const y = CURB_H, at = (a: number, n: number): [number, number] => { const P = G.facePt(c.f, a, n); return [P.x - ox, P.z - oz]; };
  const lane = [at(c.m - 3.5, 0), at(c.m + 3.5, 0), at(c.m + 3.5, c.D + 3), at(c.m - 3.5, c.D + 3)], verge = [at(c.m - 4.7, 0.01), at(c.m + 4.7, 0.01), at(c.m + 4.7, c.D + 2), at(c.m - 4.7, c.D + 2)];   // (its end a cm in from the lane's: shared planes flicker)
  place("close", { lane: cmPts(lane), verge: cmPts(verge), x: cm2(c.cx), z: cm2(c.cz) }, g, s, rnd);
  plantTree(s, c.cx, y + 0.2, c.cz, range(rnd, 5, 7), 1.7, pick(rnd, CS.trees.greens), rnd);
  const covered: [number, number][][] = [verge, [[c.cx - 11, c.cz - 11], [c.cx + 11, c.cz - 11], [c.cx + 11, c.cz + 11], [c.cx - 11, c.cz + 11]]];
  // (In from the side to the circle's middle: the houses at angles round from straight on.)
  const [mx, mz] = at(c.m, 0), il = Math.hypot(c.cx - mx, c.cz - mz), ix = (c.cx - mx) / il, iz = (c.cz - mz) / il;
  const sep = (p: [number, number][], q: [number, number][]) => {
    for (const P of [p, q]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], nx = bz - az, nz = -(bx - ax), A = p.map(([x, z]) => x * nx + z * nz), B = q.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...A) <= Math.min(...B) + 0.3 || Math.max(...B) <= Math.min(...A) + 0.3) return true;
    }
    return false;
  };
  const houses: [number, number][][] = [];
  for (const deg of [0, -50, 50, -100, 100, -140, 140]) {
    const t = deg * Math.PI / 180, ux = ix * Math.cos(t) - iz * Math.sin(t), uz = ix * Math.sin(t) + iz * Math.cos(t);
    const fr: Frame2 = { ox: c.cx + ux * 10.5, oz: c.cz + uz * 10.5, rot: Math.atan2(ux, uz) };
    const pts = ([[-4.5, 0], [4.5, 0], [4.5, 10.5], [-4.5, 10.5]] as [number, number][]).map(([x, z]) => frameApply(fr, x, z));
    if (!pts.every(([x, z]) => inPoly(poly, x, z) && polyDist(poly, x, z) > 0.5) || lots.some((l) => !sep(l, pts)) || houses.some((h) => !sep(h, pts))) continue;
    houses.push(pts);
    inFrame(fr, [g, s, DC.lamps], () => { const wall = pick(rnd, CS.walls.residential); place("closeHouse", { wall, floors: irange(rnd, 1, 2) }, g, s, rnd); });
  }
  return [...covered, ...houses];
}

// What fills a big block's middle, deeper than its lots reach (tile-local `poly`): set-back
// towers downtown, car parks and the odd low building commercially, sheds in industry, back-garden
// trees and sheds where people live, behind each house its own fenced garden. Each piece is
// centred on a grid point, square to the street nearest it (so it follows a bent block round),
// inside the block, clear of the lots and a site's square (`keep`), and 2 m deeper than the
// district's lots from every street (in industry, 5 m: its yards reach the street; car parks
// anywhere clear of the shops, up to the sidewalk where there are none).
// (kerbDoors only looks for a wall to put a door in on a side with no lot, and every side has one
// where it can.) Its own random stream, so the rest of the block is drawn as it was.
type InfillLot = { f: number; a0: number; a1: number; d: number; pts: [number, number][]; corner?: unknown };

function buildInfill(g: Batch, s: Batch, plan: CityPlan, blk: CBlock, poly: [number, number][], ox: number, oz: number, district: District, lots: InfillLot[], keep: [number, number][] | null, hs: number, extra: [number, number][][] = []) {
  if (district === "park") return;
  // (Industry's yards come up near the street: sheds and stacked containers behind a fence line.)
  const G = plan.graph, rnd = mulberry32(hash2(blk.kx, blk.kz, plan.seed, 0x1f11)), taken = lots.map((l) => l.pts);
  const depth = district === "industrial" ? 5 : LOT_DEPTH[district] + 2;
  const deep = (x: number, z: number, dep = depth) => inPoly(poly, x, z) && polyDist(poly, x, z) >= dep;
  const sep = (p: [number, number][], q: [number, number][], gap = 2) => {   // (separated, `gap` apart at least)
    for (const P of [p, q]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l;
      const A = p.map(([x, z]) => x * nx + z * nz), B = q.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...A) + gap <= Math.min(...B) + 1e-6 || Math.max(...B) + gap <= Math.min(...A) + 1e-6) return true;
    }
    return false;
  };
  // The way along the street nearest (x, z): the block's nearest edge.
  const along = (x: number, z: number): [number, number] => {
    let best = Infinity, ex = 1, ez = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < best) { best = d; const l = Math.sqrt(l2); ex = dx / l; ez = dz / l; }
    }
    return [ex, ez];
  };
  const placed: [number, number][][] = [...extra];
  // (A piece whose corners are all inside a concave block can still span its notch: none of the
  // block's own corners may be inside the piece.)
  const spans = (pts: [number, number][]) => poly.some(([x, z]) => inPoly(pts, x, z));
  // A w by d rectangle centred on (x, z), w along (ex, ez), if it fits: its corners deep inside, clear of the rest.
  const fit = (x: number, z: number, ex: number, ez: number, w: number, d: number, gap = 2, dep = depth) => {
    const nx = -ez, nz = ex, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + ex * a * w / 2 + nx * b * d / 2, z + ez * a * w / 2 + nz * b * d / 2] as [number, number]);
    if (!pts.every(([px, pz]) => deep(px, pz, dep)) || spans(pts)) return false;
    if (taken.some((t) => !sep(t, pts, gap)) || placed.some((t) => !sep(t, pts, gap)) || (keep && !sep(keep, pts, 2))) return false;
    placed.push(pts);
    return true;
  };
  if (district === "residential") {
    // Behind each house its garden, as wide as its lot and as deep as the block allows (14 m at
    // most), fenced on three sides; in it a tree, perhaps a shed at the back, perhaps a patio. (A
    // corner house has none: its back is the rows' gardens' corner.)
    for (const L of lots) if (!L.corner) for (const gd of [14, 11, 8, 5]) {
      const A0 = L.a0 + 0.3, A1 = L.a1 - 0.3, pts = [[A0, L.d], [A1, L.d], [A1, L.d + gd], [A0, L.d + gd]].map(([a, n]) => { const P = G.facePt(L.f, a, n); return [P.x - ox, P.z - oz] as [number, number]; });
      if (!pts.every(([x, z]) => inPoly(poly, x, z) && polyDist(poly, x, z) > 0.3) || spans(pts)) continue;
      if (lots.some((o) => o !== L && !sep(o.pts, pts, 0)) || placed.some((t) => !sep(t, pts, 0.3)) || (keep && !sep(keep, pts, 1))) continue;   // (other gardens a little off: their fences never coincide)
      placed.push(pts);
      const P = G.facePt(L.f, 0, 0), fence = rnd() < 0.5 ? 0xece8dc : 0x8a6a48, n0 = L.d, n1 = L.d + gd;
      inFrame({ ox: P.x - ox, oz: P.z - oz, rot: P.h }, [g, s, DC.lamps], () => {
        const patio = rnd() < 0.35, shed = gd >= 8 && rnd() < 0.3;
        place("garden", { rect: [cm2(A0), cm2(n0), cm2(A1), cm2(n1)], fence, ...(patio ? { patio: true } : {}), ...(shed ? { shed: pick(rnd, CS.walls.residential) } : {}) }, g, s, rnd);
        // (The tree clear of the shed: in front of it, a crown's width off.)
        if (rnd() < 0.75) plantTree(s, range(rnd, A0 + 1.5, Math.max(A0 + 1.5, A1 - 3.5)), CURB_H, range(rnd, n0 + 4, Math.max(n0 + 4, n1 - (shed ? 5 : 2))), range(rnd, 5, 8), range(rnd, 1.4, 2.2), pick(rnd, CS.trees.greens), rnd);
      });
      break;
    }
  }
  if (district === "commercial") {
    // Car parks first, as big as the space allows (a row of bays and its aisle 11 m deep, up to
    // two pairs of rows), anywhere clear of the shops: where a side has none, up to the sidewalk.
    const PARK = 3;
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    for (let z = Math.min(...zs) + PARK; z <= Math.max(...zs) - PARK; z += 3) for (let x = Math.min(...xs) + PARK; x <= Math.max(...xs) - PARK; x += 3) {
      // (The smallest car park, 11 m deep, needs its middle PARK + 5.5 m in from the block's edge;
      // and not in a car park already.)
      if (!deep(x, z, PARK + 5.5) || placed.some((t) => inPoly(t, x, z))) continue;
      const [ex, ez] = along(x, z);
      let wd: [number, number] | null = null;
      for (const d of [27, 22, 16, 11]) { for (const w of [44, 36, 28, 20, 13]) if (fit(x, z, ex, ez, w, d, 0.6, PARK)) { wd = [w, d]; break; } if (wd) break; }
      if (!wd) continue;
      const [w, d] = wd, b: Rect = { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 };
      // (A themed city may lay out something else there: ThemeBuild.carPark.)
      if (CT?.carPark) { inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => CT!.carPark!(w, d, g, s, rnd)); continue; }
      inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => {
        // (Its bays' cars: a colour for each bay with one in, 0 for an empty bay, row by row.)
        const cars: number[] = [];
        for (let zz = b.z0 + 0.3, k = 0; zz + 5 <= b.z1 - 0.3; zz += k % 2 ? 5 : 11, k++) for (let xx = b.x0 + 0.3; xx + 2.6 <= b.x1 - 0.3; xx += 2.6) cars.push(rnd() < 0.5 ? pick(rnd, PARKED_COLORS) : 0);
        place("carPark", { w, d, cars }, g, s, rnd);
      });
    }
    // Then what paving is left, too narrow for a car park: trees in kerbed planters, every 6 m or so.
    for (let z = Math.min(...zs) + PARK; z <= Math.max(...zs) - PARK; z += 6) for (let x = Math.min(...xs) + PARK; x <= Math.max(...xs) - PARK; x += 6) {
      if (!deep(x, z, PARK)) continue;
      const [ex, ez] = along(x, z);
      if (!fit(x, z, ex, ez, 2.2, 2.2, 0.8, PARK)) continue;
      inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => {
        place("planter", {}, g, s, rnd);
        plantTree(s, 0, CURB_H + 0.35, 0, range(rnd, 4.5, 6.5), range(rnd, 1.3, 1.9), pick(rnd, CS.trees.greens), rnd);
      });
    }
  }
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), step = district === "residential" ? 4 : 3;
  for (let z = Math.min(...zs) + depth; z <= Math.max(...zs) - depth; z += step) for (let x = Math.min(...xs) + depth; x <= Math.max(...xs) - depth; x += step) {
    if (!deep(x, z)) continue;
    const [ex, ez] = along(x, z), fr: Frame2 = { ox: x, oz: z, rot: Math.atan2(-ez, ex) };
    if (district === "residential") {
      // Back gardens: a tree here and there, now and then a shed.
      if (rnd() < 0.6 && fit(x, z, ex, ez, 2.5, 2.5)) inFrame(fr, [g, s, DC.lamps], () => {
        if (rnd() < 0.15) place("shed", { wall: pick(rnd, CS.walls.residential) }, g, s, rnd);
        else plantTree(s, range(rnd, -1, 1), CURB_H, range(rnd, -1, 1), range(rnd, 5, 8), range(rnd, 1.4, 2.2), pick(rnd, CS.trees.greens), rnd);
      });
      continue;
    }
    const [w, d] = district === "industrial" ? [range(rnd, 18, 30), range(rnd, 12, 20)] : district === "downtown" ? [range(rnd, 14, 20), range(rnd, 12, 18)] : [range(rnd, 14, 24), range(rnd, 8, 14)];
    let built = false;
    for (const k of district === "industrial" ? [1, 0.75, 0.55, 0.45] : [1, 0.75, 0.55]) {
      if (!fit(x, z, ex, ez, w * k, d * k)) continue;
      const b: Rect = { x0: -w * k / 2, z0: -d * k / 2, x1: w * k / 2, z1: d * k / 2 };
      inFrame(fr, [g, s, DC.lamps], () => {
        const rect = [cm2(b.x0), cm2(b.z0), cm2(b.x1), cm2(b.z1)];
        if (CT?.backBuilding?.(district, b, rect, hs, g, s, rnd)) return;
        if (district === "downtown") {
          const wall = pick(rnd, CS.walls.downtown), floors = Math.max(4, Math.round((5 + hs * range(rnd, 6, 18)) * CS.towerScale));
          place("lotBuilding", { use: "tower", side: -1, rect, wall, floors, ground: FACADE.LOBBY, tile: pick(rnd, CS.towerTiles) }, g, s, rnd);
        } else place("lotBuilding", { use: "works", side: -1, rect, wall: pick(rnd, district === "industrial" ? CS.walls.industrial : CS.walls.commercial), floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
      });
      built = true;
      break;
    }
    // (An industrial yard with no room for a shed: shipping containers, in a row or two, stacked.)
    if (!built && district === "industrial" && rnd() < 0.7) {
      const rows = rnd() < 0.5 ? 2 : 1, n = 2 + Math.floor(rnd() * 3), W = n * 2.6, D = rows * 6.3;
      if (fit(x, z, ex, ez, W, D)) inFrame(fr, [g, s, DC.lamps], () => {
        // (Each stack's containers' colours, bottom up: n along, `rows` deep.)
        const stacks: number[][] = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const hgt = 1 + Math.floor(rnd() * 2), st: number[] = []; for (let lv = 0; lv < hgt; lv++) st.push(pick(rnd, CONTAINER_COLORS)); stacks.push(st); }
        if (CT?.yard) place(CT.yard, { w: cm2(W), d: cm2(D) }, g, s, rnd);
        else place("containers", { n, rows, stacks }, g, s, rnd);   // (a themed city may draw its own in their place: ThemeBuild.draws)
      });
    }
  }
}

const PARKED_COLORS = [0xb8bcc2, 0x2a2c30, 0xe8e6e0, 0x8a1e22, 0x24426e, 0x5a6066, 0x6e5a3a];

// (A site's layout as plain data, for its recipe.)
const plainOf = <T,>(L: T): T => JSON.parse(JSON.stringify(L));

// ---- The grid block's district builders (from districts.ts) ----

// ---- districts ------------------------------------------------------------------------------
function buildDowntown(g: Batch, s: Batch, B: Rect, hs: number, rnd: Rand) {
  place("paving", { rect: rectOf(B), c: "pavers" }, g, s, rnd);
  const lots = splitLots(B, rnd() < 0.35 ? 1 : rnd() < 0.6 ? 2 : 4, rnd);
  let marqueeDone = false, plazaDone = false;
  const towers: Recipe[] = [];
  for (const lot of lots) {
    // A plaza takes one corner lot at most: a whole block side without a building has no front
    // door for a delivery (kerbDoors).
    if (lots.length > 1 && rnd() < 0.12 && lots.length === 4 && !plazaDone) { place("cornerPlaza", { rect: rectOf(lot) }, g, s, rnd); plazaDone = true; continue; }
    const r = inset(lot, 0.4);
    const wall = pick(rnd, CS.walls.downtown);
    const pod = irange(rnd, 2, 4);
    const ground = rnd() < 0.5 ? FACADE.LOBBY : FACADE.STOREFRONT, podTile = pick(rnd, [FACADE.PUNCHED, FACADE.BRICK, FACADE.DECO]);
    const front = streetSide(r, B, 3);
    let sign: string | undefined;
    if (front >= 0 && !marqueeDone && wantsMarquee()) { sign = "marquee"; marqueeDone = true; }
    else if (front >= 0 && rnd() < CS.neon * 0.5) sign = "neon";
    const twIn = range(rnd, 2.2, 4.5), tw = inset(r, twIn);
    const floors = Math.round((5 + hs * range(rnd, 5, 14)) * CS.towerScale);
    const fields: Record<string, unknown> = { rect: rectOf(r), wall, pod, ground, podTile, front, ...(sign ? { sign } : {}) };
    if (!(tw.x1 - tw.x0 < 6 || tw.z1 - tw.z0 < 6 || floors < 6)) {
      const towerWall = rnd() < 0.5 ? wall : pick(rnd, CS.walls.downtown), tile = pick(rnd, CS.towerTiles);
      Object.assign(fields, { inset: cm2(twIn), floors, towerWall, tile });
      if (rnd() < 0.35 && tw.x1 - tw.x0 > 12) fields.crown = irange(rnd, 2, 4);   // a setback crown
    }
    towers.push(place("podiumTower", fields, g, s, rnd));
  }
  // An antenna with a red tip on the block's tallest tower, over 45 m (its recipe's `antenna`).
  let tallest = 45, top: Recipe | null = null;
  for (const t of towers) { const h = podiumTop(t); if (h > tallest) { tallest = h; top = t; } }
  if (top) place("antenna", { x: cm2(podiumRoof(top)[0]), z: cm2(podiumRoof(top)[1]), y: cm2(tallest) }, g, s, rnd);
}

// A podium tower's top, from its recipe: its podium's floors, its tower's and its crown's.
function podiumTop(R: Recipe) {
  const pod = CURB_H + 5 + ((R.pod as number) - 1) * 3.6;
  return R.floors === undefined ? pod : pod + (R.floors as number) * 3.6 + ((R.crown as number | undefined) ?? 0) * 3.6;
}

// The middle of its roof.
function podiumRoof(R: Recipe): [number, number] { const [x0, z0, x1, z1] = R.rect as number[]; return [(x0 + x1) / 2, (z0 + z1) / 2]; }

// Split a block into 1, 2 or 4 lots.
function splitLots(B: Rect, n: number, rnd: Rand): Rect[] {
  if (n === 1) return [B];
  const fx = range(rnd, 0.4, 0.6), fz = range(rnd, 0.4, 0.6);
  const mx = B.x0 + (B.x1 - B.x0) * fx, mz = B.z0 + (B.z1 - B.z0) * fz;
  if (n === 2) return rnd() < 0.5
    ? [{ ...B, x1: mx }, { ...B, x0: mx }]
    : [{ ...B, z1: mz }, { ...B, z0: mz }];
  return [{ x0: B.x0, z0: B.z0, x1: mx, z1: mz }, { x0: mx, z0: B.z0, x1: B.x1, z1: mz },
          { x0: B.x0, z0: mz, x1: mx, z1: B.z1 }, { x0: mx, z0: mz, x1: B.x1, z1: B.z1 }];
}

// Grid lots along the block's edges; the interior cells (not touching a street) come back flagged.
function gridLots(B: Rect, nx: number, nz: number): { r: Rect; edge: boolean }[] {
  const out: { r: Rect; edge: boolean }[] = [];
  const w = (B.x1 - B.x0) / nx, d = (B.z1 - B.z0) / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      out.push({ r: { x0: B.x0 + i * w, z0: B.z0 + j * d, x1: B.x0 + (i + 1) * w, z1: B.z0 + (j + 1) * d },
                 edge: i === 0 || j === 0 || i === nx - 1 || j === nz - 1 });
  for (const { r } of out) for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.lots.push(...toTile(x, z));   // (for the city maps)
  return out;
}

function buildCommercial(g: Batch, s: Batch, B: Rect, rnd: Rand) {
  place("paving", { rect: rectOf(B), c: "pavers" }, g, s, rnd);
  const nx = irange(rnd, 2, 3), nz = irange(rnd, 2, 3);
  for (const { r, edge } of gridLots(B, nx, nz)) {
    if (!edge) {
      // (A few parked cars, nose in or backed in: each its side of the aisle and its look, one draw.)
      const cars: (number[] | 0)[] = [];
      for (let i = 0; i < 4; i++) if (rnd() < 0.6) { const side = rnd() < 0.5 ? -2 : 2; cars.push([side, Math.round(rnd() * 1e6) / 1e6]); } else cars.push(0);
      place("parkingLot", { rect: rectOf(r), cars }, g, s, rnd);
      continue;
    }
    const floors = Math.min(CS.maxShopFloors, Math.max(CS.id === "mainstreet" ? 2 : 1, 1 + Math.floor(rnd() * rnd() * 5)));
    const wall = pick(rnd, CS.walls.commercial), b = inset(r, 0.15);
    const tile = floors > 1 ? pick(rnd, CS.upperTiles) : undefined;
    // Awning over the storefront on the street side; neon; a fire escape up a tall one.
    const side = streetSide(b, B, 1), awn = side >= 0 && rnd() < 0.7 ? pick(rnd, CS.awnings) : undefined;
    const neon = side >= 0 && rnd() < CS.neon, esc = side >= 0 && CS.fireEscapes && floors >= 3 && rnd() < 0.5;
    place("shop", { rect: rectOf(b), floors, wall, side, ...(tile !== undefined ? { tile } : {}), ...(awn !== undefined ? { awning: awn } : {}), ...(neon ? { neon: true } : {}), ...(esc ? { fireEscape: true } : {}) }, g, s, rnd);
  }
}

function buildResidential(g: Batch, s: Batch, B: Rect, rnd: Rand) {
  place("paving", { rect: rectOf(B), c: "grass" }, g, s, rnd);
  if (rnd() < 0.25) { // apartment courts
    for (const { r } of gridLots(B, 2, 2)) {
      const b = inset(r, 2.2);
      const wall = pick(rnd, CS.walls.residential.concat(CS.walls.commercial.slice(0, 3)));
      const floors = irange(rnd, 3, 5), side = streetSide(b, B, 4);
      place("court", { rect: rectOf(b), wall, floors, side, tile: pick(rnd, [FACADE.APARTMENT, FACADE.BRICK, FACADE.RESIDENTIAL]) }, g, s, rnd);
      plantTree(s, (r.x0 + r.x1) / 2 + range(rnd, -6, 6), CURB_H, side % 2 ? (r.z0 + r.z1) / 2 : (side === 0 ? r.z1 - 1.2 : r.z0 + 1.2), range(rnd, 5, 7), 1.6, pick(rnd, CS.trees.greens), rnd);
    }
    return;
  }
  if (CS.houses === "row") { buildRowHouses(g, s, rnd); return; }
  // Houses on a 4x4 lot grid; the middle four cells are back gardens.
  const lots = gridLots(B, 4, 4);
  for (const { r, edge } of lots) {
    if (!edge) {
      if (rnd() < 0.6) plantTree(s, range(rnd, r.x0 + 2, r.x1 - 2), CURB_H, range(rnd, r.z0 + 2, r.z1 - 2), range(rnd, 5, 8), range(rnd, 1.5, 2.3), pick(rnd, CS.trees.greens), rnd);
      else if (rnd() < 0.3) place("pool", { rect: rectOf({ x0: r.x0 + 3, z0: r.z0 + 3, x1: r.x1 - 3, z1: r.z1 - 4 }) }, g, s, rnd);
      else place("shed", { x: cm2((r.x0 + r.x1) / 2), z: cm2((r.z0 + r.z1) / 2), wall: pick(rnd, CS.walls.residential) }, g, s, rnd);
      continue;
    }
    const front = streetSide(r, B, 1);
    const lw = r.x1 - r.x0, ld = r.z1 - r.z0;
    // House footprint: wide along the frontage, set back from it.
    const along = Math.min(range(rnd, 6.5, 8.5), (front % 2 ? ld : lw) - 1.6);
    const deep = range(rnd, 6.5, 8);
    const setback = range(rnd, 2.2, 3.2);
    const ca = front % 2 ? (r.z0 + r.z1) / 2 + range(rnd, -0.6, 0.6) : (r.x0 + r.x1) / 2 + range(rnd, -0.6, 0.6);
    let h: Rect;
    if (front === 0) h = { x0: ca - along / 2, x1: ca + along / 2, z1: r.z1 - setback, z0: r.z1 - setback - deep };
    else if (front === 2) h = { x0: ca - along / 2, x1: ca + along / 2, z0: r.z0 + setback, z1: r.z0 + setback + deep };
    else if (front === 1) h = { z0: ca - along / 2, z1: ca + along / 2, x1: r.x1 - setback, x0: r.x1 - setback - deep };
    else h = { z0: ca - along / 2, z1: ca + along / 2, x0: r.x0 + setback, x1: r.x0 + setback + deep };
    const wall = pick(rnd, CS.walls.residential);
    const bungalow = CS.houses === "bungalow";
    const floors = bungalow ? 1 : rnd() < 0.55 ? 2 : 1;
    const fields: Record<string, unknown> = { rect: rectOf(h), lot: rectOf(r), front, wall, floors };
    if (bungalow) { fields.bungalow = true; if (rnd() < 0.6) fields.gravel = true; }
    else { fields.gable = pick(rnd, CS.gables); if (rnd() < 0.5) fields.chimney = true; }
    place("house", fields, g, s, rnd);
    // A yard tree.
    if (rnd() < 0.45) {
      const fx = (h.x0 + h.x1) / 2, fz = (h.z0 + h.z1) / 2;
      const tz = front % 2 ? (rnd() < 0.5 ? r.z0 + 1.3 : r.z1 - 1.3) : fz, tx = front % 2 ? fx : (rnd() < 0.5 ? r.x0 + 1.3 : r.x1 - 1.3);
      if (rnd() < 0.3) place("conifer", { x: cm2(tx), z: cm2(tz), h: cm2(range(rnd, 5, 7)) }, g, s, rnd);
      else plantTree(s, tx, CURB_H, tz, range(rnd, 4.5, 6), range(rnd, 1.2, 1.7), pick(rnd, CS.trees.greens), rnd);
    }
  }
}

// Row houses along every street side, touching, with gardens behind: painted Victorians with
// bay windows and street-facing gables in a coastal city, brick and brownstone with flat roofs
// and cornices elsewhere.
function buildRowHouses(g: Batch, s: Batch, rnd: Rand) {
  const victorian = CS.id === "coastal";
  const depth = 10, setback = victorian ? 1.2 : 0.6;
  for (let side = 0; side < 4; side++) {
    // The north and south rows run the full block; east and west rows fill between them.
    const [lo, hi] = side < 2 ? [9.4, 50.6] : [9 + setback + depth + 0.6, 51 - setback - depth - 0.6];
    const n0 = setback, n1 = setback + depth;
    let a = lo, alt = 0;
    const stoops: number[] = [];   // (door a, bay width) of each
    let doorAt = -1, doorD = Infinity;
    while (hi - a > 4.2) {
      const w = Math.min(hi - a, hi - a < 9 ? hi - a : range(rnd, 4.8, 6.4));
      const wall = pick(rnd, CS.walls.residential);
      const floors = victorian ? irange(rnd, 2, 3) : irange(rnd, 3, 4);
      const tile = victorian ? FACADE.SIDING : pick(rnd, [FACADE.BRICK, FACADE.RESIDENTIAL, FACADE.APARTMENT]);
      // The painted door's bay (facadeBox: the middle bay of the street wall, in its corner order).
      { const da = doorBayA(side, a, w); if (Math.abs(da - 25) < doorD) { doorD = Math.abs(da - 25); doorAt = da; } }
      // (Its two ends, each to the centimetre, so its wall and its neighbour's meet exactly.)
      const e0 = cm2(a), e1 = cm2(a + w);
      place("rowHouse", { side, a0: e0, a1: e1, n0: cm2(n0), wall, floors, tile, ...(victorian ? { gable: pick(rnd, CS.gables), alt: alt++ & 1 } : {}) }, g, s, rnd);
      if (!victorian) stoops.push(doorBayA(side, e0, e1 - e0), (e1 - e0) / Math.max(1, Math.round((e1 - e0) / BAY)));
      a += w;
    }
    // A step at each painted door, as entranceDoor gives the real one (its half width from the
    // painted frame's: PAINTED_DOORS), but not at the house whose door the driver uses, on a block
    // that has one (kerbDoors: a facility's, at a kerb or a stand), which has its own step.
    const pd = PAINTED_DOORS[FACADE.DOOR]!, kind = siteLayout(DC.plan, DC.cx, DC.cz).kind;
    const real = doorAt >= 0 && !!DC.fac && (kind === "kerb" || kind === "stand"), steps: number[] = [];
    for (let i = 0; i < stoops.length; i += 2) {
      const sa = stoops[i], hw = stoops[i + 1] * (pd[1] - pd[0]) / 2 / FACADE_TILE + 0.15;
      if (!real || Math.abs(sa - doorAt) > 0.5) steps.push(cm2(sa - hw), cm2(sa + hw));
    }
    if (steps.length) place("stoops", { side, n0: cm2(n0), steps }, g, s, rnd);
    if (doorAt >= 0) place("doorSpot", { side, a: cm2(doorAt), n: cm2(n0) }, g, s, rnd);
  }
  // Back gardens.
  for (let i = 0; i < 4; i++) {
    const [x, z] = frontPt(0, range(rnd, 22, 38), range(rnd, 13, 29));
    if (rnd() < 0.7) plantTree(s, x, CURB_H, z, range(rnd, 5, 7), range(rnd, 1.4, 2), pick(rnd, CS.trees.greens), rnd);
  }
}

// `stand`: a service bay's container at the kerb (buildStand); no yard faces it.
function buildIndustrial(g: Batch, s: Batch, B: Rect, rnd: Rand, stand: StandLayout | null = null) {
  place("paving", { rect: rectOf(B), c: "concrete" }, g, s, rnd);
  const two = rnd() < 0.45;
  const lots = two ? splitLots(B, 2, rnd) : [B];
  for (const lot of lots) {
    // Warehouse set back from the streets with a yard on one side for the docks.
    let yardSide = irange(rnd, 0, 3);
    if (stand && yardSide === FACE_OF[stand.side]) yardSide = (yardSide + 1) % 4;
    const yard = range(rnd, 11, 15);
    const r = inset(lot, 2.5);
    // (Further back behind an end-on container, on its side of the block.)
    if (stand?.forklift) {
      const f = FACE_OF[stand.side], gap = END_ON_DEPTH + 0.6;
      if (f === 0 && lot.z1 === B.z1) r.z1 = B.z1 - gap; else if (f === 1 && lot.x1 === B.x1) r.x1 = B.x1 - gap;
      else if (f === 2 && lot.z0 === B.z0) r.z0 = B.z0 + gap; else if (f === 3 && lot.x0 === B.x0) r.x0 = B.x0 + gap;
    }
    if (yardSide === 0) r.z1 -= yard; else if (yardSide === 1) r.x1 -= yard; else if (yardSide === 2) r.z0 += yard; else r.x0 += yard;
    // (Clear of a side-on container by 20 cm, its corner posts and rails included: where the
    // building's end met them, the two shared planes and flickered.)
    if (stand && !stand.forklift) {
      const b = standBox(stand), c = frontRect(stand.side, b.a0 - 0.25, b.a1 + 0.25, b.n0 - 0.25, b.n1 + 0.25);
      if (r.x0 < c.x1 && r.x1 > c.x0 && r.z0 < c.z1 && r.z1 > c.z0) {
        const cut = [c.x1 - r.x0, r.x1 - c.x0, c.z1 - r.z0, r.z1 - c.z0], k = cut.indexOf(Math.min(...cut));
        if (k === 0) r.x0 = c.x1; else if (k === 1) r.x1 = c.x0; else if (k === 2) r.z0 = c.z1; else r.z1 = c.z0;
      }
    }
    if (r.x1 - r.x0 < 8 || r.z1 - r.z0 < 8) continue;
    const wall = pick(rnd, CS.walls.industrial), height = range(rnd, 9, 12);
    const street = streetSide(r, lot, 6), ghost = street >= 0 && street !== yardSide && rnd() < CS.ghostSigns;
    const along = yardSide % 2 === 0; // dock wall runs along x
    // A port yard holds containers under a gantry crane; an old brick one has a rail spur.
    // (More often on the waterfront: outline.ts.)
    const quay = !!DC.plan?.shoreLine.nearShore(DC.cx, DC.cz);
    let special = CS.cranes && rnd() < (quay ? 0.85 : 0.45) ? "crane" : CS.rail && rnd() < 0.45 ? "rail" : "";
    if (stand) special = "";   // a yard can reach the kerb at the block's corners
    // (Its parked trailers: a colour for each dock, 0 for none.)
    const n = special ? 0 : Math.floor(((along ? r.x1 - r.x0 : r.z1 - r.z0) - 2) / 4.5), trailers: number[] = [];
    for (let i = 0; i < n; i++) trailers.push(rnd() > 0.45 ? 0 : pick(rnd, [0xeeeeea, 0xeeeeea, 0xb03a2e, 0x2d5f9a, 0x8a8f94]));
    const extra = rnd() < 0.35 ? "tanks" : rnd() < 0.3 ? "stack" : "";
    // A small office annex with a ribbon window at one end of the street side.
    let annex: Record<string, unknown> | null = null;
    if (rnd() < 0.6) {
      const side = streetSide(r, lot, 4);
      const o: Rect = side === 2 ? { x0: r.x0 + 1, x1: r.x0 + 9, z0: r.z0 - 4.5, z1: r.z0 }
        : side === 0 ? { x0: r.x0 + 1, x1: r.x0 + 9, z0: r.z1, z1: r.z1 + 4.5 }
        : side === 3 ? { z0: r.z0 + 1, z1: r.z0 + 9, x0: r.x0 - 4.5, x1: r.x0 }
        : side === 1 ? { z0: r.z0 + 1, z1: r.z0 + 9, x0: r.x1, x1: r.x1 + 4.5 } : null as unknown as Rect;
      if (o && o.x0 >= lot.x0 && o.z0 >= lot.z0 && o.x1 <= lot.x1 && o.z1 <= lot.z1 && side !== yardSide) annex = { rect: rectOf(o), wall: pick(rnd, CS.walls.downtown), side };
    }
    place("warehouse", { lot: rectOf(lot), rect: rectOf(r), yardSide, wall, height: cm2(height), ...(ghost ? { ghost: street } : {}), ...(special ? { special } : {}), trailers, ...(extra ? { extra } : {}), ...(annex ? { annex } : {}) }, g, s, rnd);
  }
}

function buildPark(g: Batch, s: Batch, B: Rect, rnd: Rand, keep: Rect | null = null) {
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, w = B.x1 - B.x0;
  // (No pond where it would reach a deep stand's back.)
  const pond = rnd() < 0.4 && !(keep && Math.max(keep.x0 - (cx + w * 0.22), 0, (cx + w * 0.22) - keep.x1) ** 2 + Math.max(keep.z0 - (cz + w * 0.22), 0, (cz + w * 0.22) - keep.z1) ** 2 < 6.3 ** 2);
  place("park", { rect: rectOf(B), ...(pond ? { pond: true } : {}) }, g, s, rnd);
  const n = irange(rnd, 16, 26);
  for (let i = 0; i < n; i++) {
    const x = range(rnd, B.x0 + 2, B.x1 - 2), z = range(rnd, B.z0 + 2, B.z1 - 2);
    if (Math.abs(x - cx) < 2.6 || Math.abs(z - cz) < 2.6) continue;
    if (pond && Math.hypot(x - (cx + w * 0.22), z - (cz + w * 0.22)) < 7.5) continue;
    if (keep && x > keep.x0 && x < keep.x1 && z > keep.z0 && z < keep.z1) continue;   // the stand's corner of the park
    if (rnd() < 0.25) { const h = range(rnd, 6, 9); place("conifer", { x: cm2(x), z: cm2(z), h: cm2(h), c: pick(rnd, [0x1f5a34, 0x24663a]) }, g, s, rnd); }
    else plantTree(s, x, CURB_H, z, range(rnd, 5.5, 9), range(rnd, 1.6, 2.6), pick(rnd, CS.trees.greens), rnd);
  }
}

// The frontage `a` of the painted door on a row house spanning [a, a + w] (facadeBox puts it in
// bay floor(bays / 2) of the street wall, counted along the wall's corner order).
function doorBayA(side: number, a: number, w: number): number {
  const bays = Math.max(1, Math.round(w / BAY)), f = (Math.floor(bays / 2) + 0.5) / bays;
  // Corner order runs +z x0->x1, +x z1->z0, -z x1->x0, -x z0->z1: with the frontage or against it.
  const face = FACE_OF[side], dirs: [number, number][] = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  const [fx, fz] = FWD[FRONT_NODE[side][2]], along = dirs[face][0] * fx + dirs[face][1] * fz > 0;
  return along ? a + w * f : a + w * (1 - f);
}

const END_ON_DEPTH = 6.06;   // room behind an end-on container's doors (crew.ts parks the forklift in it)

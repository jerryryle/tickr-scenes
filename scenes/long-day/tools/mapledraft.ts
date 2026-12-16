// This tool draws Maple Falls, the main-street town on a waterfall, from its spec below, and writes its
// city file and its contents (docs/long-day-cities.md, "Hill towns"). An upper town stands on an
// escarpment 70 m over a lower town, and a river falls from one to the other.
//
// The upper town climbs from the north gates by Main Hill to a mill pond at 70 m, with the
// courthouse on an island in it. West of the pond the land dips to a saddle at 57 m and climbs to a
// crown at 68 m with the water tower, and east of it a shelf lies at 48 m. The river leaves the pond
// under the top street, falls over the escarpment into a plunge pool, and runs through the lower
// town to the south rim with two bends. The lower town's Main Street looks up at the falls. A hill
// at 26 m stands west of it and a knoll at 32 m east of it.
//
// Two roads climb the escarpment: Switchback Road at its west end, with a hairpin, and Ledge Road
// along the rock face to its east end. Winding roads join the rest (MP_ROADS, tools/hillroads.ts).
// The 13 gates keep their ids, outer ends and directions.
//
// Run it with make mapledraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/mapledraft/mapledraft-mainstreet-maple-falls.txt (tools/hilltown.ts runHillTool), and the
// plan's outline to build/mapledraft/plan.svg.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist, TILE } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { arcOf, insidePoint } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { CLIFF_STEEP, FIELD_STEEP, HillGround } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import type { Recipe } from "../src/contents.ts";
import { frameApply } from "../src/placed.ts";
import type { CityContents } from "./cityfiles.ts";
import { hrCheck, hrCross, hrLamps, hrLots, hrRoad, hrSvg, hrTower } from "./hillroads.ts";
import type { HrDraft, HrRole } from "./hillroads.ts";
import { HD_RIM, hdBackDist, hdCm, hdFaceDist, hdFacility, hdFieldAt, hdFieldChecks, hdHouseChecks, hdIsDock, hdNoise, hdReadBack, hdRoofs, hdSites, hdSloped, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt } from "./hilltown.ts";

const MP_ID = "mainstreet-maple-falls";
const mpProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
type MpPt = [number, number, number];   // This is a junction's x and z and the height there (m).
// Main Hill's rows each stand at one height and bow north at Main Street (x = 10) by MP_BOW m for each
// square metre off it, as the contours of a round hill do. Its columns climb from row to row.
const MP_BOW = 0.0003;
const mpHill = (x: number, z: number, y: number): MpPt => [x, 2 * Math.round((z + MP_BOW * (x - 10) ** 2) / 2), y];
const MP_A = (x: number) => mpHill(x, -614, 14), MP_B = (x: number) => mpHill(x, -520, 28), MP_C = (x: number) => mpHill(x, -426, 42), MP_D = (x: number) => mpHill(x, -332, 56), MP_E = (x: number, y = 70) => mpHill(x, -238, y);
const mpAt = (p: MpPt): HdPt => [p[0], p[1]];
// MP_STREETS holds the streets, each a line of junctions, straight from one to the next. (All but the rim's, the
// gates' and Cider St's at z = -411 stand on even metres, so their pavements' backs, 9 m out, miss
// the height field's samples, which stand on even metres too.)
const MP_STREETS: [string, MpPt[]][] = [
  // The rim stands at 0 at the gates and along the lower town, and a few metres up between the upper gates.
  ["North Road", [[-711, -711, 8], [-600, -711, 8], [-291, -711, 0], [9, -711, 0], [249, -711, 0], [430, -711, 8], [609, -711, 0], [729, -711, 6]]],
  ["West Road", [[-711, -711, 8], [-711, -471, 0], [-711, 9, 0], [-711, 190, 0], [-711, 429, 0], [-711, 600, 6], [-711, 729, 0]]],
  ["East Road", [[729, -711, 6], [729, -600, 6], [729, -411, 0], [729, -170, 10], [729, 70, 8], [729, 189, 0], [729, 489, 0], [729, 600, 0], [729, 729, 0]]],
  ["South Road", [[-711, 729, 0], [-530, 729, 6], [-351, 729, 0], [-290, 729, 0], [-210, 729, 0], [-134, 729, 0], [-60, 729, 0], [70, 729, 0], [150, 729, 0], [230, 729, 0], [300, 729, 0], [369, 729, 0], [460, 729, 0], [549, 729, 0], [640, 729, 0], [729, 729, 0]]],
  // These streets are Main Hill's.
  ["Aspen St", [MP_A(-290), MP_A(-180), MP_A(-90), MP_A(10), MP_A(110), MP_A(250), [430, -590, 14], [610, -600, 14], [729, -600, 6]]],
  ["Birch St", [MP_B(-290), MP_B(-180), MP_B(-90), MP_B(10), MP_B(110), MP_B(250)]],
  ["Chestnut St", [MP_C(-180), MP_C(-90), MP_C(10), MP_C(110)]],
  ["Dogwood St", [MP_D(-180), MP_D(-90), MP_D(10), MP_D(110)]],
  ["Pond St", [MP_E(-180, 64), MP_E(-90), MP_E(10), MP_E(110), MP_E(200)]],
  ["Sugar St", [[-291, -711, 0], MP_A(-290), MP_B(-290)]],
  ["Church St", [MP_A(-180), MP_B(-180), MP_C(-180), MP_D(-180), MP_E(-180, 64), [-180, -130, 64], [-180, -40, 64], [-180, 58, 64]]],
  ["Mill St", [MP_A(-90), MP_B(-90), MP_C(-90), MP_D(-90), MP_E(-90)]],
  ["Main St", [[9, -711, 0], MP_A(10), MP_B(10), MP_C(10), MP_D(10), MP_E(10), [10, -180, 70]]],
  ["Elm St", [MP_A(110), MP_B(110), MP_C(110), MP_D(110), MP_E(110), [110, -160, 70], [110, -90, 70], [110, -20, 70], [110, 60, 70]]],
  ["Apple St", [[249, -711, 0], MP_A(250), MP_B(250)]],
  ["Northgate St", [[430, -711, 8], [430, -590, 14]]],
  ["Cider St", [[609, -711, 0], [610, -600, 14], [610, -411, 14], [729, -411, 0]]],
  ["Quarry St", [[-600, -711, 8], [-600, -580, 14], [-600, -440, 16], [-600, -300, 16]]],
  ["Tannery St", [[-711, -471, 0], [-600, -440, 16]]],
  // These are the mill pond's: the courthouse's island, its three bridges, and the quays down to the top street.
  ["Courthouse Sq", [[10, -180, 70], [46, -180, 70], [46, -110, 70], [-26, -110, 70], [-26, -180, 70], [10, -180, 70]]],
  ["Island St", [[-26, -110, 70], [-90, -130, 70]]],
  ["Island St", [[46, -180, 70], [110, -160, 70]]],
  ["Millrace", [MP_E(-90), [-90, -130, 70], [-90, -40, 70], [-90, 60, 70]]],
  ["Boathouse Row", [[110, -90, 70], [-30, -20, 70], [-30, 60, 70]]],
  ["Hawthorn St", [[110, -90, 70], [200, -90, 70]]],
  ["Hazel St", [[340, -90, 48], [430, -90, 48], [520, -90, 48]]],
  ["Ivy St", [[110, -20, 70], [200, -20, 70]]],
  ["Overlook Ave", [MP_E(200), [200, -90, 70], [200, -20, 70], [200, 60, 70]]],
  // The top street runs along the escarpment's edge from the crown to the shelf.
  ["Cliff St", [[-450, 30, 68], [-360, 38, 68], [-270, 50, 57], [-180, 58, 64], [-90, 60, 70], [-30, 60, 70], [110, 60, 70], [200, 60, 70], [340, 20, 48], [430, 8, 48], [520, 0, 48]]],
  // These streets are the saddle's and the crown's.
  ["Saddle St", [[-270, -200, 57], [-270, -130, 57], [-270, -40, 57], [-270, 50, 57]]],
  ["Crown St", [[-450, -130, 68], [-360, -130, 68], [-270, -130, 57], [-180, -130, 64], [-90, -130, 70]]],
  ["Tower St", [[-450, -40, 68], [-360, -40, 68], [-270, -40, 57], [-180, -40, 64], [-90, -40, 70]]],
  ["Sunset Ave", [[-450, -130, 68], [-450, -40, 68], [-450, 30, 68]]],
  ["Lookout Ave", [[-360, -130, 68], [-360, -40, 68], [-360, 38, 68]]],
  // These streets are the east shelf's.
  ["Shelf Hill", [MP_E(200), [340, -180, 48], [430, -180, 48], [520, -180, 48]]],
  ["Juniper St", [[340, -180, 48], [340, -90, 48], [340, 20, 48]]],
  ["Larch St", [[430, -180, 48], [430, -90, 48], [430, 8, 48]]],
  ["Sunrise Ave", [[520, -180, 48], [520, -90, 48], [520, 0, 48]]],
  // The foot street has the bridge over the plunge pool.
  ["Falls St", [[-711, 190, 0], [-620, 190, 0], [-540, 190, 0], [-450, 190, 0], [-370, 190, 0], [-290, 190, 0], [-210, 190, 0], [-90, 190, 0], [-30, 190, 0], [110, 190, 0], [200, 190, 0], [290, 190, 0], [380, 190, 0], [640, 190, 0], [729, 189, 0]]],
  ["Westgate St", [[-620, 10, 14], [-711, 9, 0]]],
  ["Foundry St", [[-620, 10, 14], [-620, 190, 0]]],
  // These streets are the lower town's west of the river.
  ["River St", [[-90, 190, 0], [-90, 250, 0], [-60, 268, 0], [40, 328, 0], [40, 386, 0], [40, 480, 0], [70, 600, 0], [70, 729, 0]]],
  ["Main St", [[-60, 268, 0], [-60, 386, 0], [-60, 480, 0], [-60, 600, 0], [-60, 729, 0]]],
  ["Market St", [[-134, 256, 0], [-134, 384, 0], [-134, 478, 0], [-134, 600, 0], [-134, 729, 0]]],
  ["Depot St", [[-210, 190, 0], [-210, 268, 0], [-210, 374, 0], [-210, 468, 0], [-210, 600, 0], [-210, 729, 0]]],
  ["Station St", [[-290, 190, 0], [-290, 282, 0], [-290, 360, 0], [-290, 454, 0], [-290, 600, 0], [-290, 729, 0]]],
  ["First St", [[-370, 290, 10], [-290, 282, 0], [-210, 268, 0], [-134, 256, 0], [-90, 250, 0]]],
  ["Second St", [[-290, 360, 0], [-210, 374, 0], [-134, 384, 0], [-60, 386, 0], [40, 386, 0], [110, 386, 0], [200, 376, 0], [290, 360, 0]]],
  ["Third St", [[-290, 454, 0], [-210, 468, 0], [-134, 478, 0], [-60, 480, 0], [40, 480, 0]]],
  ["Fourth St", [[-290, 600, 0], [-210, 600, 0], [-134, 600, 0], [-60, 600, 0], [70, 600, 0], [150, 600, 0], [230, 600, 0], [300, 600, 0], [370, 600, 0], [460, 600, 0], [550, 600, 0], [640, 600, 0], [729, 600, 0]]],
  // These streets are the west hill's.
  ["Hillside Ave", [[-370, 190, 0], [-370, 290, 10], [-370, 430, 10], [-370, 520, 10], [-351, 729, 0]]],
  ["Harvest St", [[-470, 350, 26], [-560, 350, 26], [-560, 430, 26], [-560, 510, 26], [-470, 510, 26], [-470, 430, 26], [-470, 350, 26]]],
  ["Orchard St", [[-711, 429, 0], [-560, 430, 26], [-470, 430, 26], [-370, 430, 10]]],
  ["Cooper St", [[-540, 190, 0], [-560, 350, 26]]],
  ["Hopper St", [[-450, 190, 0], [-470, 350, 26]]],
  // These streets are the lower town's east of the river.
  ["Quay St", [[-30, 190, 0], [-30, 216, 0], [110, 300, 0], [110, 386, 0], [110, 480, 0], [150, 600, 0], [150, 729, 0]]],
  ["Pool St", [[110, 190, 0], [110, 300, 0]]],
  ["Union St", [[200, 190, 0], [200, 286, 0], [200, 376, 0], [200, 470, 0], [230, 600, 0], [230, 729, 0]]],
  ["Grant St", [[290, 190, 0], [290, 272, 0], [290, 360, 0], [290, 454, 0], [300, 600, 0], [300, 729, 0]]],
  ["Fifth St", [[110, 300, 0], [200, 286, 0], [290, 272, 0]]],
  ["Sixth St", [[110, 480, 0], [200, 470, 0], [290, 454, 0]]],
  ["Canal St", [[370, 600, 0], [369, 729, 0]]],
  ["Cannery St", [[460, 600, 0], [460, 729, 0]]],
  ["Southgate St", [[530, 420, 32], [550, 600, 0], [549, 729, 0]]],
  ["Freight St", [[640, 600, 0], [640, 729, 0]]],
  // This street is the east knoll's.
  ["Knoll St", [[440, 330, 32], [530, 330, 32], [530, 420, 32], [440, 420, 32], [440, 330, 32]]],
];
// MP_ROADS holds the winding roads, each from a junction to a junction, by the corners between.
const MP_ROADS: { name: string; from: HdPt; to: HdPt; by: (HdPt | [number, number, number])[] }[] = [
  // These two roads climb the escarpment.
  { name: "Switchback Road", from: [-540, 190], to: [-450, 30], by: [[-540, 141], [-330, 141], [-330, 86], [-450, 86]] },
  { name: "Ledge Road", from: [200, 60], to: [640, 190], by: [[200, 114], [300, 92], [400, 122], [500, 100], [640, 114]] },
  // These roads are on the upper town's west side.
  { name: "Church Hill Road", from: [-450, -40], to: [-620, 10], by: [[-516, -40], [-526, -108], [-578, -104], [-571, 10]] },
  { name: "Timber Road", from: [-450, -130], to: [-600, -300], by: [[-450, -230], [-530, -230], [-530, -300]] },
  { name: "Old Mill Road", from: [-600, -300], to: [-620, 10], by: [[-600, -220], [-658, -164], [-658, -96], [-620, -50]] },
  { name: "West Maple Road", from: mpAt(MP_B(-290)), to: [-600, -440], by: [[-360, -492], [-420, -390], [-520, -440]] },
  { name: "Crown Road", from: mpAt(MP_C(-180)), to: [-360, -130], by: [[-330, -414], [-330, -310], [-385, -260], [-360, -200]] },
  { name: "Saddle Road", from: mpAt(MP_D(-180)), to: [-270, -200], by: [[-270, -322]] },
  { name: "Quarry Lane", from: mpAt(MP_A(-290)), to: [-600, -580], by: [[-370, -586], [-440, -625], [-530, -580]] },
  // These roads are on the upper town's east side.
  { name: "Orchard Road", from: mpAt(MP_B(250)), to: [610, -411], by: [[320, -502], [380, -420], [480, -490], [540, -411]] },
  { name: "Pippin Road", from: mpAt(MP_C(110)), to: [430, -180], by: [[180, -422], [225, -340], [320, -380], [430, -330]] },
  { name: "Ridge Road", from: [520, -180], to: [610, -411], by: [[520, -260], [610, -310]] },
  { name: "Sunrise Road", from: [520, -90], to: [729, -170], by: [[600, -90], [640, -170]] },
  { name: "Cannery Hill", from: [520, 0], to: [729, 70], by: [[600, 0], [645, 70]] },
  // These roads are on the lower town's hills.
  { name: "Cider Hill", from: [-560, 510], to: [-711, 600], by: [[-560, 600]] },
  { name: "Harvest Lane", from: [-470, 510], to: [-530, 729], by: [[-470, 580], [-530, 650]] },
  { name: "Knoll Road", from: [440, 330], to: [380, 190], by: [[380, 330]] },
  { name: "Ridgeview Road", from: [530, 330], to: [640, 190], by: [[590, 330], [640, 270]] },
  { name: "Mason Road", from: [440, 420], to: [290, 360], by: [[385, 466], [345, 366]] },
  { name: "Eastgate Road", from: [530, 420], to: [729, 489], by: [[605, 420], [650, 489]] },
];
// These are a point in each of the river's blocks (the pond's three, round the island, then the lower
// river's) and in each park: the courthouse's island, the overlook by the falls, the two greens by the
// plunge pool. The water tower stands at MP_TOWER, on the crown.
const MP_WATER: HdPt[] = [[-60, -180], [80, -200], [-60, -60], [-60, 230], [75, 440], [110, 660]];
const MP_ISLAND: HdPt = [10, -145], MP_TOWER: HdPt = [-405, -5];
const MP_PARKS: HdPt[] = [MP_ISLAND, [40, 20], [-150, 230], [60, 230]];
// The lower town's downtown lies along Main Street (MP_DOWNTOWN), and the rest of the sites stand on its
// plateaus: the Ryder lot nearest MP_RENTAL, by the plunge pool, then the warehouses and plants, the yards
// and the big-box stores. (The parcel hub and the food warehouse stand apart: they are most of a small box truck's
// freight, and a job's pickup is never on the block next to the truck, journey.ts makeJob.)
const MP_DOWNTOWN = { x0: -134, x1: 40, z0: 250, z1: 600 };
const MP_RENTAL: HdPt = [154, 241];
// MP_STANDS holds the stands on the overlook by the falls' brink and on the two greens by the plunge pool,
// where the truck loads in sight of the falls.
const MP_STANDS: [number, number, FacilityId][] = [[46, 1, "farmCoop"], [-152, 224, "farmCoop"], [55, 228, "farm"]];
// The warehouse by the mill pond stands on the upper town's one plateau (isPlateau). Its pallets go to
// groceries up here and big-box stores below, so tractor-trailers climb the ramps too.
const MP_UP_DOCK: HdPt = [155, -55];
// MP_UPPER is what the upper town sends out, and MP_MAIN what stands on lower Main Street from the falls down.
const MP_UPPER: FacilityId[] = ["farmCoop", "hardware", "farmCoop", "retail", "farmCoop"], MP_MAIN: FacilityId[] = ["restaurant", "hotel", "cafe", "retail", "office"];
const MP_DOCKS: FacilityId[] = ["parcelHub", "chemPlant", "bottling", "coldStorage", "mill", "medicalDC", "factory", "applianceWh", "brewery", "foodServiceWh"];
const MP_YARDS: FacilityId[] = ["lumberYard", "plumbingSupply", "lumberYard"], MP_BIG = 4, MP_GROCERIES = 4;
// The houses along the winding roads stand within `near` m of a pavement, `gap` m apart.
const MP_HOUSES = { near: 17, gap: 12 };

// ---- The escarpment and the falls --------------------------------------------------------------
// The falls' middle line is at x and their lip at z. `prof` is the water's profile down them, as the falls
// recipe holds it: triples of the distance downstream from the lip, the water's height and its width.
// The bed lies `deep` under the water and the banks `bank` over it. (A half width of an odd number
// of metres lies midway between two of the field's samples, where the bed and the bank meet at the
// water's edge.)
const MP_FALLS = {
  x: -60, z: 98, deep: 0.9, bank: 0.9,
  prof: [-47, 68.5, 42, -27, 68.45, 42, 0, 68.3, 26, 12.5, 40.3, 22, 17, 39.9, 30, 22.5, 27.9, 26, 26.5, 27.5, 34, 39.5, -1.5, 34, 50, -1.5, 50, 66, -1.5, 54, 83, -1.5, 42, 101, -1.5, 42],
};
// The shops at the foot of the face stand in a row on Falls Street either side of the falls, which
// leaves the view of them open between. Each row runs from x to x, each lot `depth` m deep.
const MP_FOOT = { rows: [[-270, -158], [38, 190]] as HdPt[], depth: 14, widths: [10, 14] };
// MP_STRATA is the rock face from its edge down, as lengths out and the drops over them (m): the falls' own drops
// and ledges, so the rock keeps step with the water.
const MP_STRATA: HdPt[] = [[12.5, 28], [4.5, 0.4], [5.5, 12], [4, 0.4], [13, 29]];
// MP_FACE holds how far the face's edge stands out from the top street at the falls and, on average, away from
// them, and from Ledge Road; how far the edge wanders; and the scree at its foot: its slope, its
// height at most and the level ground kept by the street (m).
const MP_FACE = { falls: 29, top: 30, road: 4, wander: 7, scree: 0.5, heap: 14, apron: 5, x0: -292, x1: 640 };
// mpShops gives how much of the shops' ground (1 all, 0 none) the scree at x keeps clear of.
const mpShops = (x: number) => Math.max(...MP_FOOT.rows.map(([a, b]) => mpSmooth(a - 48, a - 8, x) * mpSmooth(b + 48, b + 8, x)));
const mpSmooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// mpDrop gives how far the face has dropped `s` m out from its edge at x, each band of rock longer or shorter by
// up to a quarter along the face (by `far`, 0 at the falls to 1 away from them).
const mpDrop = (s: number, x: number, far: number, key: number) => {
  let y = 0;
  for (const [i, [run, drop]] of MP_STRATA.entries()) { const k = 1 + 0.25 * far * hdNoise(x, 0, 48, key, 0xfb0 + i); if (s <= run * k) return y + drop * Math.max(0, s) / run; s -= run * k; y += drop * k; }
  return y + s * 2.1;
};
// mpWater gives the water at z on the falls' line: its height and half its width, or null off its ends.
function mpWater(z: number): { y: number; half: number } | null {
  const p = MP_FALLS.prof, d = z - MP_FALLS.z;
  for (let i = 0; i + 3 < p.length; i += 3) if (d >= p[i] && d <= p[i + 3]) { const t = (d - p[i]) / (p[i + 3] - p[i]); return { y: p[i + 1] + (p[i + 4] - p[i + 1]) * t, half: (p[i + 2] + (p[i + 5] - p[i + 2]) * t) / 2 }; }
  return null;
}
// mpFootLots gives the lots of the shops at the foot of the face (MP_FOOT).
function mpFootLots(G: CityGraph, B: CBlock, key: number): CityFileLot[] {
  const out: CityFileLot[] = [];
  for (const f of B.faces) {
    const st = G.streets[f >> 1], x0 = G.facePt(f, 0, 0).x, dir = Math.sign(G.facePt(f, 1, 0).x - x0);
    if (G.facePt(f, 0, 0).z < 180 || st.k !== 0) continue;
    for (const [p, q] of MP_FOOT.rows) {
      const ends = [(p - x0) * dir, (q - x0) * dir], a0 = Math.max(G.faceA0(f) + 1, Math.min(...ends)), a1 = Math.min(G.faceA1(f) - 1, Math.max(...ends)), [w0, w1] = MP_FOOT.widths;
      if (a1 - a0 < w0) continue;
      const n = Math.round((a1 - a0) / ((w0 + w1) / 2)), ws = Array.from({ length: n }, (_, i) => w0 + (w1 - w0) * hash2(st.id, i, key, 0xf007)), sum = ws.reduce((t, w) => t + w, 0);
      let a = a0;
      for (const w of ws) { const b = a + w * (a1 - a0) / sum; out.push({ street: st.id, side: (f & 1) === 0 ? "r" : "l", a0: hdCm(a), a1: hdCm(Math.min(b, a1)), depth: MP_FOOT.depth }); a = b; }
    }
  }
  return out;
}
// mpLand gives the land's bounds on the escarpment (tools/hilltown.ts HdLand), given its block, the block's faces
// along its edge and along its foot, and their heights: the river's bed, held; its banks; and, from
// MP_FACE.x0 to x1, the rock face under the edge and the scree at its foot.
function mpLand(T: ReturnType<typeof mpTown>) {
  const G = T.G, B = T.cliff, Y = { x: 0, z: 0, h: 0 }, memo = new Map<number, [number, number] | null>();
  const faces = B.faces.filter((f) => { const p = G.facePt(f, G.faceLen(f) / 2, 0, Y); return p.x > MP_FACE.x0 - 60; });
  const foot = faces.filter((f) => T.D.streets[f >> 1].name === "Falls St"), top = faces.filter((f) => !foot.includes(f) && T.D.streets[f >> 1].name !== "Switchback Road");
  const land = (x: number, z: number): [number, number] | null => {
    const w = mpWater(z), u = Math.abs(x - MP_FALLS.x);
    if (w && u <= w.half) { const y = w.y - MP_FALLS.deep; return [y, y]; }
    if (!inPoly(B.poly, x, z)) return null;
    const bank = w && u < w.half + 8 ? w.y + MP_FALLS.bank : -Infinity;
    if (x < MP_FACE.x0 || x > MP_FACE.x1) return null;
    // (The rock here is the higher of the rock under the top street and the rock under Ledge Road, each
    // measured from its nearest face.)
    const wander = hdNoise(x, 0, 70, T.key, 0xfa1) * MP_FACE.wander + hdNoise(x, 0, 16, T.key, 0xfa2), far = mpSmooth(20, 90, u);
    let rock = -Infinity, rim = NaN, bench = false, dl = Infinity;
    for (const g of foot) dl = Math.min(dl, hdFaceDist(G, g, x, z));
    for (const road of [false, true]) {
      let d = Infinity, f = -1;
      for (const g of top) if ((T.D.streets[g >> 1].role === "road") === road) { const e = hdFaceDist(G, g, x, z); if (e < d) { d = e; f = g; } }
      const s = d - (road ? MP_FACE.road + wander * 0.12 : MP_FACE.falls + (MP_FACE.top - MP_FACE.falls + wander) * far);
      const y = T.heights.face(f, G.toFace(f, x, z)[0]);
      if (s < -1) { bench = true; if (s > -3.5 && d > 4) rim = y - 0.3; }
      rock = Math.max(rock, y - mpDrop(s, x, far, T.key));
    }
    const pool = w ? mpSmooth(w.half + 2, w.half + 30, u) : 1;
    const scree = Math.min(MP_FACE.heap * (0.7 + 0.3 * hdNoise(x, 0, 45, T.key, 0xfa3)), MP_FACE.scree * Math.max(0, dl - MP_FACE.apron - 16 * mpShops(x))) * pool;
    // (The bench between a street and the edge is the field's own, up to the edge, held just under the
    // street's height. Within 4 m of any street's pavement that pavement has the land: Ledge Road is already 2 m
    // under Cliff Street where the two benches meet. Toward the face's west end the bounds widen until the
    // field has it all.)
    const slack = 0.6 + 70 * mpSmooth(MP_FACE.x0 + 70, MP_FACE.x0, x);
    if (bench) return bank > -Infinity ? [bank, Infinity] : rim === rim && slack < 1 && !top.some((g) => hdBackDist(G, g, x, z) <= 4) ? [rim, rim] : null;
    if (rock > scree) { const y = Math.max(rock, bank); return [Math.max(bank, y - slack), y + slack]; }
    return [bank, Math.max(bank, scree) + slack];
  };
  return (x: number, z: number) => {
    if (z < 50 || z > 200 || x < -460) return null;
    const k = Math.round(x) * 4096 + Math.round(z);
    let b = memo.get(k);
    if (b === undefined) memo.set(k, b = land(x, z));
    return b;
  };
}
// mpCliff gives the steepest the land may stand: a rock face on the escarpment, and 1:1 on the banks of the
// winding roads.
const mpCliff = (x: number, z: number) => (z > 40 && z < 200 && x > -545 && x < 645 ? CLIFF_STEEP : Math.abs(x) < 690 && Math.abs(z) < 690 ? 1 : FIELD_STEEP);

// ---- Drawing the plan ------------------------------------------------------------------------
function mpLayout(F0: CityFile): HrDraft {
  const nodes: HrDraft["nodes"] = [], streets: HrDraft["streets"] = [], at = new Map<string, number>(), bends: string[] = [], notes: string[] = [];
  const node = (x: number, z: number, y: number) => {
    const k = `${x},${z}`, i = at.get(k);
    if (i !== undefined) { if (nodes[i].y !== y) throw new Error(`junction at ${k}: heights ${nodes[i].y} and ${y}`); return i; }
    nodes.push({ x, z, y, joint: false });
    at.set(k, nodes.length - 1);
    return nodes.length - 1;
  };
  const street = (a: number, b: number, name: string, role: HrRole = nodes[a].y === nodes[b].y ? "level" : "climb") => streets.push({ a, b, role, name, bend: 0 }) - 1;
  for (const [name, pts] of MP_STREETS) { const ns = pts.map((p) => node(...p)); for (let i = 0; i + 1 < ns.length; i++) street(ns[i], ns[i + 1], name); }
  for (const r of MP_ROADS) {
    const a = at.get(r.from.join()), b = at.get(r.to.join());
    if (a === undefined || b === undefined) throw new Error(`${r.name}: it ends at no junction`);
    hrRoad({ nodes, streets, bends, notes }, a, b, r.name, r.by);
  }
  // Each gate stands on the rim at its old line, with its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${MP_ID}: gate ${i} is closed`);
    const inner = node(g.dir === 0 ? HD_RIM.x1 : g.dir === 2 ? HD_RIM.x0 : g.x, g.dir === 1 ? HD_RIM.z0 : g.dir === 3 ? HD_RIM.z1 : g.z, 0), outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: street(inner, outer, F0.streets.find((s) => s.id === g.street)?.name ?? "", "gate"), out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  hrCross({ nodes, streets });
  return { nodes, streets, gates, outerOf, bends, notes };
}

// ---- The twin --------------------------------------------------------------------------------
// mpTown gives the town drawn flat, as a format-1 city file with its districts, facilities and lots, with
// the blocks' places and the nodes' heights beside it.
function mpTown() {
  const head = cityById(MP_ID);
  if (!head) throw new Error(`${MP_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = mpLayout(F0), notes = D.notes;
  const G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) { const a = D.nodes[s.a], b = D.nodes[s.b]; G.addStreet(s.a, s.b, { ...(s.bend ? arcOf(a.x, a.z, b.x, b.z, s.bend) : {}), inCity: s.role !== "gate" }); }
  G.finish();
  D.nodes.forEach((n, i) => { if (n.joint !== G.nodes[i].joint) notes.push(`node ${i} at ${n.x}, ${n.z}: ${n.joint ? "its road's bend is not smooth" : "a junction taken for a bend"}`); });
  const at = ([x, z]: HdPt) => { const B = G.blocks.find((b) => inPoly(b.poly, x, z)); if (!B) throw new Error(`no block at ${x}, ${z}`); return B; };
  for (const p of MP_WATER) at(p).water = true;
  const heights = new HillGround(G, { heights: D.nodes.map((n) => (n.joint ? 0 : n.y)) });
  const ys = D.nodes.map((n, i) => (n.joint ? hdCm(heights.node(i)) : n.y)), y = (n: number) => ys[n];
  const cliff = at([MP_FALLS.x, 130]), parks = new Set(MP_PARKS.map((p) => at(p).id));
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, y) }));
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt), open = (B: CBlock) => info[B.id].kind === "tier" && B !== cliff && (B.area > 18000 || !hrLots(G, heights, B, "residential", key).length);
  const downtown = (B: CBlock) => B.cx > MP_DOWNTOWN.x0 && B.cx < MP_DOWNTOWN.x1 && B.cz > MP_DOWNTOWN.z0 && B.cz < MP_DOWNTOWN.z1;
  // The lower town's Main Street is downtown, shops stand along the upper Main Street, round the pond
  // and on the shelf, and houses stand on the rest.
  const district: District[] = G.blocks.map((B) => {
    if (B.water) return "industrial";
    if (parks.has(B.id)) return "park";
    if (downtown(B)) return "downtown";
    if (B === cliff) return "commercial";
    if (open(B)) return "residential";
    if (B.cz < -230 && B.cx > -90 && B.cx < 110) return B.cz > -500 ? "commercial" : "residential";
    if (B.cz < 60 && B.cz > -230 && B.cx > -180 && B.cx < -90) return "commercial";
    if (B.cz < 60 && ((B.cx > 110 && B.cx < 200) || (B.cx > 340 && B.cx < 520))) return h(B, 0xd15) < 0.6 ? "commercial" : "residential";
    return B.cz > 190 && h(B, 0xd15) < 0.35 ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map(() => undefined);
  // `pool` holds the lower town's plateaus with room for a site.
  const pool = G.blocks.filter((B) => info[B.id].plateau && B.cz > 190 && !B.water && !parks.has(B.id) && !downtown(B) && B.anchor && G.drivable(B.anchor.face)).sort((p, q) => h(p, 0x51e) - h(q, 0x51e));
  const site = (B: CBlock | undefined, d: District, id: FacilityId) => { if (!B) { notes.push(`no block for the ${id}`); return; } pool.splice(pool.indexOf(B), 1); district[B.id] = d; facility[B.id] = id; };
  site(pool.slice().sort((p, q) => Math.hypot(p.cx - MP_RENTAL[0], p.cz - MP_RENTAL[1]) - Math.hypot(q.cx - MP_RENTAL[0], q.cz - MP_RENTAL[1]))[0], "industrial", "rentalLot");
  const total = pool.length, off = (B: CBlock) => Math.hypot(B.cx - MP_FALLS.x, B.cz - MP_FALLS.z);
  const upDock = at(MP_UP_DOCK);
  if (info[upDock.id].plateau && upDock.anchor && G.drivable(upDock.anchor.face)) { district[upDock.id] = "industrial"; facility[upDock.id] = "dc"; } else notes.push("no plateau up the hill for the warehouse");
  // (The nearest to the falls are taken first, so that the truck's loads start there and reach up the hill: a
  // drop lies within a few blocks of its pickup, journey.ts makeJob.)
  pool.sort((p, q) => off(p) - off(q));
  site(pool.slice().sort((p, q) => Math.hypot(p.cx - upDock.cx, p.cz - upDock.cz) - Math.hypot(q.cx - upDock.cx, q.cz - upDock.cz))[0], "commercial", "bigBox");
  site(pool[0], "commercial", "bigBox");
  MP_DOCKS.forEach((id, i) => { if (pool.length) site(pool[0], "industrial", id); if (i % 3 === 2 && pool.length) site(pool[0], "industrial", MP_YARDS[(i / 3) | 0]); });
  for (let i = 2; i < MP_BIG; i++) site(pool[0], "commercial", "bigBox");
  notes.push(`${total + 1} plateaus with room for a site, ${pool.length} left`);
  // A tractor-trailer takes its pallets to groceries at the kerb. Half of them stand up the hill, and
  // the nearest shops to the falls are taken first.
  const kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const shops = G.blocks.filter((B) => district[B.id] === "commercial" && !facility[B.id]).sort((p, q) => off(p) - off(q)), high = shops.filter((B) => B.cz < 190 && B !== cliff && info[B.id].kind === "tier"), low = shops.filter((B) => B.cz > 190);
  const queue = [...high.splice(0, MP_GROCERIES / 2), ...low.splice(0, MP_GROCERIES / 2)];
  for (const B of queue) facility[B.id] = "grocery";
  // The parks by the falls each hold a farm's stand, which sends freight both up the hill and down.
  MP_STANDS.forEach(([x, z, id]) => { facility[at([x, z]).id] = id; });
  // The upper town's own freight, which its shops take, comes from farm co-ops and a shop or two that
  // sends things out. They stand at the kerb on the hill's lotted blocks, the nearest to the falls first.
  for (const id of MP_UPPER) { const B = high.find((b) => !facility[b.id]); if (B) { facility[B.id] = id; high.splice(high.indexOf(B), 1); } else notes.push(`no block for the ${id}`); }
  G.blocks.filter((B) => district[B.id] === "downtown").sort((p, q) => off(p) - off(q)).forEach((B, i) => { facility[B.id] = MP_MAIN[i % MP_MAIN.length]; });
  const tries = G.blocks.map(() => 0);
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.bend ? { bend: s.bend } : {}), ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])], at = inPoly(B.poly, q[0], q[1]) ? q : p;
      if (B.water) return { at, k: [B.kx, B.kz], district: district[i], water: true as const, outside: true as const };
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau && B.cz > 190 ? () => true : kerbOk);
      return { at, k: [B.kx, B.kz], district: district[i], facility: fac, ...(info[i].kind === "tier" ? { lots: B === cliff ? mpFootLots(G, B, key) : hrLots(G, heights, B, district[i], key) } : {}) };
    });
    return { format: 1, id: MP_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // Every other facility is its district's draw, at the kerb (siteLayout) on every block not on one
  // of the lower town's plateaus. A block whose draw is a site there draws again, and a commercial
  // one turns residential. A block whose set facility is not at the kerb hands it to the next shops in its
  // half of the town.
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (B.water || (info[i].plateau && (B.cz > 190 || parks.has(i) || facility[i])) || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed += ` ${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${district[i]} ${facilityAt(P, B.kx, B.kz)} ${siteLayout(P, B.kx, B.kz).kind}`;
      const lost = facility[i];
      if (lost) { facility[i] = undefined; const next = (B.cz < 190 ? high : low).shift(); if (next) facility[next.id] = lost; } else if (district[i] === "commercial") district[i] = "residential"; else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle at the kerb:${changed}`);
  }
  notes.push(`bends' radii (m): ${D.bends.join("; ")}`);
  return { twin: fileOfTwin(), info, ys, D, G, heights, cliff, plaza: -1, key, F0, notes, open: G.blocks.map(open) };
}

// mpDress adds what stands in the town beside what the rules place: the lamps on the bends, the water tower on
// the crown and the courthouse square on the pond's island. The falls' own recipe is added after it (MP_FALLS_RECIPE).
function mpDress(P: CityPlan, C: CityContents) {
  hrLamps(P, C);
  hrTower(P, C, MP_TOWER);
  const island = P.graph.blocks.find((b) => inPoly(b.poly, MP_ISLAND[0], MP_ISLAND[1]))!;
  // (No tree the rules set stands in the falls' course or on its two bridges. The field's own trees
  // keep to its free land, which the bed is not.)
  const dry = (r: Recipe) => {
    if (r.k !== "tree" && r.k !== "conifer") return true;
    const t = (r.t as HdPt | undefined) ?? [0, 0], [ox, oz, rot] = r.at ?? [t[0] * TILE, t[1] * TILE, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number), w = mpWater(z);
    return !w || Math.abs(x - MP_FALLS.x) > w.half + 2;
  };
  for (const rows of [C.blocks, C.streets]) for (const [id, rs] of rows) if (!rs.every(dry)) rows.set(id, rs.filter(dry));
  C.blocks.set(island.id, [...(C.blocks.get(island.id) ?? []).filter((r) => r.k === "ground" || r.k === "lamp"), { k: "townSquare", at: [MP_ISLAND[0] - 39, MP_ISLAND[1] - 39, 0], rect: [18, 18, 60, 60] }]);
}
// MP_FALLS_RECIPE is the falls (docs/long-day-cities.md, "Raised rivers and waterfalls").
const MP_FALLS_RECIPE: Recipe = { k: "falls", at: [MP_FALLS.x, MP_FALLS.z, 0], s: 7, prof: MP_FALLS.prof };
// The field has maples: this share of its broad trees keep one of MP_MAPLES' reds and golds in every
// season, and the rest turn with the season as every town's trees do (climate.ts).
const MP_MAPLE = 0.4, MP_MAPLES = [0xc0321e, 0xd2601e, 0xe09a20, 0xa8281e];
function mpMaple(r: Recipe): Recipe {
  const h = (k: number) => hash2(Math.round(r.at![0] * 10), Math.round(r.at![1] * 10), 0x3a91e, k);
  if (r.kind === 2 || h(0) >= MP_MAPLE) return r;
  const { g: _g, ...rest } = r;
  return { ...rest, c: MP_MAPLES[Math.floor(h(1) * MP_MAPLES.length)] };
}

// ---- The checks --------------------------------------------------------------------------------
function mpCheck(P: CityPlan, T: ReturnType<typeof mpTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, { problems, facts, deliver: Dh, flat } = hrCheck(P, T, !!written);
  const high = Dh.keys.filter(([x, z]) => G.block(x, z)!.cz < 190).length;
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${high} of them in the upper town, ${Dh.tractor.length} to a tractor-trailer.`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "dock")) problems.push("no big-box store or grocery with a dock a tractor-trailer can serve");
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  const count = new Map<string, number>();
  for (const [x, z] of Dh.keys) { const f = facilityAt(P, x, z); count.set(f, (count.get(f) ?? 0) + 1); }
  facts.push(`Facilities: ${[...count].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(", ")}.`);
  if (written) {
    hdSites(P, problems);
    hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, [], mpCliff, mpLand(T)));
    hdHouseChecks(P, problems, facts, (b) => T.open[b]);
    hdReadBack(P, written, problems);
    mpFallsCheck(P, problems, facts);
  }
  return { problems, facts };
}
// mpFallsCheck checks the falls' channel. Every sample of the field under the water lies 0.7 m or more under it, and in
// the escarpment's block every sample from 0.9 m to 6 m past the water's edge stands above it, except
// those within 3 m of the block's edge, which the street there holds.
function mpFallsCheck(P: CityPlan, problems: string[], facts: string[]) {
  const g = P.ground.grid!, B = P.graph.blocks.find((b) => inPoly(b.poly, MP_FALLS.x, 130))!;
  let under = Infinity, over = Infinity, bed = 0, banks = 0;
  for (let z = MP_FALLS.z + MP_FALLS.prof[0]; z <= MP_FALLS.z + MP_FALLS.prof[MP_FALLS.prof.length - 3]; z++) for (let x = MP_FALLS.x - 40; x <= MP_FALLS.x + 40; x += 2) {
    if (z % 2) continue;
    const w = mpWater(z)!, u = Math.abs(x - MP_FALLS.x), y = hdFieldAt(g, x, z);
    if (u <= w.half) { bed++; under = Math.min(under, w.y - y); } else if (u >= w.half + 0.9 && u < w.half + 6 && inPoly(B.poly, x, z) && polyDist(B.poly, x, z) > 3) { banks++; if (y - w.y < over) over = y - w.y; }
  }
  facts.push(`The falls: ${bed} samples of the bed, ${under.toFixed(2)} m or more under the water, and ${banks} of the banks, ${over.toFixed(2)} m or more above it.`);
  if (under < 0.7) problems.push(`the falls' bed comes within ${under.toFixed(2)} m of the water`);
  if (over <= 0) problems.push(`the falls' bank lies ${(-over).toFixed(2)} m under the water`);
}

// mpFills draws the river and the parks, for the plan's drawing.
function mpFills(T: ReturnType<typeof mpTown>): string {
  const parks = MP_PARKS.map((p) => T.G.blocks.find((b) => inPoly(b.poly, p[0], p[1])));
  const fill = (B: CBlock, c: string) => `<polygon points="${B.poly.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="${c}"/>`;
  const w: HdPt[] = [];
  for (let z = 70; z < 181; z++) { const q = mpWater(z)!; w.push([MP_FALLS.x - q.half, z]); w.unshift([MP_FALLS.x + q.half, z]); }
  return [...T.G.blocks.map((B) => (B.water ? fill(B, "#8fc1e8") : parks.includes(B) ? fill(B, "#b9d99a") : B === T.cliff ? fill(B, "#cfc4b2") : "")), `<polygon points="${w.map((p) => p.join(",")).join(" ")}" fill="#4f9fe0"/>`].join("");
}

// Run as a tool: make mapledraft [WRITE=1] [ARGS=--check].
{
  const town = mpTown();
  mpProc.getBuiltinModule("node:fs").writeFileSync("build/mapledraft/plan.svg", hrSvg(town, mpFills(town)));
  runHillTool({
    id: MP_ID, style: STYLES.mainstreet, tool: "mapledraft", base: "maple-falls",
    header: [`// Maple Falls, a main-street hill town on a waterfall (docs/long-day-cities.md). Written by tools/mapledraft.ts from its`, `// spec, which overwrites it (make mapledraft WRITE=1): change the spec there.`],
    draft: () => town,
    // (No house stands on the rock or its scree: none lies within 0 m of a pavement.)
    houses: (B) => (B.id === town.cliff.id ? { near: 0, gap: 0 } : town.open[B.id] ? MP_HOUSES : null),
    crag: (B) => (B.id === town.cliff.id ? 0.5 : null),
    cliff: mpCliff,
    land: mpLand(town),
    dress: (P, C) => { mpDress(P, C); C.blocks.set(town.cliff.id, [...C.blocks.get(town.cliff.id) ?? [], MP_FALLS_RECIPE]); },
    tree: mpMaple,
    check: (P, written) => mpCheck(P, town, written),
    summary: (P, check) => { const G = P.graph; return `${town.F0.name} (${MP_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/mapledraft.ts: ${G.nodes.filter((n) => !n.joint).length} junctions, ${G.nodes.filter((n) => n.joint).length} joints, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}

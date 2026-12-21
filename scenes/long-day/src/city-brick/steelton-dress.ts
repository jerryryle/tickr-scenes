// Steelton's own drawing (docs/long-day-cities.md, "Steelton"): three construction tower cranes.
// Their feet and masts stand still while each jib slews with a girder slung from its trolley. Every
// top-level name starts with "ste", "STE" or "Ste", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityPlan } from "../cityplan.ts";
import type { Recipe } from "../contents.ts";
import { pavementObstacle } from "../decor.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

const STE_YELLOW = 0xe5aa32, STE_DARK = 0x30383e, STE_STEEL = 0x82949e;
const STE_GLASS = 0x8eb3c0, STE_CONCRETE = 0x9c978b, STE_RED = 0xe3422f, STE_OWN = -6;

// A square beam from one point to another.
function steBeam(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number, c: number) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz);
  b.boxR((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, L, w, c, Math.atan2(dz, dy), 0, -Math.asin(dx / L));
}

// The foot is a recipe so that the pavement, the crews and the traffic know where it stands. The
// lattice mast above it is a landmark, which stays with the jib when the foot's chunk fades out.
function steFoot(_R: Recipe, _g: Batch, s: Batch) {
  pavementObstacle(0, 0, 1.1);
  s.box(0, CURB_H + 0.16, 0, 1.9, 0.32, 1.9, STE_CONCRETE);
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) {
    s.box(x, 1.58, z, 0.26, 2.65, 0.26, STE_YELLOW);
    s.box(x, 0.64, z, 0.3, 0.32, 0.3, STE_DARK);
  }
  s.box(0, 2.82, 0, 1.55, 0.34, 1.55, STE_DARK);
  for (const k of [-1, 1]) {
    steBeam(s, -0.55, 0.8, k * 0.55, 0.55, 2.65, k * 0.55, 0.13, STE_YELLOW);
    steBeam(s, k * 0.55, 0.8, -0.55, k * 0.55, 2.65, 0.55, 0.13, STE_YELLOW);
  }
}

function steMast(b: Batch, h: number) {
  const y0 = 2.7, r = 0.55;
  for (const x of [-r, r]) for (const z of [-r, r]) b.box(x, (y0 + h) / 2, z, 0.2, h - y0, 0.2, STE_YELLOW);
  for (let y = y0; y < h - 0.1; y += 3) {
    const y1 = Math.min(h, y + 3), flip = Math.round((y - y0) / 3) % 2;
    for (const k of [-1, 1]) {
      steBeam(b, -r, y, k * r, r, y, k * r, 0.14, STE_YELLOW);
      steBeam(b, k * r, y, -r, k * r, y, r, 0.14, STE_YELLOW);
      steBeam(b, flip ? -r : r, y, k * r, flip ? r : -r, y1, k * r, 0.12, STE_YELLOW);
      steBeam(b, k * r, y, flip ? -r : r, k * r, y1, flip ? r : -r, 0.12, STE_YELLOW);
    }
  }
  b.cyl(0, h, 0, 1.05, 0.5, STE_DARK, 8);
}

function steMastLights(b: Batch, h: number) {
  b.box(0, h - 0.75, 0, 1.25, 0.18, 1.25, 0xffc56a);
}

// The moving part has its origin at the slewing ring. Its jib reaches 30 m forward and 10 m back,
// and the suspended I-beam hangs below the trolley at x = 20 m.
function steJib(b: Batch) {
  b.cyl(0, 0.3, 0, 1.05, 0.6, STE_DARK, 8);
  b.box(0, 0.75, 0, 2.2, 0.4, 2.2, STE_YELLOW);
  for (const z of [-0.62, 0.62]) {
    b.box(10, 1.7, z, 40, 0.18, 0.18, STE_YELLOW);
    b.box(10, 3.5, z, 40, 0.16, 0.16, STE_YELLOW);
  }
  for (let x = -10; x < 30; x += 2.5) {
    const flip = Math.round((x + 10) / 2.5) % 2;
    for (const z of [-0.62, 0.62]) {
      b.box(x, 2.6, z, 0.12, 1.8, 0.12, STE_YELLOW);
      steBeam(b, flip ? x : x + 2.5, 1.7, z, flip ? x + 2.5 : x, 3.5, z, 0.11, STE_YELLOW);
    }
    steBeam(b, x, 1.7, -0.62, x, 1.7, 0.62, 0.12, STE_DARK);
  }
  for (const z of [-0.55, 0.55]) {
    steBeam(b, -1, 3.5, z, -1, 9.5, 0, 0.22, STE_YELLOW);
    steBeam(b, -1, 9.5, 0, 24, 3.5, z, 0.1, STE_DARK);
    steBeam(b, -1, 9.5, 0, -9, 3.5, z, 0.1, STE_DARK);
  }
  b.box(-8, 1.1, 0, 3.2, 2.6, 3.1, STE_CONCRETE);
  b.box(-8, 2.48, 0, 3.35, 0.2, 3.25, STE_DARK);
  b.box(1.5, 0.65, -1.35, 2.4, 2.0, 1.3, STE_YELLOW);
  b.box(2.72, 0.95, -1.35, 0.04, 0.85, 1.0, STE_GLASS);
  b.box(1.5, 0.95, -2.02, 1.8, 0.85, 0.04, STE_GLASS);
  b.box(20, 1.25, 0, 1.5, 0.5, 1.8, STE_DARK);
  for (const z of [-3.6, 3.6]) steBeam(b, 20, 1.2, 0, 20, -9.3, z, 0.07, STE_DARK);
  b.box(20, -9.5, 0, 0.35, 0.35, 8.0, STE_DARK);
  for (const y of [-10.0, -11.0]) b.box(20, y, 0, 1.0, 0.18, 9.5, STE_STEEL);
  b.box(20, -10.5, 0, 0.18, 1.0, 9.5, STE_STEEL);
  b.aux.set(0, 0, STE_OWN);
  b.box(-1, 9.75, 0, 0.5, 0.5, 0.5, STE_RED);
  b.box(2.75, 0.05, -1.35, 0.12, 0.3, 0.8, 0xffc56a);
  b.aux.set(0, 0, -1);
}

const steListed = (plan: CityPlan) => [...plan.contents!.streets.values()].flatMap((l) => l.filter((r) => r.k === "steCrane"));

export const STE_DRESS: CityDress = {
  draws: { steCrane: steFoot },
  markReach: 700,
  marksFog: true,
  marks: (plan) => steListed(plan).map((r) => ({
    name: "tower crane", at: r.at!,
    draw: (b) => steMast(b, r.h as number),
    lights: (b) => steMastLights(b, r.h as number),
  })),
  movers: (plan) => {
    const C = steListed(plan).map((r) => ({ r, ground: plan.ground.at(r.at![0], r.at![1]) }));
    return [{
      n: C.length, reach: 650, draw: steJib,
      pose(t, i, p) {
        const { r, ground } = C[i];
        p.x = r.at![0]; p.z = r.at![1]; p.y = ground + (r.h as number) + 0.25;
        p.yaw = r.at![2] + Math.PI / 2 + t * (Math.PI * 2 / 240) + i * (Math.PI * 2 / 3);
      },
    }];
  },
};

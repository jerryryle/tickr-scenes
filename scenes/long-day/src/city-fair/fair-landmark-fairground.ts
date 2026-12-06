// This file builds the fair town's fairground (facilities.ts fairground), a dock site on one block
// of the town (CityPlan.worksBlock). The truck backs into a shallow dock under the Hall of
// Progress, and the fair's two monuments stand beside it so they read from the street:
//   the dock is a low white podium with a glass front and a coral fascia, one service door in it
//   where the truck backs up to a short platform, and on it, set back, stands the Pavilion of
//   Progress: a round glass hall in a ring of white columns under a gold roof ring and a white dome
//   with a gold finial;
//   in front beside the yard the lattice globe stands in a round pool on a lawn, on a tapering
//   pedestal, three gold orbits tilted round it, with fountains playing at its foot
//   (fair-searchlights.ts FairSearchlights poses them);
//   behind it the needle stands on its tripod, its saucer 58 m up with a lit band round its rim, a
//   mast and a gold ball over it;
//   flags fly along the street, and lollipop trees stand at the corner.
// Positions are in the site's frame (facilities.ts: `a` along the frontage, `n` in from the
// pavement's back, y up), as the other landmarks' are. Everything but the hall stays at a >= 32.8,
// clear of the truck's yard and its swing in, or stands well above it as the globe's orbits do.
import type { Batch } from "../geom.ts";
import type { DockLayout } from "../facilities.ts";
import { PLACED, toTile } from "../placed.ts";
import { FACADE } from "../facadetiles.ts";
import { FR, frCircle, frDome, frFinial, frSaucer, frSlab, frTree, frWalls, frWound } from "./fair-buildings-town.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockStair, dockUsedBays } from "../facilities.ts";

// FAIRGROUND holds the layout, in the site frame. The hall spans the dock building's frontage
// (L.a0 to L.a1) from its wall back to `back`.
export const FAIRGROUND = {
  y0: 0.13,                                    // the block's raised base (grid.ts LOT_TOP)
  hall: { over: 0.6, back: 39.5, above: 2.3 },   // (over: past the dock's ends; above: the podium over the doors)
  pavilion: { glass: 6.0, ring: 0.5, column: 0.18, columns: 20, gap: 1.6 },   // (gap: from the glass out to the columns)
  globe: { a: 42, n: 14, pedestal: 4.0, r: 8, pool: 8.6, jets: 12, jetH: 3.5 },   // (the pool fills the 18 m from a = 32.8 to the site's end at a = 51)
  needle: { a: 42.5, n: 32, foot: 8.5, top: 58, saucerR: 10, saucerH: 3.8, mast: 12 },
  flags: { n: 1.4, a0: 33.5, a1: 50.5, h: 6.5 },
};
const FG = FAIRGROUND;
// The dome's white: a touch below full, as it glows in its own colour after dark (a full white glowed flat).
const FG_FLOOD = 0xe8ecef;

// buildFairgroundStatic draws the podium over the dock and the pavilion on it, the globe and its pool, the needle,
// the flags and the trees, in the block's grid frame (docksite.ts buildDockSite: P is frontPt on the
// site's side). It returns the podium's top.
export function buildFairgroundStatic(s: Batch, P: (a: number, n: number) => [number, number], L: DockLayout): number {
  const y0 = FG.y0, at = (a: number, n: number) => P(a, n);
  // The podium: shop glass along the front and blank walls round the rest, high enough for the name
  // board over the service door, under a coral fascia.
  const H = FG.hall, a0 = L.a0 - H.over, a1 = L.a1 + H.over, n0 = L.wall, n1 = H.back;
  const box = frWound([at(a0, n0), at(a1, n0), at(a1, n1), at(a0, n1)]);
  for (const [x, z] of box) PLACED.foot.push(...toTile(x, z));
  const top = y0 + DOCK_PLATFORM + dockDoorH(L) + H.above;
  frWalls(s, box, y0, top, FR.white, FACADE.BLANK, 1);
  // (The glass a few centimetres proud of the front, either side of the service door; a pane drawn
  // both ways round, so one face looks out whichever way the site turns.)
  const door = L.bays[dockUsedBays(L)[0]], dw = dockDoorW(L) + 0.5;
  for (const [g0, g1] of [[a0 + 0.3, door - dw], [door + dw, a1 - 0.3]]) if (g1 - g0 > 1) frWalls(s, [at(g0, n0 - 0.03), at(g1, n0 - 0.03)], y0, y0 + 4.4, FR.aqua, FACADE.STOREFRONT, 1);
  frSlab(s, frWound([at(a0 - 0.2, n0 - 0.2), at(a1 + 0.2, n0 - 0.2), at(a1 + 0.2, n1 + 0.2), at(a0 - 0.2, n1 + 0.2)]), top, top + 0.6, FR.coral);
  // The pavilion on it: a round glass hall, a ring of columns round it holding up a gold roof
  // ring, and a white dome on the ring with a finial.
  const V = FG.pavilion, R = Math.min(a1 - a0, n1 - n0) / 2 - 0.4, [px, pz] = at((a0 + a1) / 2, (n0 + n1) / 2), y1 = top + 0.6;
  frWalls(s, frCircle(px, pz, R - V.gap, 16), y1, y1 + V.glass, FR.aqua, FACADE.CURTAIN, 2);
  for (let k = 0; k < V.columns; k++) { const t = k / V.columns * Math.PI * 2; s.cyl(px + Math.cos(t) * R, y1 + V.glass / 2, pz + Math.sin(t) * R, V.column, V.glass, FR.white, 6); }
  // (The roof ring, the dome and its finial are floodlit after dark: aux -6 glows in their own colour.)
  s.aux.set(0, 0, -6);
  s.cyl(px, y1 + V.glass + V.ring / 2, pz, R + 0.5, V.ring, FR.gold, 20);
  frDome(s, px, y1 + V.glass + V.ring, pz, R - 0.6, FG_FLOOD, 18);
  frFinial(s, px, y1 + V.glass + V.ring + R - 0.6, pz, 3.6);
  s.aux.set(0, 0, -1);

  // The globe in its pool, on its pedestal: rings of latitude and meridians, and a gold orbit.
  const G = FG.globe, [gx, gz] = at(G.a, G.n), gy = y0 + G.pedestal + G.r;
  s.cyl(gx, y0 + 0.02, gz, G.pool + 2.2, 0.04, 0x8cc47a, 24);
  s.cyl(gx, y0 + 0.25, gz, G.pool, 0.5, FR.white, 20);
  s.cyl(gx, y0 + 0.45, gz, G.pool - 0.4, 0.12, 0x5aa8d8, 20);
  s.lathe("fgPedestal", [[1, 0], [0.55, 0.5], [0.4, 1]], gx, y0 + 0.5, gz, 2.8, G.pedestal - 0.5, FR.white, 10);
  s.aux.set(0, 0, -6);   // (the globe's rings and orbits floodlit after dark)
  for (let lat = -75; lat <= 75; lat += 15) { const t = lat * Math.PI / 180; s.tubeSeg(gx, gy + Math.sin(t) * G.r, gz, Math.cos(t) * G.r, 0.26, FR.steel, 24); }
  for (let k = 0; k < 12; k++) s.tubeSeg(gx, gy, gz, G.r, 0.26, FR.steel, 24, 0, Math.PI / 2, k * Math.PI / 12);
  for (const [tilt, yaw] of [[0.38, 0], [0.62, 2.1], [-0.5, 4.2]]) s.tubeSeg(gx, gy, gz, G.r * 1.28, 0.3, FR.gold, 28, tilt, 0, yaw);
  s.aux.set(0, 0, -1);

  // The needle: three legs from the ground to the saucer's foot, the saucer, its lit band, and the
  // mast. (One leg points back from the street and two forward, clear of the pool.)
  const N = FG.needle, [nx, nz] = at(N.a, N.n);
  for (let k = 0; k < 3; k++) {
    const t = k / 3 * Math.PI * 2 + Math.PI / 2, [fx, fz] = at(N.a + Math.cos(t) * N.foot, N.n + Math.sin(t) * N.foot);
    frRod(s, [fx, y0, fz], [nx, y0 + N.top, nz], 0.6, FR.white);
    s.cyl(fx, y0 + 0.4, fz, 1.0, 0.8, FR.offWhite, 8);
  }
  frSaucer(s, nx, y0 + N.top, nz, N.saucerR, N.saucerH, FR.white, FR.coral);
  s.aux.set(0, 0, -2); s.tubeSeg(nx, y0 + N.top + N.saucerH * 0.48, nz, N.saucerR * 0.99, N.saucerH * 0.25, FR.lamp, 24); s.aux.set(0, 0, -1);
  s.aux.set(0, 0, -6);   // (the mast and its ball floodlit after dark)
  s.cone(nx, y0 + N.top + N.saucerH + N.mast / 2, nz, 0.35, N.mast, FR.white, 6);
  s.ico(nx, y0 + N.top + N.saucerH + N.mast, nz, 0.9, FR.gold);
  s.aux.set(0, 0, -1);

  // Flags along the street, the town's trims in turn; lollipop trees at the corner.
  const F = FG.flags, trims = [FR.coral, FR.aqua, FR.gold, FR.navy];
  for (let i = 0, a = F.a0; a <= F.a1 + 0.01; a += (F.a1 - F.a0) / 6, i++) {
    const [fx, fz] = at(a, F.n), [ux, uz] = at(a + 1, F.n), yaw = Math.atan2(-(uz - fz), ux - fx);
    s.cyl(fx, y0 + F.h / 2, fz, 0.06, F.h, FR.steel, 6);
    s.box(fx + (ux - fx) * 0.6, y0 + F.h - 0.6, fz + (uz - fz) * 0.6, 1.2, 0.8, 0.04, trims[i % 4], yaw);
  }
  for (const [a, n] of [[50, 24], [50, 36], [34, 22]] as const) { const [tx, tz] = at(a, n); frTree(s, tx, y0, tz, 5.5, 1.6, 0x7cc06e); }
  return top + 0.6;
}

// A round rod of radius r from p to q (an upright cylinder tilted onto the line between them).
function frRod(s: Batch, p: [number, number, number], q: [number, number, number], r: number, color: number) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz);
  const tilt = Math.acos(dy / L), yaw = Math.atan2(-dz, dx);
  s.cyl((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, r, L, color, 6, 0, -tilt, yaw);
}

// fairDock draws the fairground's loading dock: a short white platform at the one bay trucks use,
// its door standing open in a white frame, a lamp over it, and steps up beside it. It returns where
// the lamp's light is.
export function fairDock(s: Batch, P: (a: number, n: number) => [number, number], L: DockLayout): [number, number, number] {
  const H = DOCK_PLATFORM, b = L.bays[dockUsedBays(L)[0]], dw = dockDoorW(L), doorH = dockDoorH(L), y0 = 0;
  const [ux, uz] = P(b + 1, L.wall), [ox, oz] = P(b, L.wall), yaw = Math.atan2(-(uz - oz), ux - ox);
  // (A box in the site's frame: a along the frontage, n in from the street.)
  const box = (a0: number, a1: number, ya: number, yb: number, n0: number, n1: number, c: number) => {
    const [x, z] = P((a0 + a1) / 2, (n0 + n1) / 2); s.box(x, (ya + yb) / 2, z, a1 - a0, yb - ya, n1 - n0, c, yaw);
  };
  box(b - dw - 1.2, b + dw + 1.2, y0, H, L.edge, L.wall, FR.offWhite);
  box(b - dw - 1.2, b + dw + 1.2, H - 0.08, H + 0.01, L.edge - 0.01, L.edge + 0.12, FR.gold);
  box(b - dw - 0.2, b + dw + 0.2, H, H + doorH + 0.2, L.wall - 0.06, L.wall + 0.01, FR.white);
  box(b - dw, b + dw, H + 0.005, H + doorH, L.wall - 0.09, L.wall - 0.05, 0x14181c);
  // (The steps on the side dockStair gives, five risers up to the platform.)
  const aS = b + dockStair(L, b);
  for (let k = 0; k < 5; k++) box(aS - 0.55, aS + 0.55, y0, (k + 1) * H / 5, L.edge - 2.6 + k * 0.52, L.edge, FR.offWhite);
  s.aux.set(0, 0, -2); box(b - 0.3, b + 0.3, H + doorH + 0.5, H + doorH + 0.62, L.wall - 0.35, L.wall - 0.02, FR.lamp); s.aux.set(0, 0, -1);
  const [lx, lz] = P(b, L.wall - 0.3);
  return [lx, H + doorH + 0.4, lz];
}

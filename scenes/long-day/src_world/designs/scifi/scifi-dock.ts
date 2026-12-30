import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { parkedObstacle } from "../../../src/decor.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockStair, dockUsedBays } from "../../../src/facilities.ts";
import type { DockLayout } from "../../../src/facilities.ts";
import { PO_BAY, PO_FLOOR, poAt, poDark, poFine, poFrame, poLid, poLit, poNeonBar, poNeonFrame, poPanel, poRect, poWalls } from "../../../src/kit/scifi.ts";
import { PO_C, poRoundel } from "./scifi.ts";
import { powShip } from "./works.ts";

// The Sorting Hall's dock, on the layout every dock has (facilities.ts DockLayout): a yard at the lanes' height, a platform at a ship's floor
// and a wall of bays. The bay in use has a collar that a ship's tail is joined to for an airlock delivery: its frame is flat and stands
// 0.9 m out from the wall, clear of the opening, and nothing else is on the platform in front of it. `at` gives the block's x and z for a
// place `a` along the side and `n` in from the street. It returns its lamps' places.
function powDock(g: Batch, s: Batch, L: DockLayout, at: (a: number, n: number) => [number, number]): number[] {
  const mid = 30, n0 = 21, [ox, oz] = at(mid, n0), [qx, qz] = at(mid, n0 - 1), yaw = Math.atan2(qx - ox, qz - oz), X = (a: number) => mid - a, Z = (n: number) => n0 - n, P = DOCK_PLATFORM, H = dockDoorH(L), W = dockDoorW(L), used = dockUsedBays(L), zw = Z(L.wall), ze = Z(L.edge), top = 9.4, floor = poDark(PO_C.stone, 0.8), lamps: number[] = [];
  const x0 = X(L.a1), x1 = X(L.a0), w = x1 - x0, cx = (x0 + x1) / 2, back = poRect(w, 1, 0, cx, zw - 0.5);
  poAt(g, ox, 0, oz, yaw, () => poLid(g, [[X(31), Z(0.2)], [X(9), Z(0.2)], [X(9), ze], [X(31), ze]], 0.02, floor, false, PO.PAVE));
  poAt(s, ox, 0, oz, yaw, () => {
    // The platform, and the wall over it with a ledge along its top.
    s.boxFaces(0b010111, cx, P / 2, (zw + ze) / 2, w, P, ze - zw, floor); s.box(cx, P - 0.15, ze - 0.02, w + 0.2, 0.34, 0.2, PO_C.hullDark); poPanel(s, cx, P - 0.32, w + 0.2, 0.34, PO_C.neonC, PO.HAZARD, ze + 0.1, Math.round(w / 1.4) * 2, 1);
    poWalls(s, back, back, P, top, PO_C.hullMid, PO.RIBS, PO_BAY, PO_FLOOR, [0, 1, 3]); s.box(cx, top, zw - 0.2, w + 0.8, 0.7, 1.6, PO_C.hullDark); poNeonBar(s, cx, top - 0.22, w + 0.6, 0.44, PO_C.neonB, zw + 0.64);
    L.bays.forEach((a, i) => {
      const x = X(a), on = used.includes(i);
      poAt(s, x, P, zw, 0, () => {
        poPanel(s, 0, 0, W * 2, H, [PO_C.hull, PO_C.apricot, PO_C.hullMid][i % 3], poTile(PO.HATCH, PO_TRIM.neonB), 0.05, 1, 1);
        if (!on) { poFrame(s, 0, 0, W * 2, H, 0.2, 0.2, PO_C.hullDark, false); return; }
        // (The collar's frame, clear of the opening by 0.25 m, its face 0.42 m wide.)
        poFrame(s, 0, 0, W * 2 + 0.5, H + 0.25, 0.42, 0.9, PO_C.accentA, false); poFine(s, () => poNeonFrame(s, 0, 0.14, W * 2 + 0.76, H + 0.1, 0.14, PO_C.neonC, 0.92));
        for (const k of [-1, 1]) poLit(s, "lamp", () => s.box(k * 1.5, H + 1.05, 0.5, 0.5, 0.4, 0.5, PO_C.lamp));
        poRoundel(s, 0, H + 2.4, 1.1, PO_C.hullDark);
      });
      if (on) { const q = at(a, L.wall - 0.6); lamps.push(q[0], P + H + 1, q[1]); }
      // (A ship is parked at some bays, never beside the one in use, which ships swing through.)
      if (!used.some((u) => i >= u - 1 && i <= u + 2)) {
        powShip(s, x, 0.35, ze + 5, 0, [PO_C.hull, PO_C.lilac, PO_C.apricot][(i + 1) % 3], PO_C.steel);
        const A = at(a - 1.6, L.edge - 0.3), B = at(a + 1.6, L.edge - 10.2); parkedObstacle(Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1]));
      }
    });
    // The steps up to the platform.
    for (const i of used) { const x = X(L.bays[i] + dockStair(L, L.bays[i])); for (let k = 0; k < 5; k++) s.boxFaces(0b010111, x, (k + 1) * P / 10, ze + 1.3 - k * 0.26, 1.1, (k + 1) * P / 5, 2.6 - k * 0.52, PO_C.stone); }
  });
  return lamps;
}
export const SCIFI_DOCK_SET = { draw: powDock };

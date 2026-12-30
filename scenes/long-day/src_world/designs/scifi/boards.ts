// The name boards over the trades' doors (src/city-scifi/name-boards.ts). A trade that the town has a painted sign for
// (src_world/art/scifi-adverts.ts SCIFI_SIGNS) hangs that. The rest have a board with their name lettered on it (city.ts, signs.ts facilitySign).
import type { Batch } from "../../../src/geom.ts";
import type { FacilityId } from "../../../src/facilities.ts";
import { NAME_BOARD } from "../../../src/city-scifi/name-boards.ts";
import { poAt, poBeam, poFine, poNeonBar, poSignBoard } from "../../../src/kit/scifi.ts";
import { PO_C } from "./scifi.ts";

const NB_PAINTED: Partial<Record<FacilityId, string>> = {
  poTubeFitters: "tun", poReturned: "returned", poBellows: "secondwind", poRobotTailor: "tailor", poLadders: "ladders", poWeather: "weather", poHoverRepair: "dings",
  poGrocer: "grocer", poHotel: "hotel", poNursery: "belljar", poHaberdasher: "gravity", poBillboards: "stampsons", poCafe: "lounge", poLasers: "lasers",
};
// A lettered board is as wide as its lettering needs, 8 to 1 (signs.ts), and hangs with its middle where a painted one's is.
const LETTERED = { w: 7.2, h: 0.9 };

// Hangs the board over a door at (x, z) whose deck is at y0, facing `yaw`. Whether its name is painted on it: if not, it is left for the lettering.
function nameBoard(s: Batch, fac: FacilityId, x: number, z: number, y0: number, yaw: number): boolean {
  const name = NB_PAINTED[fac], N = NAME_BOARD, [w, h] = name ? [N.w, N.h] : [LETTERED.w, LETTERED.h], foot = N.y + (N.h - h) / 2;
  poAt(s, x, y0, z, yaw, () => {
    s.box(0, foot + h / 2, N.out - 0.12, w + 0.24, h + 0.24, 0.16, PO_C.hullDark); poNeonBar(s, 0, foot - 0.12, w + 0.24, 0.12, PO_C.neonB, N.out - 0.02);
    if (name) poSignBoard(s, 0, foot, w, name, N.out);
    poFine(s, () => { for (const k of [-1, 1]) poBeam(s, [k * w * 0.36, foot + h * 0.8, N.out - 0.2], [k * w * 0.36, foot + h * 0.8, -0.6], 0.1, PO_C.steel); });
  });
  return !!name;
}
export const SCIFI_NAME_BOARD = { hang: nameBoard, at: { up: NAME_BOARD.y + NAME_BOARD.h / 2, out: NAME_BOARD.out, w: LETTERED.w } };

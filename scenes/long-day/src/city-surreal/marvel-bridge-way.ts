// The way of the bridge that joins only from here (marvel-bridge.ts): a street, a viaduct between two gatehouses, and a street.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { MV_TRUCK_MID, mvDrive, mvEase, mvOnLine } from "./marvel-view-way.ts";

export const BRIDGE_BAY = 16;   // m: the length of one of the viaduct's arches
// Where the street gives way to the viaduct and the viaduct to the street, and where the viaduct's three pieces meet, along the street (m).
export const BRIDGE_AT = { gate0: 48, join1: 112, join2: 176, gate1: 272, end: 372 };
const BRIDGE_FROM = 12, BRIDGE_TO = BRIDGE_AT.end - 12, BRIDGE_LANE = 1.75;   // m. BRIDGE_LANE: the truck's line on the viaduct
export const BRIDGE_V = 9;      // m/s: the truck's speed on the viaduct's middle
const bridgeDrive = mvDrive(BRIDGE_FROM, [{ t: 0, v: 10.5 }, { t: 3, v: BRIDGE_V }, { t: 21, v: BRIDGE_V }, { t: 24, v: 10.5 }]);
const bridgeSide = (x: number) => MARVEL_LANE + (BRIDGE_LANE - MARVEL_LANE) * (mvEase(x, 14, 42) - mvEase(x, BRIDGE_AT.gate1 + 6, BRIDGE_AT.gate1 + 36));
// When the truck's middle is on each join (s).
export const BRIDGE_T1 = bridgeDrive.when(BRIDGE_AT.join1 - MV_TRUCK_MID), BRIDGE_T2 = bridgeDrive.when(BRIDGE_AT.join2 - MV_TRUCK_MID);
export const bridgeWay: MarvelWay = {
  id: "bridge", length: BRIDGE_AT.end, from: BRIDGE_FROM, to: BRIDGE_TO, secs: bridgeDrive.when(BRIDGE_TO),
  along: (t) => bridgeDrive.at(t),
  pose: (t, out) => { const x = bridgeDrive.at(t); return mvOnLine(out, x, bridgeSide, x - BRIDGE_FROM, bridgeDrive.speed(t)); },
};

// The way of the bridge that joins only from here (marvel-bridge.ts): a street, a viaduct between two gatehouses, and a street.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { MV_TRUCK_MID, mvDrive, mvEase, mvOnLine, mvShorter } from "./marvel-view-way.ts";

export const BRIDGE_BAY = 16;   // m: the length of one of the viaduct's arches
// Where, along the picture's drive, the street gives way to the viaduct and the viaduct to the street, and where the viaduct's three pieces meet (m). The picture's drive is BRIDGE_EXTRA longer than its street.
export const BRIDGE_AT = { gate0: 80, join1: 144, join2: 208, gate1: 304, end: 436 };
const BRIDGE_LENGTH = 360, BRIDGE_FROM = 40, BRIDGE_TO = BRIDGE_AT.end - 56, BRIDGE_LANE = 1.75;   // m. BRIDGE_LANE: the truck's line on the viaduct
export const BRIDGE_EXTRA = BRIDGE_AT.end - BRIDGE_LENGTH;
const BRIDGE_V = 9;      // m/s: the truck's speed on the viaduct's middle
const bridgeDrive = mvDrive(BRIDGE_FROM, [{ t: 0, v: 10.5 }, { t: 3, v: BRIDGE_V }, { t: 21, v: BRIDGE_V }, { t: 24, v: 10.5 }]);
const bridgeSide = (x: number) => MARVEL_LANE + (BRIDGE_LANE - MARVEL_LANE) * (mvEase(x, 44, 73) - mvEase(x, BRIDGE_AT.gate1 + 6, BRIDGE_AT.gate1 + 36));
// When the truck's middle is on each join (s).
export const BRIDGE_T1 = bridgeDrive.when(BRIDGE_AT.join1 - MV_TRUCK_MID), BRIDGE_T2 = bridgeDrive.when(BRIDGE_AT.join2 - MV_TRUCK_MID);
export const BRIDGE_MOVED = BRIDGE_T2 + 0.55;   // s: when the set is moved back by BRIDGE_EXTRA, with the truck and the camera
export const bridgeAt = (t: number) => bridgeDrive.at(t);   // the truck's rear axle along the picture's drive
export const bridgeWay: MarvelWay = {
  id: "bridge", length: BRIDGE_LENGTH, from: BRIDGE_FROM, to: BRIDGE_TO - BRIDGE_EXTRA, secs: bridgeDrive.when(BRIDGE_TO),
  along: mvShorter(bridgeAt, BRIDGE_EXTRA, 5, bridgeDrive.when(BRIDGE_AT.gate1) - 0.5),
  pose(t, out) { const x = bridgeDrive.at(t); mvOnLine(out, x, bridgeSide, x - BRIDGE_FROM, bridgeDrive.speed(t)); if (t >= BRIDGE_MOVED) out.x -= BRIDGE_EXTRA; return out; },
};

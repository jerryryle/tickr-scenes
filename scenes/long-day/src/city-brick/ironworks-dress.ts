// What Ironworks' dressing (src_world/designs/dress/brick-ironworks.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import * as THREE from "three@0.187.0";
import type { Recipe } from "../contents.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";

// A fire's colour, `k` times as red as a screen can show and `g` times as green. By day and by night a screen
// shows it as it shows the colour itself, and in the weak light of dusk it still burns.
export const iroFire = (hex: number, k: number, g: number) => { const c = new THREE.Color(hex); c.r *= k; c.g *= g; return c as unknown as number; };

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint (0 +z, 1 +x, 2 -z, 3 -x): u runs along it from its left as the street sees
// it, and o out from it.
export interface IroWall { ax: number; az: number; dx: number; dz: number; len: number }
export const iroAt = (w: IroWall, u: number, y: number, o: number): [number, number, number] => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
// A square shaft from half width r0 at y0 to r1 at y1.
export function iroShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}

// ---- fronts and works ---------------------------------------------------------------------------
// On a works' roof, odd ones the frame of a great gear and even ones a steam hammer's: the gear and the ram are movers.
export const IRO_GEAR_Y = 6.4;
const IRO_RAM_Y = 3.2;

// ---- landmarks ----------------------------------------------------------------------------------
// The Iron Smith, drawn 35 m tall and then IRO_K times as large, who faces +x with an anvil before him. His hammer arm is a mover. After dark he is
// drawn again a little larger in the light of the fire he works at.
export const IRO_SMITH: [number, number, number] = [166, 223, Math.PI], IRO_K = 1.35, IRO_ANVIL = 11.5, IRO_BLOW = 4.2;
// 0 at rest over his head, 1 on the anvil: a slow lift, a quick blow and a short stay.
const iroBlow = (t: number) => { const u = ((t % IRO_BLOW) + IRO_BLOW) % IRO_BLOW; if (u < 0.5) return 1; if (u < 3) { const k = (u - 0.5) / 2.5; return 1 - k * k * (3 - 2 * k); } return u < 3.75 ? 0 : ((u - 3.75) / 0.45) ** 2; };
// The Great Wheel's engine house, its wheel in the plane of local x and y.
export const IRO_WHEELS: [number, number, number][] = [[39, 164, 0], [768, 489, Math.PI / 2], [309, 776, 0]], IRO_WHEEL_Y = 15.5;
// The Great Pour: a ladle as big as a house tipped on a portal of lattice iron, its iron running down into a mould.
export const IRO_POURS: [number, number, number][] = [[644, -321, 0], [-770, 9, 0]];

// ---- movers, smoke and sky ----------------------------------------------------------------------
// A spark thrown from (x, y, z): copy i of a shower that lasts `life` s, up at v m/s and out at w.
function iroSpark(p: MoverPose, age: number, life: number, i: number, x: number, y: number, z: number, v: number, w: number, g = 9) {
  if (age < 0 || age > life) { p.show = false; return; }
  const a = hash2(i, 1, 0x1f, 0) * 6.283, q = 0.5 + 0.5 * hash2(i, 2, 0x1f, 0), up = v * (0.6 + 0.4 * hash2(i, 3, 0x1f, 0));
  p.x = x + Math.cos(a) * w * q * age; p.z = z + Math.sin(a) * w * q * age; p.y = y + up * age - g * age * age / 2; p.yaw = a; p.scale = Math.max(0.05, 1 - (age / life) ** 2); if (p.y < 0.1) p.show = false;
}
const iroLive = (p: MoverPose, t: number, i: number) => { p.scale = 1 + 0.11 * Math.sin(t * 3.1 + i * 2.3) + 0.07 * Math.sin(t * 5.3 + i); p.roll = 0.12 * Math.sin(t * 1.7 + i); p.pitch = -0.14 + 0.1 * Math.sin(t * 2.3 + i * 1.3); p.yaw = i * 1.1; };
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
const iroTurn = (p: MoverPose, [x, z, rot]: readonly number[], dx: number, dz: number) => { p.x = x + Math.cos(rot) * dx + Math.sin(rot) * dz; p.z = z - Math.sin(rot) * dx + Math.cos(rot) * dz; p.yaw = rot; };
export const iroPose1: CityMover["pose"] = (t, _i, p) => { iroTurn(p, IRO_SMITH, 0.5 * IRO_K, 5.2 * IRO_K); p.y = 25.5 * IRO_K; p.scale = IRO_K; p.pitch = 1.15 - 1.9 * iroBlow(t); };
export const iroPose2: CityMover["pose"] = (t, i, p) => { const u = ((t % IRO_BLOW) + IRO_BLOW) % IRO_BLOW; iroTurn(p, IRO_SMITH, IRO_ANVIL * IRO_K, 0); iroSpark(p, u, 2.4, i + Math.floor(t / IRO_BLOW) * 14, p.x, 15.6 * IRO_K, p.z, 18, 13); };
export const iroPose3: CityMover["pose"] = (t, i, p) => { const [x, z, rot] = IRO_WHEELS[i]; p.x = x; p.z = z; p.yaw = rot; p.y = IRO_WHEEL_Y; p.pitch = t * 0.42; };
export const iroPose4: CityMover["pose"] = (t, i, p) => { const at = IRO_POURS[i % IRO_POURS.length], k = i / IRO_POURS.length | 0, n = t / 1.5 + k / 8, f = Math.floor(n); iroTurn(p, at, 7, 0); iroSpark(p, (n - f) * 1.5, 1.5, k + f * 8, p.x, 2.8, p.z, 9, 6); };
export const iroPose5 = (G: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = G[i], up = r.k === "iroCrown"; iroTurn(p, r.at!, 0, 0); p.y = up ? (r.y as number) + IRO_GEAR_Y : 8.3; if (up) p.scale = 2.9; else p.yaw += Math.PI / 2; p.pitch = t * (i % 2 ? 0.6 : -0.6); };
export const iroPose6 = (H: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = H[i]; iroTurn(p, r.at!, 0, 0); p.y = (r.y as number) + 5.4 - IRO_RAM_Y * iroBlow(t + i * 1.7); };
export const iroPose7 = (H: Recipe[]): CityMover["pose"] => (t, i, p) => { const n = i / 5 | 0, r = H[n], T = t + n * 1.7; iroSpark(p, ((T % IRO_BLOW) + IRO_BLOW) % IRO_BLOW, 1.5, i % 5 + Math.floor(T / IRO_BLOW) * 5, r.at![0], (r.y as number) + 2.6, r.at![1], 10, 6); };
export const iroPose8 = (K: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = K[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = (r.y as number) + (r.h as number); iroLive(p, t, i); };
export const iroPose9 = (A: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = A[i >> 2], n = t / 1.8 + (i & 3) / 4 + (i >> 2) * 0.37, f = Math.floor(n); iroTurn(p, r.at!, 0.3, 0); iroSpark(p, (n - f) * 1.8, 1.4, (i & 3) + f * 4, p.x, CURB_H + 2.2, p.z, 5, 2); };

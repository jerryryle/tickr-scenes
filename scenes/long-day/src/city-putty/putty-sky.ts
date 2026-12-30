// Kneadham's skyline (backdrop.ts): fat rolled hills in bands of clay, a row of thumbed towers and chimneys along them, and
// clouds of clay hung over the horizon.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";

const PSK_HILLS = [0x8fd8a8, 0x58b030, 0x12a08f, 0xcaa6ea], PSK_TOWERS = [0xf2694f, 0xf5b01a, 0x62bfe8, 0xfff0d0, 0x9a5ac4, 0xe2ae72];
const PSK_DOME: readonly (readonly [number, number])[] = [[1, 0], [0.97, 0.3], [0.82, 0.62], [0.52, 0.87], [0, 1]];
const PSK_LUMP: readonly (readonly [number, number])[] = [[0, 0], [0.62, 0.1], [0.95, 0.35], [0.97, 0.6], [0.7, 0.9], [0, 1]];
export function puttySkyline(b: Batch, o: { rnd: Rand; R: number; snow: boolean; haze: (c: number, k?: number) => number; at: (a: number, d?: number) => readonly [number, number] }) {
  const { rnd, R, haze, at, snow } = o, turn = (i: number, n: number) => ((i + rnd() * 0.8) / n) * Math.PI * 2;
  for (const [row, n, h, w] of [[0, 26, 95, 210], [1, 34, 52, 150]] as const) for (let i = 0; i < n; i++) {
    const [x, z] = at(turn(i, n), R + 330 - row * 170), k = 0.52 - row * 0.2, r = w * (0.7 + rnd() * 0.6);
    b.lathe("puttyHill", PSK_DOME, x, -4, z, r, h * (0.6 + rnd() * 0.7), haze(snow ? 0xe6eef8 : PSK_HILLS[(i * 3 + row) % PSK_HILLS.length], k), 12);
  }
  for (let i = 0; i < 46; i++) {
    const [x, z] = at(turn(i, 46), R + 60 + rnd() * 60), h = 26 + rnd() * 62, r = 10 + rnd() * 10, c = haze(PSK_TOWERS[i % PSK_TOWERS.length], 0.24), hat = haze(PSK_TOWERS[(i * 5 + 2) % PSK_TOWERS.length], 0.2);
    b.lathe("puttyLump", PSK_LUMP, x, -3, z, r, h, c, 9);
    b.lathe("puttyHill", PSK_DOME, x, h * 0.86, z, r * 0.8, 9 + rnd() * 12, snow ? haze(0xf4f8ff, 0.1) : hat, 9);
  }
  // The clouds: each three to five lumps pressed together, flat underneath.
  for (let i = 0; i < 9; i++) {
    const a = turn(i, 9), y = 190 + rnd() * 190, size = 36 + rnd() * 34;
    for (let j = 0, m = 3 + Math.floor(rnd() * 3); j < m; j++) {
      const u = (j - (m - 1) / 2) / m, [x, z] = at(a + u * size * 3.4 / R, R + 200);
      b.lathe("puttyHill", PSK_DOME, x, y, z, size * (1 - Math.abs(u) * 0.9), size * (1.15 - Math.abs(u) * 1.2), haze(0xffffff, 0.12), 10);
      b.lathe("puttyHill", PSK_DOME, x, y, z, size * (1 - Math.abs(u) * 0.9), size * 0.24, haze(0xd8e2f4, 0.2), 10, 0, Math.PI);
    }
  }
}

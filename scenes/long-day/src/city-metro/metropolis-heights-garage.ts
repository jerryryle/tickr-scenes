// Metropolis Heights's garages with a roof scene (styles.ts CityLook `garage`): an allotment on the
// roof, with washing on a line, over a ground floor screened by brick piers with posters between them.
import type { GarageKit } from "../garage.ts";

const MHE_SOIL = 0x4a3526, MHE_TIMBER = 0x9a6b42, MHE_LEAVES = [0x4f8a3a, 0x7fae4a, 0x2f6b3a, 0x8a3f5a], MHE_LINEN = [0xf2efe6, 0xd8574a, 0x5b8fc4, 0xf0c04a, 0xf2efe6];

export function mheGarage(G: GarageKit) {
  // Vegetable beds, two to a row of bays, each with two rows of one crop.
  for (const [row, n] of [[0, 7.6], [1, 24.2]] as const) for (let k = 0; k < 2; k++) {
    const a = 28.4 + k * 3.1, c = MHE_LEAVES[(k + row * 2) % 4];
    G.box(a, a + 2.5, n, n + 3.8, 0, 0.42, MHE_TIMBER);
    G.box(a + 0.12, a + 2.38, n + 0.12, n + 3.68, 0.42, 0.46, MHE_SOIL);
    for (const u of [0.7, 1.8]) for (let i = 0; i < 4; i++) G.ball(a + u, n + 0.55 + i * 0.9, 0.72, 0.42, c);
  }
  // The bean rows: canes with a strip of leaves between them.
  for (const a of [35.2, 36.6]) {
    for (const n of [24.4, 26.1, 27.8]) G.box(a - 0.04, a + 0.04, n - 0.04, n + 0.04, 0, 1.5, MHE_TIMBER);
    G.box(a - 0.14, a + 0.14, 24.5, 27.7, 0.15, 1.35, MHE_LEAVES[1]);
  }
  // The tool hut, and a water butt beside it.
  G.box(25.2, 27.2, 24.2, 26.2, 0, 1.3, 0x5f8f86); G.box(25.05, 27.35, 24.05, 26.35, 1.3, 1.45, 0x7a3b2c); G.box(27.2, 27.24, 24.8, 25.6, 0, 1.15, 0xf2efe6);
  G.box(25.5, 26.3, 26.8, 27.6, 0, 0.9, 0x2f5a7a);
  // The washing.
  for (const a of [34.8, 37.8]) G.box(a - 0.05, a + 0.05, 9.45, 9.55, 0, 1.5, 0x3f4a50);
  G.box(34.8, 37.8, 9.49, 9.51, 1.44, 1.46, 0xd8d2c4);
  MHE_LINEN.forEach((c, i) => G.box(35 + i * 0.55, 35.45 + i * 0.55, 9.48, 9.52, 0.62 + (i % 2) * 0.25, 1.44, c));
  // The ground floor's screens: a brick wall with piers, and a poster in each gap.
  for (const [n, out] of [[3.2, -1], [32.9, 1]] as const) {
    G.screen(25, 41.5, n, 4.2, 0x8c4f3c);
    for (let k = 0; k < 4; k++) {
      const a = 25 + k * 4.125, c = [0xd9a441, 0x2f6b78, 0xc94f3d, 0xe8dcc0][k];
      G.panel(a + 0.7, a + 3.4, n, out, 1.0, 3.6, c); G.panel(a + 1.0, a + 3.1, n, out * 2, 2.4, 3.2, 0x2b2320);
    }
  }
}

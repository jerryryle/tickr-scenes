// Palm Vista's garages with a roof scene (styles.ts CityLook `garage`): a mid-century sun deck on the
// roof, with a pool, loungers and parasols, over a ground floor screened by coloured breeze blocks.
import type { GarageKit } from "../garage.ts";

const PVI_SUN = [0xf2a03d, 0xef6f5a, 0xf4e3b0], PVI_WHITE = 0xf4efe2, PVI_AGAVE = 0x6f9a86;

export function pviGarage(G: GarageKit) {
  // The pool, in a raised white kerb.
  G.box(28.6, 34.4, 24.2, 28, 0, 0.45, PVI_WHITE); G.box(28.95, 34.05, 24.55, 27.65, 0.45, 0.47, 0x3fc0c8); G.box(29.6, 31.6, 25.3, 25.5, 0.47, 0.49, 0xb8ecec); G.box(31.4, 33.4, 26.6, 26.8, 0.47, 0.49, 0xb8ecec);
  // Loungers in pairs, each pair under a parasol.
  for (const [a, n] of [[28.6, 7.6], [32.1, 7.6], [35.6, 7.6], [35.4, 24.8]] as const) {
    const c = PVI_SUN[Math.floor(a / 3.5) % 3];
    for (const u of [0, 1.9]) { G.box(a + u, a + u + 0.75, n, n + 2, 0.28, 0.38, PVI_WHITE); G.box(a + u, a + u + 0.75, n + 1.45, n + 2, 0.38, 0.8, c); G.box(a + u + 0.06, a + u + 0.69, n + 0.1, n + 1.4, 0.38, 0.44, c); }
    G.parasol(a + 1.32, n + 1, 1.5, 1.35, c);
  }
  // Planters of agave along the front, and a bar.
  for (const a of [28.6, 32.2, 35.8]) { G.box(a, a + 2.6, 10.9, 11.6, 0, 0.5, 0xd98a5a); for (let i = 0; i < 3; i++) G.ball(a + 0.5 + i * 0.8, 11.25, 0.65, 0.36, PVI_AGAVE); }
  G.box(25.2, 27.4, 24.6, 25.4, 0, 1.05, 0x2f9a9a); G.box(25.05, 27.55, 24.45, 25.55, 1.05, 1.15, PVI_WHITE);
  // The ground floor's screens: white breeze blocks over panels of colour.
  for (const [n, out] of [[3.2, -1], [32.9, 1]] as const) {
    G.screen(25, 41.5, n, 4.2, PVI_WHITE);
    for (let k = 0; k < 6; k++) { const a = 25.15 + k * 2.72; G.panel(a, a + 2.5, n, out, 0.5, 3.8, [0x2f9a9a, 0xf2a03d, 0xef6f5a][k % 3]); G.panel(a + 0.45, a + 2.05, n, out * 2, 1.2, 3.1, PVI_WHITE); G.panel(a + 0.85, a + 1.65, n, out * 3, 1.7, 2.6, 0x6b5a4a); }
  }
}

// Overpost's palettes. Everything of the town that has a colour takes it from PO_LOOK, the palette that PO_PALETTE names:
//   make shot RUN='overpost hour=21.5' DEFINE=PO_PALETTE=furnace
//
// A palette is written as its core: three hulls that sit close together in value and cover most walls, two accents used
// sparingly, three neons, what lights the windows, and the air at three hours. scpLook mixes everything else from those.
// The names in `c` and `trims` are the slots that the designs ask for (scifi.ts PO_C, scifi-tiles.ts PO_TRIM). They are the
// first town's colours, so a slot says what a thing is painted as, and each palette says what colour that is.
const PO_PALETTE: string = "smogshine";

// One hour's air, in the order that scifi-air.ts paAir takes it: the sky's top, its low edge, the mist, the sun and its strength, the light from
// above and from below and their strength, and what shaded sides are lifted towards.
type ScpAir = readonly [number, number, number, number, number, number, number, number, number];
interface ScpCore {
  idea: string;
  hulls: readonly [number, number, number]; hullDark: number; accentA: number; accentB: number;
  pale: number; metal: number; dark: number; pave: number; leaf: number;   // the trim, bare metal, the darkest dark, the decks' paving, what grows
  grime: number;                                                         // what the hulls under the decks have weathered towards
  neonA: number; neonB: number; neonC: number; glow: number;             // `glow` is the light that rises from the canyon
  windows: readonly [number, number, number, number];                    // the rooms' light after dark, from the commonest to the rarest
  day: ScpAir; dusk: ScpAir; night: ScpAir;
}
const PO_PALETTES: Record<string, ScpCore> = {
  smogshine: {
    idea: "A cheerful old future whose sky has gone a bit off: teal and violet hulls under chartreuse smog.",
    hulls: [0x1f8a8c, 0x6a54b0, 0x346fae], hullDark: 0x2e2b56, accentA: 0xff8f2e, accentB: 0xd6e04a,
    pale: 0xb9d2b4, metal: 0x8791aa, dark: 0x1f1c3a, pave: 0x9fb096, leaf: 0x7fb83e, grime: 0x3a4a52,
    neonA: 0xff4fa8, neonB: 0x3ff0d8, neonC: 0xc8ff4a, glow: 0x8fd83a, windows: [0xf2f58a, 0xffc45c, 0x4ff0d8, 0xff6ab0],
    day: [0x3c9880, 0xdaea8c, 0xb8d486, 0xfff2bc, 3.1, 0xdcecd8, 0x8f90a0, 2.1, 0x1e2650],
    dusk: [0x2c5478, 0xb4e06c, 0x74b880, 0xffd08c, 3.3, 0xa8b4d8, 0x8a8a58, 1.7, 0x2a1e4a],
    night: [0x0b1328, 0x2a4c42, 0x1c363e, 0x88c4d8, 0.7, 0x5c68a8, 0x4c6c40, 0.95, 0x141432],
  },
  furnace: {
    idea: "The city as one working machine: gunmetal and copper plate in orange haze, with cyan light.",
    hulls: [0x466878, 0x9a5834, 0x56707e], hullDark: 0x35302f, accentA: 0x2fb4c4, accentB: 0xf0a828,
    pale: 0xc6b59c, metal: 0x80878c, dark: 0x201d1f, pave: 0xa08e78, leaf: 0x7f8a4a, grime: 0x2c3842,
    neonA: 0x38e4ff, neonB: 0xffa42e, neonC: 0xe4fff8, glow: 0xff7426, windows: [0xffb050, 0x9af0ff, 0xff7c36, 0xe8ffff],
    day: [0x5c8c9c, 0xffdca8, 0xf8c488, 0xffe4b8, 3.1, 0xe8dcd0, 0xa07860, 2.0, 0x2a2438],
    dusk: [0x4a4468, 0xff9a54, 0x94607c, 0xffa868, 3.4, 0x94aad0, 0xb06a48, 1.6, 0x2e1a28],
    night: [0x120f12, 0x58301e, 0x36201a, 0x9ab8d0, 0.7, 0x5c6c88, 0x8a4c2a, 0.95, 0x1a1420],
  },
  ultraviolet: {
    idea: "A city that never goes to bed: indigo hulls, with magenta and lime signs, under a violet sky.",
    hulls: [0x52568e, 0x6a5890, 0x586896], hullDark: 0x221c50, accentA: 0xa4dc2c, accentB: 0xf050b8,
    pale: 0xb4b0e0, metal: 0x7c82b8, dark: 0x17123a, pave: 0x9690c0, leaf: 0x5fb890, grime: 0x34305c,
    neonA: 0xff3ec8, neonB: 0xb8ff3a, neonC: 0x4aa0ff, glow: 0xff2ea0, windows: [0xffc8ec, 0x8ad0ff, 0xff60c8, 0xc8ff60],
    day: [0x4a58d4, 0xdac4f4, 0xb4a0e4, 0xfff0e8, 3.1, 0xdcdcff, 0xa088c0, 2.1, 0x281c68],
    dusk: [0x3a2a8c, 0xff7cb0, 0x9a58b0, 0xff98a8, 3.3, 0xa89ce8, 0xa05898, 1.7, 0x30185c],
    night: [0x080822, 0x3a1a62, 0x26144e, 0x90a0ff, 0.7, 0x5c5cc0, 0x842c7c, 0.95, 0x140c38],
  },
  coldfront: {
    idea: "A grown-up, overcast future: wet steel and slate in pale fog, with one orange and a mint light.",
    hulls: [0x5f7f8c, 0x4c6878, 0x718a8a], hullDark: 0x26353f, accentA: 0xff7a22, accentB: 0x8fdcc0,
    pale: 0xb8cac8, metal: 0x8e9ea6, dark: 0x18222a, pave: 0x8a9a9c, leaf: 0x5f8a6c, grime: 0x33414a,
    neonA: 0x86ffe0, neonB: 0xff7a28, neonC: 0xe8fbff, glow: 0x3fc4c0, windows: [0xe4fff2, 0xffb878, 0x86f0e0, 0xff8a40],
    day: [0x86aeba, 0xe6f0ec, 0xd0e0de, 0xfff6e8, 2.9, 0xe0eef4, 0x8c9ca0, 2.1, 0x1c2c40],
    dusk: [0x2c4478, 0x94c0f4, 0x6c9ce0, 0xffd8c0, 3.0, 0xa8c4dc, 0x9a8078, 1.7, 0x202a40],
    night: [0x060d16, 0x1c3a48, 0x142c38, 0x98c0e0, 0.7, 0x54708c, 0x34686c, 0.95, 0x0e1a26],
  },
};

const scpMix = (a: number, b: number, t: number) => { const f = (q: number) => Math.round((a >> q & 255) + ((b >> q & 255) - (a >> q & 255)) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
const scpDark = (c: number, k: number) => scpMix(0, c, k);
function scpLook(P: ScpCore) {
  const [h1, h2, h3] = P.hulls, lamp = scpMix(P.windows[0], 0xffffff, 0.3), white = scpMix(P.pale, 0xffffff, 0.5), old = (h: number, t: number) => scpMix(h, P.grime, t), cargo = scpMix(P.metal, P.accentB, 0.35), stone = scpMix(P.pale, P.metal, 0.6);
  const c = {
    hull: h1, hullDark: P.hullDark, accentA: P.accentA, accentB: P.accentB, neonA: P.neonA, neonB: P.neonB, neonC: P.neonC, neonD: scpMix(P.glow, 0xffffff, 0.2), glow: P.glow,
    hullMid: scpMix(h3, P.hullDark, 0.45), steel: scpMix(P.metal, 0xffffff, 0.35), glass: scpMix(P.neonB, P.hullDark, 0.5), core: scpMix(P.windows[0], 0xffffff, 0.55), warn: 0xff4a3a,
    red: P.accentA, saffron: P.accentB, ink: P.hullDark, teal: h1, brick: scpDark(h3, 0.72), plum: scpDark(h2, 0.72), apricot: h3, cream: P.pale, brass: P.metal, green: scpMix(P.leaf, P.grime, 0.4), mint: scpMix(P.pale, h1, 0.35),
    kraft: cargo, stone, iron: scpMix(P.dark, P.metal, 0.25), dark: P.dark, lamp, leaf: P.leaf, wax: scpDark(P.accentA, 0.6), wood: scpMix(P.hullDark, P.metal, 0.4), lilac: scpMix(h2, 0xffffff, 0.35), white,
  };
  return {
    ...P, c, lamp,
    haze: scpMix(P.day[0], P.day[1], 0.6),   // the day haze that the skyline is painted against (atmosphere.ts scifiLight)
    // In the order of scifi-tiles.ts PO_TRIM: cream, brass, ink, red, saffron, teal, brick, plum, neonC, white, hull, dark, neonD, neonB, neonA, hullDark.
    trims: [c.cream, c.brass, c.ink, c.red, c.saffron, c.teal, c.brick, c.plum, c.neonC, white, c.hull, c.dark, c.neonD, c.neonB, c.neonA, c.hullDark],
    // The contents files name each building's paint by the number it was drafted with (tools/overposttown.ts OP_TILES): one entry here for each of those, in their order.
    walls: [h1, h2, h3, h1, h2, h3, scpMix(h1, P.pale, 0.22), scpMix(h2, P.pale, 0.4)],
    accents: [P.hullDark, P.accentA, h2, P.hullDark, h3, scpDark(h2, 0.72), h1, P.accentB],
    roofs: [P.hullDark, scpDark(h1, 0.6), scpDark(h3, 0.6), P.hullDark, scpDark(h2, 0.6), P.hullDark, scpDark(h1, 0.6), P.metal],
    paints: [scpMix(h1, P.pale, 0.15), old(h2, 0.3), scpMix(P.accentB, P.grime, 0.45), old(h3, 0.3), P.metal, scpMix(P.accentA, P.grime, 0.45)],   // doors and shutters under the decks
    old: [old(h1, 0.45), old(h2, 0.45), old(h3, 0.45), scpMix(P.metal, P.grime, 0.55), old(h1, 0.65), old(h2, 0.6)],                                    // the older layers' plate
    paves: [P.pave, scpMix(P.pave, h1, 0.12), scpMix(P.pave, h2, 0.12), scpMix(P.pave, h3, 0.12), scpDark(P.pave, 0.94)],
    lips: [P.neonA, P.neonB, P.neonC, P.neonA],   // the light under a deck's edge at each of the four levels, from the lowest up
    glass: scpMix(P.dark, 0x050812, 0.6),        // a dark window after dark
    grown: scpMix(P.leaf, P.grime, 0.5),
    traffic: [P.accentA, white, scpMix(h1, 0xffffff, 0.3), P.accentB, scpMix(h2, 0xffffff, 0.2), P.metal],
    trousers: [P.hullDark, scpMix(P.hullDark, P.metal, 0.3), scpDark(h3, 0.55), scpDark(h2, 0.55)],
  };
}
if (!PO_PALETTES[PO_PALETTE]) throw new Error(`Overpost has no palette "${PO_PALETTE}"`);
export const PO_LOOK = scpLook(PO_PALETTES[PO_PALETTE]);
// A colour as a shader's constant, in linear light.
export const scpGlsl = (hex: number) => { const f = (q: number) => { const v = (hex >> q & 255) / 255; return (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(4); }; return `vec3(${f(16)}, ${f(8)}, ${f(0)})`; };
// A lot's paint: the number its row in the contents file has, looked up in the palette. A number that is no key is a colour, and stays as it is.
const SCP_KEYS = [0xe4572e, 0xf2b632, 0x27406b, 0x3f7f86, 0xc2483a, 0x7a3550, 0xe88a4a, 0xf0dfb8];
export function scifiPaint<B extends { wall: number; trim: number; accent: number; roof: number }>(b: B): B {
  const of = (list: readonly number[], v: number) => { const i = SCP_KEYS.indexOf(v); return i < 0 ? v : list[i]; };
  return { ...b, wall: of(PO_LOOK.walls, b.wall), accent: of(PO_LOOK.accents, b.accent), roof: of(PO_LOOK.roofs, b.roof), trim: b.trim === SCP_KEYS[7] ? PO_LOOK.pale : b.trim };
}

// What a wall of Overpost can wear: the numbers of its patterns and of the colours of their trim. A wall's
// tile is a pattern with a trim (poTile). scifi-walls.ts paints the patterns and draws them. A pattern's frames take the trim's colour half mixed
// into the wall's, and its neon takes the trim's own colour and shines in it after dark.
const PO_NOW = {
  // Plain surfaces. HULL is big plates with seams, the ordinary quiet wall. BLANK is flat colour, GRIME the old layers' stained plate, RIBS standing
  // ribs one to 0.7 m (roofs and domes), PAVE a walkway's deck plates, LEAF a hedge.
  HULL: 0, BLANK: 1, GRIME: 2, RIBS: 3, PAVE: 4, LEAF: 5,
  // Bands and machinery. HAZARD is slanting stripes of the wall's colour and black. CIRCUIT has traces and CONDUIT upright pipes, each with neon in
  // the trim's colour. SCREEN is lines of glyphs in the trim's colour on black, and VENT is slats.
  HAZARD: 6, CIRCUIT: 7, CONDUIT: 8, SCREEN: 30, VENT: 16,
  // Windows, one to a bay and floor. They light one by one after dark. HEX is a honeycomb, PORT a porthole, CAPSULE an upright pill, SLIT two tall slots of
  // light, RIBBON one long window, CURTAIN dark glass all over, HABITAT a flat's recess with its window, door and neon lamp, DASH a hull with a few small lights.
  HEX: 9, PORT: 10, CAPSULE: 11, SLIT: 12, RIBBON: 13, CURTAIN: 14, HABITAT: 15, DASH: 17,
  // A cargo hatch, one to a bay and floor.
  HATCH: 18,
  // Under the decks: a lit port in old plate, an airlock sealed long ago, an old bay with its shutter half down and its sign over it.
  OLD: 19, SEALED: 20, OLDBAY: 21,
  // Pictures, one to 2 bays by 2 floors: u and v run from 0 to 2 over each. DOOR is two sliding leaves, CRATE a container's side, DIAL a radar's rings, IRIS a
  // shutter of blades round a light.
  SHOP: 22, DOOR: 23, CRATE: 24, DIAL: 25, IRIS: 26, ICONS: 27,
} as const;
// The retired patterns' names, for the designs that are still to be redrawn. Each is the number of the pattern that has its place.
export const PO = { ...PO_NOW, GLAZE: PO_NOW.HULL, BRICK: PO_NOW.GRIME, SCALE: PO_NOW.RIBS, STRIPE: PO_NOW.HAZARD, ZIGZAG: PO_NOW.CIRCUIT, AIRMAIL: PO_NOW.CONDUIT, PIGEON: PO_NOW.HEX, SASH: PO_NOW.CAPSULE, ARCH: PO_NOW.SLIT,
  GRID: PO_NOW.CURTAIN, HOME: PO_NOW.HABITAT, LOUVRE: PO_NOW.VENT, SLOT: PO_NOW.DASH, DRAWER: PO_NOW.HATCH, WALLED: PO_NOW.SEALED, BOARDED: PO_NOW.OLDBAY, FLAP: PO_NOW.DOOR, PARCEL: PO_NOW.CRATE, POSTMARK: PO_NOW.DIAL, CLOCK: PO_NOW.IRIS, TEETH: PO_NOW.SCREEN } as const;
export const PO_LAYERS = 31;
// The signs' pictures (four to a layer from PO.ICONS): poIcon in the kit draws one.
const PO_ICON_NOW = { letter: 0, cup: 1, robot: 2, atom: 3, fish: 4, saucer: 5, rocket: 6, bowl: 7, planet: 8, bolt: 9, eye: 10, pod: 11 } as const;
export const PO_ICON = { ...PO_ICON_NOW, hat: 2, key: 3, umbrella: 5, ladder: 6, moon: 8, shears: 9, boot: 10, bed: 11 } as const;   // (the last eight are retired names)
// Sixteen is the most a tile's number has room for. The four neons stand where rose, mint, apricot and green were, and hull and hullDark where stone and tan were.
const PO_TRIM_NOW = { cream: 0, brass: 1, ink: 2, red: 3, saffron: 4, teal: 5, brick: 6, plum: 7, neonC: 8, white: 9, hull: 10, dark: 11, neonD: 12, neonB: 13, neonA: 14, hullDark: 15 } as const;
export const PO_TRIM = { ...PO_TRIM_NOW, apricot: 8, stone: 10, green: 12, mint: 13, rose: 14, tan: 15 } as const;   // (the last six are retired names)
export const PO_TRIM_COLOURS = [0xf0dfb8, 0xc99a3b, 0x27406b, 0xe4572e, 0xf2b632, 0x3f7f86, 0xc2483a, 0x7a3550, 0xffa01e, 0xfff6e0, 0x8f97a8, 0x2a2433, 0x9dff3c, 0x22e6ea, 0xff2f92, 0x3b4258];
// The old paint on the doors, shutters and shops' boards under the decks.
export const PO_PAINTS = [0x4f8a84, 0xb04a38, 0xcf9e42, 0x7e9458, 0xdcbf90, 0x54708f];
export const poTile = (pattern: number, trim: number = 0) => pattern + 64 * trim;

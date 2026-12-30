import { PO_LOOK } from "./scifi-palette.ts";
// What a wall of Overpost can wear: the numbers of its patterns and of the colours of their trim. A wall's
// tile is a pattern with a trim (poTile). scifi-walls.ts paints the patterns and draws them. A pattern's frames take the trim's colour half mixed
// into the wall's, and its neon takes the trim's own colour and shines in it after dark.
export const PO = {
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
export const PO_LAYERS = 31;
// The signs' pictures (four to a layer from PO.ICONS): poIcon in the kit draws one.
export const PO_ICON = { crate: 0, cup: 1, robot: 2, atom: 3, fish: 4, saucer: 5, rocket: 6, bowl: 7, planet: 8, bolt: 9, eye: 10, pod: 11 } as const;
// Sixteen is the most a tile's number has room for.
export const PO_TRIM = { cream: 0, brass: 1, ink: 2, red: 3, saffron: 4, teal: 5, brick: 6, plum: 7, neonC: 8, white: 9, hull: 10, dark: 11, neonD: 12, neonB: 13, neonA: 14, hullDark: 15 } as const;
export const PO_TRIM_COLOURS = PO_LOOK.trims;
// The old paint on the doors, shutters and shops' boards under the decks.
export const PO_PAINTS = PO_LOOK.paints;
export const poTile = (pattern: number, trim: number = 0) => pattern + 64 * trim;

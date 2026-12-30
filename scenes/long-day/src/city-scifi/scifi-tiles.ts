// What a wall of Overpost can wear: the numbers of its patterns and of the colours of their trim. A wall's
// tile is a pattern with a trim (poTile). scifi-walls.ts paints the patterns and draws them.
export const PO = {
  // Plain surfaces. GLAZE is big glazed tiles, BLANK is flat colour, BRICK the old layers' brick, SCALE a tiled roof,
  // PAVE a walkway, LEAF a hedge, STRIPE an awning (wall and trim), ZIGZAG and AIRMAIL bands (AIRMAIL wants a red wall and cream trim).
  GLAZE: 0, BLANK: 1, BRICK: 2, SCALE: 3, PAVE: 4, LEAF: 5, STRIPE: 6, ZIGZAG: 7, AIRMAIL: 8,
  // Windows, one to a bay and floor. They light one by one after dark.
  PIGEON: 9, PORT: 10, SASH: 11, ARCH: 12, RIBBON: 13, GRID: 14, HOME: 15, LOUVRE: 16, SLOT: 17, DRAWER: 18,
  // The old layers: a small old window, a front door bricked up, a shop boarded up.
  OLD: 19, WALLED: 20, BOARDED: 21,
  // Pictures, one to 2 bays by 2 floors: u and v run from 0 to 2 over each.
  SHOP: 22, FLAP: 23, PARCEL: 24, POSTMARK: 25, CLOCK: 26, ICONS: 27, TEETH: 30,
} as const;
export const PO_LAYERS = 31;
// Shop signs' pictures (four to a layer from PO.ICONS): poIcon in the kit draws one.
export const PO_ICON = { letter: 0, cup: 1, hat: 2, key: 3, fish: 4, umbrella: 5, ladder: 6, bowl: 7, moon: 8, shears: 9, boot: 10, bed: 11 } as const;
export const PO_TRIM = { cream: 0, brass: 1, ink: 2, red: 3, saffron: 4, teal: 5, brick: 6, plum: 7, apricot: 8, white: 9, stone: 10, dark: 11, green: 12, mint: 13, rose: 14, tan: 15 } as const;
export const PO_TRIM_COLOURS = [0xf0dfb8, 0xc99a3b, 0x27406b, 0xe4572e, 0xf2b632, 0x3f7f86, 0xc2483a, 0x7a3550, 0xe88a4a, 0xfff6e0, 0xb5a07c, 0x2a2433, 0x6f8f4a, 0xa8d8c0, 0xd98a86, 0xc89a6a];
// The old paint on the doors, shutters and shops' boards under the decks.
export const PO_PAINTS = [0x4f8a84, 0xb04a38, 0xcf9e42, 0x7e9458, 0xdcbf90, 0x54708f];
export const poTile = (pattern: number, trim: number = 0) => pattern + 64 * trim;

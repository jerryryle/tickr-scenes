// What the scene keeps as code of src_world/designs/themes/popup-buildings-town.ts, which says what it
// draws: what is drawn most often, what other modules use, and what the design tables have no form
// for.

// The table and what is printed on it, and the panel's layers: its back, then its card, then the
// lots printed on the card, whose top (`top`) is where everything stands and the fold's hinge is.
// The back is what a folded half shows face up: the back of the lot's green construction paper,
// which is the same dye a good deal paler, as the back of a sheet is.
export const PP_PAGE = { table: 0x3fb54a, road: 0x2b2830, dash: 0xffd02a, pavement: 0xf3e7cc, paper: 0xfdfbf4, lot: 0x59c24a, back: 0xb4e29c, under: 0.04, block: 0.22, top: 0.28, y: 0.03 };
// A door's look from what its maker gives after its place (popup-collage.ts kgDoorPt), if it gives one.
export const ppDoorLook = (d: number[]) => d.length >= 6 ? { half: d[2], h: d[3], panel: d[4], y: d[5] } : {};

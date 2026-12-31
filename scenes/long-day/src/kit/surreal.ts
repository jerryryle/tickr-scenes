// What the buildings of Otherwise are drawn with, that they call too often to be drawn from a table (docs/building-tables.md). Their designs are in
// src_world/designs/surreal/.

// ---- the colours ----------------------------------------------------------------------------------
// The town's sober paints. Sky blue (surreal-walls.ts SURREAL_SKY), cloud and apple belong only to what is impossible.
export const SURREAL_INK = {
  rose: 0x8d6a5e, grey: 0xb0a898, putty: 0xcfc4ac, blue: 0x7f8a94, ochre: 0xb59a68, umber: 0x63504a,       // walls of the Rows
  lime: 0xbdb49e, bronze: 0x4a4234, pane: 0x3b4043, gloom: 0x2e2b28,                                        // the Returns' stone, metal, glass and shade
  sand: 0xc9a873, clay: 0xb0824a, rust: 0x7a4632,                                                            // walls of the Slackworks
  chalk: 0xe0d9c8, lead: 0x5b6066, slate: 0x43484f, step: 0xb4ae9f, pot: 0x86695a, iron: 0x2b3034, brass: 0xb59a68,
  green: 0x26362f, oxblood: 0x5a2a28, navy: 0x2f333a, wood: 0x7c5f3e, woodPale: 0x9a7a52, woodDark: 0x5c452f,   // doors, blinds and furniture
  flag: 0x9d998b, kerb: 0xb5af9f, yard: 0x6f695c,
  cloud: 0xffffff, apple: 0x7fa83a,
};
export const SURREAL_DOORS = [SURREAL_INK.green, SURREAL_INK.oxblood, SURREAL_INK.navy], SURREAL_ROOFS = [0x43484f, 0x4b5057, 0x3e4147];

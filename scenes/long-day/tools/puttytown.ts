// Kneadham's plan (docs/histories/kneadham.md): which quarter a place is in, and what the streets are called there. The
// street plan is Foundry Falls', whose place Kneadham takes, and x and z are its city file's metres.

export type PuttyQuarter = "wheel" | "slabside" | "pinchbeck" | "coilham" | "canes" | "presses" | "brownend";
export const PUTTY_GREEN: [number, number] = [-231, 189];   // the middle of the ring, where the wheel stopped and the Kiln stands
// The river runs between Oak and Maple Avenues, the Upper Cut west of it between 42nd and 43rd Streets, and the Lower Cut
// east of it between 6th and 7th.
export function puttyQuarter(x: number, z: number): PuttyQuarter {
  if (Math.hypot(x - PUTTY_GREEN[0], z - PUTTY_GREEN[1]) < 150) return "wheel";
  if (x < 40) return z < -400 ? "slabside" : z > 325 ? "canes" : "presses";
  if (x > 505 && z > -100 && z < 310) return "brownend";
  return z > 310 ? "coilham" : "pinchbeck";
}

// The avenues' names, by Foundry Falls' name for each and the side of the river. The numbered streets keep their numbers.
export const PUTTY_AVENUES: Record<"west" | "east", Record<string, string>> = {
  west: {
    "Ash Ave": "Fold Ave", "Willow Ave": "Crease Ave", "Laurel Ave": "Sheet Ave", "Juniper Ave": "Lap Ave", "Market Ave": "Rolling Pin Ave", "Mission Ave": "Mould Ave",
    "Valencia Ave": "Seam Ave", "Folsom Ave": "Plaster Ave", "Harrison Ave": "Spatling Ave", "Bryant Ave": "Screw Ave", "Fillmore Ave": "Press Ave", "Octavia Ave": "Barge Ave", "Oak Ave": "West Quay",
    "Union Circle": "The Wheel", "Bay Ave": "Offcut Row",
  },
  east: {
    "Maple Ave": "East Quay", "Pine Ave": "Pinch Ave", "Cedar Ave": "Thumb Ave", "Birch Ave": "Knuckle Ave", "Walnut Ave": "Dimple Ave", "Elm Ave": "Palm Ave", "Spruce Ave": "Nudge Ave",
    "Ash Ave": "Dent Ave", "Willow Ave": "Squash Ave", "Laurel Ave": "Pat Ave", "Juniper Ave": "Crumb Ave", "Market Ave": "Heap Ave", "Park Ave": "The Wire",
  },
};
export const puttyStreet = (name: string, x: number) => PUTTY_AVENUES[x < 40 ? "west" : "east"][name] ?? name;

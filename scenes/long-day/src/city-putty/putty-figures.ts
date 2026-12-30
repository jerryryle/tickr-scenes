// Kneadham's people (FIG_STYLE.theme === "putty", figure.ts Figures.person): plump clay figures with big round heads and
// googly eyes. Every part is a soft-edged box there (Figures.soften). Their colours are picked from their own, so they stay
// theirs frame to frame and on a scrub.
import type { Figures } from "../figure.ts";
import type { Body } from "../bodies.ts";

const PTG_CLOTHES = [0xe23a26, 0xf47a1c, 0xf5b01a, 0x2b5fd0, 0x62bfe8, 0x12a08f, 0x85358f, 0xf4759b, 0xfff0d0];
const PTG_SKIN = [0xf2b083, 0x9a5a34, 0xf2b083, 0xc8762c, 0x9a5a34, 0xffd978, 0xcaa6ea, 0x8fd0ea];   // (some are the colour their clay came in)
const PTG_HAIR = [0x6a3520, 0x2c2440, 0xf5b01a, 0xe23a26, 0xfff0d0, 0x85358f];
export function ptgPerson(F: Figures, b: Body) {
  const k = ((b.shirt * 7 + b.pants * 13 + b.skin * 3 + b.hair) >>> 0) % 997, h = Math.imul(k + 1, 2654435761) >>> 0, pk = (a: number[], i: number) => a[(h >>> (i * 3)) % a.length];
  const s = b.s ?? 1, skin = pk(PTG_SKIN, 1), shirt = pk(PTG_CLOTHES, 2), hair = pk(PTG_HAIR, 4), pants = pk(PTG_CLOTHES, 3) === shirt ? 0x2c2440 : pk(PTG_CLOTHES, 3);
  F.personBody({ ...b, shirt, pants, skin, hair: skin, coat: undefined, hat: undefined, hatH: undefined, bulk: (b.bulk ?? 1) * (1.15 + 0.1 * ((h >>> 20) % 4)) });
  const lean = b.lean ?? 0, tilt = b.tilt ?? 0, yaw = b.yaw + (b.turn ?? 0), nod = b.nod ?? 0, fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), [x, y0, z] = F.head, y = y0 + 0.03 * s;
  // (f forward, u up and r to the right of the head's middle, in metres for an adult.)
  const H = (f: number, u: number, r: number, sx: number, sy: number, sz: number, c: number) => F.box(x + (fx * f + rx * r) * s, y + u * s, z + (fz * f + rz * r) * s, sx * s, sy * s, sz * s, yaw, -lean - nod, c, -tilt);
  H(0, 0, 0, 0.36, 0.36, 0.36, skin);
  for (const r of [-0.085, 0.085]) { H(0.17, 0.05, r, 0.08, 0.13, 0.13, 0xfffaf0); H(0.215, 0.05 + 0.015 * ((h >>> 9) % 3 - 1), r + 0.012 * ((h >>> 11) % 3 - 1), 0.03, 0.06, 0.06, 0x2c2440); }
  const top = b.hat !== undefined ? 1 : (h >>> 13) % 5;
  if (top === 0) { H(0, 0.17, 0, 0.44, 0.05, 0.44, hair); H(0, 0.27, 0, 0.27, 0.2, 0.27, hair); }        // a brimmed hat
  else if (top === 1) { H(-0.01, 0.17, 0, 0.36, 0.13, 0.37, b.hat ?? shirt); H(0.2, 0.13, 0, 0.16, 0.04, 0.27, b.hat ?? shirt); }   // a cap
  else if (top === 2) { H(-0.04, 0.17, 0, 0.36, 0.16, 0.39, hair); H(-0.12, 0.31, 0, 0.17, 0.17, 0.17, hair); }   // a bun
  else if (top === 3) for (const r of [-0.1, 0, 0.1]) H(-0.02, 0.2, r, 0.12, 0.18, 0.09, hair);           // three tufts
  else H(-0.05, 0.12, 0, 0.36, 0.22, 0.4, hair);
}

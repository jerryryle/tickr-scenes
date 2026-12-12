// The pop-up city's moving state (prototype): how far each block has opened, and each extra's tab.
// It is stepped with the clock from the truck's place and heading, so it can be saved and replayed
// as the journey's state is, and the card material reads it from a float texture each frame
// (popup-cards.ts).
//
// An **entry** is a block or an extra. A block opens when the truck comes within PB.open of its
// nearest edge and closes once the truck is more than PB.close from it. When a block starts to
// open from folded, it fixes its fold line and flipping half from the truck's heading: the fold
// line lies across the heading's larger component, and the half ahead flips. It keeps them until
// it next lies folded, so a turn of the truck never jumps it. A folded block takes the fold the
// truck's heading wants only while the truck is more than PB.repick from it, where a folded panel
// is a low slab whose change does not show. An extra stands on a tab, rising when
// the truck comes within PB.tabOpen and lying down beyond PB.tabClose: on the pavement round a
// block, a tab rises a little before the block opens and lies down a little before it closes. An
// extra's rise can be slowed (a street tree's, so its two cards are seen coming together).
//
// A block's pose is two angles: the flipping half's angle θ (0 open, PB.folded folded) and the
// pieces' angle b. While the half swings, b is θ / 2, since the pieces are linked to the two halves
// as in a real pop-up book. The half lifts slowly and falls open faster and faster (θ follows
// 1 - p^PB.fall over the swing), lands with a small bounce, and then the pieces overshoot upright
// and settle. Closing runs the same shapes the other way: the half peels up, falls shut and
// bounces. A block that turns round partway takes up the new motion from the pose it is in.
// `flex` is how fast b is changing, so tall cards can lag and bend as they swing.
import * as THREE from "three@0.187.0";

export const PB = {
  open: 20, close: 34, repick: 70, tabOpen: 25, tabClose: 30,
  swing: 1.5,             // seconds the half takes to swing over
  fall: 2.2,              // the swing's power: above 1 it lifts slowly and falls fast
  bounce: 0.035, bounceT: 0.32,     // the landing bounce's height (rad) and how long it lasts (s)
  over: 0.07, overT: 0.9, overHz: 2.3,   // the pieces' overshoot past upright (rad), how long it lasts (s) and how fast it swings (Hz)
  tab: 0.55, tabDown: 0.4,          // seconds an extra's tab takes to rise and to lie down
  folded: Math.PI - 0.018,          // the folded half's angle, a degree short of flat on the base half
};
const PB_W = 64;   // entries in a row of the state texture

type PbMode = 0 | 1 | 2 | 3;   // folded, opening, open, closing
interface PbEntry { tab: boolean; slow: number; x: number; z: number; hx: number; hz: number; mode: PbMode; t0: number; hd: number; bPrev: number; flex: number }
// (What of an entry moves: its motion, saved with the presentation's snapshots.)
export type PbMotion = Pick<PbEntry, "mode" | "t0" | "hd" | "bPrev" | "flex">;

const PB_ADDED: PbMotion = { mode: 0, t0: -1e9, hd: 0, bPrev: 0, flex: 0 };   // (an entry's motion when added: folded)

// The landing bounce, from its start (s): a few hops decaying to nothing.
const pbBounce = (s: number) => s < 0 || s > PB.bounceT ? 0 : PB.bounce * Math.abs(Math.sin(s / PB.bounceT * 2.5 * Math.PI)) * (1 - s / PB.bounceT) ** 2;
// The pieces' overshoot from the landing (s): past upright first (negative b), then settling.
const pbOver = (s: number) => s < 0 || s > PB.overT ? 0 : -PB.over * Math.sin(s * PB.overHz * 2 * Math.PI) * (1 - s / PB.overT) ** 2;
// An extra's tab: how far it lies folded (1 down, 0 up), rising with a spring, or lying down.
const pbTabUp = (s: number) => s <= 0 ? 1 : Math.exp(-5 * s / PB.tab) * Math.cos(9 * s / PB.tab);
const pbTabDown = (s: number) => s >= PB.tabDown ? 1 : (s / PB.tabDown) ** 2;

export class PpBlocks {
  private e: PbEntry[] = [];
  private data: Float32Array | null = null;
  // (`write` writes every entry when `all` is set, and otherwise the ones the last step left moving
  // or changed. A folded or open entry's pose stays as written until a step changes it.)
  private all = true;
  private live: number[] = [];
  readonly texture: { value: THREE.DataTexture | null } = { value: null };

  // Registers a block (its middle and half sizes) or an extra (its place; `slow` times its tab's
  // rise), and gives its slot.
  add(tab: boolean, x: number, z: number, hx = 0, hz = 0, slow = 1): number {
    this.e.push({ tab, slow, x, z, hx, hz, ...PB_ADDED });
    this.all = true;
    return this.e.length - 1;
  }
  // The entries' motion as plain data (longday.ts presSave, through the pop-up theme), and back.
  save(into: PbMotion[] = []): PbMotion[] {
    into.length = this.e.length;
    for (let i = 0; i < this.e.length; i++) { const E = this.e[i], s = into[i] ??= { mode: 0, t0: 0, hd: 0, bPrev: 0, flex: 0 }; s.mode = E.mode; s.t0 = E.t0; s.hd = E.hd; s.bPrev = E.bPrev; s.flex = E.flex; }
    return into;
  }
  // Entries added since the save (a chunk built later, which the chunk cache still holds) go back
  // to the state `add` gives them.
  // (Every entry is written again only when the load changed one: a seek. Undoing a frame's
  // part-tick, which steps nothing, leaves them as they were.)
  load(s: PbMotion[]) {
    for (let i = 0; i < this.e.length; i++) {
      const E = this.e[i], m = s[i] ?? PB_ADDED;
      if (E.mode === m.mode && E.t0 === m.t0 && E.hd === m.hd && E.bPrev === m.bPrev && E.flex === m.flex) continue;
      E.mode = m.mode; E.t0 = m.t0; E.hd = m.hd; E.bPrev = m.bPrev; E.flex = m.flex; this.all = true;
    }
  }
  // (Scrub tests: the motion of the entries not folded, in one figure, for longday.ts scrubTestLog. A
  // folded entry is left out: one the replay has from the chunk cache before playing forward added it.)
  digest() { let d = 0; for (let i = 0; i < this.e.length; i++) { const E = this.e[i]; if (E.mode) d += (i + 1) * (E.mode + E.t0 * 1e-3 + E.hd + E.bPrev + E.flex * 1e-3); } return d.toFixed(4); }
  // Whether the block in `slot` is opening or closing (an extra's tab is never: it turns as a flap).
  moving(slot: number) { const E = this.e[slot]; return !E.tab && (E.mode === 1 || E.mode === 3); }
  // Whether the block in `slot` lies folded at rest, its standing pieces sunk out of sight (an
  // extra's tab is never shut: it lies down as a flap).
  shut(slot: number) { const E = this.e[slot]; return !E.tab && E.mode === 0; }
  // Whether the extra's tab in `slot` lies down at rest.
  down(slot: number) { const E = this.e[slot]; return E.tab && E.mode === 0; }
  // Sets every entry folded, or open where the truck at (x, z) heading `h` already is near it.
  reset(x: number, z: number, h: [number, number]) {
    for (const E of this.e) { const near = this.dist(E, x, z) < (E.tab ? PB.tabOpen : PB.open); E.mode = near ? 2 : 0; E.t0 = -1e9; E.hd = pbHeading(h); E.bPrev = 0; E.flex = 0; }
    this.all = true;
  }
  // Steps every entry to time t with the truck at (x, z) heading h (a unit vector on the page), and
  // notes the ones moving or changed for `write`.
  step(t: number, dt: number, x: number, z: number, h: [number, number]) {
    this.live.length = 0;
    for (let i = 0; i < this.e.length; i++) {
      const E = this.e[i], mode0 = E.mode, hd0 = E.hd, flex0 = E.flex;
      const d = this.dist(E, x, z), near = d < (E.tab ? PB.tabOpen : PB.open), far = d > (E.tab ? PB.tabClose : PB.close);
      if (E.mode === 0 && d > PB.repick) E.hd = pbHeading(h);
      if (near && (E.mode === 0 || E.mode === 3)) this.turn(E, t, 1, h);
      else if (far && (E.mode === 2 || E.mode === 1)) this.turn(E, t, 3, h);
      if (E.mode === 1 && t - E.t0 > (E.tab ? PB.tab * 3 * E.slow : PB.swing + PB.overT)) E.mode = 2;
      if (E.mode === 3 && t - E.t0 > (E.tab ? PB.tabDown : PB.swing + PB.bounceT)) E.mode = 0;
      if (!E.tab) { const b = this.pose(E, t)[1]; E.flex = (b - E.bPrev) / dt; E.bPrev = b; }
      if (E.mode === 1 || E.mode === 3 || E.mode !== mode0 || E.hd !== hd0 || E.flex !== flex0) this.live.push(i);
    }
  }
  // Starts entry E moving the other way (1 opening, 3 closing) from the pose it is in at t.
  private turn(E: PbEntry, t: number, mode: 1 | 3, h: [number, number]) {
    if (E.tab) {
      const f = this.pose(E, t)[1], s = mode === 1 ? 0 : PB.tabDown * Math.sqrt(Math.max(0, Math.min(1, f)));
      E.mode = mode; E.t0 = t - s; return;
    }
    const th = this.pose(E, t)[0], q = Math.max(0, Math.min(1, th / PB.folded));
    // (The point of the new swing whose angle is the one it is at: opening goes 1 - p^fall, closing p^fall.)
    const p = mode === 1 ? (1 - q) ** (1 / PB.fall) : q ** (1 / PB.fall);
    E.mode = mode; E.t0 = t - p * PB.swing;
  }
  // PbEntry E's pose at t: [θ, b] for a block, [0, folded fraction] for an extra.
  private pose(E: PbEntry, t: number): [number, number] {
    const s = t - E.t0;
    if (E.tab) return [0, E.mode === 0 ? 1 : E.mode === 2 ? 0 : E.mode === 1 ? Math.max(pbTabUp(s / E.slow), -0.3) : pbTabDown(s)];
    if (E.mode === 0) return [PB.folded, PB.folded / 2];
    if (E.mode === 2) return [0, 0];
    // (A step can start the swing a hair after t, and a negative p to the power PB.fall is NaN.)
    const p = Math.max(0, Math.min(1, s / PB.swing)), land = s - PB.swing;
    if (E.mode === 1) { const th = PB.folded * (1 - p ** PB.fall) + pbBounce(land); return [th, p < 1 ? th / 2 : pbOver(land)]; }
    const th = PB.folded * p ** PB.fall - pbBounce(land); return [th, th / 2];
  }
  // How far (x, z) is from entry E's nearest edge.
  private dist(E: PbEntry, x: number, z: number) { return Math.hypot(Math.max(0, Math.abs(x - E.x) - E.hx), Math.max(0, Math.abs(z - E.z) - E.hz)); }

  // Writes the poses at t that may have changed (every entry's after a jump, a load or a new
  // chunk) into the state texture, and uploads it only when it wrote any: θ, b (an extra's folded fraction), the
  // way its half flips (0 +x, 1 -x, 2 +z, 3 -z) and its flex.
  write(t: number) {
    const n = this.e.length, rows = Math.max(1, Math.ceil(n / PB_W));
    if (!this.data || this.data.length !== PB_W * rows * 4) {
      this.data = new Float32Array(PB_W * rows * 4);
      this.texture.value?.dispose();
      const tx = new THREE.DataTexture(this.data, PB_W, rows, THREE.RGBAFormat, THREE.FloatType);
      tx.minFilter = tx.magFilter = THREE.NearestFilter; this.texture.value = tx;
      this.all = true;
    }
    const D = this.data, one = (i: number) => { const E = this.e[i], [th, b] = this.pose(E, t), o = i * 4; D[o] = th; D[o + 1] = b; D[o + 2] = E.hd; D[o + 3] = Math.max(-3, Math.min(3, E.flex)); };
    if (this.all) { for (let i = 0; i < n; i++) one(i); this.all = false; }
    else if (this.live.length) for (const i of this.live) one(i);
    else return;
    this.texture.value!.needsUpdate = true;
  }
}
// The way a block's half flips for a truck heading h: the heading's larger component's sign.
function pbHeading(h: [number, number]) { return Math.abs(h[0]) >= Math.abs(h[1]) ? (h[0] >= 0 ? 0 : 1) : (h[1] >= 0 ? 2 : 3); }

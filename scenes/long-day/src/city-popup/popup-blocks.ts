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
// The light of an extra on a tab, a street lamp's or a signal's, comes on PB.tabLit after its tab
// has settled upright and goes out when the truck leaves it (`lit`). A share PB.flicker of the
// lamps flicker as they light and as they go out, and such a lamp's tab stands PB_OFF_HOLD longer,
// so it goes out before it lies down.
//
// A block's pose is two angles: the flipping half's angle θ (0 open, PB.folded folded) and the
// pieces' angle b. While the half swings, b is θ / 2, since the pieces are linked to the two halves
// as in a real pop-up book. The half lifts slowly and falls open faster and faster (θ follows
// 1 - p^PB.fall over the swing), lands with a small bounce, and then the pieces overshoot upright
// and settle. Closing runs the same shapes the other way: the half peels up, falls shut and
// bounces. A block that turns round partway takes up the new motion from the pose it is in.
// `flex` is how fast b is changing, so tall cards can lag and bend as they swing.
import * as THREE from "three@0.187.0";
import { hash2 } from "../rng.ts";

export const PB = {
  open: 20, close: 34, repick: 70, tabOpen: 25, tabClose: 30,
  swing: 1.5,             // seconds the half takes to swing over
  fall: 2.2,              // the swing's power: above 1 it lifts slowly and falls fast
  bounce: 0.035, bounceT: 0.32,     // the landing bounce's height (rad) and how long it lasts (s)
  over: 0.07, overT: 0.9, overHz: 2.3,   // the pieces' overshoot past upright (rad), how long it lasts (s) and how fast it swings (Hz)
  tab: 0.55, tabDown: 0.4,          // seconds an extra's tab takes to rise and to lie down
  tabLit: 0.2,            // seconds a risen tab's lamp waits, standing, before it lights
  flicker: 0.25,          // the share of the street lamps that flicker (the header)
  folded: Math.PI - 0.018,          // the folded half's angle, a degree short of flat on the base half
};
const PB_W = 64;   // entries in a row of the state texture
// A flickering lamp's switch times are in seconds. As it lights, counted from PB.tabLit after its tab
// settles, it turns on at the first time and toggles at each after, so it ends on. As it goes out,
// counted from when the truck leaves it, it toggles at each time, so it ends off. Each lamp that
// flickers takes one of the lighting patterns.
const PB_FLICKER_ON = [[0, 0.06, 0.13, 0.19, 0.36], [0, 0.04, 0.22, 0.27, 0.31, 0.36, 0.5]];
const PB_FLICKER_OFF = [0.05, 0.12, 0.17, 0.3, 0.34];
// A flickering lamp's tab stands this long (s) after the truck leaves it (the header).
const PB_OFF_HOLD = 0.42;
// (pbPast counts how many of a pattern's times are past s.)
const pbPast = (ts: number[], s: number) => { let n = 0; while (n < ts.length && ts[n] <= s) n++; return n; };

type PbMode = 0 | 1 | 2 | 3;   // folded, opening, open, closing
interface PbEntry { tab: boolean; flick: number; slow: number; x: number; z: number; hx: number; hz: number; mode: PbMode; t0: number; hd: number; bPrev: number; flex: number }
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
  private t = 0;   // (`write` keeps the time it last wrote here.)
  readonly texture: { value: THREE.DataTexture | null } = { value: null };

  // Registers a block (its middle and half sizes) or an extra (its place; `slow` times its tab's
  // rise), and gives its slot.
  add(tab: boolean, x: number, z: number, hx = 0, hz = 0, slow = 1): number {
    this.e.push({ tab, flick: -1, slow, x, z, hx, hz, ...PB_ADDED });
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
  // Whether the lamp on the extra's tab in `slot` is lit at the time last written (the header says when).
  lit(slot: number) { return this.tabLit(this.e[slot], this.t); }
  private tabLit(E: PbEntry, t: number) {
    if (E.mode === 0) return false;
    if (E.mode === 2) return true;
    if (E.mode === 1) return pbPast(E.flick < 0 ? [0] : PB_FLICKER_ON[E.flick], t - E.t0 - (PB.tab + PB.tabLit) * E.slow) % 2 === 1;
    return E.flick >= 0 && pbPast(PB_FLICKER_OFF, t - E.t0) % 2 === 0;
  }
  // Marks the extra in `slot` as a street lamp (popup-build.ts popupLamp). Whether it flickers, and
  // which lighting pattern it takes, go by its place, so a scrubbed frame matches the played one.
  lamp(slot: number) {
    const E = this.e[slot], h = hash2(Math.round(E.x * 10), Math.round(E.z * 10), 0, 0x1a4);
    E.flick = h < PB.flicker ? (h < PB.flicker / 2 ? 0 : 1) : -1;
  }
  // (The tab of entry E stands this long after the truck leaves it before it starts to lie down.)
  private hold(E: PbEntry) { return E.flick >= 0 ? PB_OFF_HOLD : 0; }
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
      if (E.mode === 3 && t - E.t0 > (E.tab ? this.hold(E) + PB.tabDown : PB.swing + PB.bounceT)) E.mode = 0;
      if (!E.tab) { const b = this.pose(E, t)[1]; E.flex = (b - E.bPrev) / dt; E.bPrev = b; }
      if (E.mode === 1 || E.mode === 3 || E.mode !== mode0 || E.hd !== hd0 || E.flex !== flex0) this.live.push(i);
    }
  }
  // Starts entry E moving the other way (1 opening, 3 closing) from the pose it is in at t.
  private turn(E: PbEntry, t: number, mode: 1 | 3, h: [number, number]) {
    if (E.tab) {
      // A tab still standing in its hold stays up. A tab whose lamp is lit stands through the hold
      // while its lamp goes out. Any other tab lies down on from the pose it is in, past the hold, so
      // its lamp stays dark.
      if (mode === 1 && E.mode === 3 && t - E.t0 < this.hold(E)) { E.mode = 2; return; }
      const f = Math.max(0, Math.min(1, this.pose(E, t)[1])), s = mode === 1 || this.tabLit(E, t) ? 0 : this.hold(E) + PB.tabDown * Math.sqrt(f);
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
    if (E.tab) return [0, E.mode === 0 ? 1 : E.mode === 2 ? 0 : E.mode === 1 ? Math.max(pbTabUp(s / E.slow), -0.3) : pbTabDown(Math.max(0, s - this.hold(E)))];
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
  // way its half flips (0 +x, 1 -x, 2 +z, 3 -z) and its flex. An extra has no flex, and its fourth
  // value is 1 while its light is lit (`lit`).
  write(t: number) {
    const n = this.e.length, rows = Math.max(1, Math.ceil(n / PB_W));
    if (!this.data || this.data.length !== PB_W * rows * 4) {
      this.data = new Float32Array(PB_W * rows * 4);
      this.texture.value?.dispose();
      const tx = new THREE.DataTexture(this.data, PB_W, rows, THREE.RGBAFormat, THREE.FloatType);
      tx.minFilter = tx.magFilter = THREE.NearestFilter; this.texture.value = tx;
      this.all = true;
    }
    const D = this.data, one = (i: number) => { const E = this.e[i], [th, b] = this.pose(E, t), o = i * 4; D[o] = th; D[o + 1] = b; D[o + 2] = E.hd; D[o + 3] = E.tab ? +this.tabLit(E, t) : Math.max(-3, Math.min(3, E.flex)); };
    this.t = t;
    if (this.all) { for (let i = 0; i < n; i++) one(i); this.all = false; }
    else if (this.live.length) for (const i of this.live) one(i);
    else return;
    this.texture.value!.needsUpdate = true;
  }
}
// The way a block's half flips for a truck heading h: the heading's larger component's sign.
function pbHeading(h: [number, number]) { return Math.abs(h[0]) >= Math.abs(h[1]) ? (h[0] >= 0 ? 0 : 1) : (h[1] >= 0 ? 2 : 3); }

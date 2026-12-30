// Ambient motion overhead: the elevated train in a metro city, and a blimp drifting over every
// city with an ad on its side (it is always Frog Week next week). Over a whimsy city a patchwork
// hot-air balloon drifts in the blimp's place (whimsy-street.ts whimsyBalloon), and over a flown town a parcel
// balloon (city-scifi/scifi-balloon.ts). Street life steps
// the blimp's drift (blimp.ts); this draws it.
import * as THREE from "three@0.187.0";
import { Batch, quadGeometry } from "./geom.ts";
import type { Quad } from "./geom.ts";
import { ELEVATED_REACH } from "./decor.ts";
import { elevatedTrackY } from "./elevated.ts";
import { CityPlan } from "./cityplan.ts";
import { CITY_HI, CITY_LO } from "./citylimits.ts";
import { BLOCK } from "./grid.ts";
import { signAtlas } from "./signs.ts";
import type { Blimp } from "./blimp.ts";
import { GLASS } from "./cars.ts";
import { whimsyBalloon } from "./city-whimsy/whimsy-street.ts";
import { ParcelBalloon } from "./city-scifi/scifi-balloon.ts";

type LineWay = { pts: [number, number][]; cum: number[]; w: number; e: number; mid: number };
const TRAINS = 4, EL_CARS = 4, EL_CAR_PITCH = 14.4, EL_TURN = 7;   // EL_TURN: half the chord a car's heading follows through a bend
export class Ambient {
  private trains: THREE.Mesh[][] = [];
  readonly trainX: number[] = [];        // where each train's middle is (test renders follow one)   // each train's cars, placed one by one so they follow the ramps
  private blimp: THREE.Group;
  private balloon: THREE.Mesh;
  private parcel: ParcelBalloon | null = null;   // (made for the first flown town)

  constructor(private scene: THREE.Scene, private material: THREE.Material) {
    const b = new Batch();
    const cars = Array.from({ length: EL_CARS }, (_, i) => { elevatedCar(b, i); return b.build(material)!.geometry; });
    for (let k = 0; k < TRAINS; k++) {
      const train = cars.map((g) => { const m = new THREE.Mesh(g, material); m.visible = false; scene.add(m); return m; });
      this.trains.push(train);
    }
    // Blimp: a silver envelope, fins, a gondola, and the ad on both sides.
    const k = new Batch();
    k.ico(0, 0, 0, 1, 0xd8dadc); k.ico(0, -0.05, 0, 0.98, 0xc8ccd0);
    for (const [y, z] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) k.box(-0.85, y * 0.55, z * 0.55, 0.3, y ? 0.5 : 0.04, z ? 0.5 : 0.04, 0xce1126);
    k.box(0.1, -0.95, 0, 0.32, 0.12, 0.12, 0x2a2c30);
    const env = k.build(material)!; env.scale.set(15, 4.6, 4.6);
    this.blimp = new THREE.Group(); this.blimp.add(env);
    const uv = signAtlas.adUV(4);
    const quads: Quad[] = [{ x: 0, y: 0, z: 4.62, w: 14, h: 5.2, ...uv }, { x: 0, y: 0, z: -4.62, w: 14, h: 5.2, rotY: Math.PI, ...uv }];
    this.blimp.add(new THREE.Mesh(quadGeometry(quads), signAtlas.material));
    this.blimp.visible = false; scene.add(this.blimp);
    const kb = new Batch(); whimsyBalloon(kb);
    this.balloon = kb.build(material)!; this.balloon.scale.setScalar(9);
    this.balloon.visible = false; scene.add(this.balloon);
  }

  // Each elevated line's whole way, out along its west row from the far end of its reach, through
  // town, and on out along its east row: points, the distance along at each, and its rows.
  private lineWays: { plan: CityPlan; ways: LineWay[] } | null = null;
  private lineNear(plan: CityPlan, fx: number, fz: number) {
    if (this.lineWays?.plan !== plan) {
      const lo = CITY_LO * BLOCK - ELEVATED_REACH + 80, hi = (CITY_HI + 1) * BLOCK + ELEVATED_REACH - 80;
      this.lineWays = { plan, ways: plan.elevatedLines.map((l) => {
        const pts: [number, number][] = [[lo, l.pts[0][1]], ...l.pts, [hi, l.pts[l.pts.length - 1][1]]], cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        return { pts, cum, w: l.w, e: l.e, mid: (CITY_LO + CITY_HI + 1) * BLOCK / 2 };
      }) };
    }
    let best: (LineWay & { dist: number }) | null = null;
    for (const w of this.lineWays!.ways) {
      let d = Infinity;
      for (let i = 0; i + 1 < w.pts.length; i++) {
        const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((fx - ax) * dx + (fz - az) * dz) / (dx * dx + dz * dz || 1)));
        d = Math.min(d, Math.hypot(fx - ax - dx * t, fz - az - dz * t));
      }
      if (!best || d < best.dist) best = { ...w, dist: d };
    }
    return best;
  }
  // The point s along a line's way (on its polyline), and at `chord` either side for the heading
  // and a smooth place through its bends (the middle of the chord); `side` metres to its right
  // (facing on along it, east: the eastbound track is on the south side).
  private lineAt(L: LineWay, s: number, chord: number, side: number) {
    const pt = (sv: number): [number, number] => {
      sv = Math.max(0, Math.min(L.cum[L.cum.length - 1], sv));
      let i = 0; while (i < L.pts.length - 2 && L.cum[i + 1] < sv) i++;
      const f = (sv - L.cum[i]) / (L.cum[i + 1] - L.cum[i] || 1);
      return [L.pts[i][0] + (L.pts[i + 1][0] - L.pts[i][0]) * f, L.pts[i][1] + (L.pts[i + 1][1] - L.pts[i][1]) * f];
    };
    const [ax, az] = pt(s - chord), [bx, bz] = pt(s + chord), [px, pz] = chord > 0 ? [(ax + bx) / 2, (az + bz) / 2] : pt(s);
    const h = Math.atan2(-(bz - az), bx - ax), rx = Math.sin(h), rz = Math.cos(h);
    const x = px + rx * side, z = pz + rz * side, row = x < L.mid ? L.w : L.e;
    const y = elevatedTrackY(row, x), slope = (elevatedTrackY(row, x + 3 * Math.cos(h)) - elevatedTrackY(row, x - 3 * Math.cos(h))) / 6;
    return { x, z, y, h, slope };
  }

  // `time` is journey time, so the trains are where they would be after a scrub too. The blimp is
  // drawn `alpha` of the way from its last step to this one.
  update(time: number, alpha: number, plan: CityPlan, focus: THREE.Vector3, active: boolean, blimp: Blimp, over: { clearOver(x: number, z: number): number }) {
    const flies = active && !Number.isNaN(blimp.x), whimsy = plan.style.theme?.id === "whimsy";
    this.blimp.visible = flies && !whimsy && !plan.flown; this.balloon.visible = flies && whimsy;
    if (flies && plan.flown && !this.parcel) { this.parcel = new ParcelBalloon(); this.scene.add(this.parcel.root); }
    if (this.parcel) this.parcel.root.visible = flies && !!plan.flown;
    // Elevated trains on the line nearest the focus: TRAINS of them, evenly spaced round a loop
    // out along one track to the far end of the line (ElevatedReach, well out of sight) and back
    // along the other, so one comes through every few minutes each way.
    // The line: the one whose way (out of town along its rows, through town along its streets:
    // plan.elevatedLines) passes nearest the focus.
    const L = this.lineNear(plan, focus.x, focus.z), shown = !!L && L.dist < 220;
    const len = L ? L.cum[L.cum.length - 1] : 0, half = len / 14, lap = 2 * half;
    for (let k = 0; k < this.trains.length; k++) {
      const t = L ? (((time + (k * lap) / this.trains.length) % lap) + lap) % lap : 0, east = t < half, u = (east ? t : t - half) / half;
      const dir = east ? 1 : -1, sMid = east ? len * u : len * (1 - u);
      this.trainX[k] = L ? this.lineAt(L, sMid, 0, 0).x : 0;
      this.trains[k].forEach((car, i) => {
        car.visible = shown;
        if (!shown || !L) return;
        // Each car on the track where it is (out of town the line ramps down to the ground and
        // back up over roads), pitched to its slope, facing the way the train runs; through a bend
        // its heading turns over a car's length (the track's chord either side), not at the kink.
        const sc = sMid + dir * (i - (EL_CARS - 1) / 2) * EL_CAR_PITCH, P = this.lineAt(L, sc, EL_TURN, dir * 2.0);
        car.position.set(P.x, P.y + 0.05, P.z);
        car.rotation.set(0, P.h + (east ? 0 : Math.PI), Math.atan(P.slope * dir));
      });
    }
    if (!active) return;
    // (Over a hill town both fly higher by its highest ground, a junction or the height field, so
    // they clear its crown's roofs: test/hilltowns.ts check 10.)
    const lift = plan.ground.peak;
    // (And over a city's own tall landmarks it climbs to pass above them: citymovers.ts.)
    const bx = blimp.px + (blimp.x - blimp.px) * alpha;
    if (flies && plan.flown) this.parcel!.place(bx, blimp.z, plan.flown.lanes, time, plan.seed);
    this.blimp.position.set(bx, Math.max(62 + lift, over.clearOver(bx, blimp.z)), blimp.z);
    this.blimp.rotation.set(0, 0, 0.04 * Math.sin(time * 0.4));
    // (The balloon rides a little lower, bobbing, its basket swaying and the whole turning slowly.)
    this.balloon.position.set(this.blimp.position.x, 52 + lift + 1.5 * Math.sin(time * 0.3), blimp.z);
    this.balloon.rotation.set(0.03 * Math.sin(time * 0.5), time * 0.05, 0.03 * Math.cos(time * 0.4));
  }
}

// Car i of a four-car metro train running along +x, 14 m long, its origin at the middle of its
// floor-level base: stainless bodies with a window band, three doors a side, a red stripe, bogies
// underneath, a gangway towards the next car and a cab on the first (-x) and last (+x).
function elevatedCar(b: Batch, i: number) {
  const L = 14, W = 2.8, STEEL = 0xc8ccd2, DARK = 0x2a2d33, DOOR = 0x9aa2aa;
  {
    const x = 0;
    b.box(x, 1.7, 0, L, 2.6, W, STEEL);                                   // body
    b.box(x, 3.08, 0, L - 0.3, 0.2, W - 0.4, STEEL); b.box(x, 3.22, 0, L - 0.8, 0.1, W - 1.0, 0xa8adb4);   // rounded roof
    b.box(x, 2.25, 0, L - 0.8, 0.85, W + 0.02, GLASS);                   // window band
    for (let k = -3; k <= 3; k++) b.box(x + k * 1.9, 2.25, 0, 0.16, 0.87, W + 0.04, STEEL);
    b.box(x, 1.15, 0, L + 0.01, 0.22, W + 0.03, 0xce1126);                // stripe
    for (let k = 0; k < 7; k++) b.box(x, 0.6 + k * 0.07, 0, L + 0.02, 0.02, W + 0.035, 0xb4b9c0);   // fluting (1 cm proud of the ends: near-shared planes flicker)
    for (const dx of [-4.6, 0, 4.6]) for (const z of [-1, 1]) {           // doors
      b.box(x + dx, 1.75, z * (W / 2 + 0.01), 1.5, 2.3, 0.03, DOOR);
      b.box(x + dx, 2.15, z * (W / 2 + 0.025), 1.2, 0.8, 0.02, GLASS);
      b.box(x + dx, 1.75, z * (W / 2 + 0.03), 0.04, 2.25, 0.02, DARK);
    }
    for (const dx of [-4.8, 4.8]) {                                       // bogies
      b.box(x + dx, 0.45, 0, 2.6, 0.5, W - 0.5, DARK);
      for (const ax of [-0.8, 0.8]) for (const z of [-1, 1]) b.cyl(x + dx + ax, 0.35, z * (W / 2 - 0.4), 0.35, 0.12, 0x161616, 10, Math.PI / 2);
    }
    if (i < 3) b.box(x + 7.1, 1.8, 0, 0.3, 2.3, 1.6, DARK);              // gangway to the next car
    if (i === 0 || i === 3) {                                             // cab end
      const e = i === 0 ? -1 : 1, ex = x + e * (L / 2 + 0.05);
      b.box(ex, 1.7, 0, 0.12, 2.56, W - 0.1, 0xb4b9c0);   // (inside the body's top and bottom)
      b.box(ex + e * 0.02, 2.3, 0, 0.1, 0.8, W - 0.5, GLASS);
      b.box(ex + e * 0.03, 3.0, 0, 0.06, 0.2, 1.2, 0x101010); b.box(ex + e * 0.055, 3.0, 0, 0.02, 0.12, 0.9, 0xffb000);   // route sign (its face proud of the board's)
      for (const z of [-0.95, 0.95]) b.box(ex + e * 0.045, 1.0, z, 0.04, 0.16, 0.3, e > 0 ? 0xfff4d0 : 0xc01818);   // lamps, proud of the cab end
    }
  }
}

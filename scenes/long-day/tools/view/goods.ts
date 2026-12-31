// The viewer's goods (tools/view.ts): a themed town's cargo models (cargo.ts, cargomodels.ts) in rows of two on that
// town's ground, each beside a second variant of itself. `held` is one good in the crew's hands.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Crew } from "../../src/crew.ts";
import { makeStage } from "../../src/stage.ts";
import { DWELL } from "../../src/sim.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import type { TruckModel } from "../../src/truckspec.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { CARGO_BY_ID, FAIR_CARGO, POP_CARGO, PUTTY_CARGO, SCIFI_CARGO, SURREAL_CARGO, VIC_CARGO, WHIMSY_CARGO } from "../../src/cargo.ts";
import { PP_PAGE } from "../../src/city-popup/popup-buildings-town.ts";
import { applyCraftPaper, PCF } from "../../src/city-popup/popup-craft.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

const VG_TOWNS: Record<string, { goods: Set<string>; ground: number }> = {
  fair: { goods: FAIR_CARGO, ground: 0xeae6dc }, popup: { goods: POP_CARGO, ground: PP_PAGE.table }, whimsy: { goods: WHIMSY_CARGO, ground: 0xe8dcc8 }, victorian: { goods: VIC_CARGO, ground: 0x8a8478 }, scifi: { goods: SCIFI_CARGO, ground: 0xcfc8a8 }, surreal: { goods: SURREAL_CARGO, ground: 0xe6d6b0 }, putty: { goods: PUTTY_CARGO, ground: 0x574a63 },
};
const VG_COLS = 2, VG_STEP = 2.8, VG_ROW = 6, VG_VAR = 1.3;
export const SUBJECTS_GOODS: Record<string, Subject> = {
  held: {
    about: "a good in the crew's hands on their way from the truck to a door: cargo=, model= (else the truck it needs), kind=drop|pickup, back=1 from behind them, dist= how far off (8.5 m)",
    make(_ctx, p) {
      const c = CARGO_BY_ID.get(p.cargo); if (!c) throw new Error(`held: no cargo "${p.cargo}"`);
      const model = (p.model ?? (c.truck === "tractor" || c.truck === "flatbed" ? "box26" : c.truck)) as TruckModel;
      const S = makeStage({ model, cargo: c.id, kind: (p.kind ?? "drop") as "drop" | "pickup", units: Math.min(c.units[1], 2), wider: 8 });
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), root = new THREE.Group(), scene = new THREE.Scene(), truck = new Truck(new TruckKit(), model, null), crew = new Crew(scene, mat), eye = new THREE.PerspectiveCamera();
      truck.root.updateMatrixWorld(true); root.add(scene);
      const b = new Batch(); b.box(0, -0.05, 0, 200, 0.1, 200, 0xcfc8a8); root.add(b.build(mat)!);
      // (The longest walk with the good over the pavement.)
      let t0 = 0, len = 0, start = DWELL.park;
      S.chores.forEach((q) => { if (q.kind === "walk" && q.item && (q.b?.[2] ?? 0) > S.kerbZ + 0.3 && q.len > len) { t0 = start; len = q.len; } start += q.len; });
      if (!len) throw new Error(`held: ${c.id} is not carried over the pavement`);
      const at = new THREE.Vector3(), way = new THREE.Vector3(), up = 0.95, driver = crew.driver.root;
      return {
        root, focus: at, size: 1.5, ground: false, sky: 0xe4e6c4,
        frame(t) {
          const T = len * 0.45 + t % (len * 0.5);
          for (let k = 8; k >= 0; k--) { S.setTime(t0 + T - k * 0.03); crew.update(0.03, S.journey, truck, null, eye); }
          way.set(Math.cos(driver.rotation.y), 0, -Math.sin(driver.rotation.y)); at.copy(driver.position).addScaledVector(way, 0.6); at.y = up;
        },
        camera(cam) {
          const d = num(p, "dist", 8.5), a = p.back ? 2.3 : 0.95, c1 = Math.cos(a), s1 = Math.sin(a);
          cam.fov = 26; cam.up.set(0, 1, 0);
          cam.position.set(at.x + (way.x * c1 - way.z * s1) * d, 2.2, at.z + (way.z * c1 + way.x * s1) * d); cam.lookAt(at);
          return true;
        },
      };
    },
  },
  goods: {
    about: `a themed town's goods in rows of two: town=${Object.keys(VG_TOWNS).join("|")}; row=1, 2, ... one row close (dist= how far off, 4.2 m), else the first rows from about where the game's camera stands`,
    make(_ctx, p) {
      const T = VG_TOWNS[p.town ?? "fair"]; if (!T) throw new Error(`goods: no town "${p.town}"; they are ${Object.keys(VG_TOWNS).join(", ")}`);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), b = new Batch(), root = new THREE.Group(), row = num(p, "row", 0), mid = ((VG_COLS - 1) * VG_STEP + VG_VAR) / 2, z = (1 - Math.max(1, row)) * VG_ROW;
      if (row > Math.ceil(T.goods.size / VG_COLS)) throw new Error(`goods: the ${p.town ?? "fair"} town has ${Math.ceil(T.goods.size / VG_COLS)} rows`);
      if (p.town === "popup") applyCraftPaper(mat);
      b.box(0, -0.05, 0, 200, 0.1, 200, T.ground);
      // (The rows go away from the camera; a good's second variant stands VG_VAR to its right.)
      [...T.goods].forEach((id, k) => { for (const n of [0, 1]) CARGO_MODELS[id].build(b, (k % VG_COLS) * VG_STEP + n * VG_VAR, 0, -Math.floor(k / VG_COLS) * VG_ROW, n); });
      root.add(b.build(mat)!);
      return {
        root, focus: new THREE.Vector3(mid, 0.5, z), size: 2, ground: false, sky: 0xcfe6ff,
        frame() { if (p.town === "popup") PCF.on.value = 1; },
        camera(cam, shot) {
          if ("az" in shot.params || "top" in shot.params) return false;
          if (!shot.params.fov) cam.fov = 30;
          cam.up.set(0, 1, 0);
          if (row) { cam.position.set(mid, 1.4, z + num(p, "dist", 4.2)); cam.lookAt(mid, 0.5, z); } else { cam.position.set(mid, 5, 12); cam.lookAt(mid, 0.3, -3); }
          return true;
        },
      };
    },
  },
};

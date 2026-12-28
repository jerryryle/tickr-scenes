// The viewer's goods (tools/view.ts): a themed town's cargo models (cargo.ts, cargomodels.ts) in rows of two on that
// town's ground, each beside a second variant of itself.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { FAIR_CARGO, POP_CARGO, VIC_CARGO, WHIMSY_CARGO } from "../../src/cargo.ts";
import { PP_PAGE } from "../../src/city-popup/popup-buildings-town.ts";
import { applyCraftPaper, PCF } from "../../src/city-popup/popup-craft.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

const VG_TOWNS: Record<string, { goods: Set<string>; ground: number }> = {
  fair: { goods: FAIR_CARGO, ground: 0xeae6dc }, popup: { goods: POP_CARGO, ground: PP_PAGE.table }, whimsy: { goods: WHIMSY_CARGO, ground: 0xe8dcc8 }, victorian: { goods: VIC_CARGO, ground: 0x8a8478 },
};
const VG_COLS = 2, VG_STEP = 2.8, VG_ROW = 6, VG_VAR = 1.3;
export const SUBJECTS_GOODS: Record<string, Subject> = {
  goods: {
    about: `a themed town's goods in rows of two: town=${Object.keys(VG_TOWNS).join("|")}; row=1, 2, ... one row close, else the first rows from about where the game's camera stands`,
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
          if (row) { cam.position.set(mid, 1.4, z + 4.2); cam.lookAt(mid, 0.5, z); } else { cam.position.set(mid, 5, 12); cam.lookAt(mid, 0.3, -3); }
          return true;
        },
      };
    },
  },
};

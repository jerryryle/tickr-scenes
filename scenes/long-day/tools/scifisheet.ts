// The designers' sheet for Overpost: one building type a second, on a lot of its own, in the city's own material. Each still
// holds it by day from its front left, by day from behind and above, and at night from its front right. Render it with
//   make scifisheet TYPES=poHeroGreat,poHeroSlab [EACH=2] [LOOK=std|close|high|far] [OUT=build/<yours>]   -> build/scifisheet/sheet00.png, ...
// TYPES are types that designs/all.ts lists, `deck` for a block's deck and the layers under it, or `patterns` for
// a board with every wall pattern on it, two bays by two floors of each, from the left in rows of eight, the lowest number at the bottom. EACH is how many models of each are shown, from the lowest to the tallest. `close`
// fills the frame with the lower floors, `high` looks down on the roofs, and `far` leaves out what is fine (geom.ts fineFrom).
import * as THREE from "three@0.187.0";
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import { SCIFI_DRAWS } from "../src_world/designs/scifi/deck.ts";
import { drawBuilding } from "../src/streetbuild.ts";
import type { Building } from "../src/streetbuild.ts";
import { Batch } from "../src/geom.ts";
import { mulberry32 } from "../src/rng.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { scifiSignTexture } from "../src/city-scifi/scifi-signs.ts";
import { PO_GLINT, PO_SIGNS, scifiMaterials } from "../src/city-scifi/scifi-walls.ts";
import { PO_SHADE, PO_SHADE_K, scifiAirAt } from "../src/city-scifi/scifi-air.ts";
import { PO_LOOK } from "../src/city-scifi/scifi-palette.ts";
import { STYLE_SCIFI } from "../src/city-scifi/scifi-style.ts";
import { setCityStyle } from "../src/palette.ts";
import { PO_LAYERS, poTile } from "../src/city-scifi/scifi-tiles.ts";
import { poAt, poPanel } from "../src/kit/scifi.ts";
import { NIGHT_GLOW } from "../src/nightlight.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { useClay } from "../src/clay.ts";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const PS_TYPES: string = "*";
const PS_EACH: number = 2;
const PS_LOOK: string = "std";
// (SHEET_UP: m, a deck's height over the old streets, whose light the walls take after dark.)
const PS_TILES = [0xe4572e, 0xf2b632, 0x3f7f86, 0xe88a4a, 0x27406b, 0xc2483a, 0x7a3550], PS_ROOFS = [0x3f7f86, 0x7a3550, 0xc2483a, 0x27406b], SHEET_UP = 56, PS_FOV = PS_LOOK === "far" ? 3 : 24;
const psPatterns = (s: Batch, c: number) => { for (let i = 0; i < PO_LAYERS; i++) poAt(s, 30, 0, 0, Math.PI, () => { const x = (i % 8 - 3.5) * 6.2, y = Math.floor(i / 8) * 7.8 + 0.5; poPanel(s, x, y, 5.6, 7.2, c, poTile(i, [14, 13, 8, 12][i % 4]), 0.1); }); };

export default function createScene({ sys, assets }: SceneInputs): Scene {
  useClay(assets[PACKED_CLAY.asset].bytes);
  setWorldBytes(assets[WORLD_ASSET].bytes);
  setCityStyle(STYLE_SCIFI, null);
  const want = PS_TYPES === "*" ? Object.keys(BUILDING_TYPES).filter((t) => /^po[A-Z]/.test(t)) : PS_TYPES.split(",");
  const list = want.flatMap((type, n) => Array.from({ length: PS_EACH }, (_, i): Building => {
    const T = BUILDING_TYPES[type === "deck" || type === "patterns" ? "poHeroGreat" : type]; if (!T) throw new Error(`scifisheet: no type "${type}"`);
    const k = n + i * 3, w = T.width[1], q = PS_EACH > 1 ? i / (PS_EACH - 1) : 0.5;
    return { side: 0, a0: 30 - w / 2, a1: 30 + w / 2, n0: 0, d: T.depth[1], type, year: 50, floors: Math.round(T.floors[0] + (T.floors[1] - T.floors[0]) * q), model: 11 + i * 17 + n, mat: "tile", wall: PS_TILES[k % PS_TILES.length], trim: 0xf0dfb8, accent: PS_TILES[(k + 2) % PS_TILES.length], roof: PS_ROOFS[k % PS_ROOFS.length], door: 30 + (i % 2 ? w * 0.12 : 0), flank: ["gap", "gap"], shop: 1, done: [] };
  }));
  const drawOne = (b: Building) => { const s = new Batch(); if (b.type === "patterns") { psPatterns(s, b.wall); return s; } if (b.type === "deck") { SCIFI_DRAWS.scifiDeck!({ d: "scifiDeck", level: 14, down: 42, look: b.model, gaps: [], doors: [] } as never, new Batch(), s, mulberry32(b.model)); return s; } drawBuilding(b, new Batch(), s, mulberry32(b.model)); return s; };
  let r: THREE.WebGLRenderer, now = -1, box = new THREE.Box3();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(PS_FOV, 1, PS_LOOK === "far" ? 20 : 1, 3000), sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2), root = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: PO_LOOK.pave }));
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false); r.setScissorTest(true);
      ground.rotation.x = -Math.PI / 2; ground.position.y = 0.13 + SHEET_UP; scene.add(sun, hemi, root, ground);
    },
    render(c2d, f) {
      captureCanvasClass(c2d); PO_SIGNS.value = scifiSignTexture();
      const i = Math.min(list.length - 1, Math.floor(f.t + 1e-6)), b = list[i];
      if (i !== now) {
        now = i; root.clear(); ground.position.y = b.type === "deck" ? SHEET_UP - 41.9 : SHEET_UP + 0.13;   // (a deck has its older layers under it)
        const s = drawOne(b), n = s.mark() / 3, far = n - ((s as any).fine as number[]).reduce((t, v, i) => t + (i % 2 ? v : -v), 0) / 3, m = s.build(scifiMaterials().ground)!; m.geometry.translate(0, SHEET_UP, 0); root.add(m); m.geometry.computeBoundingBox(); box = m.geometry.boundingBox!;
        sys.log(`building: ${String(i).padStart(3, "0")} ${b.type} 0/${b.model} m${b.model} f${b.floors} ${(b.a1 - b.a0).toFixed(1)}x${b.d.toFixed(1)} ${n} triangles, ${far} from afar`);
      }
      const mid = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2, back = R / Math.tan(PS_FOV / 2 * Math.PI / 180) * (PS_LOOK === "close" ? 0.42 : 0.94), w = sys.width / 3;
      if (PS_LOOK === "close") mid.y = Math.min(mid.y, 9 + SHEET_UP);
      const high = PS_LOOK === "high" ? 1.4 : 0, F = -1;   // (side 0 has its street at its low z)
      ([[-0.75, high || 0.12, 1, 0.62], [0.7, high || 0.75, -1, 0.62], [0.6, high || 0.3, 1, -0.4]] as const).forEach(([u, up, v, e], k) => {
        const dir = new THREE.Vector3(u, up, v * F).normalize();
        cam.position.copy(mid).addScaledVector(dir, back); cam.position.y = Math.max(cam.position.y, 3 + SHEET_UP); cam.lookAt(mid); cam.updateProjectionMatrix();
        const L = scifiAirAt(e, 0), dark = e < 0 ? 1 : 0;
        sun.position.set(u * 1.6, 0.9, v * F * 0.5); sun.color.copy(L.sun); sun.intensity = L.sunK; hemi.color.copy(L.up); hemi.groundColor.copy(L.down); hemi.intensity = L.hemiK;
        NIGHT_GLOW.value = dark; PO_SHADE.value.copy(L.shade); PO_SHADE_K.value = 0.2 - 0.14 * dark; PO_GLINT.value.copy(L.low);
        r.setViewport(w * k, 0, w, sys.height); r.setScissor(w * k, 0, w, sys.height); r.setClearColor(dark ? L.top : L.low); r.clear(); r.render(scene, cam);
      });
      c2d.drawImage(r.domElement as any, 0, 0);
    },
  };
}

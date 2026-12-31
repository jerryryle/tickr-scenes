// The viewer: one test scene that builds any of Long Day's things by name and films it, in place of
// a test scene for each. Its shot list (VIEW) and its presets are tools/view/spec.ts's; its
// subjects are each area's module's (tools/view/drive.ts, models.ts, victorian.ts and the rest of tools/view/).
// Render it with
//   make view VIEW='pylon; drive piece=bridge az=-128 d=14 | the abutment' [SEASON=winter/snow] [VIDEO=1]
//     -> build/view/view.png (each shot a still, labelled) or build/view/view.mp4
//
// A model subject stands on the stage: a field under a sky, lit by a sun and a sky light. The
// camera is one of the subject's own named views when the shot names one (cam=), else the
// subject's own camera if it sets one (a place on a country drive, a clip that follows what it
// films), else round its focus from the shot's parameters (spec.ts VS_CAMERA). A subject with a
// backdrop has it drawn behind it by day. With night=1 the sun is down, the lamps are lit and the
// sky dark. The scene logs each shot as it starts ("view: shot <i> <label>").
import * as THREE from "three@0.187.0";
import { LAMPS_ON, NIGHT_GLOW } from "../src/nightlight.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { plateAtlas, signAtlas } from "../src/signs.ts";
import { makeFacadeMaterial, setFacadeAtlas } from "../src/facade.ts";
import { surrealFacades } from "../src/city-surreal/surreal-walls.ts";
import { paintFacadeAtlas } from "../src/facadeart.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { useClay } from "../src/clay.ts";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";
import { viewShots } from "./view/spec.ts";
import type { ShotSpec } from "./view/spec.ts";
import { num } from "./view/subject.ts";
import type { Built, Subject, ViewCtx } from "./view/subject.ts";
import { SUBJECTS_DRIVE } from "./view/drive.ts";
import { SUBJECTS_MODELS } from "./view/models.ts";
import { SUBJECTS_VICTORIAN } from "./view/victorian.ts";
import { SUBJECTS_WHIMSY } from "./view/whimsy.ts";
import { SUBJECTS_POPUP } from "./view/popup.ts";
import { SUBJECTS_POPUPWORKS } from "./view/popupworks.ts";
import { SUBJECTS_FALLS } from "./view/falls.ts";
import { SUBJECTS_STREET } from "./view/street.ts";
import { SUBJECTS_FIZZ } from "./view/fizz.ts";
import { SUBJECTS_SCIFI } from "./view/scifi.ts";
import { SUBJECTS_FLUMMOX } from "./view/flummox.ts";
import { SUBJECTS_CREST } from "./view/crest.ts";
import { SUBJECTS_GOODS } from "./view/goods.ts";
import { SUBJECTS_MARVEL } from "./view/marvel.ts";
import { SUBJECTS_POPUPCAST } from "./view/popupcast.ts";
import { SUBJECTS_SKETCH } from "./view/sketch.ts";
import { SUBJECTS_SVBLOCK } from "./view/svblock.ts";
import { SUBJECTS_SVDOWN } from "./view/svdown.ts";
import { SUBJECTS_SVDRIVE } from "./view/svdrive.ts";
import { SUBJECTS_SVPARA } from "./view/svpara.ts";
import { SUBJECTS_SVWORK } from "./view/svwork.ts";
import { SK, Sketch, sketchDrawing } from "../src/sketch.ts";
import { SK_PAPER } from "../src/city-sketch/sketch-style.ts";

const VIEW_SPEC: string = "pylon";
const VIEW_VIDEO: number = 0;   // 1: each shot runs `secs` seconds (make view VIDEO=1 renders it at 10 frames a second)
const VIEW_SEASON: string = "";   // "season/weather", such as "winter/snow" (make view SEASON=): the drives' cities in it
const VW_SKY = 0x9cc4e8, VW_NIGHT_SKY = 0x0a1020, VW_GRASS = 0x6a9a50;
const VW_SUBJECTS: Record<string, Subject> = { ...SUBJECTS_DRIVE, ...SUBJECTS_MODELS, ...SUBJECTS_VICTORIAN, ...SUBJECTS_WHIMSY, ...SUBJECTS_POPUP, ...SUBJECTS_POPUPWORKS, ...SUBJECTS_FALLS, ...SUBJECTS_STREET, ...SUBJECTS_FIZZ, ...SUBJECTS_SCIFI, ...SUBJECTS_FLUMMOX, ...SUBJECTS_CREST, ...SUBJECTS_GOODS, ...SUBJECTS_POPUPCAST, ...SUBJECTS_SKETCH, ...SUBJECTS_SVBLOCK, ...SUBJECTS_SVDOWN, ...SUBJECTS_SVWORK, ...SUBJECTS_SVPARA, ...SUBJECTS_SVDRIVE, ...SUBJECTS_MARVEL };
const VW_KEYS = new Set(["az", "d", "h", "lx", "ly", "lz", "fov", "top", "cam", "up", "night", "secs", "t"]);

export default function createScene({ sys, assets }: SceneInputs): Scene {
  useClay(assets[PACKED_CLAY.asset].bytes);
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  const shots = viewShots(VIEW_SPEC), built = new Map<string, Built>(), starts: number[] = [];
  { let t = 0; for (const s of shots) { starts.push(t); t += VIEW_VIDEO ? s.secs : 1; } }
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight;
  let ctx: ViewCtx, ground: THREE.Mesh, shown: Built | null = null, logged = -1, sketch: Sketch | null = null;
  // The cities' facade material and its atlas, made when a subject asks: the atlas is painted on
  // the first frame, when the board's canvas class is known (canvas.ts).
  let facade: THREE.MeshLambertMaterial | null = null, atlas: { colour: CanvasImageSource; mask: CanvasImageSource } | null = null, wantAtlas = false;
  const night = { value: 0 };
  // A shot's subject, built once for each set of its own parameters.
  const subjectOf = (s: ShotSpec): Built => {
    const own = Object.entries(s.params).filter(([k]) => !VW_KEYS.has(k)).sort().map(([k, v]) => `${k}=${v}`).join(" "), key = `${s.subject} ${own}`;
    let b = built.get(key);
    if (!b) {
      const sub = VW_SUBJECTS[s.subject];
      if (!sub) throw new Error(`view: no subject "${s.subject}"; the subjects are: ${Object.keys(VW_SUBJECTS).sort().join(", ")}`);
      b = sub.make(ctx, s.params); b.root.visible = false; ctx.stage.add(b.root); built.set(key, b);
    }
    return b;
  };
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, sys.width / sys.height, 0.3, 2000);
      sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(40, 60, 50);
      hemi = new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 2.0);
      scene.add(sun, hemi);
      const solid = new THREE.MeshLambertMaterial({ vertexColors: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
      // (After dark the streetlight-tagged faces glow, as the facade material lights them: facade.ts.)
      solid.onBeforeCompile = (sh) => {
        sh.uniforms.uNight = night;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aAux;\nvarying float vTag;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTag = aAux.z;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vTag;\nuniform float uNight;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (vTag < -1.5 && vTag > -2.5) totalEmissiveRadiance += uNight * vec3(1.0, 0.86, 0.55) * 1.3;");
      };
      solid.customProgramCacheKey = () => "view-solid";
      ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: VW_GRASS }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01;
      const stage = new THREE.Group(); scene.add(stage, ground);
      ctx = {
        sys, renderer: r, scene, stage, night, assets, season: VIEW_SEASON || null,
        mats: { solid, glow, facade: () => { wantAtlas = true; return facade ??= makeFacadeMaterial(); } },
        atlas: () => { wantAtlas = true; return atlas; },
      };
      for (const s of shots) subjectOf(s);   // (all built before the first frame: none mid-run)
    },
    render(c2d, f) {
      captureCanvasClass(c2d); signAtlas.bake(Infinity); plateAtlas.bake(Infinity);
      if (wantAtlas && !atlas) { atlas = paintFacadeAtlas(); setFacadeAtlas([...(facade ? [facade] : []), ...surrealFacades()], atlas); }
      let i = 0; while (i + 1 < shots.length && starts[i + 1] <= f.t) i++;
      const s = shots[i], b = subjectOf(s), p = s.params, t = VIEW_VIDEO ? f.t - starts[i] : num(p, "t", 0);
      if (i !== logged) { console.log(`view: shot ${i} ${s.label}`); logged = i; }
      if (shown !== b) { if (shown) shown.root.visible = false; b.root.visible = true; shown = b; }
      const dark = num(p, "night", 0) > 0;
      night.value = LAMPS_ON.value = NIGHT_GLOW.value = dark ? 1 : 0;
      // (A subject with a light of its own changes these in its frame.)
      sun.intensity = dark ? 0.05 : 2.4; hemi.intensity = dark ? 0.25 : 2.0;
      sun.position.set(40, 60, 50); sun.color.setHex(0xffffff); hemi.color.setHex(0xcfe6ff);
      ground.visible = b.ground !== false;
      scene.fog = b.fog && !dark ? new THREE.Fog(b.sky ?? VW_SKY, b.fog[0], b.fog[1]) : null;
      SK.tone.value = b.ink ? 1 : 0;
      b.frame?.(t, s);
      signAtlas.bake(Infinity); plateAtlas.bake(Infinity);   // (again: a sign the frame just built shows once its lettering is drawn)
      if (b.draw?.(c2d, s, t)) return;
      cam.fov = num(p, "fov", 40); cam.far = 2000;
      if (p.cam !== undefined && b.views) {
        // One of its named views, in its root's frame.
        const w = b.views[p.cam];
        if (!w) throw new Error(`view: ${s.subject} has no view "${p.cam}"; its views are: ${Object.keys(b.views).join(", ")}`);
        const v = typeof w === "function" ? w(p) : w;
        b.root.updateMatrixWorld(true);
        cam.position.copy(b.root.localToWorld(new THREE.Vector3(...v.eye))); cam.up.set(0, 1, 0); cam.lookAt(b.root.localToWorld(new THREE.Vector3(...v.at)));
        if (v.fov !== undefined && p.fov === undefined) cam.fov = v.fov;
      } else if (!b.camera?.(cam, s, t)) {
        if (p.cam !== undefined) throw new Error(`view: ${s.subject} has no views; drop cam=${p.cam}`);
        // Round its focus: az degrees from its front (+x) toward its left (-z), d away, h up,
        // looking at the point lx, ly, lz from it.
        const F = b.focus, a = num(p, "az", 35) * Math.PI / 180, d = num(p, "d", b.size * 2.6 + 2);
        const L = new THREE.Vector3(F.x + num(p, "lx", 0), F.y + num(p, "ly", 0), F.z + num(p, "lz", 0));
        if ("top" in p) { cam.position.set(L.x, F.y + num(p, "h", b.size * 3), L.z); cam.up.set(-1, 0, 0); cam.lookAt(L.x, F.y, L.z); }
        else {
          cam.position.set(F.x + Math.cos(a) * d, F.y + num(p, "h", b.size * num(p, "up", 0.45)), F.z - Math.sin(a) * d);
          cam.up.set(0, 1, 0); cam.lookAt(L);
        }
      }
      cam.updateProjectionMatrix();
      if (b.ink) {
        cam.far = 400; cam.updateProjectionMatrix();   // (the pass draws the horizon from the depth's range)
        sketch ??= new Sketch(sys.width, sys.height); sketch.weight = 1; sketch.night = SK.glow.value = num(p, "night", 0); sketchDrawing(t);
        r.setRenderTarget(sketch.target); r.setClearColor(SK_PAPER, 1); r.clear(); r.render(scene, cam); sketch.finish(r, cam);
        c2d.drawImage(r.domElement as any, 0, 0);
        return;
      }
      r.setClearColor(dark ? VW_NIGHT_SKY : b.sky ?? VW_SKY);
      if (b.backdrop && !dark) {
        // (The backdrop first, then the stage over it, the depth cleared between.)
        r.clear(); b.backdrop(r, cam); r.autoClear = false; r.clearDepth(); r.render(scene, cam); r.autoClear = true;
      } else r.render(scene, cam);
      c2d.drawImage(r.domElement as any, 0, 0);
    },
  };
}

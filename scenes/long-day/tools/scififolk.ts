// Test scene for Overpost's people and its buildings' moving parts (src/city-scifi/folk.ts, moving.ts), on a strip of deck before a
// wall. FOLK_MODE is "line" (all of them in a row at the size they have on the board, then a few at a time close up, a page a
// second), "walk" (they walk past), one of their names (four of that one walk on the spot, close up, each turned another way), "parts" (one of each moving part), "knots" (the knots of people), or the name of a scene beside the route (life.ts). FOLK_NIGHT is 1 for after dark.
//   make -f build/life/folk.mk folk MODE=line OUT=<name> SECS=<pages> STEP=1
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { Figures } from "../src/figure.ts";
import { FIG_STYLE, standIdle, swingBody, walkSwing } from "../src/bodies.ts";
import type { Body } from "../src/bodies.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { PL_DRESSES, PL_ROBOTS, plfDraw } from "../src/city-scifi/folk.ts";
import { plSetClock } from "../src/city-scifi/clock.ts";
import { plBreathe, plHammer, plMovingMesh, plPuff, plSlide, plSwing, plTurn, plWave } from "../src/city-scifi/moving.ts";
import { PLS_KNOTS, PLS_SCENES, PlsStage } from "../src/city-scifi/life.ts";
import type { PlsKind } from "../src/city-scifi/life.ts";
import { PO_LOOK } from "../src/city-scifi/scifi-palette.ts";
import { NIGHT_GLOW } from "../src/nightlight.ts";

const FOLK_MODE: string = "line";
const FOLK_NIGHT: number = 0;
const FK_ALL = [...PL_DRESSES, ...PL_ROBOTS];
export default function createScene({ sys }: SceneInputs): Scene {
  let r: THREE.WebGLRenderer, F: Figures;
  const N = FOLK_NIGHT > 0, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, sys.width / sys.height, 1, 400);
  const body = (i: number, x: number, z: number, yaw: number): Body => ({ x, z, yaw, s: FK_ALL[i % FK_ALL.length] === "child" ? 0.62 : 1, shirt: 0x101010 * (i + 3) + i * 97 + (i === 5 ? 3 : 0), pants: 0x303030 + i * 13, skin: [0xf1c27d, 0x8d5524, 0xe0ac69, 0xffdbac][i % 4], hair: [0x2a1a10, 0xc8a050, 0x8a3a1a][i % 3] });
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      const [, low, , sunC, sunK, up, down, hemiK] = N ? PO_LOOK.night : PO_LOOK.day, sun = new THREE.DirectionalLight(sunC, sunK); sun.position.set(-20, 30, 26);
      scene.add(sun, new THREE.HemisphereLight(up, down, hemiK)); scene.background = new THREE.Color(low); NIGHT_GLOW.value = FOLK_NIGHT;
      const b = new Batch(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      b.box(0, 0.05, 0, 120, 0.12, 12, PO_LOOK.pave); b.box(0, 6, -4.5, 120, 12, 1, PO_LOOK.pale); for (let i = -9; i < 10; i++) b.box(i * 6, 1.8, -3.98, 2.4, 2.2, 0.1, PO_LOOK.hulls[(i + 9) % 3]);
      scene.add(b.build(mat)!); F = new Figures(scene, new THREE.MeshLambertMaterial({ vertexColors: true }), 2400); FIG_STYLE.theme = "scifi"; F.lift = FOLK_NIGHT;
      if (FOLK_MODE === "parts") {
        const s = new Batch(), P = 0xe4572e, B = 0xc99a3b, C = 0xf6e8c8, K = 0x27406b;
        s.box(-13, 3, 0, 2.4, 2.4, 0.3, C); plTurn(s, [-13, 3, 0.2], "z", -6, () => s.box(-13, 3.4, 0.2, 0.2, 1, 0.1, K), 0, 12);
        plSwing(s, [-9.5, 4, 0], "z", 0.4, 3, () => { s.box(-9.5, 3, 0, 0.12, 2, 0.1, B); s.box(-9.5, 2, 0, 0.8, 0.8, 0.2, P); });
        plSlide(s, [2, 0, 0], 4, () => s.box(-7, 1, 0, 1, 1, 1, 0x3f7f86));
        plHammer(s, [0, -1.8, 0], 3, () => { s.box(-2, 3, 0, 1.2, 0.5, 1.2, K); s.box(-2, 4, 0, 0.2, 1.6, 0.2, B); });
        for (const k of [0, 0.33, 0.67]) plPuff(s, [0.6, 3, 0], 4, () => s.box(1.5, 1, 0, 0.6, 0.6, 0.6, 0xffffff), k);
        plBreathe(s, [5, 0.2, 0], "y", 0.5, 3, () => s.box(5, 1.2, 0, 1.2, 2, 1.2, 0x7a3550)); plSlide(s, [0, 1, 0], 3, () => s.box(5, 2.35, 0, 1.5, 0.3, 1.5, B));
        s.box(9, 2.5, 0, 0.12, 5, 0.12, B); plWave(s, [9, 4.3, 0], [3, 0, 0], 0.35, 2, () => { for (let i = 0; i < 6; i++) s.box(9.25 + i * 0.5, 4.3, 0, 0.5, 1.2, 0.05, i % 2 ? P : C); });
        const m = plMovingMesh(s)!; const rest = s.build(mat); if (rest) scene.add(rest); m.frustumCulled = false; scene.add(m);
      }
    },
    render(ctx, f) {
      captureCanvasClass(ctx); plSetClock(f.t + 100); F.begin();
      const page = Math.floor(f.t + 1e-6);
      let cx = 0, cy = 1.6, tall = 11;
      if (FOLK_MODE === "line") {
        const near = page > 0, per = near ? 5 : FK_ALL.length, first = near ? (page - 1) * 5 : 0, gap = near ? 2 : 2.25;
        for (let i = 0; i < per && first + i < FK_ALL.length; i++) { const b = body(first + i, (i - (per - 1) / 2) * gap, 0, -Math.PI / 2 + 0.55); standIdle(b, f.t, i); plfDraw(F, b, FK_ALL[first + i]); }
        if (near) { tall = 3.3; cy = 1.45; }
      } else if (FOLK_MODE === "walk") {
        for (let i = 0; i < FK_ALL.length; i++) {
          const back = i % 2 === 1, d = f.t * 1.25, x = (back ? -1 : 1) * (d - 15) + (i - 6.5) * 2.4 + (back ? -15 : 15) * 0, w = walkSwing(d + i), b = body(i, x, back ? -1.2 : 0.6, back ? Math.PI : 0);
          b.y = 0.13 + w.bob; Object.assign(b, swingBody(w, b.s)); plfDraw(F, b, FK_ALL[i]);
        }
        tall = 7;
      } else if ((FK_ALL as string[]).includes(FOLK_MODE)) {
        for (let i = 0; i < 4; i++) { const w = walkSwing(f.t * 1.25 + i * 0.3), b = body(FK_ALL.indexOf(FOLK_MODE as (typeof FK_ALL)[number]), (i - 1.5) * 1.9, 0, [0, -0.8, -Math.PI / 2, 2.2][i]); b.shirt += i * 41; b.y = 0.13 + w.bob; Object.assign(b, swingBody(w, b.s)); plfDraw(F, b, FK_ALL[FK_ALL.indexOf(FOLK_MODE as (typeof FK_ALL)[number])]); }
        tall = 2.7; cy = 1.15;
      } else if (FOLK_MODE in PLS_SCENES) {
        PLS_SCENES[FOLK_MODE as PlsKind].play(new PlsStage(F).set({ kind: FOLK_MODE as PlsKind, x: 0, y: 0.13, z: 0, h: 0, k: 1, s: 0, seed: 7 }), f.t - 0.5, f.t + 100); cy = 2.6; tall = 8.4;
      } else if (FOLK_MODE === "knots") {
        Object.values(PLS_KNOTS).filter((_, i) => (i > 3) === (page % 2 === 1)).forEach((draw, i) => draw(new PlsStage(F).set({ kind: "queue", x: (i % 4 - 1.5) * 7.5, y: 0.13, z: 0, h: 0, k: 1, s: 0, seed: 7 + i }), f.t + 100)); cy = 2.2; tall = 10;
      } else { cy = 3; tall = 9.5; }
      F.end_();
      cam.fov = 20; const d = tall / 2 / Math.tan(10 * Math.PI / 180); cam.position.set(cx, cy + d * 0.12, d); cam.lookAt(cx, cy, 0); cam.updateProjectionMatrix();
      r.render(scene, cam); ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}

// The arch that is big enough from here (svyfeet.ts), as the beginning of the surreal town's continuous drive (svdrive.ts). The little arch at the end of its busy street opens into the houses' street.
//
// The arch's town keeps its own coordinates and its own clock, `a`, which svyfeet.ts explains. Here all of it is made 1 / SVYF_S times as large and turned a quarter, so that the street behind the little arch
// is the houses' street at its own size and place, with the arch's inner end at x = SVDA_X. The camera is moved with it, so the picture is the same as svyfeet.ts's own.
// The sun is the other matter: the two towns have it on different sides of the road, and their shadows are laid down for that. So the arch's materials turn their normals back before they are lit, and the
// truck goes over from the one light to the other in the shade of the passage.
import * as THREE from "three@0.187.0";
import { CURB_H } from "../../src/grid.ts";
import { svgrLight, svgrMaterials, svgrSkyDome, SVGR_OTHER } from "./svground.ts";
import type { ViewCtx } from "./subject.ts";
import { svykEase, svykMix, svykWay } from "./svykit.ts";
import { SVYF_AX, SVYF_BEND, SVYF_CORNERS, SVYF_D0, SVYF_DOOR, SVYF_EX, SVYF_FRONT, SVYF_LANE, SVYF_REAR, SVYF_S, SVYF_STREET, SVYF_TS, SVYF_V, SVYF_WAY, svyfAt, svyfFloor, svyfHouse, svyfLife, svyfLittle, svyfOn, svyfPlace, svyfRoad, svyfShadow, svyfShoot, svyfTown, svyfWhen } from "./svyfeet.ts";

export const SVDA_X = -60;                                    // m: the houses' x where the passage ends
const SVDA_FROM = -7, SVDA_LAST = SVYF_WAY.near(SVYF_AX, SVYF_STREET), SVDA_OVER = svyfWhen(SVDA_LAST);   // the arch's clock when the drive begins; how far along its way the truck is when its rear axle leaves the passage, and when that is
export const SVDA_SECS = SVDA_OVER - SVDA_FROM;               // s: how long the drive is the arch's
export const SVDA_ENTER = (svyfAt(SVDA_OVER + 0.05) - svyfAt(SVDA_OVER - 0.05)) / 0.1 / SVYF_S;   // m/s: the truck's speed as it leaves it
const SVDA_TURN = { value: 0 }, SVDA_HERE = { value: -Math.PI / 2 };   // (how far each one's normals are turned back)

// From the arch's coordinates to the houses'.
const svdaTo = (x: number, y: number, z: number, out: THREE.Vector3) => out.set(SVDA_X + (SVYF_STREET - z) / SVYF_S, (y - CURB_H) / SVYF_S, (x - SVYF_AX) / SVYF_S);
const svdaDone = new WeakSet<THREE.Material>();
function svdaLit(m: THREE.Material, turn: { value: number }) {
  if (!(m instanceof THREE.MeshLambertMaterial) || svdaDone.has(m)) return; svdaDone.add(m);
  const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => {
    prev(s, r); s.uniforms.uSvda = turn; if (s.vertexShader.includes("uSvda")) return;
    s.vertexShader = "uniform float uSvda;\n" + s.vertexShader.replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>
{ vec3 n = transformedNormal * mat3(viewMatrix); float c = cos(uSvda), q = sin(uSvda); transformedNormal = mat3(viewMatrix) * vec3(n.x * c + n.z * q, n.y, n.z * c - n.x * q); }`);
  };
  m.customProgramCacheKey = () => key() + "|svda"; m.needsUpdate = true;
}

export function svdaArch(ctx: ViewCtx, truckPaints: THREE.Material[]) {
  svgrMaterials(ctx);
  const root = new THREE.Group(), big = new THREE.Group(), town = svyfTown(ctx), life = svyfLife(ctx), house = svyfHouse(ctx, town.setts); big.add(town.root, svyfLittle(ctx), life.root); const sky = svgrSkyDome(); root.add(big, house, sky);
  const at = svdaTo(0, 0, 0, new THREE.Vector3()); root.position.copy(at); root.rotation.y = -Math.PI / 2; root.scale.setScalar(1 / SVYF_S);
  root.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) svdaLit(m, SVDA_HERE); }); for (const m of truckPaints) svdaLit(m, SVDA_TURN);
  const way = svykWay(Array.from({ length: 290 }, (_, i): [number, number] => svyfRoad(i * 1.5, SVYF_LANE))), at0 = svyfOn(way, (SVYF_REAR - SVYF_EX) / SVYF_S + SVYF_EX, -SVYF_LANE), dark = svyfShadow(SVYF_CORNERS), eye = new THREE.Vector3(), aim = new THREE.Vector3(), spot = new THREE.Vector3(), from = new THREE.Vector3(); let fov = 40, a = SVDA_FROM;
  const place = (t: number) => {
    if (t >= SVYF_TS - 1e-6) return { ...svyfPlace(svyfAt(t)), k: SVYF_S };
    const d = at0 + SVYF_V * (t - SVYF_TS), [x, z] = way.at(d), [bx, bz] = way.at(d - 0.6), [fx, fz] = way.at(d + 2.4), l = Math.hypot(fx - bx, fz - bz), hx = (fx - bx) / l, hz = (fz - bz) / l, y = svyfFloor(x); return { x, y, z, hx, hz, yaw: Math.atan2(-hz, hx), rise: svyfFloor(x + hx * 4) - y, k: 1 };
  };
  return {
    root, dark,
    // Whether the houses' street can be seen through the arch at time `t` of the drive, and whether anything of the arch can.
    open: (t: number) => svyfAt(t + SVDA_FROM) > SVYF_BEND - 8, on: (t: number) => t < SVDA_SECS + 6,
    // Poses the arch's town at time t of the drive. While the truck is in it (t < SVDA_SECS) the truck stands where the arch's clock has it: `body` holds the truck and its shadow, and `distance` is what its wheels have rolled, up to 0 at the join.
    frame(t: number, body: THREE.Object3D): { distance: number; speed: number } {
      a = t + SVDA_FROM; fov = svyfShoot(a, eye, aim); const P = place(a), here = t < SVDA_SECS;
      svdaTo(P.x, P.y, P.z, from); big.visible = eye.z > -SVYF_FRONT; root.visible = eye.z > SVYF_STREET - 0.05; if (big.visible) life.frame(a, eye); town.back.visible = a < 12;
      SVDA_TURN.value = -Math.PI / 2 * (1 - svykEase((svyfAt(a) - SVYF_DOOR) / (SVDA_LAST - SVYF_DOOR)));
      if (here) { body.position.copy(from); body.rotation.set(0, Math.atan2(-P.hx, -P.hz), Math.atan2(P.rise, 4 * P.k), "YXZ"); body.scale.setScalar(P.k / SVYF_S); dark.turn(P.yaw); }
      return { distance: a < SVYF_TS ? SVYF_V * (a - SVYF_TS) + (SVYF_D0 - SVDA_LAST) / SVYF_S : (svyfAt(a) - SVDA_LAST) / SVYF_S, speed: a < SVYF_TS ? SVYF_V : (svyfAt(a + 0.05) - svyfAt(a - 0.05)) / 0.1 / SVYF_S };
    },
    // The light, for as long as the houses' street is out of sight, and the fog, which is as far off as the town around the camera is large.
    light(alone: boolean) {
      sky.visible = alone;   // (the houses' street has one of its own)
      if (alone) { const O = SVGR_OTHER; O.uSvC.value.set(0, -1000, 0); O.uSvLamp.value.set(0, -1000, 0, 1); svgrLight(ctx, 0, ctx.scene); }
      const f = ctx.scene.fog as THREE.Fog, q = svykMix(1, SVYF_S, svykEase((-SVYF_FRONT + 1.6 - eye.z) / 3)) / SVYF_S; f.near *= q; f.far *= q;
    },
    // The camera. It starts and ends as the drive's own, which is in `cam` already and which follows a truck that stands at `tx`, `tz`.
    camera(cam: THREE.PerspectiveCamera, t: number, tx: number, tz: number) {
      const w = svykEase((a + 3.2) / 2.2) * (1 - svykEase((t - SVDA_SECS - 1.2) / 3.4)); cam.near = 0.3; if (w <= 0 && t > SVDA_SECS) return;
      const E = cam.position.clone(), D = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      // (The drive's follow camera behind the full-size truck, in the road that leads to the bend.)
      if (t < SVDA_SECS) { const P = place(a); svdaTo(P.x - 12.8, 13, P.z, E); D.copy(svdaTo(P.x + 24, 0, P.z - 1.5, new THREE.Vector3())).sub(E).normalize(); cam.fov = 50; }
      svdaTo(eye.x, eye.y, eye.z, spot); const A = svdaTo(aim.x, aim.y, aim.z, new THREE.Vector3());
      if (t >= SVDA_SECS) for (const v of [spot, A]) { v.x += tx - from.x; v.z += tz - from.z; }   // (it stays as far from the truck as it was, though the truck slows down)
      const far = E.distanceTo(A), look = E.clone().addScaledVector(D, far); cam.position.lerpVectors(E, spot, w); cam.lookAt(look.lerp(A, w)); cam.fov = svykMix(cam.fov, fov, w); cam.near = svykMix(0.3, svykMix(0.3, 0.05, svykEase((a - 6) / 1.5)) / SVYF_S, w);
    },
  };
}

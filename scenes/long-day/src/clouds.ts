// Fair-weather clouds for the cities drawn in their true colours. One mesh of faceted puffs with
// flat bases stands round the horizon in the backdrop's pass (atmosphere.ts), behind the skyline
// and in front of the stars and the moon, and turns slowly with the wind. Each cloud has a rank,
// and a cloud shows while its rank is under the sky's cover, so a clouding sky fills a cloud at a
// time. A hidden cloud collapses to a point, and one part way in is mixed with the sky behind it.
import * as THREE from "three@0.187.0";
import { mulberry32 } from "./rng.ts";
import type { WeatherMix } from "./climate.ts";

const CLOUD_R = 1500;         // m from the camera, past the skyline (backdrop.ts) and nearer than the moon
const CLOUD_N = 26;           // clouds round the whole horizon
const CLOUD_TURN = 0.0035;    // rad/s: about a pixel a second on the board
const CLOUD_FADE = 0.12;      // the share of the cover over which a cloud comes in
const CLOUD_EYE = [-100, 400]; // m: the lowest and highest the camera goes in the ring's middle (backdrop.ts moves it up and down only)

function cloudsGeometry(): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(1, 1), P = ico.getAttribute("position"), r = mulberry32(0xc10d5);
  const pos: number[] = [], nrm: number[] = [], rank: number[] = [], ends: [number, number][] = [], made: { k: number; pos: number[]; nrm: number[] }[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < CLOUD_N; i++) {
    // (The ranks step round the horizon by the golden ratio, so any cover is spread all round it.)
    const az = ((i + r() * 0.7) / CLOUD_N) * Math.PI * 2, el = 0.09 + 0.27 * r(), k = (i * 0.618034) % 1, one = { k, pos: [] as number[], nrm: [] as number[] }; made.push(one);
    const half = 110 + r() * 130, puffs = 4 + Math.floor(r() * 3), base = Math.tan(el) * CLOUD_R;
    for (let j = 0; j < puffs; j++) {
      const u = puffs > 1 ? (j / (puffs - 1)) * 2 - 1 : 0, R = half * (0.26 + 0.2 * (1 - u * u)) * (0.8 + r() * 0.4);
      const x = u * half * 0.8, y = R * (0.15 + 0.3 * r() * (1 - u * u)), z = (r() - 0.5) * half * 0.4;
      const put = (o: THREE.Vector3, at: number) => { o.set(P.getX(at) * R * 1.25 + x, Math.max(0, P.getY(at) * R * 0.8 + y), P.getZ(at) * R + z); };
      for (let t = 0; t < P.count; t += 3) {
        put(a, t); put(b, t + 1); put(c, t + 2);
        n.copy(b).sub(a).cross(c.clone().sub(a));
        if (n.lengthSq() < 1e-6) continue;
        n.normalize().applyAxisAngle(up, -az + Math.PI / 2);
        for (const v of [a, b, c]) { v.applyAxisAngle(up, -az + Math.PI / 2); v.x += Math.cos(az) * CLOUD_R; v.y += base; v.z += Math.sin(az) * CLOUD_R; }
        if (n.dot(a) - n.y * CLOUD_EYE[0] >= 0 && n.dot(a) - n.y * CLOUD_EYE[1] >= 0) continue;   // (It faces away from the camera.)
        for (const v of [a, b, c]) { one.pos.push(v.x, v.y, v.z); one.nrm.push(n.x, n.y, n.z); }
      }
    }
  }
  ico.dispose();
  // (Lowest rank first, so that update draws only the clouds the cover has reached.)
  for (const m of made.sort((p, q) => p.k - q.k)) { for (const v of m.pos) pos.push(v); for (const v of m.nrm) nrm.push(v); for (let i = 0; i < m.pos.length; i += 3) rank.push(m.k); ends.push([m.k, rank.length]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("aRank", new THREE.Float32BufferAttribute(rank, 1));
  g.userData.ends = ends;
  return g;
}

export class Clouds {
  readonly mesh: THREE.Mesh;
  private u = { uCover: { value: 0 }, uShow: { value: 1 }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) } };
  private tmp = new THREE.Color();

  // `zenith` and `horizon`: the sky dome's own colours (atmosphere.ts), which the clouds fade into.
  constructor(parent: THREE.Object3D, zenith: { value: THREE.Color }, horizon: { value: THREE.Color }) {
    this.mesh = new THREE.Mesh(cloudsGeometry(), new THREE.ShaderMaterial({
      uniforms: { ...this.u, uZenith: zenith, uHorizon: horizon },
      vertexShader: `attribute float aRank; uniform float uCover; uniform vec3 uSun;
varying float vIn; varying float vSun; varying float vUp;
void main() {
  vIn = clamp((uCover - aRank) / ${CLOUD_FADE.toFixed(3)}, 0.0, 1.0);
  vec3 n = mat3(modelMatrix) * normal;
  vSun = clamp(0.45 + 0.4 * dot(n, uSun) + 0.3 * n.y, 0.0, 1.0);
  vUp = normalize(position).y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vIn > 0.0 ? position : vec3(0.0), 1.0);
}`,
      fragmentShader: `uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uLit; uniform vec3 uShade; uniform float uShow;
varying float vIn; varying float vSun; varying float vUp;
void main() {
  vec3 sky = mix(uHorizon, uZenith, smoothstep(0.0, 0.32, max(vUp, 0.0)));
  vec3 c = mix(mix(uShade, uLit, vSun), uHorizon, 0.45 * (1.0 - smoothstep(0.03, 0.22, vUp)));
  gl_FragColor = vec4(mix(sky, c, vIn * uShow), 1.0);
#include <colorspace_fragment>
}`,
    }));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  // At scene time `t`: how much sky they cover by the weather, and their colours by the sun: white
  // over a blue-grey base by day, peach over mauve while the sun is low (`glow`, 0 to 1), slate by night.
  // `show` is how far they show at all (0 where a theme has a sky of its own).
  update(t: number, weather: WeatherMix, sunDir: THREE.Vector3, night: number, glow: number, show: number) {
    this.mesh.rotation.y = t * CLOUD_TURN;
    const cover = this.u.uCover.value = 0.45 + 1.6 * weather.cloud, g = this.mesh.geometry;
    let n = 0; for (const [k, end] of g.userData.ends as [number, number][]) if (k < cover) n = end;
    g.setDrawRange(0, n);
    this.u.uSun.value.copy(sunDir).normalize();
    this.u.uLit.value.setHex(0xffffff).lerp(this.tmp.setHex(0xffb98a), glow).lerp(this.tmp.setHex(0x3a4878), night);
    this.u.uShade.value.setHex(0x8fa9d6).lerp(this.tmp.setHex(0xa8668c), glow).lerp(this.tmp.setHex(0x1c2450), night);
    // (Under an overcast the sheet of cloud is the sky's own grey, and fog hides them.)
    this.u.uLit.value.lerp(this.tmp.setHex(0x7f8ba0), 0.8 * THREE.MathUtils.smoothstep(weather.cloud, 0.35, 0.8) * (1 - night));
    this.show(show * (1 - 0.6 * THREE.MathUtils.smoothstep(weather.cloud, 0.35, 0.9)) * (1 - THREE.MathUtils.smoothstep(weather.fog, 0.2, 0.7)));
  }
  private show(k: number) { this.u.uShow.value = k; this.mesh.visible = k > 0.01; }
  // Fade them by a further share, as a theme's own sky comes in (Atmosphere.paper and collage).
  fade(k: number) { if (k < 1) this.show(this.u.uShow.value * k); }
}

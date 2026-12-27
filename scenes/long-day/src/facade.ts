// Building facades from one texture atlas. Walls are Batch.wall quads whose aAux holds (u, v,
// tile): u counts bays across the wall, v counts floors up it, and the shader repeats the tile
// with fract(). A colour atlas, and a mask in the same layout saying what the building's vertex
// colour tints (wall) and what keeps its own colour (glass, frames, doors), so one tile serves
// every wall colour.
// The atlas is the one facadeart.ts paints once canvases exist (the first frame, before anything is
// drawn: setFacadeAtlas): 8x16 tiles of 128 px, each kind in FACADE_VARIANTS variants (tile = kind
// + FACADE_KINDS * variant), its mask also saying which pixels are glass lit from inside after dark, and how
// brightly. Primitives in the same batch keep aux.z = -1 and render as plain vertex colour, so a
// chunk's buildings, roofs and trim are a single draw call.
import { WALLS } from "./contents.ts";
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { PLACED, solidMass, toTile } from "./placed.ts";
import { NIGHT_GLOW, SIGNAL_TIME } from "./nightlight.ts";
import { hash2 } from "./rng.ts";
import { FACADE, FACADE_GRID, FACADE_KINDS, FACADE_PALE_GLASS, FACADE_PANES, FACADE_ROWS, FACADE_TILE, FACADE_TILE_ROWS, FACADE_VARIANTS, MURAL_BASE, MURAL_COLS, MURAL_H, MURAL_LAMPS, MURAL_W, PANEL_BASE, PANEL_COLS, PANEL_H, PANEL_SECS, PANEL_TOP, PANEL_W } from "./facadetiles.ts";

// The whimsy city's facade kinds, whose windows glow after dark in candle, rose and butter, a
// little dimmer than other cities' so the hue survives the board; more of them lit, and the shops'
// always (WHIMSY_SHOP_KINDS). A new whimsy kind belongs in the first list, and a shop's in both
// (test/whimsy.ts checks every FACADE kind named WHIMSY*).
export const WHIMSY_WINDOW_KINDS: readonly number[] = [FACADE.WHIMSY, FACADE.WHIMSY_SHOP, FACADE.WHIMSY_DOOR, FACADE.WHIMSY_WORKS, FACADE.WHIMSY_SHOPWIN, FACADE.WHIMSY_ALT, FACADE.WHIMSY_PICKET];
export const WHIMSY_SHOP_KINDS: readonly number[] = [FACADE.WHIMSY_SHOP, FACADE.WHIMSY_SHOPWIN];
// GLSL: 1.0 when the float `kind` is one of ks, else 0.0.
const kindIn = (ks: readonly number[]) => ks.length ? "(" + ks.map((k) => `step(abs(kind - ${glslFloat(k)}), 0.5)`).join(" + ") + ")" : "0.0";

function atlasTexture(image: CanvasImageSource): THREE.Texture {
  const tex = new THREE.Texture(image as any);
  // Uploaded as plain RGBA8 and decoded to linear in the shader: mipmap generation for sRGB8
  // textures is unreliable on some GL implementations (missing levels sample as black).
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.NearestFilter;            // crisp up close (dashboard and side shots)
  tex.minFilter = THREE.LinearMipmapLinearFilter; // no shimmer in the moving overhead chase
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// FACADE_TAPS is how many taps each facade sample takes, and FACADE_SHARPEN scales their
// gradients, where 0.5 is one mip level finer. The shader in makeFacadeMaterial says how they are
// used. Two taps at that sharpness showed moire on the finely ribbed walls as the camera moved;
// four keep them clean.
const FACADE_TAPS = 4;
const FACADE_SHARPEN = 0.5;

// A number as a GLSL float literal (always with a point, never in exponent form).
const glslFloat = (v: number) => { const t = v.toFixed(40).replace(/0+$/, ""); return t.endsWith(".") ? t + "0" : t; };

// GLSL: FACADE_PANES as an array by tile id, of (windows side by side, top, foot, half width), in tiles.
const PANE_LIST = Array.from({ length: FACADE_KINDS * FACADE_VARIANTS }, (_, i) => { const q = FACADE_PANES[i % FACADE_KINDS]?.[Math.floor(i / FACADE_KINDS)]; return q ? `vec4(${glslFloat(q[0])}, ${q.slice(1).map((x) => glslFloat(x / FACADE_TILE)).join(", ")})` : "vec4(0.0)"; });

// (No atlas until setFacadeAtlas gives it one, on the first frame.)
export function makeFacadeMaterial(): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const uFacade = { value: null as THREE.Texture | null }, uMask = { value: null as THREE.Texture | null };
  mat.userData.facade = { uFacade, uMask };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uFacade, uMask });
    shader.uniforms.uNight = NIGHT_GLOW; shader.uniforms.uPanelTime = SIGNAL_TIME;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec3 aAux;\nvarying vec3 vAux;\nflat varying vec4 vPane;\nconst vec4 PANES[${PANE_LIST.length}] = vec4[](${PANE_LIST.join(", ")});`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvAux = aAux; int pane = int(floor(aAux.z + 0.5)); vPane = pane >= 0 && pane < ${PANE_LIST.length} ? PANES[pane] : vec4(0.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAux;\nuniform sampler2D uFacade;\nuniform float uNight;\nuniform float uPanelTime;\nuniform sampler2D uMask;\nflat varying vec4 vPane;`)
      .replace("#include <color_fragment>", `
  // Gradients are taken unconditionally: derivatives inside non-uniform control flow are undefined
  // in GLSL, and some GPUs return garbage there. The samples, which take explicit gradients, are
  // made for facade tiles only.
  const float GRID = ${glslFloat(FACADE_GRID)}, ROWS = ${glslFloat(FACADE_ROWS)}, TILE = ${glslFloat(FACADE_TILE)};
  vec2 tsz = vec2(1.0 / GRID, 1.0 / ROWS);   // this is one tile, in texture coordinates
  // Each sample averages NT taps spread evenly across the pixel along the wall's long screen axis,
  // each filtered for its own share of the pixel: a wall seen along the street is squashed across,
  // and a single sample's mip level, which follows the long axis, blurred its floors and frames
  // too. Gradients come from the unwrapped coordinates, so fract() seams don't drop to the
  // smallest mip, and FACADE_SHARPEN takes them sharper still.
  vec2 du = dFdx(vAux.xy), dv = dFdy(vAux.xy);   // (these are in tile units, which are square in the atlas's texels)
  bool uLong = dot(du, du) >= dot(dv, dv);
  vec2 dLong = uLong ? du : dv;
  const float NT = ${glslFloat(FACADE_TAPS)};
  du *= uLong ? 1.0 / NT : 1.0; dv *= uLong ? 1.0 : 1.0 / NT;
  // The sharpening stops a little over one texel (FLOOR), so a wall that was minified stays
  // minified. The atlas magnifies with Nearest, and GL magnifies at a level of detail of 0 or less,
  // so a wall sharpened to exactly one texel would be point-sampled at its pixels' spacing.
  const float S = ${glslFloat(FACADE_SHARPEN)}, FLOOR = 1.01 / TILE;
  du *= max(S, min(1.0, FLOOR / max(length(du), 1e-9))); dv *= max(S, min(1.0, FLOOR / max(length(dv), 1e-9)));
  vec2 gx = du * tsz, gy = dv * tsz;
  float tileId = floor(max(vAux.z, 0.0) + 0.5); // interpolation can turn 8.0 into 7.9999
  // A mural (tile MURAL_BASE + i, facadetiles.ts MURALS) is one painting stretched across its whole
  // wall, vAux.xy running 0 to 1 over it, from its own rectangle of the atlas under the tiles.
  // A city's panel (tiles from PANEL_BASE, facadetiles.ts panelTile) is drawn the same way from the
  // cell its tile names, or one of its four frames; a video wipes across from each frame to the next.
  float panel = step(${glslFloat(PANEL_BASE - 0.5)}, tileId), pcode = max(tileId - ${glslFloat(PANEL_BASE)}, 0.0), pshow = mod(pcode, 16.0);
  float video = panel * step(9.5, pshow), plit = panel * step(4.5, pshow) * (1.0 - video);
  float mural = step(${glslFloat(MURAL_BASE - 0.5)}, tileId) * (1.0 - panel), mi = max(tileId - ${glslFloat(MURAL_BASE)}, 0.0);
  vec2 msz = vec2(${glslFloat(MURAL_W / FACADE_TILE)}, ${glslFloat(MURAL_H / FACADE_TILE)});
  vec2 mpos = vec2(mod(mi, ${glslFloat(MURAL_COLS)}) * msz.x, ROWS - ${glslFloat(FACADE_TILE_ROWS)} - (floor(mi / ${glslFloat(MURAL_COLS)}) + 1.0) * msz.y);
  vec2 ax = dFdx(vAux.xy), ay = dFdy(vAux.xy);
  // (A tile id past the atlas's tiles is FACADE_PALE_GLASS over a tile: its glass is turned the fair's blue.)
  float pale = step(${glslFloat(FACADE_PALE_GLASS - 0.5)}, tileId) * (1.0 - mural - panel);
  tileId -= pale * ${glslFloat(FACADE_PALE_GLASS)};
  float kind = mod(tileId, ${glslFloat(FACADE_KINDS)});
  // Tile i sits at column i % cols, row i / cols from the top of the image (flipY puts row 0 at the top of v).
  vec2 cell = vec2(mod(tileId, GRID), ROWS - 1.0 - floor(tileId / GRID));
  // Keep half a texel inside the tile so filtering never picks up the neighbour. A wall drawn small
  // is read from a smaller mip level, whose texels cover up to twice the pixel's share of the tile.
  float INSET = clamp(max(length(du), length(dv)), 0.5 / TILE, 0.25);
  vec4 msk = vec4(0.0), fac = vec4(1.0);
  if (mural + panel > 0.5) {
    vec2 uv = vAux.xy;
    if (panel > 0.5) {
      float pc = floor(pcode / 16.0);
      msz = vec2(${glslFloat(PANEL_W / FACADE_TILE)}, ${glslFloat(PANEL_H / FACADE_TILE)});
      mpos = vec2(mod(pc, ${glslFloat(PANEL_COLS)}) * msz.x, ROWS - ${glslFloat(PANEL_TOP / FACADE_TILE)} - (floor(pc / ${glslFloat(PANEL_COLS)}) + 1.0) * msz.y);
      float f = video > 0.5 ? mod(floor(uPanelTime / ${glslFloat(PANEL_SECS)} + pshow - 10.0 + uv.x * 0.12), 4.0) : pshow - 5.0 * plit - 1.0;
      if (f > -0.5) { msz *= 0.5; mpos += vec2(mod(f, 2.0), 1.0 - floor(f / 2.0)) * msz; }
    }
    vec2 sp = (mpos + clamp(uv, vec2(0.5 / TILE) / msz, vec2(1.0) - vec2(0.5 / TILE) / msz) * msz) * tsz;
    fac = vec4(sRGBTransferEOTF(textureGrad(uFacade, sp, ax * msz * tsz, ay * msz * tsz)).rgb, 0.0);
  } else if (vAux.z >= 0.0) {
    vec4 col = vec4(0.0);
    for (int i = 0; i < ${FACADE_TAPS}; i++) {
      vec2 sp = (cell + clamp(fract(vAux.xy + ((float(i) + 0.5) / NT - 0.5) * dLong), INSET, 1.0 - INSET)) * tsz;
      msk += textureGrad(uMask, sp, gx, gy) / NT;
      col += textureGrad(uFacade, sp, gx, gy) / NT;
    }
    // (The tint's share: where a pixel holds wall and window both, the wall's near-white paint is most of its
    // brightness, so a tint by the wall's area alone left a pale dot at every window's edge on a strong colour.)
    fac = vec4(sRGBTransferEOTF(col).rgb, min(1.0, msk.r / max(dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.001)));
  }
  // What follows is in the order it is for the board's GPU (V3D), which has 64 registers for a pixel's
  // values and spills the rest to memory, a slow write and read for every pixel. The room's light,
  // the wall's tint and its floodlight are finished first, then the blinds, then a shop's goods, so
  // that each step holds only what is left to do. docs/board-performance.md has the counts.
  // The room behind this window, whose number sets its light after dark, its blind or curtains, and the
  // sky in its glass: one to each window of a tile that has a number of them (FACADE_PANES), else one to a bay
  // and floor (offices and lobbies: two to a bay). veil is how much of this pixel's glass is covered.
  float work = step(abs(kind - 0.0), 0.5) + step(abs(kind - 10.0), 0.5) + step(abs(kind - 15.0), 0.5) + step(abs(kind - 14.0), 0.5) + step(abs(kind - 9.0), 0.5);
  vec4 pn = vPane;   // (the tile's row of PANES, which the vertex shader reads)
  float across = pn.x > 0.5 ? pn.x : 1.0 + work, veil = 0.0;
  vec2 cid = floor(vAux.xy * vec2(across, 1.0)) + vec2(tileId * 7.13, tileId * 3.7);
  float r1 = fract(sin(dot(cid, vec2(12.9898, 78.233))) * 43758.5453);
  float r2 = fract(sin(dot(cid, vec2(39.3468, 11.1351))) * 24634.6345);
  float whim = ${kindIn(WHIMSY_WINDOW_KINDS)}, gl = msk.g * (1.0 - whim) * (1.0 - pale);   // (gl: how much of this pixel is glass that is dressed)
  // After dark (atmosphere.ts): about half the windows lit, one room per bay and floor (offices
  // and lobbies: two per bay, and more of them lit), in warm lamplight, cool office light or
  // a television's blue (the Victorian city's tiles: only gaslight; the whimsy's: WHIMSY_WINDOW_KINDS), each a little brighter or dimmer; and the streetlight heads
  // (aux.z = -2) glowing, gas lanterns (aux.z = -5) a dimmer orange, and the whimsy's lanterns (aux.z = -6, WH_GLOW) in their own colour. The mask says which pixels are glass and how brightly they glow
  // (blinds, curtains).
  vec3 room = vec3(0.0);   // (the light through the glass)
  {
    float glass = vAux.z < 0.0 ? 0.0 : msk.g * msk.b;
    float lit = max(step(0.5 - 0.15 * work - 0.12 * whim, r1), ${kindIn(WHIMSY_SHOP_KINDS)});
    vec3 warm = vec3(1.0, 0.75, 0.4), cool = vec3(0.7, 0.78, 0.9), tv = vec3(0.45, 0.55, 1.0) * 0.6;
    vec3 lc = work > 0.5 ? mix(cool, warm, step(0.8, r2)) : r2 < 0.1 ? tv : r2 < 0.28 ? mix(warm, cool, 0.5) : warm;
    lc = mix(lc, warm * vec3(1.0, 0.92, 0.8), step(18.5, kind) * step(kind, 26.5));   // (the Victorian city's kinds: warm gaslight only)
    // (The whimsy's: candle, rose and butter, saturated in linear light so the hue survives sRGB.)
    vec3 sc = r2 < 0.34 ? vec3(1.0, 0.4, 0.08) : r2 < 0.67 ? vec3(1.0, 0.3, 0.26) : vec3(1.0, 0.68, 0.19);
    lc = mix(lc, sc * 0.9, whim);
    float bright = 0.7 + 0.45 * fract(r2 * 7.0);
    // (The fair's bands nearly all lit in cream, and its walls floodlit from the foot, brightest low.)
    lit = max(lit, pale * step(0.1, r1)); lc = mix(lc, vec3(1.0, 0.78, 0.46), pale); bright = mix(bright, 1.05 + 0.15 * fract(r2 * 7.0), pale);
    room = uNight * glass * lit * lc * 0.85 * bright;
  }
  if (vAux.z >= 0.0 && mural + panel < 0.5) {
    // Pale glass (the fair's) keeps the atlas glass's light and shade, carried onto concept B's blue;
    // a ribbon's frames and mullions turn to glass too, so each band is one stripe, and its walls are
    // a flat white for the tint.
    float lum = dot(fac.rgb, vec3(0.2126, 0.7152, 0.0722));
    fac.rgb = mix(fac.rgb, min(vec3(0.144, 0.381, 0.578) * (0.82 + 3.0 * lum), 1.0), pale * max(msk.g, step(abs(kind - 15.0), 0.5) * (1.0 - msk.r)));
    fac.rgb = mix(fac.rgb, vec3(1.0), pale * step(0.5, msk.r));
    fac.a = mix(fac.a, msk.r, pale);   // (by area: the larger share turned the edges of its lit bands navy after dark)
  }
  vec3 tint = diffuseColor.rgb;
#ifdef USE_COLOR
  tint *= mix(vec3(1.0), vColor.rgb, fac.a);
#endif
  vec3 flood = vec3(0.0);   // (the light on the surface, as a factor of its colour)
  {
    // (A mural is floodlit after dark by MURAL_LAMPS lamps along its top, yards.ts DRAW.mural: brightest
    // just under each and fading down the wall.)
    float pool = 0.55 + 0.45 * cos(6.2832 * ${glslFloat(MURAL_LAMPS)} * (vAux.x - 0.5 / ${glslFloat(MURAL_LAMPS)}));
    flood += uNight * mural * vec3(1.0, 0.9, 0.75) * pool * (0.22 + 0.5 * smoothstep(0.1, 1.0, vAux.y));
    flood += uNight * plit * 0.9 + video * (0.3 + 0.75 * uNight);
    flood += uNight * pale * fac.a * vec3(1.0, 0.88, 0.7) * (0.08 + 0.30 * (1.0 - smoothstep(0.0, 2.5, vAux.y)));
    if (vAux.z < -5.5) flood += uNight;
    else if (vAux.z < -4.5) totalEmissiveRadiance += uNight * vec3(1.0, 0.66, 0.2) * 1.05;
    else if (vAux.z < -1.5) totalEmissiveRadiance += uNight * vec3(1.0, 0.86, 0.55) * 1.3;
  }
  // (Near the pop-up town, whose own houses are cards, the glass is left plain: its program has the
  // paper finish to hold, and no registers to spare for blinds and goods too: popup-craft.ts pcfGate.)
#ifndef PCF_PAPER
  // By day each room's glass has its own depth, and one in three has the sky across it in a slanting band.
  // A blind hangs from the top of its window part of the way down, or curtains stand at its sides. (Edges
  // are as soft as a pixel is wide, so they do not shimmer far off.) Offices have fewer blinds, and grey ones.
  float pick = fract(r1 * 13.7 + r2 * 5.3), much = fract(r2 * 31.7 + r1 * 3.1), soft = max(length(ax) + length(ay), 0.008);
  vec2 inb = vec2(fract(vAux.x * across) / across, 1.0 - fract(vAux.y));
  bool shopWindow = gl > 0.0 && pn.x < 0.5 && pn.w > 0.0;
  if (gl > 0.0) {
    fac.rgb *= mix(1.0, 0.72 + 0.62 * much, gl);
    float band = 1.0 - smoothstep(0.05, 0.05 + soft, abs(inb.x * across + inb.y * 0.7 - 0.25 - 1.2 * much));
    fac.rgb += gl * step(0.67, fract(pick * 7.0)) * band * vec3(0.05, 0.075, 0.11);
    if (pn.x > 0.5) {
      float tall = pn.z - pn.y, drop = pn.y + tall * (much < 0.14 ? 1.05 : 0.16 + 0.56 * much);
      float blind = clamp((drop - inb.y) / soft + 0.5, 0.0, 1.0), drawn = pn.w * (0.42 + 0.4 * much);
      float drape = clamp((abs(inb.x - 0.5 / across) - drawn) / soft + 0.5, 0.0, 1.0) * step(0.001, pn.w);
      float style = step(0.001, pn.w) * step(pick, 0.24);
      veil = gl * (style > 0.5 ? drape : step(pick, 0.5 - 0.27 * work) * blind);
      vec3 cloth = r1 < 0.4 ? vec3(0.66, 0.60, 0.47) : r1 < 0.68 ? vec3(0.76, 0.75, 0.70) : r1 < 0.86 ? vec3(0.45, 0.36, 0.25) : style > 0.5 ? vec3(0.36, 0.12, 0.10) : vec3(0.36, 0.42, 0.40);
      cloth = mix(cloth, vec3(0.34, 0.37, 0.38) * (0.8 + 0.5 * r1), work);
      fac.rgb = mix(fac.rgb, cloth * (0.86 + 0.14 * step(0.5, fract(inb.x * across * 9.0)) * style), veil);
    } else if (shopWindow) fac.rgb *= mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.1 + 0.12 * much, pn.y - inb.y), gl);   // (the floor of the room, darker than its back wall)
  }
#endif
  diffuseColor.rgb = fac.rgb * tint;
  totalEmissiveRadiance += flood * diffuseColor.rgb + room * (1.0 - 0.45 * veil);
#ifndef PCF_PAPER
  if (shopWindow) {
    // A shop keeps one kind of window over about three bays, and each window in it differs a little. Most are
    // plain glass on a dim room. The rest have a half curtain on a rail, posters, one large thing on a plinth,
    // a low painted backdrop, small goods on shelves or a blind drawn down. (Nothing but the blind stands
    // over 0.33 of the tile above the shelf: crops of the glass above that are plain.)
    float t = (inb.x - pn.z) / (pn.w - pn.z), up = pn.y - inb.y, wide = (pn.w - pn.z), sx = soft / wide;
    float shop = fract(sin(dot(vec2(floor(cid.x / 3.0), cid.y), vec2(26.651, 47.137))) * 31758.5453), sort = fract(shop * 23.7);
    float inside = step(0.0, t) * step(t, 1.0) * step(0.0, up), hue = floor(6.0 * fract(shop * 91.3));
    // (The goods' colour is held as a paint by number, how far it is blended to the pale paint, and a
    // shade, and is mixed once at the end: three values where the colour and the pale paint are six.)
    float paint = hue, blend = 0.0, shade = 1.0;
    if (sort < 0.34) veil = 0.0;
    else if (sort < 0.50) {
      float top = 0.19 + 0.09 * fract(shop * 7.0), folds = 0.82 + 0.18 * step(0.5, fract(t * 7.0));
      veil = clamp((top - up) / soft + 0.5, 0.0, 1.0); blend = step(0.5, fract(shop * 41.0)); shade = folds;
    } else if (sort < 0.62) {
      // (One poster or two, of their own sizes, each with a paler band.)
      float half1 = 0.13 + 0.09 * much, at = 0.2 + 0.6 * pick, low = 0.04 + 0.05 * r2, tall = 0.18 + 0.06 * fract(much * 9.0);
      float one = clamp((half1 - abs(t - at)) / sx + 0.5, 0.0, 1.0) * step(low, up) * step(up, low + tall);
      float at2 = at > 0.5 ? at - 0.42 : at + 0.42, two = step(0.55, much) * clamp((0.08 - abs(t - at2)) / sx + 0.5, 0.0, 1.0) * step(0.1, up) * step(up, 0.22);
      veil = max(one, two); blend = two > one ? 1.0 : step(abs(up - low - tall * 0.3), 0.022);
    } else if (sort < 0.76) {
      // (A plinth and what stands on it: a block, a cone or a round thing.)
      float at = 0.3 + 0.4 * pick, x = abs(t - at) * wide, plinth = step(up, 0.055) * clamp((0.15 - x) / soft + 0.5, 0.0, 1.0), h = up - 0.055;
      float tall = 0.15 + 0.12 * much, body = r2 < 0.3 ? 0.085 : r2 < 0.65 ? 0.12 * (1.0 - h / tall) + 0.015 : sqrt(max(0.0, 0.0081 - (h - 0.09) * (h - 0.09)));
      float thing = step(0.0, h) * step(h, r2 < 0.65 ? tall : 0.18) * clamp((body - x) / soft + 0.5, 0.0, 1.0);
      veil = max(plinth, thing); blend = plinth > thing ? 1.0 : 0.0; shade = plinth > thing ? 0.7 : 1.0;
    } else if (sort < 0.87) {
      float top = 0.1 + 0.08 * fract(shop * 7.0);
      veil = clamp((top - up) / soft + 0.5, 0.0, 1.0); paint = hue == 2.0 ? 6.0 : hue; blend = step(abs(up - top + 0.02), 0.008);
    } else if (sort < 0.95) {
      // (Jars and folded things: small, close together, in tones of one paint, on two shelves.)
      float tier = step(0.13, up), n = 7.0 + floor(3.0 * much), h = up - 0.13 * tier, c = floor(t * n) + 17.0 * tier;
      float g1 = fract(sin(c * 12.9898 + r1 * 91.0) * 43758.5453), gap = step(0.3, fract(g1 * 57.3));
      float board = step(abs(h + 0.002), 0.007), thing = gap * step(h, 0.035 + 0.05 * g1) * clamp((0.36 - abs(fract(t * n) - 0.5)) / (sx * n) + 0.5, 0.0, 1.0);
      veil = max(board, thing) * step(up, 0.24) * (1.0 - 0.6 * smoothstep(0.3, 1.2, sx * n)); paint = board > 0.5 ? 7.0 : hue; blend = board > 0.5 ? 0.0 : 0.6 * step(0.6, g1); shade = board > 0.5 ? 1.0 : 0.65 + 0.5 * g1;
    } else { veil = clamp((up - (0.05 + 0.3 * much)) / soft + 0.5, 0.0, 1.0) * step(up, 0.9); blend = 0.6; }
    veil *= gl * inside;
    // (Six paints in linear light: ochre, brick, navy, green, cream and rose; then the backdrops' slate and the shelves' wood.)
    vec3 ware = paint < 0.5 ? vec3(0.42, 0.25, 0.08) : paint < 1.5 ? vec3(0.32, 0.07, 0.05) : paint < 2.5 ? vec3(0.05, 0.10, 0.20) : paint < 3.5 ? vec3(0.07, 0.17, 0.08) : paint < 4.5 ? vec3(0.55, 0.49, 0.36) : paint < 5.5 ? vec3(0.40, 0.17, 0.16) : paint < 6.5 ? vec3(0.15, 0.24, 0.34) : vec3(0.16, 0.11, 0.07);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(ware, vec3(0.58, 0.53, 0.42), blend) * shade * tint, veil);
    totalEmissiveRadiance -= room * 0.45 * veil;
  }
#endif`);
  };
  mat.customProgramCacheKey = () => "facade-v20";
  return mat;
}

// Give facade materials the atlas facadeart.ts painted, one copy of it for all of them.
export function setFacadeAtlas(mats: THREE.Material[], atlas: { colour: CanvasImageSource; mask: CanvasImageSource }) {
  const colour = atlasTexture(atlas.colour), mask = atlasTexture(atlas.mask);
  for (const { userData: { facade: u } } of mats) {
    u.uFacade.value?.dispose(); u.uMask.value?.dispose();
    u.uFacade.value = colour; u.uMask.value = mask;
  }
}

// Which variant of each kind a building gets (the same on all its sides and storeys): a hash of
// where it stands in its chunk and the chunk (setFacadeChunk, by whoever builds chunks).
let FACADE_SALT = 0;
export function setFacadeChunk(cx: number, cz: number, seed: number) { FACADE_SALT = Math.floor(hash2(cx, cz, seed, 0xfa5) * 2 ** 30); }
function buildingVariant(x: number, z: number): number {
  return Math.floor(hash2(Math.round(x * 2), Math.round(z * 2), FACADE_SALT, 0xfacade) * FACADE_VARIANTS);
}
// The first room (a whole number of bays) of a building there, so that two alike do not light up alike.
const roomsFrom = (x: number, z: number) => Math.floor(hash2(Math.round(x * 2), Math.round(z * 2), FACADE_SALT, 0x700d) * 400);
const withVariant = (tile: number, v: number) => tile < 0 ? tile : tile % FACADE_KINDS + FACADE_KINDS * v;
// boxTile returns tile `tile` in the variant that facadeBox uses for the box over x0..x1, z0..z1, so
// that a piece added to the box's walls shows the same windows.
export const boxTile = (tile: number, x0: number, z0: number, x1: number, z1: number) => withVariant(tile, buildingVariant(x0 + x1, z0 + z1));

// A band of identical storeys. `tile` may instead list one tile per side (+z, +x, -z, -x), e.g.
// dock doors on a warehouse's yard side only.
export interface FacadeBand { tile: number | readonly number[]; floors: number; floorH: number }

export const BAY = 3.4; // target bay width in metres; walls round to whole bays

// Wall a box footprint with facade bands stacked from y0: e.g. a storefront band then office
// floors. `doorSide` (0..3 in the order +z, +x, -z, -x) gets `doorTile` in the middle bay of the
// first band, for houses and lobbies, or in bay `doorBay` of that side when it is given (counted
// from the side's first corner). `wide` is a wider box in the same planes whose corners one side's
// wall runs out to, with no more bays. Returns the top height.
export function facadeBox(b: Batch, x0: number, z0: number, x1: number, z1: number, y0: number,
                          bands: FacadeBand[], color: number, doorSide = -1, doorTile = -1, doorBay = -1,
                          wide?: { side: number; x0: number; z0: number; x1: number; z1: number }): number {
  const corners = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  for (const [x, z] of corners) PLACED.foot.push(...toTile(x, z));   // (for the trees that come after: citykit.ts treeRoom)
  const variant = buildingVariant(x0 + x1, z0 + z1);
  doorTile = withVariant(doorTile, variant);
  let y = y0;
  const u = roomsFrom(x0 + x1, z0 + z1);
  const W = WALLS.at, size = (x1 - x0) * (z1 - z0);
  if (!W || size > (W.x1 - W.x0) * (W.z1 - W.z0)) WALLS.at = { x0, z0, x1, z1, top: y0 + bands.reduce((a, q) => a + q.floors * q.floorH, 0) };
  bands.forEach((band, bi) => {
    const h = band.floors * band.floorH;
    for (let s = 0; s < 4; s++) {
      const tile = withVariant(typeof band.tile === "number" ? band.tile : band.tile[s], variant);
      let [ax, az] = corners[s], [bx, bz] = corners[(s + 1) % 4];
      const len = Math.hypot(bx - ax, bz - az);
      const bays = Math.max(1, Math.round(len / BAY));
      if (wide && s === wide.side) { const C = [[wide.x0, wide.z1], [wide.x1, wide.z1], [wide.x1, wide.z0], [wide.x0, wide.z0]]; [ax, az] = C[s]; [bx, bz] = C[(s + 1) % 4]; }
      if (bi === 0 && s === doorSide && doorTile >= 0 && bays >= 1) {
        // Split the first band's wall into [0,k) door [k+1,n) so the door is a whole bay.
        const k = doorBay >= 0 ? Math.min(doorBay, bays - 1) : Math.floor(bays / 2), f0 = k / bays, f1 = (k + 1) / bays;
        const lerp = (f: number) => [ax + (bx - ax) * f, az + (bz - az) * f];
        const [px, pz] = lerp(f0), [qx, qz] = lerp(f1);
        if (k > 0) b.wall(ax, az, px, pz, y, y + h, color, tile, u, k, 0, band.floors);
        b.wall(px, pz, qx, qz, y, y + band.floorH, color, doorTile, u + k, 1, 0, 1);
        if (band.floors > 1) b.wall(px, pz, qx, qz, y + band.floorH, y + h, color, tile, u + k, 1, 1, band.floors - 1);
        if (bays - k - 1 > 0) b.wall(qx, qz, bx, bz, y, y + h, color, tile, u + k + 1, bays - k - 1, 0, band.floors);
      } else {
        b.wall(ax, az, bx, bz, y, y + h, color, tile, u + s * 17, bays, 0, band.floors);
      }
    }
    y += h;
  });
  solidMass(corners, y0, y);   // (what it hides: chunkcull.ts)
  return y;
}

// Wall an n-sided prism (the whimsy city's round towers and houses) centred on (cx, cz), its
// corners R out at angles rot + 2*PI*i/n (x = cos, z = sin), with facade bands stacked from y0, a
// tile's bays to each side. Side `doorFacet` (between corners i and i + 1, facing angle rot +
// (i + 0.5) * 2 * PI / n) gets `doorTile` on its first storey, a whole tile, for a painted door.
// It returns the top height.
export function facadePrism(b: Batch, cx: number, cz: number, R: number, n: number, rot: number, y0: number,
                            bands: FacadeBand[], color: number, doorFacet = -1, doorTile = -1): number {
  for (const [x, z] of [[cx - R, cz + R], [cx + R, cz + R], [cx + R, cz - R], [cx - R, cz - R]]) PLACED.foot.push(...toTile(x, z));
  const variant = buildingVariant(cx * 2, cz * 2);
  doorTile = withVariant(doorTile, variant);
  const step = (2 * Math.PI) / n;
  let y = y0; const u = roomsFrom(cx * 2, cz * 2);
  bands.forEach((band, bi) => {
    const h = band.floors * band.floorH, tile = withVariant(typeof band.tile === "number" ? band.tile : band.tile[0], variant);
    for (let i = 0; i < n; i++) {
      // (It runs from the corner at the larger angle to the smaller, so the wall faces out.)
      const a0 = rot + (i + 1) * step, a1 = rot + i * step;
      const ax = cx + R * Math.cos(a0), az = cz + R * Math.sin(a0), bx = cx + R * Math.cos(a1), bz = cz + R * Math.sin(a1);
      const bays = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / BAY));
      if (bi === 0 && i === doorFacet && doorTile >= 0) {
        b.wall(ax, az, bx, bz, y, y + band.floorH, color, doorTile, u + i * 17, 1, 0, 1);
        if (band.floors > 1) b.wall(ax, az, bx, bz, y + band.floorH, y + h, color, tile, u + i * 17, 1, 1, band.floors - 1);
      } else b.wall(ax, az, bx, bz, y, y + h, color, tile, u + i * 17, bays, 0, band.floors);
    }
    y += h;
  });
  return y;
}

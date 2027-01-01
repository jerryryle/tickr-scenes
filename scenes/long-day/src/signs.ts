// Signs, billboards and the marquee.
// Facility name signs and billboard ads share one atlas texture (1024 wide): the top holds 256
// name slots of 256x32 that chunks take when built and give back when disposed (cached chunks
// keep theirs); below them, AD_COLS x AD_ROWS slots for billboard ads of 256x96, drawn once; and below those, eight art
// slots of the same size for the paintings roadside attractions bring (attsigns.ts), taken and given
// back like the name slots. So a chunk's signs and billboards are a single quad mesh with a single
// material. Everything is drawn lazily (bake(), called from
// render) because canvases only exist once the first frame has captured the canvas class; a
// chunk's sign mesh stays hidden until what it shows has been drawn.
// The marquee is a separate strip texture that scrolls (theatres, the concert hall, Baton Tower).
import * as THREE from "three@0.187.0";
import { hash2 } from "./rng.ts";
import { canBakeTextures, makeCanvas } from "./canvas.ts";
import { keepMaterialWarm, quadGeometry } from "./geom.ts";
import { BATON_ASPECT, paintBatonWordmark, paintRyderLogo, RYDER_ASPECT } from "./logos.ts";
import { sharpMipmaps } from "./livery.ts";
import type { Quad } from "./geom.ts";
import type { CityPlan } from "./cityplan.ts";
import { FAC, facilityAt, facilityName, hasSign, isRyderFacility } from "./facilities.ts";
import type { FacilityDef } from "./facilities.ts";
import { pcrLetters } from "./city-popup/popup-crayon.ts";
import { artItem, playArt } from "./artplay.ts";

const SIGN_W = 256, SIGN_H = 32, SIGN_COLS = 4, SIGN_ROWS = 64;   // 256 name slots: room for the chunks ChunkStreamer keeps cached
export const AD_W = 256, AD_H = 96, AD_COLS = 4, AD_ROWS = 7, AD_Y0 = SIGN_ROWS * SIGN_H;
// The art slots (described in the header) lie below the ads.
const ART_COLS = 4, ART_ROWS = 2, ART_Y0 = AD_Y0 + AD_ROWS * AD_H, ART_BASE = SIGN_COLS * SIGN_ROWS;
const ATLAS_W = 1024, ATLAS_H = ART_Y0 + ART_ROWS * AD_H;

// An atlas material's texture coordinates, interpolated at the centroid of the samples a pixel
// covers. With multisampling, a pixel on a quad's edge is shaded at its centre even when that lies
// outside the quad, so its coordinates run past the slot's rectangle into the next slot, and the
// edge takes on whatever sign happens to be drawn there (a matter of which slots were free when).
// (Chained after any patch the material already has, like the other shader patches.)
// (The facade atlas needs none: its shader clamps each sample inside its tile.)
function centroidUV<M extends THREE.Material>(mat: M): M {
  const at = (chunk: string) => chunk.replace("varying vec2 vMapUv;", "centroid varying vec2 vMapUv;");
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <uv_pars_vertex>", at(THREE.ShaderChunk.uv_pars_vertex));
    shader.fragmentShader = shader.fragmentShader.replace("#include <uv_pars_fragment>", at(THREE.ShaderChunk.uv_pars_fragment));
  };
  mat.customProgramCacheKey = () => prevKey() + "|centroid-uv";
  return mat;
}

// Texture uploads of a canvas atlas: only the slots drawn since the last upload, each copied
// through a slot-sized staging canvas into the texture already on the GPU (WebGLRenderer
// copyTextureToTexture), rather than the whole atlas (megabytes) for every few signs. The whole
// atlas goes up the first time, and whenever there is no renderer to copy with (set by the scene).
export const ATLAS_UPLOAD = { renderer: null as THREE.WebGLRenderer | null, checked: false };
const SLOTS_PER_UPLOAD = 32;   // (more than this at once: the whole atlas is quicker)
const uploadAt = new THREE.Vector2();
class SlotUploads {
  private xy: number[] = [];   // the drawn slots' top-left corners, canvas pixels
  private stage: { canvas: any; g: CanvasRenderingContext2D; tex: THREE.Texture } | null = null;
  private whole = false;
  constructor(private w: number, private h: number) {}
  drew(x: number, y: number) { this.xy.push(x, y); }
  all() { this.whole = true; }
  // Send what was drawn to `tex` (whose image is `src`, `H` pixels high).
  flush(tex: THREE.Texture, src: any, H: number) {
    const r = ATLAS_UPLOAD.renderer, n = this.xy.length / 2;
    if (this.whole || !r || tex.version === 0 || n > SLOTS_PER_UPLOAD) tex.needsUpdate = true;
    else if (n) {
      if (!this.stage) {
        const c = makeCanvas(this.w, this.h);
        // (Never drawn with, so never uploaded itself: copyTextureToTexture reads its canvas.)
        this.stage = { ...c, tex: new THREE.Texture(c.canvas) };
      }
      const st = this.stage;
      // The first time, WebGL's own errors too: a runtime that can't take a canvas for part of a
      // texture says so there, not by throwing. (Once: reading them waits for the GPU.)
      const gl = ATLAS_UPLOAD.checked ? null : r.getContext();
      if (gl) for (let k = 0; k < 8 && gl.getError() !== gl.NO_ERROR; k++);   // (earlier errors aren't the copy's)
      try {
        for (let i = 0; i < this.xy.length; i += 2) {
          const x = this.xy[i], y = this.xy[i + 1];
          st.g.clearRect(0, 0, this.w, this.h);
          st.g.drawImage(src, x, y, this.w, this.h, 0, 0, this.w, this.h);
          // (An atlas with mipmaps has them rebuilt once, after its last slot: a rebuild takes 2.7 ms on a board for the plates, 3.8 ms for the names and ads.)
          tex.mipmapsAutoUpdate = i + 2 >= this.xy.length;
          // (The atlas is uploaded flipped, rows counted from the bottom: the slot's place there.)
          r.copyTextureToTexture(st.tex, tex, null, uploadAt.set(x, H - y - this.h));
        }
        if (gl) { ATLAS_UPLOAD.checked = true; if (gl.getError() !== gl.NO_ERROR) throw new Error("atlas slot copy failed"); }
      } catch {
        // A runtime that can't copy into the texture: the whole atlas, now and from here on.
        ATLAS_UPLOAD.renderer = null; tex.needsUpdate = true;
      }
    }
    this.xy.length = 0; this.whole = false;
  }
}

export interface SignStyle { bg: string; fg: string; logo: boolean; baton?: boolean; gilt?: boolean; lit?: boolean; whimsy?: boolean; crayon?: boolean }   // (gilt: the Victorian city's, gilt serif capitals inside a gilt line; lit: Overpost's, lit capitals inside a lit line; whimsy: the whimsy's hand-lettering, whimsyLetters; crayon: Storybrook's child's crayon capitals, city-popup/popup-crayon.ts pcrLetters)
interface SignJob { slot: number; text: string; style: SignStyle; baked: boolean; paint?: SignPaint }
// A painting for an art slot: it draws into a 256x96 panel at the origin.
export type SignPaint = (g: CanvasRenderingContext2D) => void;
export interface SignMesh { mesh: THREE.Mesh; slots: number[]; ads: boolean }

export class SignAtlas {
  readonly material = sharpMipmaps(centroidUV(new THREE.MeshBasicMaterial({ color: 0xffffff })));
  private canvas: { canvas: any; g: CanvasRenderingContext2D } | null = null;
  private texture: THREE.Texture | null = null;
  private free: number[] = [];
  private artFree: number[] = [];
  private jobs = new Map<number, SignJob>();
  private meshes = new Set<SignMesh>();
  private adsBaked = false;
  private uploads = new SlotUploads(SIGN_W, SIGN_H);
  constructor() {
    for (let i = SIGN_COLS * SIGN_ROWS - 1; i >= 0; i--) this.free.push(i);
    for (let i = ART_COLS * ART_ROWS - 1; i >= 0; i--) this.artFree.push(ART_BASE + i);
  }

  // Reserve an art slot for a painting; -1 when they are all taken.
  allocArt(paint: SignPaint): number {
    const slot = this.artFree.pop();
    if (slot === undefined) return -1;
    this.jobs.set(slot, { slot, text: "", style: { bg: "#000", fg: "#fff", logo: false }, baked: false, paint });
    return slot;
  }
  // Reserve a name slot for `text`; -1 when the atlas is full (the chunk simply has no sign).
  alloc(text: string, style: SignStyle): number {
    const slot = this.free.pop();
    if (slot === undefined) return -1;
    this.jobs.set(slot, { slot, text, style, baked: false });
    return slot;
  }
  get freeSlots() { return this.free.length; }
  release(slot: number) {
    if (!this.jobs.delete(slot)) return;
    (slot >= ART_BASE ? this.artFree : this.free).push(slot);
  }
  // A chunk's sign mesh, shown once its slots and the ads (if it uses them) are drawn.
  attach(mesh: THREE.Mesh, slots: number[], ads: boolean): SignMesh {
    const m = { mesh, slots, ads };
    this.meshes.add(m); this.refresh(m);
    return m;
  }
  detach(m: SignMesh) { this.meshes.delete(m); }
  private refresh(m: SignMesh) {
    m.mesh.visible = m.slots.every((k) => !!this.jobs.get(k)?.baked) && (!m.ads || this.adsBaked);
  }

  // UV rectangles (half a texel inset so filtering never reaches a neighbour).
  uv(slot: number) {
    if (slot >= ART_BASE) { const a = slot - ART_BASE; return this.rect((a % ART_COLS) * AD_W, ART_Y0 + Math.floor(a / ART_COLS) * AD_H, AD_W, AD_H); }
    const col = slot % SIGN_COLS, row = Math.floor(slot / SIGN_COLS);
    return this.rect(col * SIGN_W, row * SIGN_H, SIGN_W, SIGN_H);
  }
  adUV(ad: number) {
    const i = ((ad % (AD_COUNT + 2)) + AD_COUNT + 2) % (AD_COUNT + 2);
    return this.rect((i % AD_COLS) * AD_W, AD_Y0 + Math.floor(i / AD_COLS) * AD_H, AD_W, AD_H);
  }
  private rect(x: number, y: number, w: number, h: number) {
    return { u0: (x + 0.5) / ATLAS_W, u1: (x + w - 0.5) / ATLAS_W, v0: 1 - (y + h - 0.5) / ATLAS_H, v1: 1 - (y + 0.5) / ATLAS_H };
  }

  // On the first frame (longday.ts): the atlas painted with its ads, sent to the GPU, and its shader
  // kept warm (geom.ts keepWarm). The first sign to come into view, minutes in on a road, would
  // otherwise compile the shader and send the whole atlas in one long frame.
  warm(r: THREE.WebGLRenderer, parent: THREE.Object3D) {
    this.bake(0);
    if (!this.texture) return;
    r.initTexture(this.texture); keepMaterialWarm(parent, this.material);
  }
  // Draw the ads (first call) and up to `max` pending name signs.
  bake(max = 3) {
    if (!canBakeTextures()) return;
    let dirty = false, n = 0;
    if (!this.canvas) this.create();
    if (!this.adsBaked) { adPaintings().forEach((ad, i) => this.drawAd((g) => playArt(g, ad, AD_LIVE), i)); this.adsBaked = true; dirty = true; this.uploads.all(); }
    for (const j of this.jobs.values()) {
      if (j.baked) continue;
      if (n++ >= max) break;
      if (j.paint) {
        // (It is sent as the three name-slot strips it covers.)
        const a = j.slot - ART_BASE, x = (a % ART_COLS) * AD_W, y = ART_Y0 + Math.floor(a / ART_COLS) * AD_H, g = this.canvas!.g;
        g.save(); g.beginPath(); g.rect(x, y, AD_W, AD_H); g.clip(); g.translate(x, y); j.paint(g); g.restore();
        for (let k = 0; k < AD_H; k += SIGN_H) for (let c = 0; c < AD_W; c += SIGN_W) this.uploads.drew(x + c, y + k);
      } else {
        this.draw(j);
        this.uploads.drew((j.slot % SIGN_COLS) * SIGN_W, Math.floor(j.slot / SIGN_COLS) * SIGN_H);
      }
      j.baked = true; dirty = true;
    }
    if (dirty) {
      this.uploads.flush(this.texture!, this.canvas!.canvas, ATLAS_H);
      for (const m of this.meshes) this.refresh(m);
    }
  }

  private create() {
    this.canvas = makeCanvas(ATLAS_W, ATLAS_H);
    const tex = new THREE.Texture(this.canvas.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    // (A name down the street is seen a few pixels high: without mipmaps its lettering sparkles as the camera moves.)
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
    this.texture = tex;
    this.material.map = tex; this.material.needsUpdate = true;
  }

  private draw(j: SignJob) {
    const g = this.canvas!.g;
    const x = (j.slot % SIGN_COLS) * SIGN_W, y = Math.floor(j.slot / SIGN_COLS) * SIGN_H;
    g.save();
    g.beginPath(); g.rect(x, y, SIGN_W, SIGN_H); g.clip();
    g.fillStyle = j.style.bg; g.fillRect(x, y, SIGN_W, SIGN_H);
    let left = x + 8, width = SIGN_W - 16;
    if (j.style.baton) {
      // The wordmark, then what the place is (TOWER, LABS) in light spaced capitals.
      const h = 18, w = h * BATON_ASPECT;
      paintBatonWordmark(g, x + 10, y + (SIGN_H - h) / 2, h);
      left = x + 20 + w; width = SIGN_W - 28 - w;
      j = { ...j, text: j.text.replace(/^Baton\s*/i, "").toUpperCase() };
    } else if (j.style.logo) {
      const lh = 17, lw = lh * RYDER_ASPECT;
      paintRyderLogo(g, x + 8, y + (SIGN_H - lh) / 2, lh, true);
      left = x + 31 + lw; width = SIGN_W - 37 - lw;
    }
    if (j.style.gilt) {
      // A signwriter's board: a gilt line inset round its edge, the name in shaded gilt capitals.
      g.strokeStyle = j.style.fg; g.lineWidth = 1.5; g.strokeRect(x + 3.5, y + 3.5, SIGN_W - 7, SIGN_H - 7);
      g.fillStyle = "rgba(0,0,0,0.55)"; fitAtlasText(g, j.text.toUpperCase(), left + width / 2 + 1, y + SIGN_H / 2 + 2, width - 6, 19, "bold", "serif");
      g.fillStyle = j.style.fg; fitAtlasText(g, j.text.toUpperCase(), left + width / 2, y + SIGN_H / 2 + 1, width - 6, 19, "bold", "serif");
      g.restore();
      return;
    }
    if (j.style.lit) {
      // A dark panel with a lit line round its edge, and the name in lit capitals.
      g.strokeStyle = j.style.fg; g.lineWidth = 2.5; g.strokeRect(x + 3, y + 3, SIGN_W - 6, SIGN_H - 6);
      g.fillStyle = "#ffffff"; fitAtlasText(g, j.text.toUpperCase(), left + width / 2, y + SIGN_H / 2 + 1, width - 4, 21);
      g.restore();
      return;
    }
    g.fillStyle = j.style.fg;
    if (j.style.crayon) { g.strokeStyle = j.style.fg; pcrLetters(g, j.text, left + width / 2, y + SIGN_H / 2 + 1, width, 20); }
    else if (j.style.whimsy) whimsyLetters(g, j.text, left + width / 2, y + SIGN_H / 2 + 1, width, 22);
    else fitAtlasText(g, j.text, left + width / 2, y + SIGN_H / 2 + 1, width, 22);
    g.restore();
  }

  private drawAd(ad: SignPaint, i: number) {
    const g = this.canvas!.g;
    const x = (i % AD_COLS) * AD_W, y = AD_Y0 + Math.floor(i / AD_COLS) * AD_H;
    g.save();
    g.beginPath(); g.rect(x, y, AD_W, AD_H); g.clip();
    g.translate(x, y);
    ad(g);
    g.restore();
  }
}

// Centred bold text, shrunk to fit `width`.
function fitAtlasText(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, width: number, size: number, weight = "bold", family = "sans-serif") {
  g.textAlign = "center"; g.textBaseline = "middle";
  const font = (s: number) => `${weight} ${s}px ${family}`;
  g.font = font(size);
  while (size > 8 && g.measureText(text).width > width) { size--; g.font = font(size); }
  g.fillText(text, cx, cy);
}

// The whimsy city's lettering: bold, centred and shrunk to fit `width` as fitAtlasText's is, every
// letter the same size, riding a gentle wave and rocking a little in time with it, each over a soft
// drop shadow so it stands off the board. The wave and rocking are regular, so the name reads as
// cheerful and tidy (Storybrook's crayon capitals are the messy ones: city-popup/popup-crayon.ts).
function whimsyLetters(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, width: number, size: number) {
  const chars = [...text];
  g.textAlign = "center"; g.textBaseline = "middle";
  const font = (sz: number) => `bold ${sz.toFixed(1)}px sans-serif`;
  const measure = (sz: number) => { g.font = font(sz); return chars.reduce((w, c) => w + g.measureText(c).width, 0) + sz * 0.04 * (chars.length - 1); };
  while (size > 8 && measure(size) > width) size--;
  g.font = font(size);
  const fg = g.fillStyle;
  let x = cx - measure(size) / 2;
  chars.forEach((c, i) => {
    const w = g.measureText(c).width, y = cy + Math.sin(i * 0.9) * size * 0.09, rot = Math.sin(i * 0.9 + 1.4) * 0.09;
    g.save(); g.translate(x + w / 2, y); g.rotate(rot);
    g.fillStyle = "rgba(60,20,50,0.4)"; g.fillText(c, size * 0.06, size * 0.08);
    g.fillStyle = fg; g.fillText(c, 0, 0);
    g.restore();
    x += w + size * 0.04;
  });
}

// ---- billboard ads ----------------------------------------------------------------------------
// The ads are paintings in the world asset (src_world/art/ads.ts, recorded by tools/pack.ts), played
// back with their lettering and logos drawn live. AD_COUNT of them come before the Victorian wall
// advertisements.
const AD_COUNT = 23;
const AD_LIVE = { atlasText: fitAtlasText, ryderLogo: paintRyderLogo, batonMark: paintBatonWordmark };
function adPaintings(): unknown[][][] {
  const ads = artItem<unknown[][][]>("ads");
  if (ads.length !== AD_COUNT + 2) throw new Error(`the world asset has ${ads.length} ads, and signs.ts expects ${AD_COUNT + 2}`);
  return ads;
}
export const AD_BATON_MARK = AD_COUNT - 1, AD_RYDER = [0, 1, 2], AD_GHOST = [AD_COUNT - 3, AD_COUNT - 2], AD_BATON = [AD_COUNT - 6, AD_COUNT - 5];
export const AD_BILLBOARD = Array.from({ length: AD_COUNT }, (_, i) => i).filter((i) => !AD_GHOST.includes(i) && i !== AD_BATON_MARK);
// The Victorian city's wall advertisements, which it paints where another city has a ghost sign
// (decor.ts). They follow the rest, so no other pool holds them.
export const AD_VIC_WALL = [AD_COUNT, AD_COUNT + 1];

// Ryder's red, the ground of its facilities' signs.
const RED = "#ce1126";
const SIGN_BOARDS = ["#1f4f8f", "#2e6b3a", "#7a2e2e", "#3b3b42", "#8a5a1a", "#1d6f78", "#5b2d77", "#b0522a"];

// The sign for the facility on block (bx, bz), or null for homes.
export function facilitySign(plan: CityPlan, bx: number, bz: number): { text: string; style: SignStyle } | null {
  const id = facilityAt(plan, bx, bz);
  if (!hasSign(id)) return null;
  const name = facilityName(plan, id, bx, bz);
  // (A themed city's may be painted boards, a dark ground and gilt letters, Ryder's carriers' too:
  // CityTheme.boards.)
  const boards = plan.style.theme?.boards;
  if (boards) {
    const i = Math.floor(hash2(bx, bz, plan.seed, 0x5163) * boards.length), lit = plan.style.theme!.boardsLit;
    return { text: name, style: { bg: boards[i], fg: lit ? lit[i] : "#e0bc5c", logo: false, ...(lit ? { lit: true } : { gilt: true }) } };
  }
  if (/^Baton\b/.test(name)) return { text: name, style: { bg: "#000000", fg: "#e8eaf0", logo: false, baton: true } };
  if (isRyderFacility(id))
    return { text: (FAC[id] as FacilityDef).label.replace("Ryder ", ""), style: { bg: RED, fg: "#ffffff", logo: true } };
  const bg = SIGN_BOARDS[Math.floor(hash2(bx, bz, plan.seed, 0x5163) * SIGN_BOARDS.length)];
  return { text: name, style: { bg, fg: "#ffffff", logo: false } };
}

export const signAtlas = new SignAtlas();

// Plates: street name signs and the freeway's signs (white lettering on a coloured plate). Many
// of them say the same thing (a street's name at every corner along it), so each text is drawn
// once and shared, counted in and out by the chunks and road pieces that show it; its own atlas
// (1024x1024: 128 slots of 256x32), so they never crowd out the facilities' name signs.
const PLATE_W = 256, PLATE_H = 32, PLATE_COLS = 4, PLATE_ROWS = 64;
export const PLATE_GREEN: SignStyle = { bg: "#1e6b3a", fg: "#ffffff", logo: false };
// The whimsy city's: a street's name in plum on the butter board of its signal (whimsy-street.ts
// whimsySignal), and the town's own name in butter on the magenta board of its gate (whimsyGate), both
// hand-lettered.
export const PLATE_WHIMSY: SignStyle = { bg: "#fbe58a", fg: "#6a3a9a", logo: false, whimsy: true };
export const PLATE_WHIMSY_GATE: SignStyle = { bg: "#d83a9a", fg: "#fbe58a", logo: false, whimsy: true };
interface PlateJob { key: string; text: string; style: SignStyle; refs: number; baked: boolean }
export class PlateAtlas {
  readonly material = sharpMipmaps(centroidUV(new THREE.MeshBasicMaterial({ color: 0xffffff })));
  private canvas: { canvas: any; g: CanvasRenderingContext2D } | null = null;
  private texture: THREE.Texture | null = null;
  private free: number[] = [];
  private jobs = new Map<number, PlateJob>();
  private byKey = new Map<string, number>();
  private meshes = new Set<{ mesh: THREE.Mesh; slots: number[] }>();
  private uploads = new SlotUploads(PLATE_W, PLATE_H);
  constructor() { for (let i = PLATE_COLS * PLATE_ROWS - 1; i >= 0; i--) this.free.push(i); }
  // A slot showing `text` (shared with whoever already shows it); -1 when the atlas is full.
  get freeSlots() { return this.free.length; }
  acquire(text: string, style: SignStyle = PLATE_GREEN): number {
    const key = `${style.bg}|${style.fg}|${style.whimsy ? "whimsy" : ""}|${text}`, hit = this.byKey.get(key);
    if (hit !== undefined) { this.jobs.get(hit)!.refs++; return hit; }
    const slot = this.free.pop();
    if (slot === undefined) return -1;
    this.jobs.set(slot, { key, text, style, refs: 1, baked: false }); this.byKey.set(key, slot);
    return slot;
  }
  release(slot: number) {
    const j = this.jobs.get(slot);
    if (!j || --j.refs > 0) return;
    this.jobs.delete(slot); this.byKey.delete(j.key); this.free.push(slot);
  }
  uv(slot: number) {
    const x = (slot % PLATE_COLS) * PLATE_W, y = Math.floor(slot / PLATE_COLS) * PLATE_H, W = PLATE_COLS * PLATE_W, H = PLATE_ROWS * PLATE_H;
    return { u0: (x + 0.5) / W, u1: (x + PLATE_W - 0.5) / W, v0: 1 - (y + PLATE_H - 0.5) / H, v1: 1 - (y + 0.5) / H };
  }
  // A mesh of plates, shown once all its slots are drawn.
  attach(mesh: THREE.Mesh, slots: number[]) { const m = { mesh, slots }; this.meshes.add(m); this.refresh(m); return m; }
  detach(m: { mesh: THREE.Mesh; slots: number[] }) { this.meshes.delete(m); }
  private refresh(m: { mesh: THREE.Mesh; slots: number[] }) { m.mesh.visible = m.slots.every((k) => !!this.jobs.get(k)?.baked); }
  // On the first frame, as SignAtlas.warm: the atlas sent blank and its shader kept warm.
  warm(r: THREE.WebGLRenderer, parent: THREE.Object3D) {
    this.bake(0);
    if (!this.texture) return;
    this.texture.needsUpdate = true; r.initTexture(this.texture); keepMaterialWarm(parent, this.material);
  }
  bake(max = 6) {
    if (!canBakeTextures()) return;
    if (!this.canvas) {
      this.canvas = makeCanvas(PLATE_COLS * PLATE_W, PLATE_ROWS * PLATE_H);
      const tex = new THREE.Texture(this.canvas.canvas);
      // (Most plates are seen a few pixels high, about a tenth of their slot: without mipmaps their lettering sparkles as the camera moves.)
      tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
      this.texture = tex; this.material.map = tex; this.material.needsUpdate = true;
    }
    let n = 0;
    for (const [slot, j] of this.jobs) {
      if (j.baked) continue;
      if (n++ >= max) break;
      const g = this.canvas.g, x = (slot % PLATE_COLS) * PLATE_W, y = Math.floor(slot / PLATE_COLS) * PLATE_H;
      g.save(); g.beginPath(); g.rect(x, y, PLATE_W, PLATE_H); g.clip();
      g.fillStyle = j.style.bg; g.fillRect(x, y, PLATE_W, PLATE_H);
      g.fillStyle = j.style.fg;
      if (j.style.whimsy) whimsyLetters(g, j.text, x + PLATE_W / 2, y + PLATE_H / 2 + 1, PLATE_W - 16, 24);
      // (It has no border: a border's white, averaged into the mipmaps, turns a distant plate pale.)
      else fitAtlasText(g, j.text, x + PLATE_W / 2, y + PLATE_H / 2 + 1, PLATE_W - 16, 21);
      g.restore();
      this.uploads.drew(x, y);
      j.baked = true;
    }
    if (n) { this.uploads.flush(this.texture!, this.canvas.canvas, PLATE_ROWS * PLATE_H); for (const m of this.meshes) this.refresh(m); }
  }
}
export const plateAtlas = new PlateAtlas();
// A set of plates being built (a chunk's, a road segment's): their quads and slots.
export class PlateSet {
  readonly quads: Quad[] = []; readonly slots: number[] = [];
  // A plate reading `text`, w x h, centred at (x, y, z), facing rotY (Quad's convention).
  put(text: string, x: number, y: number, z: number, w: number, h: number, rotY: number, style: SignStyle = PLATE_GREEN) {
    const k = plateAtlas.acquire(text, style);
    if (k < 0) return;
    this.slots.push(k);
    this.quads.push({ x, y, z, w, h, rotY, ...plateAtlas.uv(k) });
  }
  // Its mesh (or null), how high its highest plate is, and how to let it go.
  build(): { mesh: THREE.Mesh; tall: number; dispose: () => void } | null {
    if (!this.quads.length) return null;
    const mesh = new THREE.Mesh(quadGeometry(this.quads), plateAtlas.material), m = plateAtlas.attach(mesh, this.slots), slots = this.slots.slice();
    return { mesh, tall: Math.max(...this.quads.map((q) => q.h)), dispose: () => { for (const k of slots) plateAtlas.release(k); plateAtlas.detach(m); } };
  }
  // (Nothing built after all: give the slots back.)
  discard() { for (const k of this.slots) plateAtlas.release(k); }
}

// ---- marquee ----------------------------------------------------------------------------------
// One strip of LED-style text that scrolls across every marquee in the city.
const MARQUEE_TEXT = "  ★  FROG WEEK IS NEXT WEEK  ★  ADDITIONAL TEETH AVAILABLE  ★  RESPECT THE PROBLEM  ★  EXTREME OWNERSHIP  ★  " +
  "TEAMWORK MAKES THE DREAM WORK  ★  LIVE ABOVE THE LINE  ★  NOW SHOWING: BATON'S NEXT TOP MODEL  ★  BELLE IS A GOOD DOG  ★  " +
  "RED PANDA v CAPYBARA: THE REMATCH  ★  TICKR: 49,152 PIXELS OF JOY";
class Marquee {
  readonly material = sharpMipmaps(new THREE.MeshBasicMaterial({ color: 0x120800 }));   // dark until drawn
  private texture: THREE.Texture | null = null;
  // On the first frame, as SignAtlas.warm.
  warm(r: THREE.WebGLRenderer, parent: THREE.Object3D) {
    this.update(0);
    if (!this.texture) return;
    r.initTexture(this.texture); keepMaterialWarm(parent, this.material);
  }
  update(t: number) {
    if (!this.texture) {
      if (!canBakeTextures()) return;
      const { canvas, g } = makeCanvas(2048, 32);
      g.fillStyle = "#120800"; g.fillRect(0, 0, 2048, 32);
      g.fillStyle = "#ffb000"; g.font = "bold 22px sans-serif"; g.textBaseline = "middle"; g.textAlign = "left";
      const w = g.measureText(MARQUEE_TEXT).width, scale = Math.min(1, 2040 / w);
      g.save(); g.scale(scale, 1); g.fillText(MARQUEE_TEXT, 4 / scale, 17); g.restore();
      const tex = new THREE.Texture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
      tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
      tex.repeat.set(0.18, 1); tex.needsUpdate = true;
      this.texture = tex; this.material.map = tex; this.material.color.setHex(0xffffff); this.material.needsUpdate = true;
    }
    this.texture.offset.x = (t * 0.018) % 1;
  }
}
export const marquee = new Marquee();

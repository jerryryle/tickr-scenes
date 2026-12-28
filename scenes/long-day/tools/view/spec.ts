// The viewer's shot list (tools/view.ts), parsed from VIEW with nothing rendered, so that
// tools/viewplan.ts can count and label the shots for make before the scene runs.
//
// A **shot** is one subject seen from one camera, held for a second as a still, or for `secs`
// seconds in a video. VIEW is a list of shots separated by ";". Each is a subject's name, its
// parameters as key=value words, and after a "|" its label:
//
//   pylon az=40 d=40 | the tower; cow coat=1 graze=1; drive piece=bridge az=-128 d=14
//
// A name that is a **preset** (a named list of shots, PRESETS) stands for its shots, each given
// the parameters written after the preset's name too (so `roadside night=1` is every roadside
// shot at night). A model subject given no camera (no az, top or cam) is shown from VS_VIEWS'
// four sides, unless it is one of the subjects shown once (VS_SINGLE). The keys every subject
// reads are VS_CAMERA's and VS_SHARED's; a subject's own are listed with it (tools/view/*.ts).
import { PRESETS_DRIVE, SINGLE_DRIVE } from "./presets-drive.ts";
import { PRESETS_MODELS, SINGLE_MODELS } from "./presets-models.ts";
import { PRESETS_VICTORIAN, SINGLE_VICTORIAN } from "./presets-victorian.ts";
import { PRESETS_WHIMSY, SINGLE_WHIMSY } from "./presets-whimsy.ts";
import { PRESETS_POPUP, SINGLE_POPUP } from "./presets-popup.ts";
import { PRESETS_FALLS } from "./presets-falls.ts";
import { PRESETS_SKETCH } from "./presets-sketch.ts";

export interface ShotSpec { subject: string; params: Record<string, string>; label: string; secs: number }

// Every preset, by name: each a list of shot lines.
export const PRESETS: Record<string, string[]> = { ...PRESETS_DRIVE, ...PRESETS_MODELS, ...PRESETS_VICTORIAN, ...PRESETS_WHIMSY, ...PRESETS_POPUP, ...PRESETS_FALLS, ...PRESETS_SKETCH };
// The camera's keys: its angle round the subject in degrees (0 from the subject's front, its +x;
// 90 from its left, -z), its distance, its height over the subject's middle, the point it looks
// at (lx, ly, lz from the middle), its field of view; `top` straight down from that height; `cam`
// one of the subject's own named views.
export const VS_CAMERA = ["az", "d", "h", "lx", "ly", "lz", "fov", "top", "cam"];
// Keys every shot reads: `night` (lamps lit, the sun down), `secs` (how long the shot lasts in a
// video), `t` (the moment of the subject's motion it shows as a still).
export const VS_SHARED = ["night", "secs", "t"];
// The sides a model is shown from when its shot names no camera: [label, az, height over its
// middle in its radii].
const VS_VIEWS: [string, number, number][] = [["front quarter", 35, 0.45], ["side", 90, 0.3], ["rear quarter", 145, 0.45], ["above", 60, 1.6]];
// The subjects shown once when their shot names no camera: those that draw themselves or set
// their own camera (each area lists its own beside its presets).
const VS_SINGLE = new Set([...SINGLE_DRIVE, ...SINGLE_MODELS, ...SINGLE_VICTORIAN, ...SINGLE_WHIMSY, ...SINGLE_POPUP]);

function vsParse(line: string, extra: Record<string, string>, label: string | null): ShotSpec[] {
  const [body, lab] = line.split("|");
  const words = body.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const name = words[0], params: Record<string, string> = {};
  for (const w of words.slice(1)) {
    const i = w.indexOf("=");
    if (i < 0) params[w] = "1"; else params[w.slice(0, i)] = w.slice(i + 1);
  }
  Object.assign(params, extra);
  const own = (lab ?? "").trim() || null;
  if (PRESETS[name]) return PRESETS[name].flatMap((l) => vsParse(l, params, own ? `${own}: ` : null));
  const prefix = label ?? "", base = own ?? words.join(" ");
  const secs = Number(params.secs ?? 3);
  if (!VS_SINGLE.has(name) && !("az" in params || "top" in params || "cam" in params)) {
    return VS_VIEWS.map(([side, az, up]) => ({ subject: name, params: { ...params, az: String(az), up: String(up) }, label: `${prefix}${base}, ${side}`, secs }));
  }
  return [{ subject: name, params, label: prefix + base, secs }];
}
// The shots VIEW lists.
export function viewShots(view: string): ShotSpec[] {
  return view.split(";").flatMap((l) => vsParse(l, {}, null));
}

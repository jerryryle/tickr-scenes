// The viewer's plan (make view; tools/view.ts): from VIEW, with nothing rendered, how long the
// render runs, and once it has, the frames labelled and put together.
//   node viewplan.mjs secs '<VIEW>' <video 0|1>          prints the seconds to render
//   node viewplan.mjs finish '<VIEW>' <video 0|1> <frames dir> <out dir>
// finish writes <out>/view.png, every shot's still with its label under it, two across at twice
// the board's size; or with video, <out>/view.mp4 at 10 frames a second, each frame labelled
// with its shot. (It needs ImageMagick and ffmpeg.)
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { viewShots } from "./view/spec.ts";

const VP_FONT = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"].find((f) => fs.existsSync(f));
const [vpCmd, vpView, vpVideo, vpFrames, vpOut] = process.argv.slice(2);
const vpShots = viewShots(vpView), vpIsVideo = vpVideo === "1";
const vpLen = vpShots.reduce((t, s) => t + (vpIsVideo ? s.secs : 1), 0);

// A frame with its label in a strip under it, at `scale` times the board's size. (The strip is an
// even height: the video's encoder takes only even sizes.)
function vpLabel(src: string, dst: string, label: string, scale: number) {
  execFileSync("magick", [src, "-filter", "point", "-resize", `${scale * 100}%`, "-gravity", "south", "-background", "black", "-fill", "white",
    ...(VP_FONT ? ["-font", VP_FONT] : []), "-pointsize", String(11 * scale), "-splice", `0x${16 * scale}`, "-annotate", `+0+${2 * scale}`, label, dst]);
}
const vpFrameAt = (dir: string, t: number) => path.join(dir, `t-${t.toFixed(3)}.png`);

if (vpCmd === "secs") console.log(vpLen);
else if (vpCmd === "finish") {
  // (No frames: the scene failed, and its error is above.)
  if (!fs.existsSync(vpFrameAt(vpFrames, 0))) { console.error("view: the scene rendered nothing (its error is above)"); process.exit(1); }
  const tmp = path.join(vpOut, "labelled");
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  if (!vpIsVideo) {
    const files = vpShots.map((s, i) => { const f = path.join(tmp, `${String(i).padStart(4, "0")}.png`); vpLabel(vpFrameAt(vpFrames, i), f, `${i}: ${s.label}`, 2); return f; });
    const rows: string[] = [];
    for (let i = 0; i < files.length; i += 2) {
      const row = path.join(tmp, `row${i}.png`);
      execFileSync("magick", [files[i], ...(files[i + 1] ? [files[i + 1]] : ["-size", "768x288", "xc:black"]), "+append", row]);
      rows.push(row);
    }
    execFileSync("magick", [...rows, "-append", path.join(vpOut, "view.png")]);
    console.log(`view -> ${path.join(vpOut, "view.png")}`);
  } else {
    // (Every frame the render wrote, in order of its time, labelled with the shot it falls in.)
    const times = fs.readdirSync(vpFrames).filter((f) => /^t-[\d.]+\.png$/.test(f)).map((f) => Number(f.slice(2, -4))).sort((a, b) => a - b);
    let t0 = 0, k = 0;
    const starts = vpShots.map((s) => { const a = t0; t0 += s.secs; return a; });
    times.forEach((t, n) => {
      while (k + 1 < starts.length && starts[k + 1] <= t + 1e-6) k++;
      vpLabel(vpFrameAt(vpFrames, t), path.join(tmp, `${String(n).padStart(5, "0")}.png`), vpShots[k].label, 3);
    });
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "10", "-i", path.join(tmp, "%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", path.join(vpOut, "view.mp4")]);
    console.log(`view -> ${path.join(vpOut, "view.mp4")}`);
  }
}

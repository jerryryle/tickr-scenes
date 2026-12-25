// The building viewer's sheets (make buildings; tools/buildings.ts): its stills, each labelled with the
// building it shows, two across and twelve to a sheet.
//   node buildingsheet.mjs <the render's log> <frames dir> <out dir>
// It writes <out>/sheet00.png and on, and <out>/list.txt with a line for each building. (It needs ImageMagick.)
const bsProc = (globalThis as any).process, bsFs = bsProc.getBuiltinModule("node:fs"), bsPath = bsProc.getBuiltinModule("node:path");
const bsExec = bsProc.getBuiltinModule("node:child_process").execFileSync;
const BS_PAGE = 12, BS_FONT = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"].find((f) => bsFs.existsSync(f));

const [bsLog, bsFrames, bsOut]: string[] = bsProc.argv.slice(2), bsText: string = bsFs.readFileSync(bsLog, "utf8");
const bsShown = [...bsText.matchAll(/building: (\d+) (.*)/g)].map(([, n, label]) => ({ file: bsPath.join(bsFrames, `t-${Number(n)}.000.png`), label: `${n} ${label}` }));
if (!bsShown.length) { console.error(bsText.trim().split("\n").slice(-8).join("\n")); bsProc.exit(1); }
bsFs.writeFileSync(bsPath.join(bsOut, "list.txt"), bsShown.map((o) => o.label).join("\n") + "\n");
for (let i = 0; i < bsShown.length; i += BS_PAGE) {
  const page = bsShown.slice(i, i + BS_PAGE).filter((o) => bsFs.existsSync(o.file)), out = bsPath.join(bsOut, `sheet${String(i / BS_PAGE).padStart(2, "0")}.png`);
  bsExec("magick", ["montage", ...(BS_FONT ? ["-font", BS_FONT] : []), "-pointsize", "15", "-tile", "2x", "-geometry", "768x256+3+2", "-filter", "point", ...page.flatMap((o) => ["-label", o.label, o.file]), out]);
}
console.log(`${bsShown.length} buildings -> ${bsOut}/sheet*.png`);

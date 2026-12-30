// Per run: a held view's timings by triangle count, or a drive's over all its seconds.
import fs from "node:fs";
for (const f of process.argv.slice(2)) {
  const L = [...fs.readFileSync(f, "utf8").matchAll(/PERF t=(\d+) fps=(\d+) ms=([\d.]+) p90=([\d.]+) max=(\d+) wait=([\d.]+) draws=(\d+)\S* tris=(\d+)\/(\d+) links=(\d+).*over33=(\d+)/g)].map((m) => m.slice(1).map(Number));
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], n = f.split("/").pop();
  if (/^sh?s?(day|night)|^s(day|night)/.test(n)) { const by = {}; for (const r of L) if (r[0] >= 10 && r[7] === r[8]) (by[r[7]] ??= []).push(r);
    for (const [t, R] of Object.entries(by)) if (R.length > 2) console.log(n, `${t} tris, ${R[0][6]} draws: ${med(R.map((r) => r[2]))} ms (p90 ${med(R.map((r) => r[3]))}), gpu wait ${med(R.map((r) => r[5]))}, ${R.length} s`); }
  else { const D = L.filter((r) => r[0] >= 3), fr = D.reduce((a, r) => a + r[1], 0); console.log(n, `${D.length} s: median second ${med(D.map((r) => r[2]))} ms, worst second's p90 ${Math.max(...D.map((r) => r[3]))}, most tris ${Math.max(...D.map((r) => r[8]))}, draws ${Math.max(...D.map((r) => r[6]))}, frames over 33 ms ${D.reduce((a, r) => a + r[10], 0)}/${fr}, slowest ${Math.max(...D.map((r) => r[4]))}`); }
}

import fs from "node:fs";
const L=fs.readFileSync(process.argv[2],"utf8").split("\n").filter(l=>l.includes("BENCH {")).map(l=>JSON.parse(l.slice(l.indexOf("{"))));
console.log("case".padEnd(34),"draws tris   work50 work90 max | cpu gpu read | poseC restC poseG restG | fps  first");
for(const r of L)console.log(r.case.padEnd(34),String(r.draws).padStart(4),String(r.tris).padStart(7),...[r.work.p50,r.work.p90,r.work.max].map(x=>x.toFixed(1).padStart(6)),"|",...[r.cpu.p50,r.gpu.p50,r.read.p50].map(x=>x.toFixed(1).padStart(5)),"|",...[r.poseCpu,r.restCpu,r.poseGpu,r.restGpu].map(x=>String(x).padStart(5)),"|",r.fps,r.firstFrameMs);
for(const r of L)if(r.programs)for(const p of r.programs)console.log(r.case.split("/")[0].padEnd(18),p.name.padEnd(30),"link",p.linkMs,"first",p.firstDrawMs,"chars",p.fragChars);

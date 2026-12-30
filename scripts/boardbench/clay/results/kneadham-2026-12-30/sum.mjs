import fs from "node:fs"; const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
console.log("run seconds median p90med p90worst max tris(med/max) draws(max) links over33/frames");
for(const n of ["nslabd","nslabn","npind","ncoiln","nind","ninn","nland","njam"]){const T=fs.readFileSync(process.argv[2]+"/"+n+".log","utf8");
const L=[...T.matchAll(/PERF t=(\d+) fps=(\d+) ms=([\d.]+) p90=([\d.]+) max=(\d+) wait=([\d.]+) draws=(\d+)\S* tris=(\d+)\/(\d+) links=(\d+).*over33=(\d+)/g)].map(m=>m.slice(1).map(Number)).filter(r=>r[0]>=15);
console.log(n,L[0]?.[0]+"-"+L.at(-1)?.[0],med(L.map(r=>r[2])),med(L.map(r=>r[3])),Math.max(...L.map(r=>r[3])),Math.max(...L.map(r=>r[4])),med(L.map(r=>r[7]))+"/"+Math.max(...L.map(r=>r[8])),Math.max(...L.map(r=>r[6])),L.reduce((a,r)=>a+r[9],0),L.reduce((a,r)=>a+r[10],0)+"/"+L.reduce((a,r)=>a+r[1],0));}

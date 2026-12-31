// Writes a copy of test/coplanar.ts that looks for faces sharing a plane in Otherwise's building types, which no city needs to hold yet. tools/surrealsheet.mk
// surrealflat runs it: each type in several models on a lot of its own, facing each way, with each of its moving parts apart, and then the Rows wall to wall.
import { readFileSync, writeFileSync } from "node:fs";
const [, , out] = process.argv;
let t = readFileSync("test/coplanar.ts", "utf8").replaceAll('from "../', 'from "../../');
const put = (from, to) => { if (t.split(from).length !== 2) throw new Error(`surrealflat: test/coplanar.ts no longer holds, once: ${from}`); t = t.replace(from, () => to); };
put('import * as THREE from', `import { SURREAL_TYPES } from "../../src_world/designs/surreal/houses.ts";
import { SURREAL_DOORS, SURREAL_INK, SURREAL_ROOFS } from "../../src/kit/surreal.ts";
import { drawBuilding } from "../../src/streetbuild.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { mulberry32 } from "../../src/rng.ts";
import * as THREE from`);
put('  } else if (what === "models") {', `  } else if (what === "types") {
    setCityStyle(STYLES.victorian, null);
    const names = Object.keys(SURREAL_TYPES).filter((n) => !argv[0] || argv[0].split(",").includes(n)), lay = (type: string, i: number, a0: number, flank: string[], side: number) => {
      const T = SURREAL_TYPES[type], q = (i % 5) / 4, w = T.width[0] + (T.width[1] - T.width[0]) * q, corner = T.corner === "only", E = T.entries?.[i % T.entries.length], paints = [SURREAL_INK.rose, SURREAL_INK.putty, SURREAL_INK.blue];
      const s = new Batch(), b = { side, a0, a1: a0 + w, n0: 0.4, d: T.depth[0] + (T.depth[1] - T.depth[0]) * q, type, year: 1911, floors: Math.round(T.floors[0] + (T.floors[1] - T.floors[0]) * q), model: 11 + i * 17, mat: i % 2 ? "stucco" : "brick", wall: paints[i % 3], trim: SURREAL_INK.chalk, accent: SURREAL_DOORS[i % 3], roof: SURREAL_ROOFS[i % 3],
        door: corner ? a0 + 1.65 : a0 + w * (T.mid ? 0.5 : i % 2 ? 0.25 : 0.75), flank: corner ? [flank[0], "street"] : flank, shop: T.shop ? 1 : 0, done: [], ...(E ? { entry: E.e } : {}) };
      drawBuilding(b as any, s, s, mulberry32(b.model)); return { s, w };
    };
    for (const type of names) {
      const tris: Tri[] = []; let parts = 0;
      for (let i = 0; i < 10; i++) {
        const { s } = lay(type, i, 40, i % 3 === 0 ? ["party", "party"] : i % 3 === 1 ? ["gap", "gap"] : SURREAL_TYPES[type].corner === "may" ? ["gap", "street"] : ["party", "gap"], i % 4), moving = s.takeMoving(), m = s.build(mat.solid)!; m.position.set(i * 200, 0, 0); trianglesOf(m, tris);
        // (The gateway and the mill are pictures whose faces the vertex shader sets at depths of their own.)
        if (type !== "roadgateway" && type !== "mirrormill") for (const p of moving) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p.pos.slice(9), 3)); g.setAttribute("color", new THREE.BufferAttribute(p.col.slice(9), 3)); const o = new THREE.Mesh(g, mat.solid); o.name = "moving"; o.position.set(i * 200, 300, 500 + 80 * parts++); trianglesOf(o, tris); }
      }
      sweep(tris, type, clashes); console.log(\`\${type}: 10 buildings, \${tris.length} triangles\`);
    }
    const row = names.filter((n) => SURREAL_TYPES[n].corner !== "only"), tris: Tri[] = []; let x = 0;
    const line: [string, number][] = [];
    // (Three rows mixed, and then every type beside itself at the same height and in another colour.)
    for (let k = 0; k < 3; k++) row.forEach((_, j) => line.push([row[(j * (k + 1) + k) % row.length], j + k])); for (const n of row) for (const i of [0, 5, 10, 4, 9, 14]) line.push([n, i]);
    for (const [n, i] of line) { const { s, w } = lay(n, i, 0, ["party", "party"], 0); s.takeMoving(); const m = s.build(mat.solid)!; m.position.x = x; x += w; trianglesOf(m, tris); }
    sweep(tris, "row", clashes);
  } else if (what === "models") {`);
put("const parts: string[] = [];", 'const parts: string[] = ["types"];');
put('if (ONLY >= 0 || DETAIL || proc.env.COPLANAR_SERIAL) for', 'if (parts.length = 1) for');
writeFileSync(out, t);

// Test: a material whose finish is turned on and off (clay.ts applyClay, popup-craft.ts applyCraftPaper, both gated) gives its
// two programs the same uniforms. three.js keeps only the last compiled program's uniforms for both, and a program drawn
// without its own draws nothing. (The preview compiles in another order than the board does, so its renders can miss this.)
import * as THREE from "three@0.187.0";
import { applyClay } from "../src/clay.ts";
import { applyCraftPaper, PCF } from "../src/city-popup/popup-craft.ts";

const fails: string[] = [];
const finishes: [name: string, define: string, apply: (m: THREE.Material) => void][] = [
  ["clay", "CLAY", (m) => applyClay(m, false, true)],
  ["paper", "PCF_PAPER", (m) => applyCraftPaper(m, PCF.on, true)],
];
for (const [name, define, apply] of finishes) {
  const m = new THREE.MeshLambertMaterial(); apply(m);
  const [off, on] = [{}, { [define]: "" }].map((defines) => {
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.defines = defines; m.onBeforeCompile(sh as any, null as any);
    return sh;
  });
  if (off.fragmentShader === on.fragmentShader) fails.push(`${name}: ${define} doesn't turn the finish on`);
  if (!Object.keys(on.uniforms).length) fails.push(`${name}: the finish has no uniforms`);
  for (const u of Object.keys(on.uniforms)) if (!(u in off.uniforms)) fails.push(`${name}: the program without the finish leaves out ${u}`);
}
for (const f of fails) console.log(f);
console.log(fails.length ? "FAIL" : "ok");
if (fails.length) (globalThis as any).process.exit(1);

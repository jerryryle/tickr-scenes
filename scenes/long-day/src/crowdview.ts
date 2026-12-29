// The figures the crowd draws into (crowd.ts CrowdFigures): one set for the people about, one for
// the vignettes and one for the clowns. Main makes them and hands them to the crowd's draw each frame.
import * as THREE from "three@0.187.0";
import { Figures } from "./figure.ts";
import { CLOWN_POP_CAR } from "./clowns.ts";
import type { CrowdFigures } from "./crowd.ts";

export class CrowdView implements CrowdFigures {
  readonly people: Figures;
  readonly vig: Figures;
  readonly clowns: Figures;
  // `props` takes boxes too big to be part of a person (the vignettes' food truck, couch and the
  // like), which the driver spotlight thins while the people stay solid (Figures.bigMesh). The
  // people's cap holds the busiest street's 26 people, each at the most boxes a person takes (a
  // pop-up doll's), with their dogs, and the 32 on Overpost's decks (crowd.ts PED_DECKS), who take up to
  // 999 (test/scififeet.ts).
  constructor(scene: THREE.Scene, material: THREE.Material, props: THREE.Material | null = null, cap = 1600) {
    this.people = new Figures(scene, material, cap, 0, props && { material: props, cap: 32 });
    this.vig = new Figures(scene, material, 2400, 48, props && { material: props, cap: 64 });
    this.clowns = new Figures(scene, material, 1400, CLOWN_POP_CAR);   // (the glow mesh is their confetti's)
    this.clowns.costumes = false;   // (clowns are in costume already)
  }
}

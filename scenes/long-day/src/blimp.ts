// The blimp over every city (and the storybook city's balloon in its place), as street life steps
// it with the journey (life.ts StreetLife); ambient.ts draws it. It drifts east high overhead and
// reappears upwind once it is well past.
import { SIM_DT } from "./sim.ts";

export class Blimp {
  x = NaN; z = 0; px = NaN;   // where it is (x, z) and where it was a step ago (px); x is NaN before its first step
  reset() { this.x = this.px = NaN; }
  step(focus: { x: number; z: number }, simTime: number) {
    this.px = this.x;
    if (Number.isNaN(this.x) || this.x - focus.x > 260) { this.x = this.px = focus.x - 240; this.z = focus.z + 60 + (Math.sin(simTime) * 40); }
    this.x += SIM_DT * 4.5;
  }
  save() { return Number.isNaN(this.x) ? null : [this.x, this.z, this.px]; }
  load(o: number[] | null) { if (o) [this.x, this.z, this.px] = o; else this.reset(); }
}

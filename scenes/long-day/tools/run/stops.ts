// The stops a test plays from a visit with its stops written down (visits.ts VisitSpec `stops`): a
// watch over a journey that counts the dwells it finishes, a depart's aside, and says when the
// visit's first `n` are done, the visit is over, or `cap` seconds of it have gone.
import type { Journey } from "../../src/journey.ts";

export class StopWatch {
  done = 0;
  private dwelling = false;
  private depart = false;
  constructor(readonly j: Journey, readonly n: number, readonly cap = 3600) {}
  // After each step.
  see() {
    const st = this.j.st;
    if (st.mode === "dwell" && !this.dwelling) { this.dwelling = true; this.depart = st.stops[0]?.kind === "depart"; }
    else if (st.mode !== "dwell" && this.dwelling) { this.dwelling = false; if (!this.depart) this.done++; }
  }
  get over() { const st = this.j.st; return this.done >= this.n || st.city !== 0 || st.simTime >= this.cap; }
}

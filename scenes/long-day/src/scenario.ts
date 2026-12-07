// A scenario: a situation set up exactly, to test or to film (docs/scenario-refactor-plan.md, "The
// scenario value"). The named ones are in scenarios.ts; tools/run.ts builds one from its run spec,
// and simrun.ts plays one headless. The type lives apart from the data, because flatten bundles a
// module imported for its types too, and the board build (longday.ts) needs only the type.
import type { VisitSpec } from "./visits.ts";
import type { StartFrame, Journey } from "./journey.ts";
import type { StreetLife } from "./life.ts";

// How a pinned scenario's frame is recaptured (make capture, tools/capture.ts): a board start line
// and a moment in the board's local time, as make replay takes them, or a seed and a journey time
// for a journey with no clock, as most tests play.
export type FrameRecipe = { line: string; at: string } | { seed: number; at: number };
// A pinned start frame as make capture writes it (src/pinned.ts): the recipe it is recaptured
// from, and the seed, visits and clock it was taken with, which a scenario spreads into itself.
export interface Pinned { recipe: FrameRecipe; seed: number; visits: Record<number, VisitSpec>; clock?: string; frame: StartFrame }
// What a pinned scenario must come to within `within` seconds of its frame (test/frames.ts), so a
// recapture that no longer reaches its situation fails.
export interface FrameExpect { what: string; within: number; holds: (j: Journey, life: StreetLife) => boolean }

export interface Scenario {
  note?: string;
  seed?: number;                          // (the journey's seed, which draws whatever the specs leave out)
  visits?: Record<number, VisitSpec>;     // (given visits play from journey time 0)
  // Where it starts: `at` seconds into the journey, or `lead` seconds (5 by default) before the
  // dwell at visit 0's stop `stop` (0, the first) begins. By default, journey time 0.
  start?: { at?: number; stop?: number; lead?: number };
  // The wall clock at journey time 0: an ISO date-time with its UTC offset, then a space and its
  // time zone ("2026-12-06T12:00:00-08:00 America/Los_Angeles"). It sets the date the sun and an
  // unspecified visit's season follow. By default, the machine's clock.
  clock?: string;
  // The place traffic spawns round, for a shot of a far junction: a block as "block bx,bz", or a
  // point as "x,z". By default, the truck.
  focus?: string;
  // The hour of day at the start (simrun.ts startTime): visit 0's arrival hour is solved for it.
  hour?: number;
  // A pinned start frame (journey.ts StartFrame), loaded in place of the run-up: the scenario starts at
  // its moment. It is written by make capture from `recipe`, with the visits it was taken in, and
  // excludes `start` and `hour`.
  frame?: StartFrame;
  recipe?: FrameRecipe;
  expect?: FrameExpect;
}

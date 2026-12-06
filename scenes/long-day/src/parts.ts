// The scene's parts that main.ts makes in its setup and the modules it is split into share: the
// themes (theme.ts) and the test renders' camera views (testviews.ts). Each field is read when it
// is used, since main.ts swaps the trucks at a Ryder lot.
import * as THREE from "three@0.187.0";
import type { Engine } from "./engine.ts";
import type { Backdrop } from "./backdrop.ts";
import type { Atmosphere } from "./atmosphere.ts";
import type { Journey } from "./journey.ts";
import type { Truck } from "./truck.ts";
import type { Traffic } from "./traffic.ts";
import type { TrafficView } from "./trafficview.ts";
import type { Crowd } from "./crowd.ts";
import type { Ambient } from "./ambient.ts";
import type { Monorail } from "./monorail.ts";
import type { Crew } from "./crew.ts";
import type { ChunkStreamer } from "./chunks.ts";

// A part of the presentation that carries state from tick to tick (main.ts presSave). It saves that
// state into a record of plain data, filling `into` again in place when given one (the frame's
// part-tick saves every frame), and loads such a record back.
export interface PresPart<S> {
  save(into?: S): S;
  load(s: S): void;
}

export interface SceneParts {
  readonly engine: Engine;
  readonly backdrop: Backdrop;
  readonly atmosphere: Atmosphere;
  readonly journey: Journey;
  readonly truck: Truck;
  readonly other: Truck | null;
  readonly traffic: Traffic;
  readonly trafficView: TrafficView;
  readonly crowd: Crowd;
  readonly ambient: Ambient;
  readonly monorail: Monorail;
  readonly crew: Crew;
  readonly streamer: ChunkStreamer;
  // The point the view distance and the driver spotlight are taken from (main.ts placeCamera sets it).
  readonly focus: THREE.Vector3;
  // How far the world has moved from the journey's coordinates (main.ts rebase).
  worldOffset(): [number, number];
}

// A drive on a world road (world.ts WorldRoad) by id and direction, for the tests and tools that
// look at one road: the drive out of a first visit to the road's near city, to its far city by that
// road, as the journey builds it, with its motion from a standing start. `back` drives it from its
// b end to its a end. `spec` sets the drive's events (visits.ts DriveSpec), and `season` and
// `weather` both cities' (autumn and clear by default). `visit` is the journey's visit the drive leaves (0 by default):
// the road's scenery is dressed by it.
import { readConfig } from "../../src/env.ts";
import { Journey } from "../../src/journey.ts";
import type { CountryRoad } from "../../src/country.ts";
import type { DriverProbes } from "../../src/cityprobes.ts";
import type { DriveSpec } from "../../src/visits.ts";
import type { Season, WeatherKind } from "../../src/climate.ts";
import { WORLD_ROADS } from "../../src/world-roads.ts";

export function worldDrive(id: string, back: boolean, opts: { spec?: DriveSpec; probes?: DriverProbes; season?: Season; weather?: WeatherKind; visit?: number } = {}): CountryRoad {
  const { spec, probes, season = "autumn", weather = "clear", visit: n = 0 } = opts;
  const r = WORLD_ROADS.find((x) => x.id === id);
  if (!r) throw new Error(`no world road ${id}`);
  const from = back ? r.b.city : r.a.city, to = back ? r.a.city : r.b.city;
  const j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, season, { visits: { [n]: { city: from, season, weather, driveOut: spec }, [n + 1]: { city: to, arriveBy: id, season, weather } }, probes });
  const road = j.makeExitRoad(n, j.visits.of(n + 1).arrive.out, 0, "box16");
  road.setMotion(road.fitDuration(road.plannedSeconds, 0, 0), 0, 0);
  return road;
}

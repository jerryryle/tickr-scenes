// The day's clock, apart from the sky so the journey can keep the hours headless: the hour at a
// time of a run, the sun's day for its date, and how far the lamps are on (atmosphere.ts draws the
// sky from them, journey.ts hourAt keeps the hours the street life goes by).
import * as THREE from "three@0.187.0";
import type { Config } from "./env.ts";
import type { WeatherMix } from "./climate.ts";

// Hours (0..24) at time t of a run whose clock read wall0 at time 0, as its time-of-day setting
// gives them (the journey's clock, journey.ts hourAt; tools/replay.ts works out a board's hours too).
export function clockHour(timeOfDay: Config["timeOfDay"], wall0: number, t: number) {
  switch (timeOfDay) {
    case "day": return 12.5;
    case "dusk": return sunTimes(wall0).set - 0.1;
    case "night": return 23;
  }
  const d = new Date(wall0 + t * 1000);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}
// Sunrise and sunset for the date at wall0 (a mid-latitude day: about 9.5 h in December, 14.5 h
// in June), and the sun's highest elevation.
export function sunTimes(wall0: number) {
  const now = new Date(wall0);
  const doy = (now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000;
  const k = Math.cos(2 * Math.PI * (doy - 172) / 365);
  const len = 12 + 2.5 * k, noon = 12.6 + (k > 0 ? 0.5 : 0);   // summer time pushes noon later
  return { rise: noon - len / 2, set: noon + len / 2, max: 0.75 + 0.2 * k };
}

// The sun's elevation at hour h on the date at wall0, as a sine: up through the day, down through
// the night.
export function elevationAt(wall0: number, h: number) {
  const { rise, set, max } = sunTimes(wall0);
  return h >= rise && h <= set ? Math.sin(Math.PI * (h - rise) / (set - rise)) * max
    : -Math.sin(Math.PI * (((h - set + 24) % 24) / (24 - (set - rise)))) * 0.6;
}
// NIGHT_GLOW at hour h in `weather`: the night, or a dark day of rain or fog. (The vignettes ask
// it of the journey's clock, journey.ts glowAt.)
export function glowAt(wall0: number, h: number, weather: WeatherMix) {
  const e = elevationAt(wall0, h), dayK = THREE.MathUtils.smoothstep(e, -0.06, 0.2), night = 1 - THREE.MathUtils.smoothstep(e, -0.08, 0.06);
  return Math.max(night, 0.5 * weather.cloud * (1 - dayK * 0.6) * (weather.rain + weather.fog > 0.5 ? 1 : 0));
}

// The clock that Overpost's people (folk.ts), its scenes beside the route (life.ts) and its buildings' moving parts (moving.ts) are
// drawn by: the scene's time, within an hour, so that a shader can read it. longday.ts sets it before it draws the crowd.
export const PL_HOUR = 3600;   // s
export const PL_CLOCK = { value: 0 };   // (in hours)
export function plSetClock(t: number) { PL_CLOCK.value = ((t % PL_HOUR) + PL_HOUR) % PL_HOUR / PL_HOUR; }
export const plNow = () => PL_CLOCK.value * PL_HOUR;

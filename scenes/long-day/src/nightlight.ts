// The uniforms the materials share: how far the lit windows and streetlights are on, the vehicles'
// lamps, and the street's clock. The frame sets them (atmosphere.ts, longday.ts); the facades, signs,
// signals and vehicles read them. They live apart from atmosphere.ts so that those modules can read
// them without importing it.

export const NIGHT_GLOW = { value: 0 };     // facade material: lit windows and streetlights (0..1)
export const CITY_GLOW = { value: 0 };      // the least of it that the city's look asks for now (styles.ts CityStyle `glow`), which also lights its landmarks and skyline (0..1)
// Vehicle lamps after dark: geometry tagged aux.z -3 (headlamps) and -4 (tail lamps) glows in
// any material given this, by LAMPS_ON (0..1, set each frame).
export const LAMPS_ON = { value: 0 };
// The street's clock in seconds, wrapped (signallamps.ts setSignalTime): the signals, the neon and
// the facades' video panels run on it.
export const SIGNAL_TIME = { value: 0 };

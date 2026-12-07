// The night's two shared uniforms: lit windows and streetlights, and vehicle lamps. The frame sets
// them (atmosphere.ts, longday.ts); the facades, signs, signals and vehicles read them. They live
// apart from atmosphere.ts so that those modules can read them without importing it.

export const NIGHT_GLOW = { value: 0 };     // facade material: lit windows and streetlights (0..1)
// Vehicle lamps after dark: geometry tagged aux.z -3 (headlamps) and -4 (tail lamps) glows in
// any material given this, by LAMPS_ON (0..1, set each frame).
export const LAMPS_ON = { value: 0 };

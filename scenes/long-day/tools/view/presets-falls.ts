// This module holds the viewer's presets for the waterfall (tools/view/falls.ts), each a name and its
// shot lines (tools/view/spec.ts). It imports nothing, so tools/viewplan.ts can read it without rendering.
export const PRESETS_FALLS: Record<string, string[]> = {
  // `waterfall` shows it by day from the street at its foot, from 130 and 260 m, from the side and from
  // the bridge over its lip, then at dusk, at night, under a low sun with a rainbow, and in snow.
  waterfall: [
    "falls cam=foot t=3 | from the street at its foot", "falls cam=mid t=3 | from 130 m", "falls cam=far t=3 | from 260 m", "falls cam=side t=3 | from the side", "falls cam=lip t=3 | from over the lip",
    "falls cam=foot light=dusk t=3 | dusk", "falls cam=mid light=night night=1 t=3 | night from 130 m", "falls cam=foot light=night night=1 t=3 | night from its foot",
    "falls cam=foot light=bow t=3 | a low sun behind the camera", "falls cam=foot snow=1 t=3 | winter", "falls cam=mid snow=1 t=3 | winter from 130 m",
  ],
};

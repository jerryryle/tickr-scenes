// A grand boulevard's dressing, as a city's contents list it (Bayview's Valencia Ave): tall fan
// palms down both pavements and the median (`bvPalm`), a bed of flowers along the median
// (`bvBed`), ornamental lamps with twin globes and a pair of banners (`bvLamp`), and strings of
// bulbs slung across the street between facing lamps (`bvLights`).
// The street's tag `boulevard` (cityfile.ts StreetTag) gives it its median, bare of the stock
// shrubs and lamps, and its warm paving (citystreets.ts buildStreet). Everything here is drawn
// into its chunk's painted batch and lamp batch: the globes and bulbs glow after dark through the
// city material's lamp tags (facade.ts) and the banners wave in the lamp batch
// (signallamps.ts FLAG_WAVE), so the boulevard adds no draw call, object or light.
//
// How it is built is a design, in src_world/designs/shared/boulevard.ts.

// The boulevard's pavement, warm sandstone in place of grey concrete; its median's bed; and the
// terracotta pavers of its crosswalks.
export const BV_PAVEMENT = 0xc9a77f, BV_BED = 0x5a4632, BV_CROSSING = 0xa4513a;

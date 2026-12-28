// The most triangles and draw calls a frame may hold in town and still play at 30 frames a second on a
// board (docs/board-performance.md, "Guidelines"). A peak of up to FRAME_SHORT_SECS may reach FRAME_SHORT_TRIS.
export const FRAME_TRIS = 250_000, FRAME_CALLS = 200, FRAME_SHORT_TRIS = 300_000, FRAME_SHORT_SECS = 5;

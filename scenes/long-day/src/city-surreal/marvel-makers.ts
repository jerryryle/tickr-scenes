// The show of every marvel that is built (marvel-show.ts MarvelMaker), for the runner (marvel-runner.ts) and the viewer (tools/view/marvel.ts).
//
// To register a marvel, import its maker and replace its line below, and register its way in marvel-ways.ts. The comments between the lines let
// several branches do so without a conflict.
import type { MarvelMakers } from "./marvel-show.ts";
import { marvelArch } from "./marvel-arch.ts";
import { marvelBridge } from "./marvel-bridge.ts";
import { plainShow } from "./marvel-plain.ts";
import { marvelPieces } from "./marvel-pieces.ts";
import { marvelLying } from "./marvel-lying.ts";
import { sunShow } from "./marvel-sun.ts";
import { rollingShow } from "./marvel-rolling.ts";
import { marvelSizes } from "./marvel-sizes.ts";
import { marvelSides } from "./marvel-sides.ts";
import { marvelWall } from "./marvel-wall.ts";
import { marvelTurning } from "./marvel-turning.ts";
import { uprightShow } from "./marvel-upright.ts";
import { marvelLonger } from "./marvel-longer.ts";
import { marvelShort } from "./marvel-short.ts";
import { marvelHidden } from "./marvel-hidden.ts";
import { marvelShade } from "./marvel-shade.ts";
import { marvelHands } from "./marvel-hands.ts";

export const MARVEL_MAKERS: MarvelMakers = {
  arch: marvelArch,
  pieces: marvelPieces,
  sides: marvelSides,
  turning: marvelTurning,
  lying: marvelLying,
  longer: marvelLonger,
  sizes: marvelSizes,
  bridge: marvelBridge,
  wall: marvelWall,
  short: marvelShort,
  hidden: marvelHidden,
  shade: marvelShade,
  hands: marvelHands,
  rolling: rollingShow,
  upright: uprightShow,
  plain: plainShow,
  sun: sunShow,
};

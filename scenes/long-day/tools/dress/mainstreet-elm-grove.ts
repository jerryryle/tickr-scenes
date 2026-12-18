// Elm Grove's dressing script (make dress CITY=mainstreet-elm-grove): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("mainstreet-elm-grove");
D.write();

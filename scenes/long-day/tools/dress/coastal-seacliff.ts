// Seacliff's dressing script (make dress CITY=coastal-seacliff): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

// (Its stock is the hill town tools/cliffdraft.ts drafted; DRESS_STOCK holds the flat town before it.)
const D = await dresser("coastal-seacliff", { stock: "222baeb" });
D.write();

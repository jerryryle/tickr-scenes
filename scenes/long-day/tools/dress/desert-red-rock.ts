// Red Rock's dressing script (make dress CITY=desert-red-rock): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

// (Its street plan is newer than the other cities' stock files: tools/rockdraft.ts.)
const D = await dresser("desert-red-rock", { stock: "42cfab1" });
D.write();

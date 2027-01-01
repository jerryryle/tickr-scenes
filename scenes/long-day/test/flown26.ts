// Test: Overpost in the 26 ft box truck, in random visits and between a sample of its stops (src/flight.ts). What it
// checks and the args it takes are in tools/flownvisits.ts. Its first visit's seed is 200.
import { flownVisits } from "../tools/flownvisits.ts";

flownVisits("box26", 200);

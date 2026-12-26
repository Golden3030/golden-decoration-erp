import assert from "node:assert/strict";
import { autoRate, PACKAGES } from "../src/lib/contractPath";

assert.deepEqual([80, 90, 100, 100.5, 101, 150, 151].map((a) => autoRate("supervision", a)), [20, 20, 20, 18, 18, 18, 15]);
assert.deepEqual([90, 101, 151].map((a) => autoRate("fixed", a)), [1000, 900, 800]);
assert.equal(autoRate("fixed", 79), null);
assert.equal(autoRate("supervision", 0), null);
assert.equal(90 * PACKAGES.find((p) => p.name === "Gold")!.price, 540000);
assert.equal(PACKAGES.length, 6);
console.log("OK");

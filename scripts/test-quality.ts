import assert from "node:assert/strict";
import { averageQuality, leadQuality, qualityLabel } from "../src/lib/leadQuality";

const at = (perMeter: number) => leadQuality({ area_m2: 100, budget: perMeter * 100 })!.score;
assert.deepEqual([3999, 4000, 4999, 5000, 6999, 7000, 7999, 8000].map(at), [0, 20, 20, 30, 30, 35, 35, 40]);
// باليد: أحمد 30+35+25=90 ، منى 30+0+25=55 ، كريم 20+35+0=55
const ahmed = { area_m2: 150, budget: 900000, unit_received: true, qualified: true };
const mona = { area_m2: 200, budget: 1000000, qualified: true };
const karim = { area_m2: 150, budget: 600000, unit_received: true };
assert.deepEqual([ahmed, mona, karim].map((l) => leadQuality(l)!.score), [90, 55, 55]);
assert.equal(leadQuality({ area_m2: 150, qualified: true }), null);
assert.deepEqual(averageQuality([ahmed, mona, {}]), { score: 73, rated: 2 }); // (90+55)/2=72.5
assert.deepEqual([70, 69, 40, 39].map(qualityLabel), ["عالية", "متوسطة", "متوسطة", "ضعيفة"]);
console.log("OK");

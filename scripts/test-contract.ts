import assert from "node:assert/strict";
import { autoRate, PACKAGES } from "../src/lib/contractPath";

assert.deepEqual([80, 90, 100, 100.5, 101, 150, 151].map((a) => autoRate("supervision", a)), [20, 20, 20, 18, 18, 18, 15]);
assert.deepEqual([90, 101, 151].map((a) => autoRate("fixed", a)), [1000, 900, 800]);
assert.equal(autoRate("fixed", 79), null);
assert.equal(autoRate("supervision", 0), null);
assert.equal(90 * PACKAGES.find((p) => p.name === "Gold")!.price, 540000);
assert.equal(PACKAGES.length, 6);
console.log("OK");

import { contractTotal } from "../src/lib/contractPath";
// باليد (90 م² ، تكلفة 500 ألف): إشراف 20% = 600,000 ، ثابتة 500,000+90,000 = 590,000 ، Gold = 540,000
const t = (path: "package" | "supervision" | "fixed", extra = {}) => contractTotal({ path, area: 90, packageName: "Gold", manual: 0, cost: 500000, ...extra });
assert.deepEqual([t("supervision"), t("fixed"), t("package")], [600000, 590000, 540000]);
assert.equal(t("fixed", { cost: 0 }), null);
assert.equal(t("supervision", { area: 70 }), null);
assert.equal(t("supervision", { area: 70, manual: 22 }), 610000);
console.log("OK totals");

import { supervisionFee } from "../src/lib/contractPath";
// باليد: 500 ألف × 20% = 100,000 ، والثابتة 90 م² × 1000 = 90,000 مهما كانت النسبة
assert.equal(supervisionFee(500000, 20), 100000);
assert.equal(supervisionFee(500000, 15, 90000), 90000);
assert.equal(supervisionFee(500000, 20, null), 100000);
console.log("OK fee");

import { companyFee } from "../src/lib/contractPath";
// باليد: باقة 540,000×25% = 135,000 ، إشراف 20% من 600,000 = 100,000 ، ثابتة 90×1000 = 90,000 ، غير محدد 120,000 → 20,000
assert.equal(companyFee({ value: 540000, path: "package", area: 90 }), 135000);
assert.equal(companyFee({ value: 600000, path: "supervision", area: 90 }), 100000);
assert.equal(companyFee({ value: 590000, path: "fixed", area: 90 }), 90000);
assert.equal(companyFee({ value: 120000 }), 20000);
console.log("OK company fee");

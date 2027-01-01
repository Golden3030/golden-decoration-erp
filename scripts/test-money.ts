import assert from "node:assert";
import { packageContractValues, allocatePayments } from "../src/lib/money";

// Gold 6000 × 180 = 1,080,000 حتى لو المقايسة القديمة 80,212.5
const v = packageContractValues([{ id: "p", customer_id: "c", area: 180, contract_value: 80212.5 }], [{ customer_id: "c", path: "package", package: "Gold" }]);
assert.equal(v.p, 1080000);
assert.deepEqual(packageContractValues([{ id: "p", customer_id: "c", area: 180 }], [{ customer_id: "c", path: "fixed" }]), {});
// مدفوع 400,000 على قسط 432,000 وبعده 378,000
const [a, b] = allocatePayments([{ amount: 432000 }, { amount: 378000 }], 400000);
assert.deepEqual([a.covered, a.remaining, b.covered], [400000, 32000, 0]);
console.log("MONEY PASS");

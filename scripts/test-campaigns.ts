import assert from "node:assert/strict";
import { breakevenRoas, campaignStats } from "../src/lib/campaignStats";

assert.equal(breakevenRoas(20), 6); // 120 / 20
assert.equal(breakevenRoas(25), 5);
const rows = campaignStats({
  ads: [{ id: "a", campaign: "A" }, { id: "b", campaign: "B" }, { id: "c", campaign: "C" }],
  spend: [{ ad_id: "a", day: "2026-09-01", spend: 30000 }, { ad_id: "a", day: "2026-09-02", spend: "20000" },
    { ad_id: "b", day: "2026-12-01", spend: 10000 }, { ad_id: "c", day: "2026-09-01", spend: 40000 }],
  leads: [{ ad_id: "a", customer_id: "c1", visit_done_at: "2026-09-05" }, { ad_id: "a", customer_id: "c2", visit_done_at: null },
    { ad_id: "c", customer_id: "c3", visit_done_at: null }, { ad_id: null, customer_id: "c4", visit_done_at: null }],
  contracted: ["c1", "c3", "c4"],
  projects: [{ id: "p1", customer_id: "c1", value: 500000 }, { id: "p3", customer_id: "c3", value: 200000 }, { id: "p4", customer_id: "c4", value: 999 }],
  payments: [{ project_id: "p1", amount: 100000 }, { project_id: "p1", amount: 50000 }, { project_id: "p4", amount: 999 }],
  today: "2026-12-26",
});
const get = (n: string) => rows.find((r) => r.name === n)!;
assert.deepEqual(get("A"), { name: "A", spend: 50000, leads: 2, visits: 1, contracts: 1, revenue: 500000, profit: 83333, collected: 150000, roas: 10, state: "win" });
assert.equal(get("B").state, "watch"); // 25 يوم من غير تعاقد
assert.equal(get("C").roas, 5);
assert.equal(get("C").state, "lose");  // أقل من 6 وأقدم من 60 يوم
console.log("OK");

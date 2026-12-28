import assert from "node:assert/strict";
import { adOfRow, cleanMobile, isAdHeader } from "../src/lib/leadImport";
import { daily, groupLeads, inPeriod, insights } from "../src/lib/reportStats";

for (const v of ["p:+201012345678", "201012345678", "00201012345678", "1012345678", "01012345678", "٠١٠١٢٣٤٥٦٧٨"]) assert.equal(cleanMobile(v), "01012345678", v);
assert.equal(isAdHeader("ad_name"), true);
assert.equal(isAdHeader("full_name"), false);
assert.deepEqual(adOfRow({ campaign_name: "ح", ad_name: "ف" }), { campaign: "ح", ad: "ف" });
assert.equal(adOfRow({ full_name: "x" }), null);

const lead = (c: string, day: string, extra: object = {}) => ({ ad_id: "a", customer_id: c, lead_at: `${day}T10:00:00Z`, visit_done_at: null, sales: "أحمد", area: "التجمع", ...extra });
const input = {
  ads: [{ id: "a", campaign: "C", name: "فيديو" }],
  spend: [{ ad_id: "a", day: "2026-11-01", spend: 500 }, { ad_id: "a", day: "2026-12-20", spend: 1000 }],
  leads: [lead("1", "2026-12-20", { first_response_at: "2026-12-20T10:30:00Z" }), lead("2", "2026-11-01", { sales: "منى" })],
  contracted: ["1"], projects: [{ id: "p", customer_id: "1", value: 9000 }], payments: [], today: "2026-12-26",
};
const month = inPeriod(input, "2026-12-01");
assert.deepEqual(daily(month), [{ day: "2026-12-20", spend: 1000, revenue: 9000 }]);
assert.equal(daily(input).length, 2);
assert.deepEqual(groupLeads(input, "sales").map((r) => [r.name, r.leads, r.contracts, r.revenue]), [["أحمد", 1, 1, 9000], ["منى", 1, 0, 0]]);
assert.deepEqual(groupLeads(month, "area"), [{ name: "التجمع", leads: 1, visits: 1, contracts: 1, revenue: 9000 }]);
assert.ok(insights(month).some((t) => t.includes("ROAS 9.0")));
assert.ok(insights(month).some((t) => t.includes("30 دقيقة")));
console.log("OK");

import { sourceRows } from "../src/lib/reportStats";
// باليد: عقد 9000 على إشراف 20% افتراضي = 1500 أتعاب للإعلان ، وعميل ترشيح من غير تعاقد
const rows = sourceRows({ ...input, leads: [...input.leads.slice(0, 1), lead("3", "2026-12-20", { ad_id: null, source: "ترشيح" })] });
assert.deepEqual(rows.map((r) => [r.name, r.leads, r.contracts, r.fees]), [["إعلان ممول", 1, 1, 1500], ["ترشيح", 1, 0, 0]]);
console.log("OK sources");

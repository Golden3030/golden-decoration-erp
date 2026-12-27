import assert from "node:assert/strict";
import { adStats, funnel } from "../src/lib/adStats";

const lead = (id: string, extra: object) => ({ ad_id: "a", customer_id: id, visit_done_at: null, ...extra });
const input = {
  ads: [{ id: "a", campaign: "C", name: "فيديو" }, { id: "b", campaign: "C", name: "صورة" }],
  spend: [{ ad_id: "a", day: "2026-12-01", spend: 1000 }],
  leads: [lead("1", { qualified: true }), lead("2", { visit_done_at: "x" }), lead("3", { visit_booked_at: "x" }), lead("4", { qualified: true }), lead("5", {})],
  contracted: ["1"], projects: [{ id: "p", customer_id: "1", value: 8000 }], payments: [], today: "2026-12-26",
};
// باليد: 5 ← 4 ← 3 ← 2 ← 1 ← 1 ، الفاقد 20% ، 25% ، 33.3% ، 50% ، 0%
const f = funnel(input);
assert.deepEqual(f.map((s) => s.count), [5, 4, 3, 2, 1, 1]);
assert.equal(f.find((s) => s.worst)!.label, "عرض سعر");
const [a, b] = adStats(input);
assert.deepEqual([a.name, a.leads, a.visits, a.costPerLead, a.costPerVisit, a.roas, a.state], ["فيديو", 5, 2, 200, 500, 8, "win"]);
assert.deepEqual([b.state, b.costPerLead, b.roas], ["nospend", null, null]);
assert.equal(funnel({ ...input, leads: [] }).some((s) => s.worst), false);
// معاينة محجوزة لسه ماجتش: مفيش خسارة
const waiting = funnel({ ...input, contracted: [], leads: [lead("9", { visit_booked_at: "x", visit_pending: true })] });
assert.deepEqual([waiting[3].count, waiting[3].lost, waiting[3].pending, waiting.some((s) => s.worst)], [0, null, 1, false]);
console.log("OK");

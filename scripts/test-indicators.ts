import assert from "node:assert/strict";
import { activeCustomers, avgProgress, contractGrowth, taskDone } from "../src/lib/indicators";

assert.equal(avgProgress([{ progress_percentage: 50 }, { progress_percentage: null }]), 25);
assert.equal(avgProgress([]), null);
assert.equal(taskDone([{ status: "done" }, { status: "x" }, { status: "x" }, { status: null }]), 25);
assert.equal(taskDone([]), null);
assert.equal(activeCustomers(["جديد", "ملغي", "مؤجل", "تم التعاقد"].map((status) => ({ status }))), 50);
const f = (project_id: string, created_at: string) => ({ project_id, created_at });
// باليد: 2026 فيها p1 و p2 = 2 ، 2025 لحد 26/12 فيها p4 = 1 ، النمو 100%
assert.equal(contractGrowth([f("p1", "2026-03-01"), f("p1", "2026-04-01"), f("p2", "2026-05-01"), f("p4", "2025-02-01"), f("p5", "2025-12-30")], "2026-12-26"), 100);
assert.equal(contractGrowth([f("p1", "2026-03-01")], "2026-12-26"), null);
console.log("OK");

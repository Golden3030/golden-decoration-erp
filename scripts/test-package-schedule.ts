import assert from "node:assert";
import { buildPackagePhases, scheduleProgress, addDays, workDays } from "../src/lib/packageSchedule";

// 2027-01-02 سبت. 10 أيام شغل: 2-7 (6) ثم 9-12 (4)
const p = buildPackagePhases("2027-01-02");
assert.equal(p[0].planned_end_date, "2027-01-12");
assert.equal(p[1].planned_start_date, "2027-01-13");
assert.equal(p[1].planned_end_date, "2027-01-24");
// 90 يوم شغل = 15 أسبوع × 6، آخر يوم الخميس 2027-04-15
assert.equal(p[7].planned_end_date, "2027-04-15");
assert.equal(workDays("2027-01-02", "2027-04-15"), 90);
// التسليم التعاقدي +120 يوم = 2027-05-02، والاحتياطي 14 يوم شغل
assert.equal(addDays("2027-01-02", 120), "2027-05-02");
assert.equal(workDays("2027-04-16", "2027-05-02"), 14);
// البداية يوم جمعة بتترحل للسبت
assert.equal(buildPackagePhases("2027-01-01")[0].planned_start_date, "2027-01-02");
// أول مرحلتين معتمدين: 20 من 90 = 22%
const half = p.map((x, i) => ({ ...x, status: i < 2 ? "approved" : "not_started" }));
assert.deepEqual(scheduleProgress(half), { percent: 22, stage: "أعمال الأسقف" });
console.log("ALL PASS");

import { phaseState } from "../src/lib/packageSchedule";
const first = p[0]; // 2027-01-02 → 2027-01-12
assert.deepEqual(phaseState(first, "2027-01-01"), { state: "upcoming", late: 0 });
assert.deepEqual(phaseState(first, "2027-01-05"), { state: "active", late: 0 });
// 13 و14 يناير شغل، 15 جمعة: تأخير يومين
assert.deepEqual(phaseState(first, "2027-01-15"), { state: "active", late: 2 });
assert.deepEqual(phaseState({ ...first, status: "approved", actual_end_date: "2027-01-12" }, "2027-02-01"), { state: "done", late: 0 });
assert.deepEqual(phaseState({ ...first, status: "approved", actual_end_date: "2027-01-14" }, "2027-02-01"), { state: "done", late: 2 });
console.log("STATE PASS");

import { applyPauses, pauseDays } from "../src/lib/packageSchedule";
// توقف من 5 يناير واستئناف 7: يومين (5، 6)
const stop = { reason: "x", party: "client", start_date: "2027-01-05", end_date: "2027-01-07" };
assert.equal(pauseDays(stop, "2027-02-01"), 2);
const moved = applyPauses(p.map((x, i) => ({ ...x, pauses: i === 0 ? [stop] : [] })), "2027-02-01");
assert.equal(moved[0].planned_start_date, "2027-01-02");
assert.equal(moved[0].planned_end_date, "2027-01-14"); // 12 + يومين
assert.equal(moved[1].planned_start_date, "2027-01-16"); // 13 + يومين شغل: 14، (15 جمعة)، 16
// توقف الشركة مابيرحّلش
assert.equal(applyPauses([{ ...p[0], pauses: [{ ...stop, party: "company" }] }], "2027-02-01")[0].planned_end_date, "2027-01-12");
console.log("PAUSE PASS");

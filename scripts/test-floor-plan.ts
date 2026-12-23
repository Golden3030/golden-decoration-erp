// اختبار تحليل المخطط (تنقية ومساحات ومقارنة ودمج). التشغيل: npx tsx scripts/test-floor-plan.ts (القيم المتوقعة محسوبة بالإيد)
import { buildPlanPath, comparePlan, planMimeFromPath, planRoomSync, roomArea, sanitizePlanAnalysis, validatePlanFile } from "../src/lib/floorPlan";
import { emptyForm } from "../src/lib/designProjectsLogic";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};

const a = sanitizePlanAnalysis('```json\n{"rooms":[{"name":"ريسبشن","type":"reception","length_m":6.5,"width_m":3.8},{"name":"حمام","type":"bathroom","length_m":2,"width_m":2.8},{"name":"حمام","type":"bathroom","length_m":null,"width_m":1.5},{"name":"","type":"xyz","length_m":250,"width_m":"3"},{"name":"نوم","type":"master_bedroom","length_m":4,"width_m":3.5}],"notes":["ن"]}\n```')!;
eq("names unique, unknown type → other, 250 m rejected", a.rooms.map((r) => [r.name, r.type, r.length_m, r.width_m]), [
  ["ريسبشن", "reception", 6.5, 3.8], ["حمام", "bathroom", 2, 2.8], ["حمام 2", "bathroom", null, 1.5], ["أخرى", "other", null, 3], ["نوم", "master_bedroom", 4, 3.5],
]);
eq("areas 6.5x3.8, 2x2.8, missing", [roomArea(a.rooms[0]), roomArea(a.rooms[1]), roomArea(a.rooms[2])], [24.7, 5.6, null]);
// المساحة = 24.7 + 5.6 + 14 = 44.3
const c = comparePlan(a, { ...emptyForm(), roomsCount: "2", bathroomsCount: "2", receptionsCount: "1", areaM2: "120" });
eq("compare rows", c.rows.map((r) => [r.plan, r.data, r.match]), [[1, 2, false], [2, 2, true], [0, null, null], [1, 1, true], [44.3, 120, null]]);
eq("missing dims", c.missingDims, 2);
eq("not an analysis", [sanitizePlanAnalysis("hello"), sanitizePlanAnalysis({ rooms: "x" })], [null, null]);

const s = planRoomSync(a.rooms, [
  { id: "1", name: "ريسبشن", length_m: 7, width_m: null, room_type: null },
  { id: "2", name: "حمام", length_m: 2, width_m: 2.8, room_type: "bathroom" },
]);
eq("only missing rooms inserted", s.insert.map((r) => r.name), ["حمام 2", "أخرى", "نوم"]);
eq("typed values never overwritten", s.update, [{ id: "1", patch: { width_m: 3.8, room_type: "reception" } }]);

eq("path round trip", planMimeFromPath("p1", buildPlanPath("p1", "application/pdf", "u1")), "application/pdf");
eq("other project / traversal rejected", [planMimeFromPath("p2", "design/p1/plan-u.pdf"), planMimeFromPath("p1", "design/p1/../x.png"), planMimeFromPath("p1", "design/p1/site-u.png")], [null, null, null]);
eq("file checks", [validatePlanFile({ type: "application/pdf", size: 10 }), validatePlanFile({ type: "image/heic", size: 10 }) !== null, validatePlanFile({ type: "image/png", size: 9 * 1024 * 1024 }) !== null], [null, true, true]);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
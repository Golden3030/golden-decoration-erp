// اختبار تحليل المخطط (تنقية ومساحات ومقارنة ودمج). التشغيل: npx tsx scripts/test-floor-plan.ts (القيم المتوقعة محسوبة بالإيد)
import { adoptValues, buildPlanPath, comparePlan, normalizeFloorPlan, planMimeFromPath, planRoomSync, roomArea, sanitizePlanAnalysis, validatePlanFile } from "../src/lib/floorPlan";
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
// المخطط مكتوب عليه 150 والبيانات 150، ومجموع الفراغات 24.7 + 5.6 + 14 = 44.3 → الفرق 105.7 = 70.5%
const w = sanitizePlanAnalysis({ rooms: a.rooms, written: { total_area_m2: 150, ceiling_height_m: null } })!;
const c = comparePlan(w, { ...emptyForm(), areaM2: "150", ceilingHeightM: "3", roomsCount: "2", bathroomsCount: "2", kitchensCount: "1" });
eq("statuses", c.rows.map((r) => [r.key, r.plan, r.data, r.status]), [
  ["areaM2", 150, 150, "match"], ["ceilingHeightM", null, 3, "data_only"], ["roomsCount", 1, 2, "conflict"],
  ["bathroomsCount", 2, 2, "match"], ["kitchensCount", 0, 1, "conflict"], ["receptionsCount", 1, null, "plan_only"],
]);
eq("area gap", c.gap, { reference: 150, computed: 44.3, diff: 105.7, pct: 70.5 });
eq("missing dims", c.missingDims, 2);
// مثال 150 مقابل 130: غرفة 13 × 10 → الفرق 20 = 13.3%
const g = comparePlan(sanitizePlanAnalysis({ rooms: [{ name: "x", type: "living", length_m: 13, width_m: 10 }], written: { total_area_m2: 150 } })!, emptyForm());
eq("150 vs 130", [g.gap, g.rows[0].status], [{ reference: 150, computed: 130, diff: 20, pct: 13.3 }, "plan_only"]);
const none = adoptValues(c.rows, {});
eq("conflicts stay until picked", [none.patch, none.unresolved], [{ receptionsCount: "1" }, ["roomsCount", "kitchensCount"]]);
const picked = adoptValues(c.rows, { roomsCount: "plan", kitchensCount: "data" });
eq("picked values", [picked.patch, picked.sources.roomsCount, picked.sources.kitchensCount, picked.sources.ceilingHeightM, picked.sources.areaM2], [
  { roomsCount: "1", receptionsCount: "1" }, { value: 1, from: "plan" }, { value: 1, from: "data" }, { value: 3, from: "data" }, { value: 150, from: "both" },
]);
eq("out-of-range written values dropped", sanitizePlanAnalysis({ rooms: [], written: { total_area_m2: 9000, ceiling_height_m: 30 } })!.written, { total_area_m2: null, ceiling_height_m: null });
eq("stored sources survive, junk dropped", normalizeFloorPlan({ path: "design/p/plan-u.png", sources: { areaM2: { value: 150, from: "plan" }, x: { value: 1, from: "plan" } } })!.sources, { areaM2: { value: 150, from: "plan" } });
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
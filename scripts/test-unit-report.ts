// اختبار «تقرير الوحدة». التشغيل: npx tsx scripts/test-unit-report.ts (القيم المتوقعة محسوبة بالإيد)
import { buildUnitReport } from "../src/lib/unitReport";
import type { DesignProjectRow } from "../src/lib/designProjectsLogic";
import type { SpaceRow } from "../src/lib/spaceBrief";
import { defaultBrief } from "../src/lib/spaceBrief";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const wall = { paint_id: "1", brand: "Jotun", color_code: "0552", color_name: "بريز", hex: "#DFD5C7" };
const image = { path: "design/p/render-1.png", name: "r.png" };
const space = (id: string, name: string, approved: boolean): SpaceRow => ({
  id, name, length_m: 4, width_m: 3, briefs: {}, renders: {}, site_photos: [],
  unit_design: { brief: defaultBrief(), wall, result: { image, board: false }, approved_at: approved ? "2026-12-24T00:00:00Z" : null },
} as unknown as SpaceRow);
const project = { title: "شقة", client_name: "أحمد", client_phone: null, area_m2: 150, ceiling_height_m: null, style_key: null } as unknown as DesignProjectRow;

const r = buildUnitReport(project, [space("a", "ريسبشن", true), space("b", "نوم", true), space("c", "مطبخ", false)]);
eq("approved only", [r.spaces.map((s) => s.name), r.pending], [["ريسبشن", "نوم"], ["مطبخ"]]);
eq("approval text", r.approvalText, "معتمد 2 من 3");
eq("one color, two spaces, unapproved excluded", r.palette.map((c) => [c.code, c.hex, c.usedIn]), [["Jotun 0552", "#DFD5C7", ["ريسبشن", "نوم"]]]);
eq("empty values left out", r.info.map((x) => x[0]), ["المشروع", "العميل", "مساحة الوحدة"]);
eq("all approved", buildUnitReport(project, [space("a", "ريسبشن", true)]).approvalText, "كل الفراغات معتمدة (1)");
eq("no spaces", buildUnitReport(project, []).approvalText, "لا توجد فراغات");

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);

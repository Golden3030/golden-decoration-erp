// اختبار رسم سريع (بدون متصفح) لمكونات Golden AI Designer. التشغيل:
//   NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx tsx scripts/test-designer-ui-smoke.tsx
// بيتأكد إن المكونات بتترسم بدون أخطاء وإن النصوص الأساسية موجودة. مش بديل للتجربة على الموبايل.
import React from "react";
import { renderToString } from "react-dom/server";
import ProjectDataTab from "../src/components/ai-designer/ProjectDataTab";
import StyleTab from "../src/components/ai-designer/StyleTab";
import ColorsTab from "../src/components/ai-designer/ColorsTab";
import { emptyForm, type DesignProjectRow } from "../src/lib/designProjectsLogic";
import { DESIGN_STYLES } from "../src/lib/designStyles";

let fails = 0;
const has = (name: string, html: string, ...needles: string[]) => {
  const missing = needles.filter((n) => !html.includes(n));
  if (missing.length) fails++;
  console.log(`${missing.length ? "FAIL" : "PASS"}  ${name}${missing.length ? " missing: " + missing.join(" | ") : ""}`);
};

const form = { ...emptyForm(), title: "شقة التجمع", anchorHex: "#D8C8B0", unwantedColors: "#8B4513", needsSpaciousFeel: true };
const dataHtml = renderToString(
  <ProjectDataTab form={form} errors={{ areaM2: "المساحة غلط" }} customers={[{ id: "c1", name: "أحمد", mobile: "0100" }]} customersError={null} projectId={null} onChange={() => {}} />
);
has("data tab: sections", dataHtml, "بيانات المشروع", "لون الأرضية (نقطة البداية)", "الإضاءة", "تفضيلات العميل");
has("data tab: values and errors", dataHtml, "شقة التجمع", "#D8C8B0", "المساحة غلط", "أحمد", "0100", "شقة", "فيلا", "دوبلكس", "طوب أحمر");

const styleHtml = renderToString(<StyleTab styleKey="scandinavian" onChange={() => {}} />);
has("data tab: AI preferences card is present", dataHtml, "فهم تفضيلات العميل بالذكاء الاصطناعي", "حلّل الملاحظات", "0 / 2000");
has("style tab: all 8 styles", styleHtml, ...DESIGN_STYLES.map((s) => s.nameAr));
has("style tab: selected style details", styleHtml, "اسكندنافي (Scandinavian)", "الخامات المناسبة", "الأثاث المناسب");

const project = {
  id: "p1", customer_id: null, project_id: null, created_by: "u", title: "x", client_name: null, client_phone: null, unit_type: null,
  area_m2: null, rooms_count: null, bathrooms_count: null, kitchens_count: null, receptions_count: null, ceiling_height_m: null,
  unit_condition: null, unit_orientation: null, windows_direction: null, light_level: null, window_size: null, needs_spacious_feel: false,
  style_key: null, anchor_element: "floor", anchor_hex: null, favorite_colors: null, unwanted_colors: null, luxury_level: null, budget: null,
  keep_furniture: false, keep_furniture_notes: null, status: "draft", created_at: "", updated_at: "",
} satisfies DesignProjectRow;
has("colors tab: no anchor → asks for the floor color", renderToString(<ColorsTab project={project} formDirty={false} onProposalsGenerated={() => {}} />), "حدد لون الأرضية");
has("colors tab: with anchor → loading state first", renderToString(<ColorsTab project={{ ...project, anchor_hex: "#D8C8B0" }} formDirty={false} onProposalsGenerated={() => {}} />), "جاري التحميل");

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
// اختبار رسم سريع (بدون متصفح) لمكونات Golden AI Designer. التشغيل:
//   NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx tsx scripts/test-designer-ui-smoke.tsx
// بيتأكد إن المكونات بتترسم بدون أخطاء وإن النصوص الأساسية موجودة. مش بديل للتجربة على الموبايل.
import React from "react";
import { renderToString } from "react-dom/server";
import ProjectDataTab from "../src/components/ai-designer/ProjectDataTab";
import ColorsTab from "../src/components/ai-designer/ColorsTab";
import MaterialsTab, { FilePickButton, PaintElementCard } from "../src/components/ai-designer/MaterialsTab";
import RoomsTab, { ImagePick } from "../src/components/ai-designer/RoomsTab";
import UnitDesignTab from "../src/components/ai-designer/UnitDesignTab";
import UnitReportTab from "../src/components/ai-designer/UnitReportTab";
import PreviewTab from "../src/components/ai-designer/PreviewTab";
import BoardView from "../src/components/ai-designer/BoardView";
import { buildBoardData } from "../src/lib/boardData";
import { defaultBrief } from "../src/lib/spaceBrief";
import { findNearestColors } from "../src/lib/colorMatch";
import type { PaintColorRow } from "../src/lib/paintCatalog";
import { emptyForm, type DesignProjectRow } from "../src/lib/designProjectsLogic";

let fails = 0;
const lacks = (name: string, html: string, ...needles: string[]) => {
  const present = needles.filter((n) => html.includes(n));
  if (present.length) fails++;
  console.log(`${present.length ? "FAIL" : "PASS"}  ${name}${present.length ? " unexpectedly present: " + present.join(" | ") : ""}`);
};
const has = (name: string, html: string, ...needles: string[]) => {
  const missing = needles.filter((n) => !html.includes(n));
  if (missing.length) fails++;
  console.log(`${missing.length ? "FAIL" : "PASS"}  ${name}${missing.length ? " missing: " + missing.join(" | ") : ""}`);
};

const form = { ...emptyForm(), title: "شقة التجمع", anchorHex: "#D8C8B0", unwantedColors: "#8B4513", needsSpaciousFeel: true };
const dataHtml = renderToString(
  <ProjectDataTab form={form} errors={{ areaM2: "المساحة غلط" }} customers={[{ id: "c1", name: "أحمد", mobile: "0100" }]} customersError={null} customerProjects={[]} projectsError={null} autoFillNote={null} designProjectId={null} onCustomerChange={() => {}} onProjectChange={() => {}} onChange={() => {}} floorPlan={null} onPlanChange={() => {}} ensureProject={async () => null} />
);
has("data tab: sections", dataHtml, "بيانات المشروع", "مخطط المشروع", "ارفع مخطط المشروع", "الإضاءة", "تفضيلات العميل");
has("data tab: values and errors", dataHtml, "شقة التجمع", "المساحة غلط", "أحمد", "0100", "شقة", "فيلا", "دوبلكس", "طوب أحمر");

const linkedHtml = renderToString(
  <ProjectDataTab
    form={{ ...emptyForm(), customerId: "c1", projectId: "pr1", budget: "1500000", areaM2: "1200.5", roomsCount: "3", clientNotes: "عايزين جو هادي" }}
    errors={{}}
    customers={[{ id: "c1", name: "أحمد", mobile: "0100" }]}
    customersError={null}
    customerProjects={[
      { id: "pr1", project_name: "شقة التجمع", unit_type: "شقة", area: 120, rooms_count: 3, bathrooms_count: 2, kitchens_count: 1, receptions_count: 1 },
      { id: "pr2", project_name: "فيلا الشيخ زايد", unit_type: "فيلا", area: 400, rooms_count: 5, bathrooms_count: 4, kitchens_count: 1, receptions_count: 2 },
    ]}
    projectsError={null}
    autoFillNote="اتعبّت بيانات الوحدة من مشروع X"
    designProjectId={null}
    onCustomerChange={() => {}}
    onProjectChange={() => {}}
    onChange={() => {}}
    floorPlan={null}
    onPlanChange={() => {}} ensureProject={async () => null}
  />
);
has("data tab: customer's projects selector and autofill note", linkedHtml, "مشروع العميل في النظام", "شقة التجمع", "فيلا الشيخ زايد", "اتعبّت بيانات الوحدة من مشروع X");
has("data tab: numbers grouped, LTR and centered", linkedHtml, 'value="1,200.5"', "text-center", 'dir="ltr"');
has("data tab: favorite colors picker shown", linkedHtml, "ألوان يفضلها العميل", "ابحث بالاسم أو الكود");
for (const gone of ["مستوى الفخامة", "قيمة التعاقد", "مش عايزها"]) {
  const found = linkedHtml.includes(gone);
  if (found) fails++;
  console.log(`${found ? "FAIL" : "PASS"}  data tab: removed field not rendered: ${gone}`);
}
has("data tab: saved client notes shown in the textarea", linkedHtml, "عايزين جو هادي", "0 / 2000".replace("0", "14"));

// ---- حقل الطراز في بيانات المشروع ----
const styleSelectHtml = renderToString(
  <ProjectDataTab form={{ ...emptyForm(), styleKey: "scandinavian" }} errors={{}} customers={[]} customersError={null} customerProjects={[]} projectsError={null} autoFillNote={null} designProjectId={null} onCustomerChange={() => {}} onProjectChange={() => {}} onChange={() => {}} floorPlan={null} onPlanChange={() => {}} ensureProject={async () => null} />
);
has("style field: library styles plus 'other' option, selected style shown", styleSelectHtml, "الطراز", "اسكندنافي (Scandinavian)", "طراز آخر (اكتب اسمه)", 'value="scandinavian" selected');
const customStyleHtml = renderToString(
  <ProjectDataTab form={{ ...emptyForm(), styleKey: "مودرن شيك" }} errors={{}} customers={[]} customersError={null} customerProjects={[]} projectsError={null} autoFillNote={null} designProjectId={null} onCustomerChange={() => {}} onProjectChange={() => {}} onChange={() => {}} floorPlan={null} onPlanChange={() => {}} ensureProject={async () => null} />
);
has("style field: a free-text style opens the name box with its value", customStyleHtml, 'value="__custom__" selected', 'value="مودرن شيك"', "مثال: مودرن شيك");

const project = {
  id: "p1", customer_id: null, project_id: null, created_by: "u", title: "x", client_name: null, client_phone: null, unit_type: null,
  area_m2: null, rooms_count: null, bathrooms_count: null, kitchens_count: null, receptions_count: null, ceiling_height_m: null,
  unit_condition: null, unit_orientation: null, windows_direction: null, light_level: null, window_size: null, needs_spacious_feel: false,
  style_key: null, anchor_element: "floor", anchor_hex: null, favorite_colors: null, unwanted_colors: null, luxury_level: null, budget: null,
  keep_furniture: false, keep_furniture_notes: null, client_notes: null, status: "draft", created_at: "", updated_at: "",
} satisfies DesignProjectRow;
has("colors tab: no anchor → asks for the floor color", renderToString(<ColorsTab project={project} formDirty={false} onProposalsGenerated={() => {}} onAnchorSaved={() => {}} />), "لون الأرضية", "حفظ لون الأرضية");
has("colors tab: with anchor → loading state first", renderToString(<ColorsTab project={{ ...project, anchor_hex: "#D8C8B0" }} formDirty={false} onProposalsGenerated={() => {}} onAnchorSaved={() => {}} />), "جاري التحميل");

// ---- تبويب الخامات (دهانات) ----
const paints: PaintColorRow[] = [
  { id: "a", brand: "براند أ", product_line: "خط 1", color_code: "1001", color_name_ar: "بيج هادي", color_name_en: null, hex: "#E9E6E2", finish: "مطفي", notes: null, is_active: true },
  { id: "b", brand: "براند ب", product_line: "", color_code: "2002", color_name_ar: null, color_name_en: "Gold", hex: "#C9A24B", finish: null, notes: null, is_active: true },
];
const cardHtml = renderToString(
  <PaintElementCard
    label="دهان الحوائط" elementLabel="الحوائط" targetHex="#E9E6E2" catalogEmpty={false} canManage={false}
    matches={findNearestColors("#E9E6E2", paints, 3)}
    selected={{ paint_id: "a", brand: "براند أ", product_line: "خط 1", color_code: "1001", color_name: "بيج هادي", hex: "#E9E6E2", delta_e: 0 }}
    busy={false} onChoose={() => {}}
  />
);
has("paint card: real catalog entries with code, name, finish and match quality", cardHtml, "دهان الحوائط", "براند أ", "1001", "بيج هادي", "مطفي", "مطابق تقريباً", "الدهان المختار", "مختار");
has("paint card: far match shows a warning", renderToString(
  <PaintElementCard label="دهان السقف" elementLabel="السقف" targetHex="#0000FF" catalogEmpty={false} canManage={false} matches={findNearestColors("#0000FF", paints, 1)} selected={undefined} busy={false} onChoose={() => {}} />
), "مفيش لون قريب في الكتالوج", "بعيد");
has("paint card: stale selection warns when the element color changed", renderToString(
  <PaintElementCard label="دهان الحوائط" elementLabel="الحوائط" targetHex="#0000FF" catalogEmpty={false} canManage={false} matches={[]} selected={{ paint_id: "a", brand: "براند أ", product_line: "", color_code: "1001", color_name: "x", hex: "#E9E6E2", delta_e: 0 }} busy={false} onChoose={() => {}} />
), "لون العنصر اتغيّر بعد الاختيار");
has("paint card: empty catalog message for managers", renderToString(
  <PaintElementCard label="دهان الحوائط" elementLabel="الحوائط" targetHex="#E9E6E2" catalogEmpty canManage matches={[]} selected={undefined} busy={false} onChoose={() => {}} />
), "استورد ألوان الدهانات");
has("file pick button is a visible labeled control with a hidden file input", renderToString(<FilePickButton label="اختيار ملف CSV من الجهاز" onPick={() => {}} />), "اختيار ملف CSV من الجهاز", 'type="file"', "hidden", ".csv");
has("materials tab: loading state first", renderToString(<MaterialsTab canManage={false} />), "جاري تحميل كتالوج الخامات");

// ---- لوحة المودبورد والمعاينة ----
const boardData = buildBoardData({
  tier: "economic_elegant", space: { name: "الريسبشن", lengthM: 6.5, widthM: 3.8 },
  brief: { ...defaultBrief(), light_kelvin: 4000, hidden_door: true, floor: { ...defaultBrief().floor, color: "رمادي", pattern: "عروق بيضاء", size: "120×60 سم" } },
  proposal: { colors: { walls: "#E9E6E2", feature: "#DFDAD2", doors: "#BDB5A8", ceiling: "#F0F0EF", accents: "#8F7856" }, materials: { walls: { paint_id: "a", brand: "Jotun", product_line: "", color_code: "0552", color_name: "Breeze", hex: "#CFC9BC", delta_e: 2 } } },
  anchorHex: "#D8C8B0", styleLabel: "مودرن شيك",
});
const boardHtml = renderToString(<BoardView data={boardData} renderImagePath="design/p1/render-u1.png" />);
has("board: heading, real catalog paint, floor, bottom bar, logo and disclaimer", boardHtml, "تفاصيل التصميم والفرش", "Jotun - Breeze 0552", "بورسلين رمادي عروق بيضاء", "باب غرفة مخفي متناسق مع الحائط", "درجة الإضاءة", "4000K", "مودرن شيك", "6.5 × 3.8 م", "/logo.png", "تصور تصميمي وليس رسماً تنفيذياً معتمداً", "render-u1.png", "@media print", 'id="design-board"');
const imageOnlyHtml = renderToString(<BoardView data={boardData} renderImagePath="design/p1/board-u1.png" imageOnly />);
has("board image-only: shows the Gemini board as is without the program panel", imageOnlyHtml, "board-u1.png", "تصور تصميمي وليس رسماً تنفيذياً معتمداً");
lacks("board image-only: no details panel and no bottom bar", imageOnlyHtml, "تفاصيل التصميم والفرش", "درجة الإضاءة", "Jotun - Breeze 0552");
has("preview tab: loading state first", renderToString(<PreviewTab project={{ ...project, anchor_hex: "#D8C8B0" }} />), "جاري التحميل");

// ---- تبويب الغرف ----
has("unit design tab: loading state first", renderToString(<UnitDesignTab project={project} />), "جاري تحميل تصميم الوحدة");
has("report tab: loading state first", renderToString(<UnitReportTab project={project} />), "جاري تجهيز التقرير");
has("rooms tab: loading state first", renderToString(<RoomsTab project={{ ...project, anchor_hex: "#D8C8B0" }} />), "جاري التحميل");
has("image pick: empty state offers upload", renderToString(<ImagePick label="شكل البلاطة (اختياري)" value={null} busy={false} onPick={() => {}} onClear={() => {}} />), "شكل البلاطة (اختياري)", "رفع", 'type="file"', "image/jpeg");
has("image pick: chosen image shows name, change and delete", renderToString(<ImagePick label="شكل البلاطة (اختياري)" value={{ path: "design/p1/floor-u1.jpg", name: "tile.jpg" }} busy={false} onPick={() => {}} onClear={() => {}} />), "tile.jpg", "تغيير", "حذف الصورة", "/storage/v1/object/public/project-photos/design/p1/floor-u1.jpg");

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
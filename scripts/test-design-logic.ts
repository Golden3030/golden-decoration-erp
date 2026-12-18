// اختبار منطق وحدة Golden AI Designer (الخطوة 3). التشغيل: npx tsx scripts/test-design-logic.ts
// القيم المتوقعة اتحسبت بالإيد قبل التشغيل. الأرضية التجريبية #D8C8B0 (H=36 ، S=.339 ، L=.7686).
import { generateProposals, suggestAlternatives, validatePalette, hslToHex, ELEMENTS, type ElementId, type PaletteHex } from "../src/lib/colorAdvisor";
import { colorNameAr } from "../src/lib/colorNames";
import {
  parseNumberInput, parseColorList, validateForm, emptyForm, formToPayload, rowToForm, advisorInputFromRow,
  proposalsToInsertRows, mapDbErrorMessage, canUseDesigner, canDeleteDesign, canManagePaintCatalog, type DesignProjectRow,
} from "../src/lib/designProjectsLogic";
import { DESIGN_STYLES, resolveStyle } from "../src/lib/designStyles";
import { ERRORS } from "../src/lib/designerLabels";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };
const ANCHOR = "#D8C8B0";

// ---- أسماء الألوان ----
const names: [string, string][] = [
  ["#FFFFFF", "أبيض"], ["#000000", "أسود"], ["#808080", "رمادي"],
  ["#E9E6E2", "أوف وايت"], ["#F0F0EF", "أوف وايت"],
  ["#D8C8B0", "بيج"], ["#BDB5A8", "بيج"], ["#C2A08E", "بيج"],
  ["#8F7856", "بني فاتح"], ["#8B4513", "بني"],
  ["#C9A24B", "ذهبي"], ["#FFA500", "برتقالي"],
  ["#303D50", "أزرق غامق"], ["#2E8B57", "أخضر غامق"], ["#FF0000", "أحمر"],
];
for (const [hex, want] of names) eq(`colorNameAr ${hex}`, colorNameAr(hex), want);

// ---- تحويل الأرقام والقوائم ----
eq("number ١٢٠", parseNumberInput("١٢٠"), { ok: true, value: 120 });
eq("number 1,500,000", parseNumberInput("1,500,000"), { ok: true, value: 1500000 });
eq("number 2,5", parseNumberInput("2,5"), { ok: true, value: 2.5 });
eq("number ٣٫٢", parseNumberInput("٣٫٢"), { ok: true, value: 3.2 });
eq("number empty", parseNumberInput("  "), { ok: true, value: null });
eq("number 1.2.3 invalid", parseNumberInput("1.2.3").ok, false);
eq("number 12abc invalid", parseNumberInput("12abc").ok, false);
eq("color list", parseColorList("#d8c8b0, #FFF ، d8c8b0 zzz"), { hexes: ["#D8C8B0", "#FFFFFF"], invalid: ["zzz"] });

// ---- التحقق من الفورم ----
eq("empty form: only title missing", validateForm(emptyForm()), { title: "اسم المشروع مطلوب." });
const ok = { ...emptyForm(), title: "شقة التجمع", areaM2: "120", roomsCount: "٣", ceilingHeightM: "3.2", budget: "1,500,000", anchorHex: "#d8c8b0", unwantedColors: "#8b4513, #FFF" };
eq("valid form: no errors", validateForm(ok), {});
const bad = { ...emptyForm(), title: "x", areaM2: "0", roomsCount: "3.5", ceilingHeightM: "9", budget: "-5", anchorHex: "#12", unwantedColors: "red" };
eq("invalid form: error fields", Object.keys(validateForm(bad)).sort(), ["anchorHex", "areaM2", "budget", "ceilingHeightM", "roomsCount", "unwantedColors"]);
truthy("unwanted error mentions the bad code", (validateForm(bad).unwantedColors ?? "").includes("red"));
eq("area 5000 ok / 5001 bad", [validateForm({ ...ok, areaM2: "5000" }).areaM2, validateForm({ ...ok, areaM2: "5001" }).areaM2 === undefined], [undefined, false]);
eq("notes 2000 ok / 2001 rejected", [validateForm({ ...ok, clientNotes: "x".repeat(2000) }).clientNotes, validateForm({ ...ok, clientNotes: "x".repeat(2001) }).clientNotes === undefined], [undefined, false]);
eq("11 unwanted colors rejected", Object.keys(validateForm({ ...ok, unwantedColors: "#111111 #222222 #333333 #444444 #555555 #666666 #777777 #888888 #999999 #AAAAAA #BBBBBB" })), ["unwantedColors"]);

// ---- فورم → payload → صف → فورم ----
const payload = formToPayload(ok);
eq("payload anchor upper", payload.anchor_hex, "#D8C8B0");
eq("payload unwanted", payload.unwanted_colors, ["#8B4513", "#FFFFFF"]);
eq("payload numbers", [payload.area_m2, payload.rooms_count, payload.ceiling_height_m, payload.budget], [120, 3, 3.2, 1500000]);
eq("payload empties are null", [payload.customer_id, payload.client_name, payload.unit_type, payload.style_key, payload.kitchens_count], [null, null, null, null, null]);
eq("payload favorite empty array", payload.favorite_colors, []);
eq("payload project link and notes empty → null", [payload.project_id, payload.client_notes], [null, null]);
eq("payload notes trimmed", formToPayload({ ...ok, clientNotes: "  عايز بيج  " }).client_notes, "عايز بيج");
const row: DesignProjectRow = {
  id: "p1", customer_id: "c1", project_id: "pr1", created_by: "u1", title: "فيلا", client_name: "أحمد", client_phone: "0100",
  unit_type: "villa", area_m2: 300.5, rooms_count: 4, bathrooms_count: 3, kitchens_count: 1, receptions_count: 2, ceiling_height_m: 3.4,
  unit_condition: "plastered", unit_orientation: "بحري", windows_direction: null, light_level: "dim", window_size: "small",
  needs_spacious_feel: true, style_key: "scandinavian", anchor_element: "floor", anchor_hex: ANCHOR,
  favorite_colors: ["#C9A24B"], unwanted_colors: ["#8B4513", "#FFFFFF"], luxury_level: "luxury", budget: 2500000,
  keep_furniture: true, keep_furniture_notes: "الأنتريه", client_notes: "عايزين جو هادي ومريح", status: "draft", created_at: "2026-12-12", updated_at: "2026-12-12",
};
const back = formToPayload(rowToForm(row));
eq("row → form → payload round trip", back, {
  customer_id: "c1", project_id: "pr1", title: "فيلا", client_name: "أحمد", client_phone: "0100", unit_type: "villa", area_m2: 300.5, rooms_count: 4,
  bathrooms_count: 3, kitchens_count: 1, receptions_count: 2, ceiling_height_m: 3.4, unit_condition: "plastered",
  unit_orientation: "بحري", windows_direction: null, light_level: "dim", window_size: "small", needs_spacious_feel: true,
  style_key: "scandinavian", anchor_hex: ANCHOR, favorite_colors: ["#C9A24B"], unwanted_colors: ["#8B4513", "#FFFFFF"],
  luxury_level: "luxury", budget: 2500000, keep_furniture: true, keep_furniture_notes: "الأنتريه", client_notes: "عايزين جو هادي ومريح",
});

// ---- مدخلات المحرك من الصف ----
eq("advisor input from row", advisorInputFromRow(row), { anchorHex: ANCHOR, style: "scandinavian", light: "dim", needsSpaciousFeel: true, unwantedHexes: ["#8B4513", "#FFFFFF"] });
eq("unknown style → modern, null light → normal", [advisorInputFromRow({ ...row, style_key: "foo", light_level: null })?.style, advisorInputFromRow({ ...row, style_key: "foo", light_level: null })?.light], ["modern", "normal"]);
eq("no anchor → null", advisorInputFromRow({ ...row, anchor_hex: null }), null);
truthy("every library style key is a valid engine style", DESIGN_STYLES.every((s) => generateProposals({ anchorHex: ANCHOR, style: s.key }).proposals.length === 3));
eq("8 styles in library", DESIGN_STYLES.length, 8);

// ---- صفوف الحفظ ----
const result = generateProposals({ anchorHex: ANCHOR });
const rows = proposalsToInsertRows("p1", result);
eq("insert rows tiers", rows.map((r) => r.tier), ["economic_elegant", "modern_balanced", "luxury_premium"]);
eq("insert rows: generated == colors, not approved", rows.every((r) => JSON.stringify(r.generated_colors) === JSON.stringify(r.colors) && r.is_approved === false && r.design_project_id === "p1"), true);

// ---- أخطاء القاعدة والصلاحيات ----
eq("db error: missing table", mapDbErrorMessage({ code: "42P01" }, ERRORS), ERRORS.tablesMissing);
eq("db error: PostgREST missing table", mapDbErrorMessage({ code: "PGRST205", message: "Could not find the table 'public.design_projects'" }, ERRORS), ERRORS.tablesMissing);
eq("db error: missing column (PostgREST)", mapDbErrorMessage({ code: "PGRST204", message: "Could not find the 'client_notes' column of 'design_projects' in the schema cache" }, ERRORS), ERRORS.columnMissing);
eq("db error: missing column (Postgres)", mapDbErrorMessage({ code: "42703", message: "column design_projects.client_notes does not exist" }, ERRORS), ERRORS.columnMissing);
eq("db error: missing table by message only", mapDbErrorMessage({ message: "relation \"design_projects\" does not exist" }, ERRORS), ERRORS.tablesMissing);
eq("db error: rls", mapDbErrorMessage({ code: "42501", message: "new row violates row-level security policy" }, ERRORS), ERRORS.forbidden);
eq("db error: check", mapDbErrorMessage({ code: "23514" }, ERRORS), ERRORS.invalidValue);
eq("db error: duplicate", mapDbErrorMessage({ code: "23505" }, ERRORS), ERRORS.duplicate);
eq("db error: other", mapDbErrorMessage({ code: "XX000" }, ERRORS), ERRORS.generic);
eq("roles allowed", ["admin", "Owner", "manager", "engineer", "sales", "sales_manager"].map(canUseDesigner), [true, true, true, true, true, true]);
eq("roles blocked", ["accountant", "procurement", "client", "", "factory_manager"].map(canUseDesigner), [false, false, false, false, false]);
eq("delete roles", [canDeleteDesign("manager"), canDeleteDesign("engineer"), canDeleteDesign("sales")], [true, false, false]);
eq("paint catalog management roles (match the RLS policies)", ["admin", "Owner", "manager", "engineer", "sales", "sales_manager", "client", ""].map(canManagePaintCatalog), [true, true, true, false, false, false, false, false]);
eq("regenerate clears chosen materials", rows.every((r) => JSON.stringify(r.materials) === "{}"), true);

// ---- بدائل الألوان ----
const eco = result.proposals[0].colors;
eq("valid element → no suggestions", suggestAlternatives(eco, "walls", { floorHex: ANCHOR }), []);
// حايط بنفس لون الأرضية: أقرب بديل سليم = أول إضاءة على الشبكة (خطوة .01) بفرق مقبول عن الأرضية (L=.85 لأن .84 فرقها .0714 أقل من الحد) وتشبّع محدود بـ .18
// L=.85 ، S=.18 ، H=36 → C=.054 ، m=.823 → RGB=(.877,.8554,.823)×255=(223.6,218.1,209.9) → #E0DAD2 (محسوب بالإيد)
const sameAsFloor: PaletteHex = { ...eco, walls: ANCHOR };
const alts = suggestAlternatives(sameAsFloor, "walls", { floorHex: ANCHOR });
eq("first alternative for wall = floor", alts[0], "#E0DAD2");
truthy("every alternative clears the wall violations", alts.length >= 1 && alts.every((a) => !validatePalette({ ...sameAsFloor, walls: a }, { floorHex: ANCHOR }).some((v) => v.element === "walls")));

// اختبار خصائص: تعديلات عشوائية على عنصر، أي بديل مرجّع لازم يصلّح العنصر
let seed = 777;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
let violating = 0, withAlt = 0, badAlt = 0, cleanButSuggested = 0;
for (let i = 0; i < 600; i++) {
  const anchor = hslToHex(rnd() * 360, 0.05 + rnd() * 0.5, 0.2 + rnd() * 0.65);
  const pal = generateProposals({ anchorHex: anchor }).proposals[i % 3].colors;
  const el = ELEMENTS[Math.floor(rnd() * ELEMENTS.length)] as ElementId;
  const edited: PaletteHex = { ...pal, [el]: hslToHex(rnd() * 360, rnd(), 0.1 + rnd() * 0.85) };
  const ctx = { floorHex: anchor };
  const hasViolation = validatePalette(edited, ctx).some((v) => v.element === el);
  const alts2 = suggestAlternatives(edited, el, ctx);
  if (!hasViolation) { if (alts2.length) cleanButSuggested++; continue; }
  violating++;
  if (alts2.length) withAlt++;
  for (const a of alts2) if (validatePalette({ ...edited, [el]: a }, ctx).some((v) => v.element === el)) badAlt++;
}
console.log(`edits with a violation: ${violating}, got alternatives: ${withAlt}`);
eq("property: alternatives always fix the element", badAlt, 0);
eq("property: clean elements get no suggestions", cleanButSuggested, 0);
truthy("property: most violations get at least one alternative (>= 70%)", violating > 0 && withAlt / violating >= 0.7);

// ---- الطراز: مفتاح من المكتبة أو اسم حر (مثل «مودرن شيك») ----
eq("resolveStyle: library key", resolveStyle("scandinavian"), { engineKey: "scandinavian", labelAr: "اسكندنافي", isCustom: false });
eq("resolveStyle: free-text style keeps its name and the engine falls back to modern", resolveStyle("  مودرن شيك  "), { engineKey: "modern", labelAr: "مودرن شيك", isCustom: true });
eq("resolveStyle: empty", [resolveStyle(""), resolveStyle(null), resolveStyle(undefined)].map((r) => [r.engineKey, r.labelAr]), [["modern", null], ["modern", null], ["modern", null]]);
eq("resolveStyle: long names are cut to 60", resolveStyle("س".repeat(80)).labelAr?.length, 60);
eq("advisor input uses the engine key of a free-text style", advisorInputFromRow({ ...row, style_key: "مودرن شيك" })?.style, "modern");
eq("style name longer than 60 is rejected by the form validation", [validateForm({ ...ok, styleKey: "س".repeat(60) }).styleKey, validateForm({ ...ok, styleKey: "س".repeat(61) }).styleKey === undefined], [undefined, false]);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
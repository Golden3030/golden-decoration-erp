// منطق بحت لمشاريع التصميم (بدون اتصال بقاعدة البيانات): الأنواع والتحقق والتحويل بين الفورم والقاعدة.
// الاتصال بـ Supabase في designProjectsApi.ts. القيود هنا نفس قيود جداول الدفعة 45.
import { normalizeFavoritePaints, type FavoritePaint } from "./favoritePaints";
import {
  normalizeHex, type AdvisorInput, type AdvisorResult, type Adjustment, type LightLevel, type PaletteHex,
type TierId, type Violation, type HarmonyId,
} from "./colorAdvisor";
import { STYLE_LABEL_MAX, resolveStyle } from "./designStyles";
import type { MaterialsMap } from "./paintCatalog";

export const COLOR_ENGINE_VERSION = 1;
export const CLIENT_NOTES_MAX = 2000; // أقصى طول لملاحظات العميل (نفس قيد القاعدة)
export const DESIGN_ROLES = ["admin", "owner", "manager", "engineer", "sales", "sales_manager"] as const;
export const DESIGN_DELETE_ROLES = ["admin", "owner", "manager"] as const;
// إدارة كتالوج الدهانات (استيراد وحذف): نفس أدوار الحذف، وبتطابق سياسات RLS في SQL الدفعة 49
export const CATALOG_MANAGE_ROLES = DESIGN_DELETE_ROLES;

export function canUseDesigner(role: string): boolean {
  return (DESIGN_ROLES as readonly string[]).includes(String(role || "").toLowerCase());
}
export function canManagePaintCatalog(role: string): boolean {
  return (CATALOG_MANAGE_ROLES as readonly string[]).includes(String(role || "").toLowerCase());
}
export function canDeleteDesign(role: string): boolean {
  return (DESIGN_DELETE_ROLES as readonly string[]).includes(String(role || "").toLowerCase());
}

export interface DesignProjectRow {
  id: string;
  customer_id: string | null;
  project_id: string | null;
  created_by: string;
  title: string;
  client_name: string | null;
  client_phone: string | null;
  unit_type: string | null;
  area_m2: number | null;
  rooms_count: number | null;
  bathrooms_count: number | null;
  kitchens_count: number | null;
  receptions_count: number | null;
  ceiling_height_m: number | null;
  unit_condition: string | null;
  unit_orientation: string | null;
  windows_direction: string | null;
  light_level: string | null;
  window_size: string | null;
  needs_spacious_feel: boolean;
  style_key: string | null;
  anchor_element: string;
  anchor_hex: string | null;
  floor_plan?: unknown; // jsonb: مخطط المشروع ونتيجة تحليله
  favorite_colors: string[] | null;
  favorite_paints?: unknown; // jsonb: الألوان المفضلة المختارة من الكتالوج
  unwanted_colors: string[] | null;
  luxury_level: string | null;
  budget: number | null;
  keep_furniture: boolean;
  keep_furniture_notes: string | null;
  client_notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ProposalRow {
  id: string;
  design_project_id: string;
  tier: TierId;
  harmony: HarmonyId | null;
  generated_colors: PaletteHex;
  colors: PaletteHex;
  adjustments: Adjustment[];
  violations: Violation[];
  engine_version: number;
  is_approved: boolean;
  materials: MaterialsMap; // الدهانات المختارة من الكتالوج لكل عنصر
  updated_at: string;
}

export interface FavoriteColorRow { id: string; hex: string; label: string | null }

// كل حقول الفورم نصوص (الفاضي = غير محدد) عشان تتعامل مع حقول الإدخال مباشرة
export interface DesignProjectForm {
  title: string; customerId: string; clientName: string; clientPhone: string;
  unitType: string; areaM2: string; roomsCount: string; bathroomsCount: string; kitchensCount: string; receptionsCount: string;
  ceilingHeightM: string; unitCondition: string;
  unitOrientation: string; windowsDirection: string; lightLevel: string; windowSize: string; needsSpaciousFeel: boolean;
  styleKey: string; anchorHex: string; favoriteColors: string; unwantedColors: string;
  luxuryLevel: string; budget: string; keepFurniture: boolean; keepFurnitureNotes: string;
  projectId: string; clientNotes: string;
  favoritePaints: FavoritePaint[];
}

export function emptyForm(): DesignProjectForm {
  return {
    title: "", customerId: "", clientName: "", clientPhone: "",
    unitType: "", areaM2: "", roomsCount: "", bathroomsCount: "", kitchensCount: "", receptionsCount: "",
    ceilingHeightM: "", unitCondition: "",
    unitOrientation: "", windowsDirection: "", lightLevel: "", windowSize: "", needsSpaciousFeel: false,
    styleKey: "", anchorHex: "", favoriteColors: "", unwantedColors: "",
    luxuryLevel: "", budget: "", keepFurniture: false, keepFurnitureNotes: "",
    projectId: "", clientNotes: "",
    favoritePaints: [],
  };
}

// ---------- تحويل النصوص والأرقام ----------

// يحوّل الأرقام العربية (٠-٩ و ۰-۹) لإنجليزية، والفاصلة العشرية العربية (٫) لنقطة، ويشيل فاصل الآلاف العربي (٬)
export function toAsciiDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٬/g, "")
    .replace(/٫/g, ".");
}

// فاضي → value: null ، رقم صحيح → value ، غلط → ok: false
// الفاصلة: لو بصيغة آلاف (1,500 أو 1,500,000) تتشال، ولو فاصلة عشرية (2,5) تتحول لنقطة
export function parseNumberInput(raw: string): { ok: boolean; value: number | null } {
  let t = toAsciiDigits(String(raw ?? "")).trim();
  if (t === "") return { ok: true, value: null };
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
  else if (/^\d+,\d+$/.test(t)) t = t.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return { ok: false, value: null };
  return { ok: true, value: Number(t) };
}

// قائمة ألوان مفصولة بمسافة أو فاصلة أو فاصلة عربية أو سطر جديد
export function parseColorList(text: string): { hexes: string[]; invalid: string[] } {
  const hexes: string[] = [];
  const invalid: string[] = [];
  for (const part of String(text ?? "").split(/[\s,;،]+/).filter(Boolean)) {
    const n = normalizeHex(part);
    if (!n) invalid.push(part);
    else if (!hexes.includes(n)) hexes.push(n);
  }
  return { hexes, invalid };
}

export type FormErrors = Partial<Record<keyof DesignProjectForm, string>>;

const COUNT_FIELDS: { key: "roomsCount" | "bathroomsCount" | "kitchensCount" | "receptionsCount"; label: string }[] = [
  { key: "roomsCount", label: "عدد الغرف" },
  { key: "bathroomsCount", label: "عدد الحمامات" },
  { key: "kitchensCount", label: "عدد المطابخ" },
  { key: "receptionsCount", label: "عدد الريسبشن" },
];

export function validateForm(f: DesignProjectForm): FormErrors {
  const e: FormErrors = {};
  const title = f.title.trim();
  if (!title) e.title = "اسم المشروع مطلوب.";
  else if (title.length > 200) e.title = "اسم المشروع طويل (الحد الأقصى 200 حرف).";
  if (f.clientName.trim().length > 200) e.clientName = "اسم العميل طويل (الحد الأقصى 200 حرف).";
  if (f.clientPhone.trim().length > 40) e.clientPhone = "رقم الهاتف طويل (الحد الأقصى 40 حرف).";

  const area = parseNumberInput(f.areaM2);
  if (!area.ok || (area.value !== null && (area.value <= 0 || area.value > 5000))) e.areaM2 = "المساحة لازم تكون رقم أكبر من صفر وحتى 5000 م².";

  for (const c of COUNT_FIELDS) {
    const n = parseNumberInput(f[c.key]);
    if (!n.ok || (n.value !== null && (!Number.isInteger(n.value) || n.value < 0 || n.value > 50))) e[c.key] = c.label + " لازم يكون رقم صحيح من 0 إلى 50.";
  }

  const h = parseNumberInput(f.ceilingHeightM);
  if (!h.ok || (h.value !== null && (h.value < 2 || h.value > 8))) e.ceilingHeightM = "ارتفاع السقف لازم يكون بين 2 و 8 متر.";

  const budget = parseNumberInput(f.budget);
  if (!budget.ok || (budget.value !== null && (budget.value < 0 || budget.value >= 1e12))) e.budget = "الميزانية لازم تكون رقم صفر أو أكبر.";

  if (f.unitOrientation.trim().length > 50) e.unitOrientation = "الحقل طويل (الحد الأقصى 50 حرف).";
  if (f.windowsDirection.trim().length > 50) e.windowsDirection = "الحقل طويل (الحد الأقصى 50 حرف).";
  if (f.styleKey.trim().length > STYLE_LABEL_MAX) e.styleKey = `اسم الطراز طويل (الحد الأقصى ${STYLE_LABEL_MAX} حرف).`;
  if (f.keepFurnitureNotes.trim().length > 1000) e.keepFurnitureNotes = "الملاحظات طويلة (الحد الأقصى 1000 حرف).";
  if (f.clientNotes.trim().length > CLIENT_NOTES_MAX) e.clientNotes = `ملاحظات العميل طويلة (الحد الأقصى ${CLIENT_NOTES_MAX} حرف).`;

  if (f.anchorHex.trim() && !normalizeHex(f.anchorHex)) e.anchorHex = "كود اللون غير صحيح (مثال: #D8C8B0).";
  for (const [key, label] of [["favoriteColors", "الألوان المفضلة"], ["unwantedColors", "الألوان غير المرغوبة"]] as const) {
    const p = parseColorList(f[key]);
    if (p.invalid.length) e[key] = label + ": كود غير صحيح (" + p.invalid.join("، ") + ").";
    else if (p.hexes.length > 10) e[key] = label + ": الحد الأقصى 10 ألوان.";
  }
  return e;
}

// ---------- فورم ↔ صف قاعدة البيانات ----------

const txt = (s: string): string | null => (s.trim() === "" ? null : s.trim());

// القيم اللي هتتبعت لـ insert / update (من غير created_by: القاعدة بتحطه)
export function formToPayload(f: DesignProjectForm) {
  const num = (s: string) => parseNumberInput(s).value;
  return {
    customer_id: txt(f.customerId),
    project_id: txt(f.projectId),
    title: f.title.trim(),
    client_name: txt(f.clientName),
    client_phone: txt(f.clientPhone),
    unit_type: txt(f.unitType),
    area_m2: num(f.areaM2),
    rooms_count: num(f.roomsCount),
    bathrooms_count: num(f.bathroomsCount),
    kitchens_count: num(f.kitchensCount),
    receptions_count: num(f.receptionsCount),
    ceiling_height_m: num(f.ceilingHeightM),
    unit_condition: txt(f.unitCondition),
    unit_orientation: txt(f.unitOrientation),
    windows_direction: txt(f.windowsDirection),
    light_level: txt(f.lightLevel),
    window_size: txt(f.windowSize),
    needs_spacious_feel: f.needsSpaciousFeel,
    style_key: txt(f.styleKey),
    anchor_hex: normalizeHex(f.anchorHex),
    favorite_colors: parseColorList(f.favoriteColors).hexes,
    unwanted_colors: parseColorList(f.unwantedColors).hexes,
    // لو لون اتشال من القايمة، وصفه من الكتالوج بيتشال معاه
    favorite_paints: f.favoritePaints.filter((p) => parseColorList(f.favoriteColors).hexes.includes(p.hex)),
    luxury_level: txt(f.luxuryLevel),
    budget: num(f.budget),
    keep_furniture: f.keepFurniture,
    keep_furniture_notes: txt(f.keepFurnitureNotes),
    client_notes: txt(f.clientNotes),
  };
}

const s = (v: string | null | undefined) => v ?? "";
const n = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function rowToForm(r: DesignProjectRow): DesignProjectForm {
  return {
    title: r.title, customerId: s(r.customer_id), clientName: s(r.client_name), clientPhone: s(r.client_phone),
    unitType: s(r.unit_type), areaM2: n(r.area_m2), roomsCount: n(r.rooms_count), bathroomsCount: n(r.bathrooms_count),
    kitchensCount: n(r.kitchens_count), receptionsCount: n(r.receptions_count),
    ceilingHeightM: n(r.ceiling_height_m), unitCondition: s(r.unit_condition),
    unitOrientation: s(r.unit_orientation), windowsDirection: s(r.windows_direction), lightLevel: s(r.light_level),
    windowSize: s(r.window_size), needsSpaciousFeel: r.needs_spacious_feel,
    styleKey: s(r.style_key), anchorHex: s(r.anchor_hex),
    favoriteColors: (r.favorite_colors ?? []).join(" "), unwantedColors: (r.unwanted_colors ?? []).join(" "),
    luxuryLevel: s(r.luxury_level), budget: n(r.budget), keepFurniture: r.keep_furniture, keepFurnitureNotes: s(r.keep_furniture_notes),
    projectId: s(r.project_id), clientNotes: s(r.client_notes),
    favoritePaints: normalizeFavoritePaints(r.favorite_paints),
  };
}

// ---------- مدخلات محرك الألوان ومقترحات للحفظ ----------

export function advisorInputFromRow(r: DesignProjectRow): AdvisorInput | null {
  if (!r.anchor_hex) return null;
  const light: LightLevel = r.light_level === "bright" || r.light_level === "dim" ? r.light_level : "normal";
  return {
    anchorHex: r.anchor_hex,
    style: resolveStyle(r.style_key).engineKey,
    light,
    needsSpaciousFeel: r.needs_spacious_feel,
  };
}

export function proposalsToInsertRows(designProjectId: string, result: AdvisorResult) {
  return result.proposals.map((p) => ({
    design_project_id: designProjectId,
    tier: p.tier,
    harmony: p.harmony,
    generated_colors: p.colors,
    colors: p.colors,
    adjustments: p.adjustments,
    violations: p.violations,
    engine_version: COLOR_ENGINE_VERSION,
    is_approved: false,
    materials: {}, // إعادة التوليد بتغيّر الألوان، فالخامات المختارة قبلها بتتصفّر
  }));
}

// ---------- ترجمة أخطاء قاعدة البيانات لرسالة عربي واضحة ----------
export function mapDbErrorMessage(err: { code?: string; message?: string } | null | undefined, messages: {
  tablesMissing: string; columnMissing: string; forbidden: string; invalidValue: string; duplicate: string; generic: string;
}): string {
  const code = err?.code ?? "";
  const msg = (err?.message ?? "").toLowerCase();
  // عمود ناقص (كود اتنشر قبل SQL الدفعة): لازم يتفحص قبل "جدول ناقص" لأن رسالة Postgres فيها does not exist برضه
  if (code === "42703" || code === "PGRST204" || (msg.includes("column") && (msg.includes("does not exist") || msg.includes("could not find")))) return messages.columnMissing;
  if (code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("could not find the table")) return messages.tablesMissing;
  if (code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) return messages.forbidden;
  if (code === "23514" || code === "22P02" || code === "22003" || code === "23502") return messages.invalidValue;
  if (code === "23505") return messages.duplicate;
  return messages.generic;
}
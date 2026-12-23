// نموذج تصميم الفراغ (الغرفة): أبعاد الفراغ وصور الموقع، وبنود التصميم لكل اقتراح (دهان، أرضية، سقف، بانوهات، باب مخفي، مكتبة تلفزيون، إضاءة، أثاث).
// كود بحت بدون اتصال بقاعدة بيانات. القيود هنا نفس قيود جدول design_spaces في SQL الدفعة 51.
import type { TierId } from "./colorAdvisor";
import { parseNumberInput } from "./designProjectsLogic";

export const BRIEF_TEXT_MAX = 300;
export const BRIEF_NOTES_MAX = 1000;
export const KELVIN_MIN = 2000;
export const KELVIN_MAX = 7000;
export const MAX_SITE_PHOTOS = 6;
export const IMAGE_PATH_PREFIX = "design/";

export const FLOOR_MATERIALS = ["porcelain", "ceramic"] as const;
export const FLOOR_FINISHES = ["glossy", "matte"] as const;
export const CEILING_TYPES = ["flat_led_trough", "flat_only", "trough_only", "cornices", "paint_only"] as const;
export const FURNITURE_SETS = ["modern_chic_dining", "corner_tv_unit", "custom"] as const;
export const PAINT_SOURCES = ["proposal", "custom"] as const;

export type FloorMaterial = (typeof FLOOR_MATERIALS)[number];
export type FloorFinish = (typeof FLOOR_FINISHES)[number];
export type CeilingType = (typeof CEILING_TYPES)[number];
export type FurnitureSet = (typeof FURNITURE_SETS)[number];
export type PaintSource = (typeof PAINT_SOURCES)[number];

export interface ImageRef { path: string; name: string }

export interface SpaceBrief {
  paint: { source: PaintSource; custom_text: string; image: ImageRef | null };
  floor: { material: FloorMaterial; color: string; pattern: string; size: string; finish: FloorFinish; image: ImageRef | null };
  ceiling: { type: CeilingType; note: string; image: ImageRef | null };
  panels: boolean;
  hidden_door: boolean;
  tv_unit: { enabled: boolean; note: string; image: ImageRef | null };
  light_kelvin: number | null;
  furniture: { set: FurnitureSet; note: string };
  extra_notes: string;
}
export type SpaceBriefs = Partial<Record<TierId, SpaceBrief>>;

export interface SpaceRow {
  id: string;
  design_project_id: string;
  name: string;
  room_type?: string | null;
  length_m: number | null;
  width_m: number | null;
  site_photos: unknown;
  briefs: unknown;
  renders: unknown;
  unit_design?: unknown; // jsonb: تصميم الفراغ في «تصميم الوحدة»
  created_by: string;
  created_at: string;
  updated_at: string;
}

export function defaultBrief(): SpaceBrief {
  return {
    paint: { source: "proposal", custom_text: "", image: null },
    floor: { material: "porcelain", color: "", pattern: "", size: "", finish: "glossy", image: null },
    ceiling: { type: "flat_led_trough", note: "", image: null },
    panels: false,
    hidden_door: false,
    tv_unit: { enabled: false, note: "", image: null },
    light_kelvin: null,
    furniture: { set: "modern_chic_dining", note: "" },
    extra_notes: "",
  };
}

// ---------- تنقية ما اتخزّن في القاعدة (JSON) وإرجاعه لشكل سليم ----------
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.find((a) => a === v) ?? fallback);
const bool = (v: unknown): boolean => v === true;

export function normalizeImageRef(v: unknown): ImageRef | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const path = typeof r.path === "string" ? r.path : "";
  // المسارات لازم تبدأ بمجلد التصميم وماتحتويش على .. (عشان ماحدش يشاور على ملفات تانية في الـ bucket)
  if (!path.startsWith(IMAGE_PATH_PREFIX) || path.includes("..") || path.length > 300) return null;
  return { path, name: str(r.name, 120) || "صورة" };
}

export function normalizeBrief(raw: unknown): SpaceBrief {
  const d = defaultBrief();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, Record<string, unknown> | unknown>;
  const obj = (k: string) => (r[k] && typeof r[k] === "object" ? (r[k] as Record<string, unknown>) : {});
  const paint = obj("paint"), floor = obj("floor"), ceiling = obj("ceiling"), tv = obj("tv_unit"), furniture = obj("furniture");
  const k = (r as Record<string, unknown>).light_kelvin;
  return {
    paint: { source: pick(paint.source, PAINT_SOURCES, d.paint.source), custom_text: str(paint.custom_text, BRIEF_TEXT_MAX), image: normalizeImageRef(paint.image) },
    floor: {
      material: pick(floor.material, FLOOR_MATERIALS, d.floor.material),
      color: str(floor.color, BRIEF_TEXT_MAX), pattern: str(floor.pattern, BRIEF_TEXT_MAX), size: str(floor.size, 60),
      finish: pick(floor.finish, FLOOR_FINISHES, d.floor.finish), image: normalizeImageRef(floor.image),
    },
    ceiling: { type: pick(ceiling.type, CEILING_TYPES, d.ceiling.type), note: str(ceiling.note, BRIEF_TEXT_MAX), image: normalizeImageRef(ceiling.image) },
    panels: bool((r as Record<string, unknown>).panels),
    hidden_door: bool((r as Record<string, unknown>).hidden_door),
    tv_unit: { enabled: bool(tv.enabled), note: str(tv.note, BRIEF_TEXT_MAX), image: normalizeImageRef(tv.image) },
    light_kelvin: typeof k === "number" && Number.isInteger(k) && k >= KELVIN_MIN && k <= KELVIN_MAX ? k : null,
    furniture: { set: pick(furniture.set, FURNITURE_SETS, d.furniture.set), note: str(furniture.note, BRIEF_TEXT_MAX) },
    extra_notes: str((r as Record<string, unknown>).extra_notes, BRIEF_NOTES_MAX),
  };
}

export function normalizeBriefs(raw: unknown): Record<TierId, SpaceBrief> {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    economic_elegant: normalizeBrief(o.economic_elegant),
    modern_balanced: normalizeBrief(o.modern_balanced),
    luxury_premium: normalizeBrief(o.luxury_premium),
  };
}

export function normalizeSitePhotos(raw: unknown): ImageRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeImageRef).filter((x): x is ImageRef => x !== null).slice(0, MAX_SITE_PHOTOS);
}

// ---------- التحقق من نموذج التصميم (قبل الحفظ) ----------
export type BriefErrors = Partial<Record<"light_kelvin" | "floor_color" | "floor_pattern" | "floor_size" | "paint_custom" | "ceiling_note" | "tv_note" | "furniture_note" | "extra_notes", string>>;

export function validateBrief(b: SpaceBrief, kelvinText?: string): BriefErrors {
  const e: BriefErrors = {};
  if (kelvinText !== undefined && kelvinText.trim() !== "") {
    const p = parseNumberInput(kelvinText);
    if (!p.ok || p.value === null || !Number.isInteger(p.value) || p.value < KELVIN_MIN || p.value > KELVIN_MAX) {
      e.light_kelvin = `درجة الإضاءة لازم تكون رقم صحيح بين ${KELVIN_MIN} و ${KELVIN_MAX} كلفن.`;
    }
  }
  const tooLong = (v: string, max: number) => v.trim().length > max;
  if (tooLong(b.floor.color, BRIEF_TEXT_MAX)) e.floor_color = `الحقل طويل (الحد الأقصى ${BRIEF_TEXT_MAX} حرف).`;
  if (tooLong(b.floor.pattern, BRIEF_TEXT_MAX)) e.floor_pattern = `الحقل طويل (الحد الأقصى ${BRIEF_TEXT_MAX} حرف).`;
  if (tooLong(b.floor.size, 60)) e.floor_size = "المقاس طويل (الحد الأقصى 60 حرف).";
  if (tooLong(b.paint.custom_text, BRIEF_TEXT_MAX)) e.paint_custom = `الحقل طويل (الحد الأقصى ${BRIEF_TEXT_MAX} حرف).`;
  if (tooLong(b.ceiling.note, BRIEF_TEXT_MAX)) e.ceiling_note = `الحقل طويل (الحد الأقصى ${BRIEF_TEXT_MAX} حرف).`;
  if (tooLong(b.tv_unit.note, BRIEF_TEXT_MAX)) e.tv_note = `الحقل طويل (الحد الأقصى ${BRIEF_TEXT_MAX} حرف).`;
  if (tooLong(b.furniture.note, BRIEF_TEXT_MAX)) e.furniture_note = `الحقل طويل (الحد الأقصى ${BRIEF_TEXT_MAX} حرف).`;
  if (tooLong(b.extra_notes, BRIEF_NOTES_MAX)) e.extra_notes = `الملاحظات طويلة (الحد الأقصى ${BRIEF_NOTES_MAX} حرف).`;
  return e;
}

// ---------- نموذج الفراغ نفسه (الاسم والأبعاد) ----------
export interface SpaceForm { name: string; lengthM: string; widthM: string }
export const emptySpaceForm = (): SpaceForm => ({ name: "", lengthM: "", widthM: "" });
export type SpaceFormErrors = Partial<Record<keyof SpaceForm, string>>;

export function validateSpaceForm(f: SpaceForm): SpaceFormErrors {
  const e: SpaceFormErrors = {};
  const name = f.name.trim();
  if (!name) e.name = "اسم الفراغ مطلوب (مثال: الريسبشن).";
  else if (name.length > 100) e.name = "الاسم طويل (الحد الأقصى 100 حرف).";
  for (const [key, label] of [["lengthM", "الطول"], ["widthM", "العرض"]] as const) {
    const p = parseNumberInput(f[key]);
    if (!p.ok || (p.value !== null && (p.value <= 0 || p.value > 100))) e[key] = `${label} لازم يكون رقم أكبر من صفر وحتى 100 متر.`;
  }
  return e;
}

export function spaceFormToPayload(f: SpaceForm) {
  return { name: f.name.trim(), length_m: parseNumberInput(f.lengthM).value, width_m: parseNumberInput(f.widthM).value };
}

export function spaceRowToForm(r: SpaceRow): SpaceForm {
  return { name: r.name, lengthM: r.length_m === null ? "" : String(r.length_m), widthM: r.width_m === null ? "" : String(r.width_m) };
}

// ---------- نتائج الصور (من Gemini) وحالة تأكيد المطابقة لكل اقتراح ----------
export type RenderKind = "render" | "board"; // render = صورة واقعية فقط (اللوحة بتتركّب في البرنامج)، board = لوحة كاملة جاهزة من Gemini
export interface RenderEntry {
  image: ImageRef;
  kind: RenderKind;
  confirmed: boolean; // تأكيد المهندس إن الصورة مطابقة للتصميم الإنشائي
  confirmed_at: string | null;
  confirmed_by: string | null;
}
export type SpaceRenders = Partial<Record<TierId, RenderEntry>>;

export function normalizeRenders(raw: unknown): SpaceRenders {
  const out: SpaceRenders = {};
  if (!raw || typeof raw !== "object") return out;
  const o = raw as Record<string, unknown>;
  for (const tier of ["economic_elegant", "modern_balanced", "luxury_premium"] as const) {
    const e = o[tier];
    if (!e || typeof e !== "object") continue;
    const r = e as Record<string, unknown>;
    const image = normalizeImageRef(r.image);
    if (!image) continue;
    const confirmed = r.confirmed === true;
    out[tier] = {
      image,
      kind: r.kind === "board" ? "board" : "render",
      confirmed,
      confirmed_at: confirmed ? str(r.confirmed_at, 40) || null : null,
      confirmed_by: confirmed ? str(r.confirmed_by, 64) || null : null,
    };
  }
  return out;
}
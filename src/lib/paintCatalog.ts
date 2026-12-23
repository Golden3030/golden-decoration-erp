// كتالوج ألوان الدهانات: الأنواع، وقراءة ملف الاستيراد (CSV أو نص منسوخ من Excel)، والتحقق من كل صف.
// كود بحت بدون اتصال بقاعدة بيانات. القيود هنا نفس قيود جدول design_paint_colors في SQL الدفعة 49.
import { normalizeHex, type ElementId } from "./colorAdvisor";

export const PAINT_IMPORT_MAX_ROWS = 2000;
export const PAINT_IMPORT_TEMPLATE_HEADER = "Code,English_Name,Arabic_Name,Color_Family,HEX,Common_Usage";
export const PAINT_ELEMENTS = ["walls", "feature", "ceiling"] as const; // العناصر اللي بتتدهن وبتتطابق مع الكتالوج
export type PaintElement = (typeof PAINT_ELEMENTS)[number];

export interface PaintColorRow {
  id: string;
  brand: string;
  product_line: string;
  color_code: string;
  color_name_ar: string | null;
  color_name_en: string | null;
  hex: string;
  finish: string | null;
  notes: string | null;
  color_family?: string | null;
  common_usage?: string | null;
  is_active: boolean;
}

export interface PaintImportRow {
  brand: string;
  product_line: string;
  color_code: string;
  color_name_ar: string | null;
  color_name_en: string | null;
  hex: string;
  finish: string | null;
  notes: string | null;
  color_family?: string | null;
  common_usage?: string | null;
}

export interface ImportError { line: number; message: string }
export interface ImportResult { rows: PaintImportRow[]; errors: ImportError[]; duplicates: number }

// لقطة من اللون المختار وقت الاختيار (بتتخزن في design_proposals.materials)
export interface PaintSelection {
  paint_id: string;
  brand: string;
  product_line: string;
  color_code: string;
  color_name: string;
  hex: string;
  delta_e: number;
}
export type MaterialsMap = Partial<Record<ElementId, PaintSelection>>;

export function paintDisplayName(p: { color_name_ar: string | null; color_name_en: string | null; color_code: string }): string {
  return (p.color_name_ar || "").trim() || (p.color_name_en || "").trim() || p.color_code;
}

export function toPaintSelection(p: PaintColorRow, deltaE: number): PaintSelection {
  return {
    paint_id: p.id,
    brand: p.brand,
    product_line: p.product_line,
    color_code: p.color_code,
    color_name: paintDisplayName(p),
    hex: p.hex,
    delta_e: Math.round(deltaE * 10) / 10,
  };
}

// ---------- قراءة النص المفصول ----------

// الفاصل: Tab (النسخ من Excel) أو ; أو ، حسب أكتر فاصل في أول سطر
function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/).find((l) => l.trim() !== "") ?? "";
  const counts: [string, number][] = [["\t", first.split("\t").length], [";", first.split(";").length], [",", first.split(",").length]];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 1 ? counts[0][0] : ",";
}

export function parseDelimited(text: string): string[][] {
  const src = String(text ?? "").replace(/^\uFEFF/, "");
  const delim = detectDelimiter(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      rows.push(row); row = [];
    } else field += ch;
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

const HEADER_ALIASES: Record<keyof PaintImportRow, string[]> = {
  brand: ["brand", "company", "الشركة", "الماركة", "الشركة المصنعة"],
  product_line: ["product_line", "product", "line", "المنتج", "خط المنتج", "نوع الدهان"],
  color_code: ["color_code", "code", "كود اللون", "الكود", "رقم اللون"],
  color_name_ar: ["color_name_ar", "arabic_name", "name_ar", "اسم اللون", "اسم اللون بالعربي"],
  color_name_en: ["color_name_en", "english_name", "name_en", "color_name", "اسم اللون بالانجليزي", "اسم اللون بالإنجليزي"],
  hex: ["hex", "rgb", "كود hex", "كود الهيكس", "لون الشاشة"],
  finish: ["finish", "sheen", "التشطيب", "اللمعة"],
  notes: ["notes", "ملاحظات"],
  color_family: ["color_family", "family", "عائلة اللون"],
  common_usage: ["common_usage", "usage", "الاستخدام", "الاستخدام الشائع"],
};

const norm = (s: string) => s.replace(/^\uFEFF/, "").trim().toLowerCase();

function columnIndex(header: string[]): Partial<Record<keyof PaintImportRow, number>> {
  const out: Partial<Record<keyof PaintImportRow, number>> = {};
  header.forEach((h, i) => {
    const key = (Object.keys(HEADER_ALIASES) as (keyof PaintImportRow)[]).find((k) => HEADER_ALIASES[k].includes(norm(h)));
    if (key && out[key] === undefined) out[key] = i;
  });
  return out;
}

const LIMITS = { brand: 100, product_line: 150, color_code: 60, color_name_ar: 100, color_name_en: 100, finish: 60, notes: 500, color_family: 60, common_usage: 200 };

// defaultBrand: اسم الشركة للملفات اللي مفيهاش عمود شركة (شيت شركة واحدة)
export function parsePaintImport(text: string, defaultBrand = ""): ImportResult {
  const table = parseDelimited(text).filter((r) => r.some((c) => c.trim() !== ""));
  const errors: ImportError[] = [];
  if (table.length === 0) return { rows: [], errors: [{ line: 1, message: "الملف فاضي." }], duplicates: 0 };

  const idx = columnIndex(table[0]);
  const fallback = defaultBrand.trim();
  const required = fallback ? (["color_code", "hex"] as const) : (["brand", "color_code", "hex"] as const);
  const missing = required.filter((k) => idx[k] === undefined);
  if (missing.length) {
    return { rows: [], errors: [{ line: 1, message: "العناوين ناقصة: " + missing.join("، ") + ". الأعمدة المطلوبة: Code و HEX، واسم الشركة (عمود brand أو خانة الشركة)." }], duplicates: 0 };
  }
  if (table.length - 1 > PAINT_IMPORT_MAX_ROWS) {
    return { rows: [], errors: [{ line: 1, message: `عدد الصفوف أكبر من الحد (${PAINT_IMPORT_MAX_ROWS}). قسّم الملف.` }], duplicates: 0 };
  }

  const byKey = new Map<string, PaintImportRow>();
  let duplicates = 0;
  table.slice(1).forEach((cells, i) => {
    const line = i + 2; // رقم السطر في الملف (العنوان سطر 1)
    const get = (k: keyof PaintImportRow) => (idx[k] === undefined ? "" : (cells[idx[k] as number] ?? "").trim());
    const brand = idx.brand === undefined ? fallback : get("brand");
    const code = get("color_code");
    const hex = normalizeHex(get("hex"));
    const problems: string[] = [];
    if (brand.length > LIMITS.brand && idx.brand === undefined) problems.push("اسم الشركة طويل");
    if (!brand) problems.push("الشركة مطلوبة");
    if (!code) problems.push("كود اللون مطلوب");
    if (!hex) problems.push("كود HEX غير صحيح (" + (get("hex") || "فاضي") + ")");
    for (const k of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
      if (get(k).length > LIMITS[k]) problems.push(`${k} أطول من ${LIMITS[k]} حرف`);
    }
    if (problems.length || !hex) {
      errors.push({ line, message: problems.join("، ") });
      return;
    }
    const row: PaintImportRow = {
      brand, product_line: get("product_line"), color_code: code,
      color_name_ar: get("color_name_ar") || null, color_name_en: get("color_name_en") || null,
      hex,
    } as PaintImportRow;
    // العمود الاختياري اللي مش موجود في الملف مايتبعتش، عشان مايمسحش قيمة محفوظة في الكتالوج
    for (const k of ["color_name_ar", "color_name_en", "finish", "notes", "color_family", "common_usage"] as const) {
      if (idx[k] !== undefined) row[k] = get(k) || null;
    }
    const key = [row.brand, row.product_line, row.color_code].join("\u0001");
    if (byKey.has(key)) duplicates++;
    byKey.set(key, row); // آخر صف مكرر هو اللي بيفضل
  });
  return { rows: [...byKey.values()], errors, duplicates };
}
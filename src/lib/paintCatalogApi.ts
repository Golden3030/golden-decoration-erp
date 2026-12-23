// اتصال كتالوج الدهانات والخامات المختارة بقاعدة البيانات (من المتصفح بجلسة المستخدم، والحماية الفعلية في RLS).
import { supabase } from "@/lib/supabaseClient";
import type { PaintColorRow, PaintImportRow, MaterialsMap } from "./paintCatalog";
import { DesignApiError } from "./designProjectsApi";
import { mapDbErrorMessage, type ProposalRow } from "./designProjectsLogic";
import { ERRORS } from "./designerLabels";

type DbError = { code?: string; message?: string } | null;

function fail(err: DbError): never {
  // جدول الكتالوج نفسه ناقص (الدفعة 49 ماتنفذتش): رسالة أوضح من رسالة جداول التصميم
  const msg = (err?.message ?? "").toLowerCase();
  if (msg.includes("design_paint_colors") && (err?.code === "42P01" || err?.code === "PGRST205")) throw new DesignApiError(ERRORS.columnMissing);
  throw new DesignApiError(mapDbErrorMessage(err, ERRORS));
}

const PAGE = 1000;
const MAX_PAGES = 5;

// كل الألوان النشطة (بصفحات، لأن الحد الافتراضي 1000 صف في الطلب)
export async function listPaintColors(): Promise<PaintColorRow[]> {
  const all: PaintColorRow[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from("design_paint_colors")
      .select("id, brand, product_line, color_code, color_name_ar, color_name_en, hex, finish, notes, color_family, common_usage, is_active")
      .eq("is_active", true)
      .order("brand", { ascending: true })
      .order("product_line", { ascending: true })
      .order("color_code", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) fail(error);
    const rows = (data ?? []) as PaintColorRow[];
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return all;
}

// استيراد على دفعات 500 صف: الصف الموجود (نفس الشركة والمنتج والكود) بيتحدّث
export async function importPaintColors(rows: PaintImportRow[]): Promise<number> {
  let done = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const { error } = await supabase.from("design_paint_colors").upsert(chunk, { onConflict: "brand,product_line,color_code" });
    if (error) {
      if (done > 0) throw new DesignApiError(`اتستورد ${done} لون وبعدها حصل خطأ. أعد الاستيراد (الصفوف المكررة بتتحدّث ومفيش تكرار).`);
      fail(error);
    }
    done += chunk.length;
  }
  return done;
}

export async function deletePaintColor(id: string): Promise<void> {
  const { data, error } = await supabase.from("design_paint_colors").delete().eq("id", id).select("id");
  if (error) fail(error);
  if (!data || data.length === 0) throw new DesignApiError(ERRORS.forbidden);
}

export async function updateProposalMaterials(proposalId: string, materials: MaterialsMap): Promise<ProposalRow> {
  const { data, error } = await supabase.from("design_proposals").update({ materials }).eq("id", proposalId).select("*").single();
  if (error) fail(error);
  return data as ProposalRow;
}
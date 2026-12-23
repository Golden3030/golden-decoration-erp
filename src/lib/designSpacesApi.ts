// اتصال الفراغات (design_spaces) بقاعدة البيانات. الحماية الفعلية في RLS (تابعة لمشروع التصميم الأب).
import { supabase } from "@/lib/supabaseClient";
import { DesignApiError } from "./designProjectsApi";
import { mapDbErrorMessage } from "./designProjectsLogic";
import { ERRORS } from "./designerLabels";
import type { ImageRef, SpaceBriefs, SpaceRenders, SpaceRow } from "./spaceBrief";

function fail(err: { code?: string; message?: string } | null): never {
  const msg = (err?.message ?? "").toLowerCase();
  if (msg.includes("design_spaces") && (err?.code === "42P01" || err?.code === "PGRST205")) throw new DesignApiError("جدول الفراغات لسه ماتنشأش. نفّذ ملف SQL الدفعة 51 الأول.");
  throw new DesignApiError(mapDbErrorMessage(err, ERRORS));
}

export async function listSpaces(designProjectId: string): Promise<SpaceRow[]> {
  const { data, error } = await supabase.from("design_spaces").select("*").eq("design_project_id", designProjectId).order("created_at", { ascending: true });
  if (error) fail(error);
  return (data ?? []) as SpaceRow[];
}

export async function createSpace(designProjectId: string, payload: { name: string; length_m: number | null; width_m: number | null }): Promise<SpaceRow> {
  const { data, error } = await supabase.from("design_spaces").insert({ design_project_id: designProjectId, ...payload }).select("*").single();
  if (error) fail(error);
  return data as SpaceRow;
}

export interface SpaceUpdate { name: string; length_m: number | null; width_m: number | null; site_photos: ImageRef[]; briefs?: SpaceBriefs; room_type?: string; unit_design?: object }

export async function updateSpace(id: string, patch: SpaceUpdate): Promise<SpaceRow> {
  const { data, error } = await supabase.from("design_spaces").update(patch).eq("id", id).select("*").single();
  if (error) fail(error);
  return data as SpaceRow;
}

export async function deleteSpace(id: string): Promise<void> {
  const { data, error } = await supabase.from("design_spaces").delete().eq("id", id).select("id");
  if (error) fail(error);
  if (!data || data.length === 0) throw new DesignApiError(ERRORS.forbidden);
}

// حفظ نتائج الصور وتأكيد المطابقة فقط (من غير ما نلمس باقي بيانات الفراغ)
export async function updateSpaceRenders(id: string, renders: SpaceRenders): Promise<SpaceRow> {
  const { data, error } = await supabase.from("design_spaces").update({ renders }).eq("id", id).select("*").single();
  if (error) fail(error);
  return data as SpaceRow;
}
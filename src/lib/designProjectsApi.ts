// اتصال وحدة Golden AI Designer بقاعدة البيانات (من المتصفح بجلسة المستخدم، والحماية الفعلية في RLS).
// الأخطاء بترجع كرسالة عربي واضحة (DesignApiError). جداول الدفعة 45 لازم تكون منشأة.
import { supabase } from "@/lib/supabaseClient";
import type { AdvisorResult, PaletteHex } from "./colorAdvisor";
import {
  mapDbErrorMessage, proposalsToInsertRows,
  type DesignProjectRow, type FavoriteColorRow, type ProposalRow, type formToPayload,
} from "./designProjectsLogic";
import { ERRORS } from "./designerLabels";
import type { LinkedProject } from "./designAutofill";

export class DesignApiError extends Error {}

type DbError = { code?: string; message?: string } | null;
function fail(err: DbError): never {
  throw new DesignApiError(mapDbErrorMessage(err, ERRORS));
}

type Payload = ReturnType<typeof formToPayload>;

export async function listDesignProjects(): Promise<DesignProjectRow[]> {
  const { data, error } = await supabase
    .from("design_projects").select("*").order("updated_at", { ascending: false }).limit(200);
  if (error) fail(error);
  return (data ?? []) as DesignProjectRow[];
}

export async function createDesignProject(payload: Payload): Promise<DesignProjectRow> {
  const { data, error } = await supabase.from("design_projects").insert(payload).select("*").single();
  if (error) fail(error);
  return data as DesignProjectRow;
}

export async function updateDesignProject(id: string, payload: Payload): Promise<DesignProjectRow> {
  const { data, error } = await supabase.from("design_projects").update(payload).eq("id", id).select("*").single();
  if (error) fail(error);
  return data as DesignProjectRow;
}

export async function updateProjectAnchor(id: string, hex: string): Promise<void> {
  const { data, error } = await supabase.from("design_projects").update({ anchor_hex: hex }).eq("id", id).select("id");
  if (error) fail(error);
  if (!data || data.length === 0) throw new DesignApiError(ERRORS.forbidden);
}

export async function deleteDesignProject(id: string): Promise<void> {
  // الحذف المسموح لأدوار محددة فقط (RLS). لو مفيش صف اتحذف يبقى مفيش صلاحية
  const { data, error } = await supabase.from("design_projects").delete().eq("id", id).select("id");
  if (error) fail(error);
  if (!data || data.length === 0) throw new DesignApiError(ERRORS.forbidden);
}

export async function listProposals(projectId: string): Promise<ProposalRow[]> {
  const { data, error } = await supabase.from("design_proposals").select("*").eq("design_project_id", projectId);
  if (error) fail(error);
  return (data ?? []) as ProposalRow[];
}

// يحفظ المقترحات الثلاثة (مقترح واحد لكل فئة: الجديد بيحل محل القديم) ويحدّث حالة المشروع
export async function saveGeneratedProposals(projectId: string, result: AdvisorResult): Promise<ProposalRow[]> {
  const { data, error } = await supabase
    .from("design_proposals")
    .upsert(proposalsToInsertRows(projectId, result), { onConflict: "design_project_id,tier" })
    .select("*");
  if (error) fail(error);
  const { error: e2 } = await supabase.from("design_projects").update({ status: "proposals_ready" }).eq("id", projectId);
  if (e2) fail(e2);
  return (data ?? []) as ProposalRow[];
}

export async function updateProposalColors(id: string, colors: PaletteHex, violations: { code: string; element: string }[]): Promise<ProposalRow> {
  const { data, error } = await supabase.from("design_proposals").update({ colors, violations }).eq("id", id).select("*").single();
  if (error) fail(error);
  return data as ProposalRow;
}

export async function listFavorites(): Promise<FavoriteColorRow[]> {
  const { data, error } = await supabase.from("design_favorite_colors").select("id, hex, label").order("created_at", { ascending: false });
  if (error) fail(error);
  return (data ?? []) as FavoriteColorRow[];
}

export async function addFavorite(hex: string, label: string | null): Promise<FavoriteColorRow> {
  const { data, error } = await supabase.from("design_favorite_colors").insert({ hex, label }).select("id, hex, label").single();
  if (error) fail(error);
  return data as FavoriteColorRow;
}

export async function removeFavorite(id: string): Promise<void> {
  const { error } = await supabase.from("design_favorite_colors").delete().eq("id", id);
  if (error) fail(error);
}

export interface CustomerOption { id: string; name: string; mobile: string }

// عملاء للربط. موظف المبيعات يشوف عملاءه المسجلين عليه بس (نفس شرط الربط في القاعدة)
export async function listCustomersForLink(role: string, userId: string): Promise<CustomerOption[]> {
  let q = supabase.from("customers").select("id, name, mobile").order("name", { ascending: true }).limit(300);
  if (String(role).toLowerCase() === "sales") q = q.eq("assigned_to", userId);
  const { data, error } = await q;
  if (error) fail(error);
  return (data ?? []) as CustomerOption[];
}

// مشاريع العميل المسجلة في النظام (لتعبئة بيانات الوحدة تلقائياً). الصلاحيات بتتحكم فيها قاعدة البيانات
export async function listCustomerProjects(customerId: string): Promise<LinkedProject[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, project_name, unit_type, area, rooms_count, bathrooms_count, kitchens_count, receptions_count")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) fail(error);
  return (data ?? []) as LinkedProject[];
}

export async function getCurrentUserRole(): Promise<{ id: string; role: string } | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  return { id: user.id, role: String(data?.role ?? "").toLowerCase() };
}
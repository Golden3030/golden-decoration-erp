// رفع المخطط وتحليله وحفظه، وإضافة فراغاته لتبويب «الغرف» (من المتصفح بجلسة المستخدم، والحماية في RLS).
import { supabase } from "@/lib/supabaseClient";
import { fetchAiJson } from "./fetchAi";
import { uploadToDrive } from "./driveClient";
import { encodeDriveId } from "./drivePath";
import { DesignApiError } from "./designProjectsApi";
import { mapDbErrorMessage } from "./designProjectsLogic";
import { ERRORS } from "./designerLabels";
import { listSpaces } from "./designSpacesApi";
import { buildPlanPath, planRoomSync, validatePlanFile, type FloorPlan, type PlanAnalysis, type PlanRoom } from "./floorPlan";

const fail = (err: { code?: string; message?: string } | null): never => { throw new DesignApiError(mapDbErrorMessage(err, ERRORS)); };

export async function uploadFloorPlan(projectId: string, file: File): Promise<FloorPlan> {
  const problem = validatePlanFile(file);
  if (problem) throw new DesignApiError(problem);
  let id: string;
  try {
    id = await uploadToDrive(file, { designProjectId: projectId, category: 1, name: `floorplan-${file.name || "plan"}` });
  } catch (err: any) {
    throw new DesignApiError("تعذّر رفع المخطط: " + err.message);
  }
  const path = buildPlanPath(projectId, file.type, encodeDriveId(id));
  return { path, name: (file.name || "المخطط").slice(0, 120), analysis: null, analyzed_at: null };
}

export async function saveFloorPlan(projectId: string, plan: FloorPlan): Promise<void> {
  const { error } = await supabase.from("design_projects").update({ floor_plan: plan }).eq("id", projectId);
  if (error) fail(error);
}

export async function requestPlanAnalysis(projectId: string, path: string): Promise<PlanAnalysis> {
  const res = await fetchAiJson(
    "/api/ai/floor-plan",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, path }) },
    { retries: 0 }
  );
  return res.analysis as PlanAnalysis;
}

// يضيف فراغات المخطط للغرف. الموجود بنفس الاسم مايتمسحش ولا يتكتب فوقه
export async function syncPlanRooms(projectId: string, rooms: PlanRoom[]): Promise<{ added: number; completed: number }> {
  const { insert, update } = planRoomSync(rooms, await listSpaces(projectId));
  if (insert.length) {
    const rows = insert.map((r) => ({ design_project_id: projectId, name: r.name, length_m: r.length_m, width_m: r.width_m, room_type: r.type }));
    const { error } = await supabase.from("design_spaces").insert(rows);
    if (error) fail(error);
  }
  for (const u of update) {
    const { error } = await supabase.from("design_spaces").update(u.patch).eq("id", u.id);
    if (error) fail(error);
  }
  return { added: insert.length, completed: update.length };
}
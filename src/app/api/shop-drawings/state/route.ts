// حفظ واسترجاع شغل اللوحات لكل مشروع (للموظفين فقط)
import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getServiceSupabase } from "@/lib/serverAuth";

const TABLE = "shop_drawing_states";

async function requireStaff() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const db = getServiceSupabase();
  const { data: profile } = await db.from("users").select("role").eq("id", user.id).single();
  const role = String(profile?.role || "").toLowerCase();
  return role && role !== "client" ? { userId: user.id, db } : null;
}

const denied = () => NextResponse.json({ error: "غير مصرح لك بهذا الإجراء." }, { status: 403 });

export async function GET(req: Request) {
  const staff = await requireStaff();
  if (!staff) return denied();
  const projectId = new URL(req.url).searchParams.get("projectId");
  if (!projectId) return NextResponse.json({ error: "المشروع غير محدد." }, { status: 400 });

  const { data, error } = await staff.db.from(TABLE).select("data, updated_at").eq("project_id", projectId).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ saved: data?.data ?? null, updatedAt: data?.updated_at ?? null });
}

export async function PUT(req: Request) {
  const staff = await requireStaff();
  if (!staff) return denied();
  const { projectId, data, baseUpdatedAt, force } = await req.json();
  if (!projectId || !data) return NextResponse.json({ error: "بيانات الحفظ ناقصة." }, { status: 400 });

  if (!force) {
    const { data: current } = await staff.db.from(TABLE).select("updated_at").eq("project_id", String(projectId)).maybeSingle();
    if (current && Date.parse(current.updated_at) !== Date.parse(baseUpdatedAt || "")) {
      return NextResponse.json({ error: "تم حفظ هذا المشروع من مكان آخر بعد أن فتحته.", conflict: true }, { status: 409 });
    }
  }
  const updatedAt = new Date().toISOString();
  const { error } = await staff.db
    .from(TABLE)
    .upsert({ project_id: String(projectId), data, updated_by: staff.userId, updated_at: updatedAt });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ updatedAt });
}

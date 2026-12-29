// نسخ محفوظة من شغل اللوحات (مع كل اعتماد) للرجوع إليها
import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/drive";

const denied = () => NextResponse.json({ error: "غير مصرح لك بهذا الإجراء." }, { status: 403 });

export async function GET(req: Request) {
  const staff = await requireStaff();
  if (!staff) return denied();
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  const query = staff.db.from("shop_drawing_versions");
  const { data, error } = id
    ? await query.select("data").eq("id", id).single()
    : await query.select("id, label, created_at").eq("project_id", url.searchParams.get("projectId") || "").order("created_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ result: data });
}

export async function POST(req: Request) {
  const staff = await requireStaff();
  if (!staff) return denied();
  const { projectId, label, data } = await req.json();
  if (!projectId || !data) return NextResponse.json({ error: "بيانات ناقصة." }, { status: 400 });
  const { error } = await staff.db.from("shop_drawing_versions").insert({ project_id: String(projectId), label: String(label).slice(0, 120), data, created_by: staff.userId });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

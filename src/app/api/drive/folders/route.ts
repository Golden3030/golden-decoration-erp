// إنشاء فولدر العميل/المشروع وفولدراته الفرعية عند إضافة مشروع (آمن للتكرار)
import { NextResponse } from "next/server";
import { ensureClientFolders, requireStaff, resolveOwner } from "@/lib/drive";

export async function POST(req: Request) {
  try {
    const staff = await requireStaff();
    if (!staff) return NextResponse.json({ error: "غير مصرح لك بهذا الإجراء." }, { status: 403 });
    const { projectId } = await req.json();
    if (!projectId) return NextResponse.json({ error: "المشروع غير محدد." }, { status: 400 });
    const folders = await ensureClientFolders(await resolveOwner(staff, { projectId }));
    return NextResponse.json({ ok: true, folderId: folders.project });
  } catch (error: any) {
    console.error("drive folders:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

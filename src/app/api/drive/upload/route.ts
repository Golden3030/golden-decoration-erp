import { NextResponse } from "next/server";
import { ALLOWED_TYPES, CLIENT_SUBFOLDERS, requireStaff, resolveOwner, startUpload, subfolder } from "@/lib/drive";

export async function POST(req: Request) {
  try {
    const staff = await requireStaff();
    if (!staff) return NextResponse.json({ error: "غير مصرح لك بهذا الإجراء." }, { status: 403 });
    const { projectId, designProjectId, category, name, mimeType, hash } = await req.json();
    if (!ALLOWED_TYPES.includes(mimeType) || !CLIENT_SUBFOLDERS[category - 1] || !/^[a-f0-9]{64}$/.test(hash)) {
      return NextResponse.json({ error: "المسموح: صور JPG/PNG/WEBP وملفات PDF." }, { status: 400 });
    }
    const owner = await resolveOwner(staff, { projectId, designProjectId });
    const folderId = await subfolder(owner, category);
    const origin = req.headers.get("origin") || new URL(req.url).origin;
    return NextResponse.json(await startUpload({ folderId, name: String(name).slice(0, 150), mimeType, hash }, origin));
  } catch (error: any) {
    console.error("drive upload:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

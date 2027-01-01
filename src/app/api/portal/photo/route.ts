import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { readAppFile } from "@/lib/drive";

// صورة بند للعميل: لازم الموبايل والكود، والصورة تكون من مشروعه هو
export async function POST(req: Request) {
  const denied = NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  try {
    const { mobile, code, projectId, photoId } = await req.json();
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { data, error } = await supabase.rpc("client_portal_media", { p_mobile: String(mobile || ""), p_code: String(code || ""), p_project_id: String(projectId || "") });
    const photo = data?.photos?.find((p: any) => p.id === String(photoId));
    const fileId = String(photo?.url || "").match(/^\/api\/drive\/file\/([\w-]+)$/)?.[1];
    if (error || !fileId) return denied;
    const file = await readAppFile(fileId);
    return new Response(file.body, { headers: { "Content-Type": file.mimeType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "تعذر تحميل الصورة." }, { status: 404 });
  }
}

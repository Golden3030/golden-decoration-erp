// رفع وعرض صور التصميم في Supabase Storage (نفس bucket معرض الصور project-photos، تحت مجلد design/).
// ملحوظة: روابط الصور عامة بنفس نمط معرض الصور في النظام (الرابط غير قابل للتخمين لكن مش محمي بصلاحيات).
import { supabase } from "@/lib/supabaseClient";
import { DesignApiError } from "./designProjectsApi";
import { buildImagePath, validateImageFile, type ImageKind } from "./designImages";
import type { ImageRef } from "./spaceBrief";

const BUCKET = "project-photos";

export async function uploadDesignImage(designProjectId: string, kind: ImageKind, file: File): Promise<ImageRef> {
  const problem = validateImageFile(file);
  if (problem) throw new DesignApiError(problem);
  const path = buildImagePath(designProjectId, kind, file.type, crypto.randomUUID());
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new DesignApiError("تعذّر رفع الصورة. تأكد من صلاحيتك وحاول تاني.");
  return { path, name: (file.name || "صورة").slice(0, 120) };
}

export function designImageUrl(path: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// حذف الملفات من التخزين (بأفضل جهد: لو فشل الحذف مش بنوقف العملية)
export async function removeDesignImages(paths: string[]): Promise<void> {
  const clean = paths.filter((p) => p.startsWith("design/"));
  if (clean.length === 0) return;
  await supabase.storage.from(BUCKET).remove(clean);
}
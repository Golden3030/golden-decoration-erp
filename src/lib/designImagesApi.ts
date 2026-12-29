// رفع صور التصميم إلى Google Drive (الصور القديمة في Supabase تظل تعمل).
import { supabase } from "@/lib/supabaseClient";
import { DesignApiError } from "./designProjectsApi";
import { buildImagePath, validateImageFile, type ImageKind } from "./designImages";
import type { ImageRef } from "./spaceBrief";
import { driveUrl, uploadToDrive } from "./driveClient";
import { driveIdFromPath, encodeDriveId } from "./drivePath";

const BUCKET = "project-photos";

export async function uploadDesignImage(designProjectId: string, kind: ImageKind, file: File): Promise<ImageRef> {
  const problem = validateImageFile(file);
  if (problem) throw new DesignApiError(problem);
  let id: string;
  try {
    id = await uploadToDrive(file, { designProjectId, category: 3, name: `${kind}-${file.name || "image"}` });
  } catch (err: any) {
    throw new DesignApiError("تعذّر رفع الصورة: " + err.message);
  }
  const path = buildImagePath(designProjectId, kind, file.type, encodeDriveId(id));
  return { path, name: (file.name || "صورة").slice(0, 120) };
}

export function designImageUrl(path: string): string {
  const driveId = driveIdFromPath(path);
  if (driveId) return driveUrl(driveId);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// حذف الملفات من التخزين (بأفضل جهد: لو فشل الحذف مش بنوقف العملية)
export async function removeDesignImages(paths: string[]): Promise<void> {
  const clean = paths.filter((p) => p.startsWith("design/") && !driveIdFromPath(p)); // ملفات Drive تبقى كأرشيف
  if (clean.length === 0) return;
  await supabase.storage.from(BUCKET).remove(clean);
}
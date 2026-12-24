// رفع صور التصميم: التحقق من الملف وبناء مسار التخزين (كود بحت). الرفع الفعلي في designImagesApi.ts
export const IMAGE_MAX_BYTES = 8 * 1024 * 1024; // 8 ميجا للصورة
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export type ImageKind = "site" | "paint" | "floor" | "ceiling" | "tv" | "reference" | "render";

export function validateImageFile(f: { type: string; size: number }): string | null {
  if (!IMAGE_TYPES[f.type]) return "نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WEBP (صور الأيفون HEIC حوّلها لـ JPG الأول).";
  if (f.size <= 0) return "الملف فاضي.";
  if (f.size > IMAGE_MAX_BYTES) return "الصورة كبيرة (الحد 8 ميجا).";
  return null;
}

// design/<رقم مشروع التصميم>/<النوع>-<رقم فريد>.<امتداد>
export function buildImagePath(designProjectId: string, kind: ImageKind, mimeType: string, uniqueId: string): string {
  const ext = IMAGE_TYPES[mimeType];
  if (!ext) throw new Error("unsupported_image_type");
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9-]/g, "");
  return `design/${safe(designProjectId)}/${kind}-${safe(uniqueId)}.${ext}`;
}
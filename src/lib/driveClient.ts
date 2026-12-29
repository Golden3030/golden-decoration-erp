// رفع الملفات من المتصفح إلى Google Drive
export const driveUrl = (id: string) => `/api/drive/file/${id}`;

export interface DriveTarget { projectId?: string; designProjectId?: string; category: number; name: string }

export async function uploadToDrive(file: Blob, target: DriveTarget): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const res = await fetch("/api/drive/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...target, mimeType: file.type, hash })
  });
  const body = await res.json().catch(() => ({ error: "خطأ من الخادم." }));
  if (!res.ok) throw new Error(body.error);
  if (body.id) return body.id;
  const put = await fetch(body.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!put.ok) throw new Error("فشل رفع الملف إلى Google Drive.");
  return (await put.json()).id;
}

// صور اللوحات: تُحفظ كمرجع asset:<id> بدل وضعها داخل قاعدة البيانات
const uploaded = new Map<string, string>();
const downloaded = new Map<string, string>();

async function walk(value: any, change: (text: string, key: string) => Promise<string>, key = ""): Promise<any> {
  if (typeof value === "string") return change(value, key);
  if (Array.isArray(value)) return Promise.all(value.map((v) => walk(v, change, key)));
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await walk(v, change, k);
    return out;
  }
  return value;
}

export function packImages(data: any, projectId: string): Promise<any> {
  return walk(data, async (text, key) => {
    if (!text.startsWith("data:image/") || text.length < 20000) return text;
    const known = uploaded.get(text);
    if (known) return known;
    const category = key === "floorPlanImage" ? 1 : 3;
    const blob = await (await fetch(text)).blob();
    const ref = `asset:${await uploadToDrive(blob, { projectId, category, name: `${key}-${Date.now()}.jpg` })}`;
    uploaded.set(text, ref);
    downloaded.set(ref, text);
    return ref;
  });
}

export function unpackImages(data: any): Promise<any> {
  return walk(data, async (text) => {
    if (!text.startsWith("asset:")) return text;
    const known = downloaded.get(text);
    if (known) return known;
    const res = await fetch(driveUrl(text.slice(6)));
    if (!res.ok) throw new Error("تعذر تحميل صورة من Google Drive.");
    const blob = await res.blob();
    const url = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
    downloaded.set(text, url);
    uploaded.set(url, text);
    return url;
  });
}

// Google Drive من الخادم فقط (REST مباشر، بدون مكتبة إضافية)
import { getServiceSupabase } from "@/lib/serverAuth";
import { createClient as createServerClient } from "@/lib/supabase/server";

export const CLIENT_SUBFOLDERS = [
  "01-المسقط المعماري", "02-اللوحات التنفيذية", "03-المودبورد والـ 3D", "04-المقايسات",
  "05-العقود", "06-معرض قبل وبعد", "07-التسليم النهائي", "08-مستخلصات المقاولين"
] as const;
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
let token: { value: string; expires: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.expires > Date.now()) return token.value;
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) throw new Error("إعدادات Google Drive غير مكتملة على الخادم.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: GOOGLE_REFRESH_TOKEN, grant_type: "refresh_token" })
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`رفض Google تسجيل الدخول (${body.error}). جدّد GOOGLE_REFRESH_TOKEN.`);
  token = { value: body.access_token, expires: Date.now() + (body.expires_in - 60) * 1000 };
  return token.value;
}

export async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await accessToken()}`);
  const res = await fetch(url.startsWith("http") ? url : `${API}${url}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) throw new Error(`Google Drive: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res;
}

const quote = (v: string) => v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

// منع التكرار: معرف الفولدر يُحفظ في قاعدة البيانات بمفتاح فريد، ومن يسبق هو المعتمد
async function ensureFolder(key: string, name: string, parent: string): Promise<string> {
  const db = getServiceSupabase();
  const saved = async () => (await db.from("drive_folders").select("folder_id").eq("key", key).maybeSingle()).data?.folder_id as string | undefined;
  const existing = await saved();
  if (existing) return existing;

  const q = `appProperties has { key='gdKey' and value='${quote(key)}' } and '${quote(parent)}' in parents and trashed = false`;
  const found = (await (await driveFetch(`/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`)).json()).files?.[0]?.id as string | undefined;
  const id = found || ((await (await driveFetch("/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent], appProperties: { gdKey: key } })
  })).json()).id as string);

  const { error } = await db.from("drive_folders").insert({ key, folder_id: id, name });
  if (!error) return id;
  const winner = await saved();
  if (!winner) throw new Error(`تعذر حفظ الفولدر: ${error.message} (هل شغلت ملف SQL؟)`);
  if (winner !== id && !found) await driveFetch(`/files/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) });
  return winner;
}

export interface Owner { key: string; name: string }

export async function ensureClientFolders(owner: Owner) {
  const root = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  if (!root) throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID غير مضبوط.");
  const project = await ensureFolder(owner.key, owner.name, root);
  const subfolders: string[] = [];
  for (let i = 0; i < CLIENT_SUBFOLDERS.length; i++) subfolders.push(await ensureFolder(`${owner.key}/${i + 1}`, CLIENT_SUBFOLDERS[i], project));
  return { project, subfolders };
}

export async function subfolder(owner: Owner, category: number): Promise<string> {
  const root = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  if (!root) throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID غير مضبوط.");
  const project = await ensureFolder(owner.key, owner.name, root);
  return ensureFolder(`${owner.key}/${category}`, CLIENT_SUBFOLDERS[category - 1], project);
}

// جلسة رفع مباشرة من المتصفح إلى Drive (بدون حد حجم Vercel). نفس الملف لا يُرفع مرتين
export async function startUpload(file: { folderId: string; name: string; mimeType: string; hash: string }, origin: string) {
  const q = `'${quote(file.folderId)}' in parents and appProperties has { key='gdHash' and value='${quote(file.hash)}' } and trashed = false`;
  const same = (await (await driveFetch(`/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`)).json()).files?.[0]?.id as string | undefined;
  if (same) return { id: same };
  const res = await driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Upload-Content-Type": file.mimeType, Origin: origin },
    body: JSON.stringify({ name: file.name, parents: [file.folderId], appProperties: { gdApp: "1", gdHash: file.hash } })
  });
  const uploadUrl = res.headers.get("location");
  if (!uploadUrl) throw new Error("لم يرجع Google رابط الرفع.");
  return { uploadUrl };
}

// يقرأ فقط الملفات التي رفعها البرنامج، لا أي ملف آخر في الحساب
export async function readAppFile(id: string) {
  if (!/^[\w-]{10,}$/.test(id)) throw new Error("معرف غير صالح.");
  const meta = await (await driveFetch(`/files/${id}?fields=name,mimeType,appProperties,trashed`)).json();
  if (meta.appProperties?.gdApp !== "1" || meta.trashed || !ALLOWED_TYPES.includes(meta.mimeType)) throw new Error("الملف غير متاح.");
  const media = await driveFetch(`/files/${id}?alt=media`);
  return { name: meta.name as string, mimeType: meta.mimeType as string, body: media.body };
}

export async function requireStaff() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const db = getServiceSupabase();
  const { data: profile } = await db.from("users").select("role").eq("id", user.id).single();
  const role = String(profile?.role || "").toLowerCase();
  return role && role !== "client" ? { userId: user.id, db, supabase } : null;
}

// اسم الفولدر يُبنى من قاعدة البيانات، لا من المتصفح
export async function resolveOwner(staff: NonNullable<Awaited<ReturnType<typeof requireStaff>>>, ref: { projectId?: string; designProjectId?: string }): Promise<Owner> {
  let projectId = ref.projectId;
  if (!projectId && ref.designProjectId) {
    const { data } = await staff.supabase.from("design_projects").select("project_id, client_name, title").eq("id", ref.designProjectId).single();
    if (!data) throw new Error("مشروع التصميم غير موجود أو لا تملك صلاحيته.");
    if (!data.project_id) return { key: `design:${ref.designProjectId}`, name: `${data.client_name || "بدون عميل"} - ${data.title || "تصميم"}` };
    projectId = data.project_id;
  }
  if (!projectId) return { key: "general", name: "ملفات عامة" };
  const { data: project } = await staff.db.from("projects").select("*").eq("id", projectId).single();
  if (!project) throw new Error("المشروع غير موجود.");
  const { data: customer } = project.customer_id ? await staff.db.from("customers").select("name").eq("id", project.customer_id).maybeSingle() : { data: null };
  return { key: `project:${projectId}`, name: `${customer?.name || project.client_name || "عميل"} - ${project.project_name}` };
}

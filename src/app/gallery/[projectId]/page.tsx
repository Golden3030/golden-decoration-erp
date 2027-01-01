"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { ArrowRight, Star, Trash2 } from "lucide-react";
import PageLoader from "@/components/ui/PageLoader";
import ImageViewer from "@/components/projects/ImageViewer";
import { toSizedDataUrl } from "@/lib/cadTypes";
import { driveUrl, uploadToDrive } from "@/lib/driveClient";

const DEFAULT_SPACES = ["الريسبشن", "غرفة النوم الرئيسية", "غرفة النوم", "المطبخ", "الحمام"];
const GENERAL = "صور عامة";
const TYPES: Record<string, string> = { drawing: "اللوحة المعتمدة", before: "قبل التنفيذ", "3d": "تصميم 3D", during: "أثناء التنفيذ", after: "بعد التنفيذ" };
const CARD = "rounded-3xl border border-[#D4AF37]/25 bg-[#07132a] p-5 space-y-3";
const BTN = "px-3 h-9 rounded-lg border text-xs font-black cursor-pointer disabled:opacity-50";

export default function ProjectGalleryPage() {
  const router = useRouter();
  const projectId = useParams()?.projectId as string;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [project, setProject] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [spaces, setSpaces] = useState<any[]>([]);
  const [active, setActive] = useState("");
  const [type, setType] = useState("before");
  const [phase, setPhase] = useState("");
  const [phaseNames, setPhaseNames] = useState<string[]>([]);
  const [viewer, setViewer] = useState<{ src: string; title: string } | null>(null);

  const load = useCallback(async () => {
    const [proj, pics, rooms] = await Promise.all([
      supabase.from("projects").select("project_name, area, plan_url").eq("id", projectId).single(),
      supabase.from("project_gallery_photos").select("*").eq("project_id", projectId).order("created_at", { ascending: false }),
      supabase.from("project_spaces").select("*").eq("project_id", projectId).order("sort_order"),
    ]);
    const error = proj.error || pics.error || rooms.error;
    if (error) alert("تعذر تحميل المعرض: " + error.message);
    let list = rooms.data || [];
    if (!rooms.error && !list.length) {
      const seed = await supabase.from("project_spaces")
        .upsert(DEFAULT_SPACES.map((name, i) => ({ project_id: projectId, name, sort_order: i })), { onConflict: "project_id,name", ignoreDuplicates: true })
        .select();
      list = seed.data || [];
    }
    const schedule = await supabase.from("project_schedule_phases").select("phase_name").eq("project_id", projectId).order("sort_order");
    setPhaseNames((schedule.data || []).map((x: any) => x.phase_name));
    setProject(proj.data);
    setPhotos(pics.data || []);
    setSpaces(list);
    setLoading(false);
  }, [projectId]);

  useEffect(() => { if (projectId) load(); }, [projectId, load]);

  if (loading) return <PageLoader text="جاري تجهيز معرض المشروع" />;

  const names: string[] = spaces.map((s) => s.name);
  // صور قديمة من غير فراغ معروف بتفضل ظاهرة تحت "صور عامة"
  const spaceOf = (p: any) => (names.includes(p.room_location) ? p.room_location : GENERAL);
  const tabs = photos.some((p) => spaceOf(p) === GENERAL) ? [...names, GENERAL] : names;
  const current = tabs.includes(active) ? active : tabs[0] || "";
  const space = spaces.find((s) => s.name === current);
  const inSpace = photos.filter((p) => spaceOf(p) === current);
  const latest = (t: string) => inSpace.find((p) => p.photo_type === t);

  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label);
    try {
      await job();
      await load();
    } catch (e: any) {
      alert("تعذر إتمام العملية: " + e.message);
    } finally {
      setBusy("");
    }
  };
  const check = ({ error }: { error: any }) => { if (error) throw error; };

  const upload = (files: File[]) => files.length && run("upload", async () => {
    const { data: { user } } = await supabase.auth.getUser();
    for (const file of files) {
      const image = await (await fetch(await toSizedDataUrl(URL.createObjectURL(file), 2400))).blob();
      const id = await uploadToDrive(image, { projectId, category: 6, name: `${type}-${file.name}` });
      check(await supabase.from("project_gallery_photos").insert({
        project_id: projectId, photo_url: driveUrl(id), photo_type: type,
        room_location: current === GENERAL ? null : current, phase_name: phase || null, uploaded_by: user?.id || null,
      }));
    }
  });

  const addSpace = () => {
    const name = window.prompt("اسم الفراغ الجديد")?.trim();
    if (!name) return;
    if (names.includes(name) || name === GENERAL) return alert("الاسم ده موجود بالفعل.");
    run("space", async () => {
      check(await supabase.from("project_spaces").insert({ project_id: projectId, name, sort_order: spaces.length }));
      setActive(name);
    });
  };

  const renameSpace = () => {
    const name = window.prompt("الاسم الجديد للفراغ", current)?.trim();
    if (!name || name === current) return;
    if (names.includes(name) || name === GENERAL) return alert("الاسم ده موجود بالفعل.");
    run("space", async () => {
      check(await supabase.from("project_spaces").update({ name }).eq("id", space.id));
      check(await supabase.from("project_gallery_photos").update({ room_location: name }).eq("project_id", projectId).eq("room_location", current));
      setActive(name);
    });
  };

  const removeSpace = () => {
    if (inSpace.length) return alert("الفراغ فيه صور. انقل الاسم أو احذف الصور الأول.");
    if (!window.confirm(`حذف فراغ «${current}»؟`)) return;
    run("space", async () => check(await supabase.from("project_spaces").delete().eq("id", space.id)));
  };

  const open = (p: any) => setViewer({ src: p.photo_url, title: `${current} · ${TYPES[p.photo_type] || ""}` });

  return (
    <div className="min-h-screen bg-[#020B1C] text-white p-4 md:p-8" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-5">
        <button onClick={() => router.back()} className="flex items-center gap-1.5 text-[#D4AF37] text-sm font-bold cursor-pointer">
          <ArrowRight size={16} /> رجوع
        </button>
        <div>
          <h1 className="text-2xl font-black text-[#D4AF37]">معرض التحوّل</h1>
          <p className="text-xs font-bold text-gray-400">{project?.project_name}{project?.area ? ` · ${project.area} م²` : ""}</p>
        </div>

        <div className={CARD}>
          <h2 className="text-sm font-black text-[#D4AF37]">المخطط المعماري</h2>
          {project?.plan_url ? (
            <button type="button" onClick={() => setViewer({ src: project.plan_url, title: "المخطط المعماري" })} className="w-full cursor-zoom-in">
              <img src={project.plan_url} alt="المخطط المعماري" className="w-full max-h-64 object-contain rounded-xl bg-white" />
            </button>
          ) : (
            <p className="text-center text-xs font-bold text-gray-400 py-6">يُعرض المخطط فور رفعه من شاشة المشروع.</p>
          )}
        </div>

        <div className={CARD}>
          <h2 className="text-sm font-black text-[#D4AF37]">فراغات الوحدة</h2>
          <div className="flex flex-wrap gap-2">
            {tabs.map((n) => (
              <button key={n} type="button" onClick={() => setActive(n)} className={`${BTN} rounded-full ${n === current ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]" : "border-[#243556] text-white"}`}>
                {n} ({photos.filter((p) => spaceOf(p) === n).length})
              </button>
            ))}
            <button type="button" onClick={addSpace} className={`${BTN} rounded-full border-dashed border-[#D4AF37]/60 text-[#D4AF37]`}>＋ إضافة فراغ</button>
          </div>
          {space && (
            <div className="flex gap-4 text-xs font-bold">
              <button type="button" onClick={renameSpace} className="text-gray-300 underline cursor-pointer">تعديل الاسم</button>
              <button type="button" onClick={removeSpace} className="text-rose-400 underline cursor-pointer">حذف الفراغ</button>
            </div>
          )}
        </div>

        <div className={CARD}>
          <h2 className="text-sm font-black text-[#D4AF37]">{current} · قبل وبعد</h2>
          <div className="grid grid-cols-2 gap-3">
            {["before", "after"].map((t) => {
              const p = latest(t);
              return (
                <div key={t} className="space-y-1">
                  <p className="text-[11px] font-bold text-gray-400 text-center">{TYPES[t]}</p>
                  {p ? (
                    <button type="button" onClick={() => open(p)} className="w-full cursor-zoom-in">
                      <img src={p.photo_url} alt={TYPES[t]} className="w-full h-44 object-cover rounded-xl" />
                    </button>
                  ) : (
                    <div className="h-44 rounded-xl bg-[#020B1C] border border-dashed border-[#243556] flex items-center justify-center text-center text-[11px] font-bold text-gray-500 p-3">
                      تُضاف اللقطة فور توثيقها من الموقع
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 items-center justify-center pt-2">
            <select value={type} onChange={(e) => setType(e.target.value)} className="h-9 rounded-lg bg-[#020B1C] border border-[#243556] px-3 text-xs font-bold">
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select value={phase} onChange={(e) => setPhase(e.target.value)} className="h-9 rounded-lg bg-[#020B1C] border border-[#243556] px-3 text-xs font-bold">
              <option value="">بدون بند (لا تظهر للعميل)</option>
              {phaseNames.map((n) => <option key={n} value={n}>بند: {n}</option>)}
            </select>
            <label className={`${BTN} flex items-center border-[#D4AF37] text-[#D4AF37] ${busy ? "opacity-50" : ""}`}>
              {busy === "upload" ? "جاري الحفظ على Drive..." : "＋ رفع صور"}
              <input type="file" accept="image/*" multiple disabled={!!busy} className="hidden" onChange={(e) => { upload(Array.from(e.target.files || [])); e.target.value = ""; }} />
            </label>
          </div>
        </div>

        {inSpace.length > 0 && (
          <div className={CARD}>
            <h2 className="text-sm font-black text-[#D4AF37]">معرض اللقطات</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {inSpace.map((p) => (
                <div key={p.id} className="rounded-xl overflow-hidden border border-[#243556] bg-[#020B1C]">
                  <button type="button" onClick={() => open(p)} className="w-full cursor-zoom-in">
                    <img src={p.photo_url} alt={p.caption || TYPES[p.photo_type] || ""} className="w-full h-32 object-cover" />
                  </button>
                  <div className="flex items-center justify-between px-2 py-1.5 text-[11px] font-bold text-gray-300">
                    <span>{TYPES[p.photo_type] || p.photo_type}</span>
                    <span className="flex gap-2">
                      <button type="button" aria-label="تمييز" onClick={() => run("star", async () => check(await supabase.from("project_gallery_photos").update({ is_featured: !p.is_featured }).eq("id", p.id)))} className="text-amber-400 cursor-pointer">
                        <Star size={14} fill={p.is_featured ? "currentColor" : "none"} />
                      </button>
                      <button type="button" aria-label="حذف" onClick={() => window.confirm("تأكيد حذف الصورة؟") && run("delete", async () => check(await supabase.from("project_gallery_photos").delete().eq("id", p.id)))} className="text-rose-400 cursor-pointer">
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </div>
                  <select value={p.phase_name || ""} aria-label="البند" onChange={(e) => run("link", async () => check(await supabase.from("project_gallery_photos").update({ phase_name: e.target.value || null }).eq("id", p.id)))} className="w-full h-8 bg-[#020B1C] border-t border-[#243556] px-2 text-[11px] font-bold">
                    <option value="">لا تظهر للعميل</option>
                    {phaseNames.map((n) => <option key={n} value={n}>بند: {n}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {viewer && <ImageViewer src={viewer.src} title={viewer.title} onClose={() => setViewer(null)} />}
    </div>
  );
}

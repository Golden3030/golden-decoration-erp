"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { generateProjectSchedule, isPackageCustomer } from "@/lib/generateProjectSchedule";
import { scheduleProgress, addDays, workDays, applyPauses, PARTIES, CONTRACT_DAYS, type Pause } from "@/lib/packageSchedule";
import DateInput from "@/components/ui/DateInput";
import { openWhatsAppChat } from "@/lib/whatsapp";
import { Loader2, CalendarDays, CheckCircle2, XCircle, PlayCircle, Send, ArrowRight, MessageCircle } from "lucide-react";
import PageLoader from "@/components/ui/PageLoader";

interface Phase {
  id: string;
  category_key: string;
  phase_name: string;
  sort_order: number;
  engineer_id: string | null;
  subcontractor_id: string | null;
  planned_start_date: string | null;
  planned_end_date: string | null;
  actual_start_date: string | null;
  actual_end_date: string | null;
  status: string;
  review_notes: string | null;
}

const statusLabels: { [key: string]: { label: string; color: string } } = {
  not_started: { label: "لم تبدأ", color: "bg-gray-500/10 text-gray-300 border-gray-500/30" },
  in_progress: { label: "جاري التنفيذ", color: "bg-blue-500/10 text-blue-400 border-blue-500/30" },
  submitted_for_review: { label: "في انتظار مراجعة المهندس", color: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  needs_revision: { label: "يحتاج تعديل", color: "bg-red-500/10 text-red-400 border-red-500/30" },
  approved: { label: "معتمدة ✅", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
};

export default function ProjectSchedulePage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.projectId as string;

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [isPackage, setIsPackage] = useState(false);
  const [hasFinal, setHasFinal] = useState(false);
  const [clientApproved, setClientApproved] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [pauses, setPauses] = useState<(Pause & { id: string; phase_id: string })[]>([]);
  const [pauseFor, setPauseFor] = useState("");
  const [pauseReason, setPauseReason] = useState("");
  const [pauseParty, setPauseParty] = useState("client");
  const [project, setProject] = useState<any>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [engineers, setEngineers] = useState<any[]>([]);
  const [subcontractors, setSubcontractors] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [userRole, setUserRole] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [revisionNoteFor, setRevisionNoteFor] = useState<string | null>(null);
  const [revisionNoteText, setRevisionNoteText] = useState("");

  const canReview = ["admin", "manager", "engineer"].includes(userRole);
  const canOperate = ["admin", "manager", "engineer", "procurement"].includes(userRole);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
        const { data: profile } = await supabase.from("users").select("role").eq("id", user.id).single();
        if (profile) setUserRole(String(profile.role).toLowerCase());
      }

      const [projRes, phasesRes, usersRes, subsRes] = await Promise.all([
        supabase.from("projects").select("project_name, project_code, area, is_compound, customer_id, customers(name, mobile)").eq("id", projectId).single(),
        supabase.from("project_schedule_phases").select("*").eq("project_id", projectId).order("sort_order", { ascending: true }),
        supabase.from("users").select("id, name, role").in("role", ["engineer", "admin", "manager"]),
        supabase.from("subcontractors").select("id, name, specialty"),
      ]);

      setProject(projRes.data);
      const finalRes = await supabase.from("estimate_headers").select("id", { count: "exact", head: true }).eq("project_id", projectId).eq("status", "نهائية");
      setHasFinal((finalRes.count || 0) > 0);
      const phaseIds = ((await supabase.from("project_schedule_phases").select("id").eq("project_id", projectId)).data || []).map((x: any) => String(x.id));
      const pauseRes = await supabase.from("schedule_phase_pauses").select("*").in("phase_id", phaseIds).order("start_date");
      setPauses((pauseRes.data as any) || []);
      const okRes = await supabase.from("phase_client_approvals").select("phase_id").in("phase_id", phaseIds);
      setClientApproved((okRes.data || []).map((x: any) => x.phase_id));
      setIsPackage(await isPackageCustomer((projRes.data as any)?.customer_id));
      setPhases(phasesRes.data || []);
      setEngineers(usersRes.data || []);
      setSubcontractors(subsRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (projectId) loadAll();
  }, [projectId, loadAll]);

  async function handleGenerate() {
    setGenerating(true);
    setErrorMsg("");
    try {
      const res = await generateProjectSchedule(projectId, startDate);
      if (res.success) {
        await syncProgress();
        await loadAll();
      }
    } catch (err: any) {
      setErrorMsg(err.message || "حصل خطأ أثناء توليد الجدول.");
    } finally {
      setGenerating(false);
    }
  }

  async function assignPeople(phaseId: string, field: "engineer_id" | "subcontractor_id", value: string) {
    await supabase.from("project_schedule_phases").update({ [field]: value || null, updated_at: new Date().toISOString() }).eq("id", phaseId);
    setPhases((prev) => prev.map((p) => (p.id === phaseId ? { ...p, [field]: value || null } : p)));
  }

  async function logAction(phaseId: string, action: string, notes?: string) {
    await supabase.from("schedule_phase_logs").insert({ phase_id: phaseId, action, notes: notes || null, actor_id: currentUserId || null });
  }

  async function startPhase(phase: Phase) {
    await supabase
      .from("project_schedule_phases")
      .update({ status: "in_progress", actual_start_date: new Date().toISOString().slice(0, 10), updated_at: new Date().toISOString() })
      .eq("id", phase.id);
    await logAction(phase.id, "started");
    loadAll();
  }

  async function submitForReview(phase: Phase) {
    await supabase.from("project_schedule_phases").update({ status: "submitted_for_review", updated_at: new Date().toISOString() }).eq("id", phase.id);
    await logAction(phase.id, "submitted");
    loadAll();
  }

  // الجدول هو المصدر الوحيد لنسبة الإنجاز والمرحلة الجارية
  async function syncProgress() {
    const { data } = await supabase.from("project_schedule_phases").select("phase_name, status, planned_start_date, planned_end_date").eq("project_id", projectId).order("sort_order", { ascending: true });
    if (!data?.length) return;
    const { percent, stage } = scheduleProgress(data);
    const { error } = await supabase.from("projects").update({ progress_percentage: percent, current_stage: stage }).eq("id", projectId);
    if (error) alert("تعذر تحديث نسبة إنجاز المشروع: " + error.message);
  }

  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

  async function pausePhase(phase: Phase) {
    if (!pauseReason.trim()) return alert("اكتب سبب التوقف.");
    const { error } = await supabase.from("schedule_phase_pauses").insert({ phase_id: String(phase.id), reason: pauseReason.trim(), party: pauseParty, start_date: today() });
    if (error) return alert("تعذر تسجيل التوقف: " + error.message);
    await logAction(phase.id, "paused", pauseReason.trim());
    setPauseFor("");
    setPauseReason("");
    await loadAll();
  }

  async function resumePhase(phase: Phase, pauseId: string) {
    const { error } = await supabase.from("schedule_phase_pauses").update({ end_date: today() }).eq("id", pauseId);
    if (error) return alert("تعذر استئناف العمل: " + error.message);
    await logAction(phase.id, "resumed");
    await loadAll();
  }

  async function approvePhase(phase: Phase) {
    const photos = await supabase.from("project_gallery_photos").select("id", { count: "exact", head: true }).eq("project_id", projectId).eq("phase_name", phase.phase_name).eq("photo_type", "after");
    if (photos.error) return alert("تعذر التأكد من صور البند: " + photos.error.message);
    if (!photos.count) {
      const { data: { user } } = await supabase.auth.getUser();
      const me = await supabase.from("users").select("role").eq("id", user?.id).single();
      if (!["admin", "owner"].includes(String(me.data?.role || "").toLowerCase())) return alert("ارفع صورة «بعد التنفيذ» للبند من المعرض قبل اعتماده.");
      if (!window.confirm("مفيش صورة «بعد التنفيذ» للبند. تعتمده استثناءً؟")) return;
    }
    await supabase
      .from("project_schedule_phases")
      .update({ status: "approved", actual_end_date: new Date().toISOString().slice(0, 10), review_notes: null, updated_at: new Date().toISOString() })
      .eq("id", phase.id);
    await logAction(phase.id, "approved");
    await syncProgress();
    loadAll();
  }

  async function rejectPhase(phase: Phase) {
    if (!revisionNoteText.trim()) return;
    await supabase
      .from("project_schedule_phases")
      .update({ status: "needs_revision", review_notes: revisionNoteText, updated_at: new Date().toISOString() })
      .eq("id", phase.id);
    await logAction(phase.id, "rejected", revisionNoteText);
    setRevisionNoteFor(null);
    setRevisionNoteText("");
    loadAll();
  }

  function notifyClientPhaseApproved(phase: Phase) {
    if (!project?.customers?.mobile) {
      alert("مفيش رقم موبايل مسجل للعميل بتاع المشروع ده.");
      return;
    }
    const clientName = project.customers.name || "عميلنا العزيز";
    const message =
      `السلام عليكم يا فندم، مع حضرتك شركة *Golden Decoration* للتشطيبات الفاخرة.\n\n` +
      `يسعدنا نبلغكم إن مرحلة *"${phase.phase_name}"* من مشروعكم *(${project.project_name})* تم تنفيذها ومراجعتها واعتمادها بنجاح ✅\n\n` +
      `تقدر تتابع باقي مراحل التنفيذ والتفاصيل من بوابة العميل الخاصة بيك (برقم موبايلك وكود الدخول):\n${window.location.origin}/public-estimate`;
    openWhatsAppChat(project.customers.mobile, message);
  }

  if (loading) {
    return <PageLoader text="جاري تحميل الجدول الزمني Golden Decoration ERP" />;
  }

  return (
    <div className="min-h-screen bg-[#020B1C] text-white p-6 md:p-10" dir="rtl">
      <div className="max-w-5xl mx-auto">
        <button onClick={() => router.back()} className="flex items-center gap-1.5 text-[#D4AF37] text-sm mb-6 hover:opacity-80">
          <ArrowRight size={16} /> رجوع لتفاصيل المشروع
        </button>

        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <CalendarDays className="text-[#D4AF37]" />
            <h1 className="text-2xl font-bold">الجدول الزمني — {project?.project_name || "مشروع"}</h1>
          </div>
          <button onClick={() => router.push(`/snags/${projectId}`)} className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20">
            📸 ملاحظات الجودة
          </button>
        </div>
        <p className="text-[#8AA1C9] text-sm mb-8">
          {project?.project_code} · المساحة {project?.area} م² {project?.is_compound ? "· داخل كمبوند" : ""}
        </p>

        {phases.length === 0 ? (
          <div className="rounded-2xl border border-[#243556] bg-[#0A1730] p-10 text-center">
            <p className="text-[#8AA1C9] mb-5">مفيش جدول زمني لسه لهذا المشروع. {isPackage ? "عميل باقة: 8 مراحل بمدد ثابتة، والجمعة إجازة." : hasFinal ? "يُنشأ من بنود المقايسة المعتمدة." : "يتاح إنشاؤه فور اعتماد المقايسة النهائية للعميل."}</p>
            {isPackage && (
              <div className="max-w-xs mx-auto mb-4 space-y-1 text-right">
                <label className="text-[#8AA1C9] text-xs block">تاريخ بداية الشغل</label>
                <DateInput value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                {startDate && <p className="text-[#D4AF37] text-xs font-bold">آخر ميعاد تسليم بالعقد: {addDays(startDate, CONTRACT_DAYS)}</p>}
              </div>
            )}
            {errorMsg && <p className="text-red-400 text-sm mb-4">{errorMsg}</p>}
            {(isPackage || hasFinal) && (
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="px-6 py-3 rounded-xl bg-linear-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border border-[#D4AF37] hover:shadow-[0_0_25px_rgba(212,175,55,0.4)] transition-all disabled:opacity-50"
            >
              {generating ? <Loader2 className="animate-spin w-4 h-4 inline" /> : "⚡ توليد الجدول الزمني تلقائياً"}
            </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {phases.map((phase) => {
              const st = statusLabels[phase.status] || statusLabels.not_started;
              // مراحل الباقة مفاتيحها مختلفة عن تخصصات المقاولين
              const trade = ({ pkg_plumbing: "plumbing", pkg_electric: "electricity", pkg_ceilings: "ceiling", pkg_ceramic: "flooring", pkg_doors: "doors", pkg_paint: "paint" } as Record<string, string>)[phase.category_key] || phase.category_key;
              const suggestedSubs = subcontractors
                .slice()
                .sort((a, b) => Number(b.specialty === trade) - Number(a.specialty === trade));

              return (
                <div key={phase.id} className="rounded-xl border border-[#243556] bg-[#0A1730] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <h3 className="font-bold text-[#F0E6D2]">{phase.phase_name}</h3>
                    <span className={`text-xs px-3 py-1 rounded-full border ${st.color}`}>{st.label}</span>
                  </div>

                  {phase.status === "approved" ? (
                    <p className="mb-3 text-sm font-bold text-emerald-400">🔒 تم تنفيذ البند — انتهى {phase.actual_end_date}{clientApproved.includes(String(phase.id)) ? " — ✔️ العميل اعتمد" : " — في انتظار اعتماد العميل"}</p>
                  ) : (
                  <div className="grid md:grid-cols-4 gap-3 text-sm mb-3">
                    <div>
                      <label className="text-[#8AA1C9] text-xs block mb-1">مهندس الموقع المسؤول</label>
                      <select
                        value={phase.engineer_id || ""}
                        onChange={(e) => assignPeople(phase.id, "engineer_id", e.target.value)}
                        disabled={!canOperate}
                        className="w-full h-9 rounded-lg bg-[#020B1C] border border-[#243556] px-2 text-xs"
                      >
                        <option value="">— اختر —</option>
                        {engineers.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#8AA1C9] text-xs block mb-1">المقاول المنفذ</label>
                      <select
                        value={phase.subcontractor_id || ""}
                        onChange={(e) => assignPeople(phase.id, "subcontractor_id", e.target.value)}
                        disabled={!canOperate}
                        className="w-full h-9 rounded-lg bg-[#020B1C] border border-[#243556] px-2 text-xs"
                      >
                        <option value="">— اختر —</option>
                        {suggestedSubs.map((s) => <option key={s.id} value={s.id}>{s.name}{s.specialty === trade ? " ⭐" : ""}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#8AA1C9] text-xs block mb-1">بداية مخططة</label>
                      <p className="h-9 flex items-center px-2 text-xs text-white">{phase.planned_start_date}</p>
                    </div>
                    <div>
                      <label className="text-[#8AA1C9] text-xs block mb-1">نهاية مخططة</label>
                      <p className="h-9 flex items-center px-2 text-xs text-white">{phase.planned_end_date}</p>
                    </div>
                  </div>
                  )}

                  {phase.review_notes && phase.status === "needs_revision" && (
                    <div className="text-xs text-red-300 bg-red-500/5 border border-red-500/20 rounded-lg p-2 mb-3">
                      ملاحظات المهندس: {phase.review_notes}
                    </div>
                  )}

                  {phase.status !== "approved" && (() => {
                    const open = pauses.find((x) => x.phase_id === String(phase.id) && !x.end_date);
                    const due = applyPauses(phases.map((p) => ({ ...p, pauses: pauses.filter((x) => x.phase_id === String(p.id)) })), today()).find((p) => p.id === phase.id)?.planned_end_date;
                    const left = due ? workDays(today(), due) : 0;
                    return (
                      <div className="mb-3 space-y-2 text-xs font-bold">
                        {phase.status !== "not_started" && due && !open && left <= 2 && (
                          <p className={left ? "text-amber-400" : "text-red-400"}>⚠️ {left ? `باقي ${left} يوم عمل على ميعاد البند (${due})` : `البند عدّى ميعاده (${due})`}</p>
                        )}
                        {open ? (
                          <div className="flex flex-wrap items-center gap-2 text-amber-400">
                            <span>⏸️ متوقف: {open.reason} ({PARTIES[open.party]})</span>
                            {canOperate && <button onClick={() => resumePhase(phase, open.id)} className="px-3 py-1.5 rounded-lg border border-emerald-500/40 text-emerald-400">استئناف العمل</button>}
                          </div>
                        ) : canOperate && phase.status === "in_progress" && (pauseFor === phase.id ? (
                          <div className="flex flex-wrap gap-2">
                            <input value={pauseReason} onChange={(e) => setPauseReason(e.target.value)} placeholder="سبب التوقف" className="h-8 rounded-lg bg-[#020B1C] border border-amber-500/30 px-2" />
                            <select value={pauseParty} onChange={(e) => setPauseParty(e.target.value)} className="h-8 rounded-lg bg-[#020B1C] border border-amber-500/30 px-2">
                              {Object.entries(PARTIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                            <button onClick={() => pausePhase(phase)} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300">تأكيد التوقف</button>
                          </div>
                        ) : (
                          <button onClick={() => setPauseFor(phase.id)} className="px-3 py-1.5 rounded-lg border border-amber-500/40 text-amber-400">⏸️ إيقاف العمل</button>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="flex flex-wrap gap-2">
                    {canOperate && (phase.status === "not_started" || phase.status === "needs_revision") && (
                      <button onClick={() => startPhase(phase)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20">
                        <PlayCircle size={14} /> بدء التنفيذ
                      </button>
                    )}
                    {canOperate && phase.status === "in_progress" && (
                      <button onClick={() => submitForReview(phase)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20">
                        <Send size={14} /> إرسال للمراجعة
                      </button>
                    )}
                    {canReview && phase.status === "submitted_for_review" && (
                      <>
                        <button onClick={() => approvePhase(phase)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20">
                          <CheckCircle2 size={14} /> اعتماد
                        </button>
                        {revisionNoteFor === phase.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              value={revisionNoteText}
                              onChange={(e) => setRevisionNoteText(e.target.value)}
                              placeholder="اكتب ملاحظة التعديل..."
                              className="h-8 rounded-lg bg-[#020B1C] border border-red-500/30 px-2 text-xs"
                            />
                            <button onClick={() => rejectPhase(phase)} className="text-xs px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 border border-red-500/40">تأكيد الرفض</button>
                          </div>
                        ) : (
                          <button onClick={() => setRevisionNoteFor(phase.id)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20">
                            <XCircle size={14} /> رفض مع ملاحظة
                          </button>
                        )}
                      </>
                    )}
                    {phase.status === "approved" && project?.customers?.mobile && (
                      <button
                        onClick={() => notifyClientPhaseApproved(phase)}
                        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20"
                      >
                        <MessageCircle size={14} /> إبلاغ العميل واتساب
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

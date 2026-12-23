"use client";

// كارت «مخطط المشروع»: رفع المخطط، تحليله، مقارنته ببيانات المشروع، وإضافة الفراغات لتبويب «الغرف» تلقائياً.
import { useState } from "react";
import { FileText, Sparkles, Upload } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import { Card } from "./fields";
import { designImageUrl } from "@/lib/designImagesApi";
import { DesignApiError } from "@/lib/designProjectsApi";
import type { DesignProjectForm } from "@/lib/designProjectsLogic";
import { ERRORS } from "@/lib/designerLabels";
import { ROOM_TYPE_LABELS, comparePlan, roomArea, type FloorPlan } from "@/lib/floorPlan";
import { requestPlanAnalysis, saveFloorPlan, syncPlanRooms, uploadFloorPlan } from "@/lib/floorPlanApi";

interface Props {
  projectId: string | null;
  plan: FloorPlan | null;
  form: DesignProjectForm;
  onPlanChange: (plan: FloorPlan) => void;
  onChange: (patch: Partial<DesignProjectForm>) => void;
}

export default function FloorPlanCard({ projectId, plan, form, onPlanChange, onChange }: Props) {
  const [busy, setBusy] = useState<"upload" | "analyze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function analyze(target: FloorPlan) {
    if (!projectId) return;
    setBusy("analyze"); setError(null); setNotice(null);
    try {
      const analysis = await requestPlanAnalysis(projectId, target.path);
      const next: FloorPlan = { ...target, analysis, analyzed_at: new Date().toISOString() };
      await saveFloorPlan(projectId, next);
      onPlanChange(next);
      if (analysis.rooms.length === 0) { setNotice("ماطلعش من الملف أي فراغات."); return; }
      const r = await syncPlanRooms(projectId, analysis.rooms);
      setNotice(`اتضاف ${r.added} فراغ لتبويب «الغرف»${r.completed ? `، واتكمّلت بيانات ${r.completed}` : ""}.`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : ERRORS.generic);
    } finally {
      setBusy(null);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file || !projectId) return;
    setBusy("upload"); setError(null); setNotice(null);
    let uploaded: FloorPlan;
    try {
      uploaded = await uploadFloorPlan(projectId, file);
      await saveFloorPlan(projectId, uploaded);
      onPlanChange(uploaded);
    } catch (e) {
      setError(e instanceof DesignApiError ? e.message : ERRORS.generic);
      setBusy(null);
      return;
    }
    await analyze(uploaded);
  }

  const compared = plan?.analysis && plan.analysis.rooms.length > 0 ? comparePlan(plan.analysis, form) : null;

  return (
    <Card title="مخطط المشروع" hint="ارفع المخطط (صورة أو PDF). البرنامج يقرا الفراغات والمقاسات المكتوبة عليه، ويقارنها بالبيانات، ويضيف الفراغات لتبويب «الغرف».">
      {!projectId ? (
        <p className="text-xs text-[#F0E6D2]">احفظ المشروع الأول (الاسم يكفي)، وبعدها ارفع المخطط.</p>
      ) : (
        <>
          <label className="flex items-center justify-center gap-2 w-full h-11 rounded-xl border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-bold cursor-pointer hover:bg-[#D4AF37]/10">
            <Upload size={14} /> {busy === "upload" ? "جاري الرفع..." : plan ? "تغيير المخطط" : "ارفع مخطط المشروع"}
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" disabled={busy !== null}
              onChange={(e) => { const input = e.target; void onFile(input.files?.[0]); input.value = ""; }} />
          </label>
          {plan && (
            <a href={designImageUrl(plan.path)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4AF37] cursor-pointer hover:underline">
              <FileText size={13} /> {plan.name}
            </a>
          )}
          {plan && (
            <GoldButton size="fill" disabled={busy !== null} onClick={() => analyze(plan)}>
              <Sparkles size={14} /> {busy === "analyze" ? "جاري التحليل..." : plan.analysis ? "إعادة التحليل" : "حلّل المخطط"}
            </GoldButton>
          )}
        </>
      )}
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}
      {notice && <p className="text-[11px] font-bold text-emerald-400">{notice}</p>}

      {compared && plan?.analysis && (
        <div className="space-y-3 border-t border-[#243556] pt-3">
          <table className="w-full text-[11px] text-[#F0E6D2]">
            <thead className="text-gray-400"><tr><th className="text-right py-1">البند</th><th>المخطط</th><th>البيانات</th></tr></thead>
            <tbody>
              {compared.rows.map((r) => (
                <tr key={r.key} className={r.match === false ? "text-amber-300 font-bold" : ""}>
                  <td className="py-1">{r.label}</td>
                  <td className="text-center">{r.plan}</td>
                  <td className="text-center">{r.data ?? "فاضي"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="text-[11px] font-bold text-[#D4AF37] cursor-pointer hover:underline"
            onClick={() => onChange(Object.fromEntries(compared.rows.filter((r) => r.key !== "areaM2").map((r) => [r.key, String(r.plan)])))}>
            استخدم أعداد المخطط في البيانات
          </button>
          <p className="text-[10px] text-gray-500">مساحة المخطط هنا مجموع صافي الفراغات اللي مقاساتها مقروءة، فعادةً أقل من مساحة الوحدة.</p>
          <ul className="space-y-1 text-[11px] text-gray-300">
            {plan.analysis.rooms.map((r) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span>{r.name} ({ROOM_TYPE_LABELS[r.type]})</span>
                <span dir="ltr">{roomArea(r) === null ? "?" : `${r.length_m} × ${r.width_m} = ${roomArea(r)} m²`}</span>
              </li>
            ))}
          </ul>
          {compared.missingDims > 0 && <p className="text-[11px] font-bold text-amber-300">{compared.missingDims} فراغ مقاساته مش مقروءة، اكتبها من تبويب «الغرف».</p>}
          {plan.analysis.notes.map((n) => <p key={n} className="text-[11px] text-gray-400">{n}</p>)}
        </div>
      )}
    </Card>
  );
}
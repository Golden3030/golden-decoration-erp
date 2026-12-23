"use client";

// كارت «مخطط المشروع»: رفع المخطط، تحليله، مقارنته ببيانات المشروع، وإضافة الفراغات لتبويب «تصميم الوحدة» تلقائياً.
import { useState } from "react";
import { FileText, Sparkles, Upload } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import { Card } from "./fields";
import { designImageUrl } from "@/lib/designImagesApi";
import { DesignApiError } from "@/lib/designProjectsApi";
import type { DesignProjectForm } from "@/lib/designProjectsLogic";
import { ERRORS } from "@/lib/designerLabels";
import { ROOM_TYPE_LABELS, adoptValues, comparePlan, roomArea, type CompareRow, type FloorPlan, type Picks } from "@/lib/floorPlan";
import { requestPlanAnalysis, saveFloorPlan, syncPlanRooms, uploadFloorPlan } from "@/lib/floorPlanApi";

interface Props {
  projectId: string | null;
  ensureProject: () => Promise<string | null>; // بيحفظ المشروع الجديد قبل الرفع ويرجّع رقمه
  plan: FloorPlan | null;
  form: DesignProjectForm;
  onPlanChange: (plan: FloorPlan) => void;
  onChange: (patch: Partial<DesignProjectForm>) => void;
}

export default function FloorPlanCard({ projectId, ensureProject, plan, form, onPlanChange, onChange }: Props) {
  const [busy, setBusy] = useState<"upload" | "analyze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [picks, setPicks] = useState<Picks>({});

  async function analyze(target: FloorPlan, id: string | null = projectId) {
    if (!id) return;
    setBusy("analyze"); setError(null); setNotice(null); setPicks({});
    try {
      const analysis = await requestPlanAnalysis(id, target.path);
      const next: FloorPlan = { ...target, analysis, analyzed_at: new Date().toISOString() };
      await saveFloorPlan(id, next);
      onPlanChange(next);
      if (analysis.rooms.length === 0) { setNotice("ماطلعش من الملف أي فراغات."); return; }
      const r = await syncPlanRooms(id, analysis.rooms);
      setNotice(`اتضاف ${r.added} فراغ لتبويب «تصميم الوحدة»${r.completed ? `، واتكمّلت بيانات ${r.completed}` : ""}.`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : ERRORS.generic);
    } finally {
      setBusy(null);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy("upload"); setError(null); setNotice(null);
    let uploaded: FloorPlan;
    let id: string | null;
    try {
      id = await ensureProject();
      if (!id) { setError("اكتب اسم المشروع وصحّح الحقول المظللة، وبعدها ارفع المخطط."); setBusy(null); return; }
      uploaded = await uploadFloorPlan(id, file);
      await saveFloorPlan(id, uploaded);
      onPlanChange(uploaded);
    } catch (e) {
      setError(e instanceof DesignApiError ? e.message : ERRORS.generic);
      setBusy(null);
      return;
    }
    await analyze(uploaded, id);
  }

  const compared = plan?.analysis && plan.analysis.rooms.length > 0 ? comparePlan(plan.analysis, form) : null;

  async function adopt() {
    if (!projectId || !plan || !compared) return;
    const { patch, sources, unresolved } = adoptValues(compared.rows, picks);
    setError(null); setNotice(null);
    try {
      const next: FloorPlan = { ...plan, sources };
      await saveFloorPlan(projectId, next);
      onPlanChange(next);
      onChange(patch);
      setNotice(unresolved.length
        ? `اتعتمدت القيم ما عدا ${unresolved.length} مختلف لسه ماخترتش فيه. اضغط «حفظ» عشان البيانات تتسجل.`
        : "اتعتمدت القيم في بيانات المشروع. اضغط «حفظ» عشان تتسجل.");
    } catch (e) {
      setError(e instanceof DesignApiError ? e.message : ERRORS.generic);
    }
  }

  // القيمة المعتمدة من مصدر: تظهر طول ما البيانات لسه نفس الرقم
  const statusText = (r: CompareRow) => {
    const src = plan?.sources?.[r.key];
    if (src && src.value === r.data) return src.from === "both" ? "معتمد: الاتنين متفقين" : src.from === "plan" ? "معتمد من المخطط" : "معتمد من البيانات";
    return r.status === "match" ? "متفقين" : r.status === "plan_only" ? "من المخطط بس" : r.status === "data_only" ? "من البيانات بس" : r.status === "conflict" ? "مختلفين، اختار" : "مش موجود";
  };
  const choice = (r: CompareRow, side: "plan" | "data") => {
    const value = side === "plan" ? r.plan : r.data;
    if (r.status !== "conflict") return <span>{value ?? "-"}</span>;
    const on = picks[r.key] === side;
    return (
      <button type="button" aria-pressed={on} onClick={() => setPicks((p) => ({ ...p, [r.key]: side }))}
        className={`min-w-12 rounded-lg border px-2 py-1 cursor-pointer ${on ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]" : "border-[#243556] text-[#F0E6D2] hover:border-[#D4AF37]/60"}`}>
        {value}
      </button>
    );
  };

  return (
    <Card title="مخطط المشروع" hint="ارفع المخطط (صورة أو PDF). البرنامج يقرا الفراغات والمقاسات المكتوبة عليه، ويقارنها بالبيانات، ويضيف الفراغات لتبويب «تصميم الوحدة».">
      {!projectId && <p className="text-[11px] text-gray-400">المشروع هيتحفظ تلقائياً أول ما ترفع المخطط.</p>}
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
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}
      {notice && <p className="text-[11px] font-bold text-emerald-400">{notice}</p>}

      {compared && plan?.analysis && (
        <div className="space-y-3 border-t border-[#243556] pt-3">
          <table className="w-full text-[11px] text-[#F0E6D2]">
            <thead className="text-gray-400"><tr><th className="text-right py-1">البند</th><th>المخطط</th><th>البيانات</th><th className="text-right">الحالة</th></tr></thead>
            <tbody>
              {compared.rows.map((r) => (
                <tr key={r.key} className="border-t border-[#243556]/60">
                  <td className="py-1.5">{r.label}</td>
                  <td className="text-center">{choice(r, "plan")}</td>
                  <td className="text-center">{choice(r, "data")}</td>
                  <td className={r.status === "conflict" ? "text-amber-300 font-bold" : "text-gray-400"}>{statusText(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {compared.computed !== null && (
            <div className="rounded-xl border border-[#243556] bg-[#020B1C] p-3 text-[11px] text-[#F0E6D2] space-y-1">
              <p>مجموع صافي الفراغات المقروءة: <b>{compared.computed} م²</b></p>
              {compared.gap && compared.gap.diff > 0 && <p>أقل من المساحة الكلية ({compared.gap.reference} م²) بـ <b>{compared.gap.diff} م²</b> ({compared.gap.pct}%). طبيعي جزء منه حوائط وخدمات.</p>}
              {compared.gap && compared.gap.diff < 0 && <p className="text-amber-300 font-bold">أكبر من المساحة الكلية ({compared.gap.reference} م²) بـ {-compared.gap.diff} م². راجع المقاسات أو المساحة.</p>}
              {compared.missingDims > 0 && <p className="text-amber-300 font-bold">{compared.missingDims} فراغ مقاساته مش مقروءة ومش داخل المجموع، اكتبها من تبويب «تصميم الوحدة».</p>}
              <p className="text-gray-500">المجموع للمراجعة بس، ومابيتكتبش مكان المساحة الكلية.</p>
            </div>
          )}
          {!plan.analysis.written && <p className="text-[11px] font-bold text-amber-300">التحليل ده قديم، اضغط «إعادة التحليل» عشان يقرا المساحة والارتفاع المكتوبين.</p>}
          <GoldButton size="fill" disabled={busy !== null} onClick={adopt}>اعتماد القيم</GoldButton>
          <ul className="space-y-1 text-[11px] text-gray-300">
            {plan.analysis.rooms.map((r) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span>{r.name} ({ROOM_TYPE_LABELS[r.type]})</span>
                <span dir="ltr">{roomArea(r) === null ? "?" : `${r.length_m} × ${r.width_m} = ${roomArea(r)} m²`}</span>
              </li>
            ))}
          </ul>
          {plan.analysis.notes.map((n) => <p key={n} className="text-[11px] text-gray-400">{n}</p>)}
        </div>
      )}
    </Card>
  );
}
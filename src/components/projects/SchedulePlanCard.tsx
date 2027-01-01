"use client";

import { useState } from "react";
import DateInput from "@/components/ui/DateInput";
import { supabase } from "@/lib/supabaseClient";
import { generateProjectSchedule } from "@/lib/generateProjectSchedule";
import { buildPackagePhases, workDays } from "@/lib/packageSchedule";

const show = (iso?: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");

// خطة العمل في صفحة المشروع: بالتواريخ من الجدول، أو تواريخ مبدئية لعميل الباقة قبل الاعتماد
export default function SchedulePlanCard({ projectId, packageName, phases, startDate, onGenerated }: {
  projectId: string; packageName: string; phases: any[]; startDate: string; onGenerated: () => void;
}) {
  const [start, setStart] = useState(startDate);
  const [busy, setBusy] = useState(false);
  const draft = !phases.length;
  const rows: any[] = !draft ? phases : buildPackagePhases(start || new Date().toISOString().slice(0, 10));

  const approve = async () => {
    if (!start) return alert("حدد تاريخ بداية الشغل.");
    setBusy(true);
    try {
      await generateProjectSchedule(projectId, start);
      const { error } = await supabase.from("projects").update({ progress_percentage: 0, current_stage: rows[0].phase_name }).eq("id", projectId);
      if (error) alert("تم حفظ الجدول، وتعذر تحديث نسبة المشروع: " + error.message);
      onGenerated();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[#07132a] border border-[#D4AF37] rounded-[2rem] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[#D4AF37] font-black text-sm">🗓️ الجدول الزمني {packageName ? `— باقة ${packageName}` : ""}</h3>
        {!draft && (
          <a href={`/schedule/${projectId}`} className="px-3 py-1.5 rounded-lg border border-[#D4AF37] text-[#D4AF37] font-black text-xs">متابعة التنفيذ</a>
        )}
      </div>
      {draft && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-gray-400">تاريخ بداية الشغل</label>
            <DateInput value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <button type="button" onClick={approve} disabled={busy} className="h-10 px-4 rounded-lg border border-[#D4AF37] text-[#D4AF37] text-xs font-black cursor-pointer disabled:opacity-50">
            {busy ? "جاري الاعتماد..." : "اعتماد الجدول"}
          </button>
          <p className="text-[11px] font-bold text-amber-400">التواريخ مبدئية ولا تظهر للعميل قبل الاعتماد.</p>
        </div>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {rows.map((p, i) => {
          const done = p.status === "approved";
          return (
            <div key={p.phase_name} className={`rounded-xl border p-3 ${done ? "border-emerald-500/40" : "border-[#1f2d4d]"}`}>
              <p className="text-white text-xs font-black">{i + 1}. {p.phase_name}</p>
              {done ? (
                <p className="text-[11px] font-bold mt-1 text-emerald-400">✅ تم تنفيذ البند</p>
              ) : p.planned_start_date && p.planned_end_date ? (
                <p className="text-[11px] font-bold mt-1 text-gray-400">
                  {show(p.planned_start_date)} ← {show(p.planned_end_date)}
                  <span className="block">المدة المتوقعة: {workDays(p.planned_start_date, p.planned_end_date)} يوم عمل</span>
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

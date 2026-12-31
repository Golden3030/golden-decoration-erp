"use client";

import { PACKAGE_PHASES, workDays } from "@/lib/packageSchedule";

// خطة العمل في صفحة المشروع: قراءة فقط من الجدول الزمني (أو بنود الباقة قبل توليده)
export default function SchedulePlanCard({ projectId, packageName, phases }: { projectId: string; packageName: string; phases: any[] }) {
  const rows = phases.length
    ? phases.map((p) => ({
        name: p.phase_name,
        done: p.status === "approved",
        days: p.planned_start_date && p.planned_end_date ? workDays(p.planned_start_date, p.planned_end_date) : 0,
      }))
    : PACKAGE_PHASES.map((p) => ({ name: p.name, done: false, days: p.days }));

  return (
    <div className="bg-[#07132a] border border-[#D4AF37] rounded-[2rem] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[#D4AF37] font-black text-sm">🗓️ خطة العمل {packageName ? `— باقة ${packageName}` : ""}</h3>
        <a href={`/schedule/${projectId}`} className="px-3 py-1.5 rounded-lg border border-[#D4AF37] text-[#D4AF37] font-black text-xs">
          {phases.length ? "فتح الجدول الزمني" : "تحديد تاريخ البداية"}
        </a>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {rows.map((r, i) => (
          <div key={r.name} className={`rounded-xl border p-3 ${r.done ? "border-emerald-500/40" : "border-[#1f2d4d]"}`}>
            <p className="text-white text-xs font-black">{i + 1}. {r.name}</p>
            <p className={`text-[11px] font-bold mt-1 ${r.done ? "text-emerald-400" : "text-gray-400"}`}>
              {r.done ? "✅ تم تنفيذ البند" : `المدة المتوقعة: ${r.days} يوم عمل`}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import ItemMedia from "@/components/portal/ItemMedia";
import { scheduleProgress, phaseState, workDays, applyPauses, pauseDays, PARTIES, type TrackPhase, type Pause } from "@/lib/packageSchedule";

// متابعة التنفيذ للعميل: ملخص، شريط (السابق/الحالي/التالي)، تفاصيل البند، وتقييم المنتهي
const CARD = "bg-[#07132a] border-2 border-[#D4AF37]/20 rounded-3xl p-5 space-y-3 text-right";
const TITLE = "text-[#D4AF37] text-base font-black border-b border-[#1f2d4d] pb-2";
const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
const show = (iso?: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");

// العد التنازلي لآخر يوم في البند
function Countdown({ end }: { end: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((new Date(`${end}T23:59:59`).getTime() - now) / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="text-center font-mono text-2xl font-black text-white" dir="ltr">
      {Math.floor(left / 86400)}d {two(Math.floor(left / 3600) % 24)}:{two(Math.floor(left / 60) % 60)}:{two(left % 60)}
    </p>
  );
}

export default function ScheduleTracker({ phases: planned, title, projectId }: { phases: (TrackPhase & { pauses?: Pause[] })[]; title: string; projectId: string }) {
  const today = cairoToday();
  const phases = applyPauses(planned, today);
  const states = phases.map((p) => phaseState(p, today));
  const openIndex = phases.findIndex((p) => p.status !== "approved");
  const current = openIndex === -1 ? phases.length - 1 : openIndex;
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked ?? current;
  const phase = phases[index];
  const st = states[index];
  const { percent } = scheduleProgress(planned); // النسبة من الأوزان الأصلية، التوقف مابيغيرهاش
  const late = states[current].late;
  const start = phases[0].planned_start_date;
  const done = phases.map((p, i) => ({ p, s: states[i] })).filter((x) => x.s.state === "done");
  const paused = phases[current].pauses?.find((x) => !x.end_date);
  const status = openIndex === -1 ? "تم التسليم" : paused ? "العمل متوقف" : states[current].state === "upcoming" ? "لم يبدأ" : "جاري التنفيذ";

  const stats: [string, string][] = [
    ["الحالة", status],
    ["حالة الجدول", late ? `متأخر ${late} يوم` : "مطابق للخطة"],
    ["بداية المشروع", show(start)],
    ["التسليم المتوقع", show(phases[phases.length - 1].planned_end_date)],
  ];

  const openPause = phase.pauses?.find((x) => !x.end_date);

  return (
    <>
      <h2 className="text-xl font-black text-[#D4AF37] text-right">متابعة مشروعك</h2>
      <div className={CARD}>
        <p className="text-gray-400 text-xs font-bold">{title}</p>
        <div className="flex justify-between items-center">
          <span className="text-gray-400 text-sm font-bold">نسبة الإنجاز</span>
          <span className="text-4xl font-black text-[#D4AF37]">{percent}%</span>
        </div>
        <div className="h-3 rounded-full bg-[#020B1C] overflow-hidden">
          <div className="h-full bg-[#D4AF37]" style={{ width: `${percent}%` }} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-[#020B1C] p-3">
              <p className="text-gray-400 text-[11px] font-bold">{label}</p>
              <p className={`text-sm font-black ${label === "حالة الجدول" ? (late ? "text-red-400" : "text-emerald-400") : "text-white"}`}>{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* شريط ثابت أعلى الشاشة */}
      <div className="sticky top-0 z-30 rounded-2xl border border-[#D4AF37]/30 bg-[#020B1C] p-3 space-y-2">
        <div className="grid grid-cols-3 gap-2 text-center">
          {([["السابق", current - 1], ["الحالي", current], ["التالي", current + 1]] as const).map(([label, i]) => (
            <button key={label} type="button" disabled={!phases[i]} onClick={() => setPicked(i)}
              className={`rounded-xl p-2 border cursor-pointer disabled:opacity-30 ${label === "الحالي" ? "border-[#D4AF37] bg-[#D4AF37]/10" : "border-[#1f2d4d]"}`}>
              <span className="block text-[10px] text-gray-400 font-bold">{label}</span>
              <span className="block text-xs font-black text-white">{phases[i]?.phase_name || "—"}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {phases.map((p, i) => (
            <button key={p.phase_name} type="button" aria-label={p.phase_name} onClick={() => setPicked(i)}
              className={`h-3 flex-1 rounded-full cursor-pointer ${states[i].state === "done" ? "bg-emerald-500" : i === current ? "bg-[#D4AF37]" : "bg-[#1f2d4d]"} ${i === index ? "ring-2 ring-white" : ""}`} />
          ))}
        </div>
      </div>

      <div className={CARD}>
        <h3 className={TITLE}>{index + 1}. {phase.phase_name}</h3>
        {st.state === "upcoming" ? (
          <div className="text-center space-y-2 py-3">
            <p className="text-4xl">⏳</p>
            <p className="text-white font-black">هذا البند لم يحن موعد تنفيذه بعد</p>
            <p className="text-[#D4AF37] font-black">يبدأ {show(phase.planned_start_date)}</p>
          </div>
        ) : (
          <>
            <p className={`text-center font-black ${st.state === "done" ? "text-emerald-400" : "text-[#D4AF37]"}`}>
              {st.state === "done" ? "✅ تم تنفيذ البند" : openPause ? "⏸️ العمل متوقف" : phase.status === "not_started" ? "حان موعده ولم يبدأ بعد" : "🚧 جاري العمل"}
            </p>
            {st.state === "active" && !st.late && !openPause && phase.planned_end_date && (
              <>
                <p className="text-center text-gray-400 text-xs font-bold">الوقت المتبقي على الموعد المخطط</p>
                <Countdown end={phase.planned_end_date} />
              </>
            )}
            {st.late > 0 && <p className="text-center text-red-400 font-black">تأخير {st.late} يوم عمل</p>}
          </>
        )}
        <p className="text-gray-400 text-xs font-bold">
          المخطط: من {show(phase.planned_start_date)} إلى {show(phase.planned_end_date)}
          {phase.planned_start_date && phase.planned_end_date ? ` (${workDays(phase.planned_start_date, phase.planned_end_date)} يوم عمل)` : ""}
        </p>
        {(phase.pauses || []).filter((x) => !x.end_date || pauseDays(x, today) > 0).map((x) => (
          <p key={x.start_date + x.reason} className="text-amber-400 text-xs font-bold">
            {x.end_date ? "توقف سابق: " : "⏸️ "}{x.reason} — المسؤول: {PARTIES[x.party] || x.party} — {pauseDays(x, today)} يوم عمل {x.end_date ? "" : "(مستمر)"}
          </p>
        ))}
        {phase.actual_start_date && (
          <p className="text-gray-400 text-xs font-bold">الفعلي: من {show(phase.actual_start_date)} إلى {show(phase.actual_end_date)}</p>
        )}
        {st.state !== "upcoming" && <ItemMedia key={phase.phase_name} projectId={projectId} phaseName={phase.phase_name} />}
      </div>

      {done.length > 0 && (
        <div className={CARD}>
          <h3 className={TITLE}>✅ البنود المنتهية</h3>
          {done.map(({ p, s }) => (
            <div key={p.phase_name} className="flex justify-between gap-2 text-sm font-black">
              <span className="text-white">{p.phase_name}</span>
              <span className="text-gray-400 text-xs">انتهى {show(p.actual_end_date)}</span>
              <span className={s.late ? "text-red-400" : "text-emerald-400"}>{s.late ? `⚠️ متأخر ${s.late} يوم` : "✔️ مطابق"}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

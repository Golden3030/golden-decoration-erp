"use client";

import React, { useEffect, useState } from "react";
import type { CampaignInput } from "@/lib/campaignStats";
import PeriodOverview from "@/components/marketing/PeriodOverview";
import { averageQuality, qualityLabel } from "@/lib/leadQuality";
import { inPeriod } from "@/lib/reportStats";
import { loadMarketing } from "@/lib/marketingData";
import { adStats, funnel, type AdRow, type Stage } from "@/lib/adStats";

const advice = {
  win: ["زوّد الميزانية", "text-green-400 border-green-500/40"],
  watch: ["راقب", "text-amber-300 border-amber-400/40"],
  lose: ["اقفل الإعلان", "text-red-400 border-red-500/40 animate-pulse"],
  nospend: ["بدون صرف", "text-gray-400 border-gray-500/40"],
} as const;
const money = (n: number | null) => (n === null ? "—" : Math.round(n).toLocaleString("en-US"));
const card = "rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-4";

export default function AdReport() {
  const [source, setRaw] = useState<CampaignInput | null>(null);
  const [days, setDays] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadMarketing().then(setRaw).catch((e) => { console.error("Ad report:", e); setFailed(true); });
  }, []);

  if (failed) return <p className="text-xs text-red-400">تعذّر تحميل التقييم.</p>;
  if (!source) return <p className="text-xs text-gray-400 animate-pulse">جاري الحساب...</p>;
  const from = days ? new Date(Date.now() - (days - 1) * 86400000).toLocaleDateString("en-CA") : null;
  const scoped = inPeriod(source, from);
  const data: { rows: AdRow[]; stages: Stage[] } = { rows: adStats(scoped), stages: funnel(scoped) };
  const total = data.stages[0].count;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {([[1, "النهارده"], [7, "7 أيام"], [30, "30 يوم"], [0, "الكل"]] as const).map(([n, label]) => (
          <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}
            className={`h-9 px-3 rounded-lg border border-[#D4AF37]/50 text-xs font-bold cursor-pointer ${days === n ? "bg-[#D4AF37] text-[#020B1C]" : "text-[#D4AF37]"}`}>{label}</button>
        ))}
      </div>
      <PeriodOverview data={scoped} />
      <section className={card}>
        <h2 className="text-sm font-bold text-[#D4AF37] mb-3">قمع الليدز</h2>
        {!total ? <p className="text-xs text-gray-400">مفيش عملاء مربوطين بإعلانات لسه.</p> : data.stages.map((s) => (
          <div key={s.label} className="py-1.5">
            <div className={`flex justify-between text-xs font-bold ${s.worst ? "text-red-400" : "text-white"}`}>
              <span>{s.label}{s.worst && " · أكبر خسارة هنا"}</span>
              <span>{s.count}{!!s.pending && <span className="text-amber-300 mr-2">{s.pending} في انتظار الميعاد</span>}{s.lost !== null && <span className="text-gray-400 mr-2">فقدنا {Math.round(s.lost)}%</span>}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-[#020B1C]">
              <div className={`h-2 rounded-full ${s.worst ? "bg-red-500" : "bg-[#D4AF37]"}`} style={{ width: `${(s.count / total) * 100}%` }} />
            </div>
          </div>
        ))}
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold text-[#D4AF37]">ترتيب الإعلانات</h2>
        <p className="text-[11px] text-gray-400 mb-2">الأعلى ROAS أولاً · كسبان لما أتعابك تغطي الصرف · حسب الفترة المختارة</p>
        {!data.rows.length ? <p className="text-xs text-gray-400">مفيش إعلانات مسجلة.</p> : (
          <div className="overflow-x-auto">
            <table className="app-table w-full min-w-[820px] text-xs text-center">
              <thead><tr className="text-[#D4AF37]">{["الإعلان", "الصرف", "ليدز", "تكلفة الليد", "معاينات", "تكلفة المعاينة", "تعاقدات", "أتعابك", "جودة الليد", "ROAS", "التوصية"].map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-t border-white/10 font-bold">
                    <td className="py-3 text-right">{r.name}<span className="block text-[10px] text-gray-400">{r.campaign}</span></td>
                    <td>{money(r.spend)}</td><td>{r.leads}</td><td>{money(r.costPerLead)}</td><td>{r.visits}</td><td>{money(r.costPerVisit)}</td><td>{r.contracts}</td>
                    <td>{money(r.profit)}</td>
                    <td>{(() => {
                      const q = averageQuality(scoped.leads.filter((l) => l.ad_id === r.id));
                      return q ? <>{q.score} · {qualityLabel(q.score)}<span className="block text-[10px] text-gray-400">من {q.rated} متقيم</span></> : <span className="text-gray-400">لسه متقيمش</span>;
                    })()}</td>
                    <td className="text-[#D4AF37]">{r.roas === null ? "—" : r.roas.toFixed(1)}</td>
                    <td><span className={`inline-block rounded-full border px-3 py-1 text-[10px] ${advice[r.state][1]}`}>{advice[r.state][0]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import React from "react";
import GeminiTips from "@/components/marketing/GeminiTips";
import RegionMap from "@/components/marketing/RegionMap";
import type { CampaignInput } from "@/lib/campaignStats";
import { daily, groupLeads, insights, sourceRows } from "@/lib/reportStats";

const card = "rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-4";
const money = (n: number) => Math.round(n).toLocaleString("en-US");

export default function PeriodOverview({ data }: { data: CampaignInput }) {
  const days = daily(data).slice(-30);
  const max = Math.max(1, ...days.flatMap((d) => [d.spend, d.revenue]));
  const tips = insights(data);
  return (
    <>
      {tips.length > 0 && (
        <section className={card}>
          <h2 className="text-sm font-bold text-[#D4AF37] mb-2">نصايح اليوم</h2>
          {tips.map((t) => <p key={t} className="text-xs py-1.5 border-t border-white/10">{t}</p>)}
        </section>
      )}
      <section className={card}>
        <h2 className="text-sm font-bold text-[#D4AF37]">الصرف مقابل قيمة العقود</h2>
        <p className="text-[11px] text-gray-400">أحمر: الصرف · أخضر: عقود الليدز اللي دخلت في اليوم ده</p>
        {!days.length ? <p className="text-xs text-gray-400 py-4">مفيش بيانات في الفترة دي.</p> : (
          <div dir="ltr" className="mt-3 flex items-end gap-1 h-36 overflow-x-auto">
            {days.map((d) => (
              <div key={d.day} title={`${d.day} · صرف ${money(d.spend)} · عقود ${money(d.revenue)}`} className="flex-1 min-w-4 h-full flex items-end gap-px">
                <div className="flex-1 bg-red-500 rounded-t" style={{ height: `${(d.spend / max) * 100}%` }} />
                <div className="flex-1 bg-green-500 rounded-t" style={{ height: `${(d.revenue / max) * 100}%` }} />
              </div>
            ))}
          </div>
        )}
      </section>
      {([["sales", "أداء السيلز على ليدز الإعلانات", "السيلز"]] as const).map(([key, title, head]) => {
        const rows = groupLeads(data, key);
        return rows.length === 0 ? null : (
          <section key={key} className={`${card} overflow-x-auto`}>
            <h2 className="text-sm font-bold text-[#D4AF37] mb-2">{title}</h2>
            <table className="app-table w-full min-w-[520px] text-xs text-center font-bold">
              <thead><tr className="text-[#D4AF37]">{[head, "ليدز", "معاينات", "تعاقدات", "نسبة الإغلاق", "قيمة العقود"].map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.name} className="border-t border-white/10">
                  <td className="py-2.5">{r.name}</td><td>{r.leads}</td><td>{r.visits}</td><td>{r.contracts}</td><td>{Math.round((r.contracts / r.leads) * 100)}%</td><td className="text-[#D4AF37]">{money(r.revenue)}</td>
                </tr>
              ))}</tbody>
            </table>
          </section>
        );
      })}
      {sourceRows(data).length > 0 && (
        <section className={`${card} overflow-x-auto`}>
          <h2 className="text-sm font-bold text-[#D4AF37] mb-2">مصادر العملاء</h2>
          <table className="app-table w-full min-w-[480px] text-center">
            <thead><tr>{["المصدر", "العملاء", "معاينات", "تعاقدات", "أتعابك"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{sourceRows(data).map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.leads}</td><td>{r.visits}</td><td>{r.contracts}</td><td>{money(r.fees)}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      <RegionMap data={data} />
      <GeminiTips data={data} />
    </>
  );
}

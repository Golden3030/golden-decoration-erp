"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Eye, Megaphone } from "lucide-react";
import CollapseTitle, { useCollapse } from "@/components/ui/CollapseTitle";
import { loadMarketing } from "@/lib/marketingData";
import { campaignStats, type CampaignRow } from "@/lib/campaignStats";

const badge = {
  win: ["كسبان", "text-green-400 border-green-500/30 bg-green-500/10", CheckCircle2],
  watch: ["تحت المراقبة", "text-amber-300 border-amber-400/30 bg-amber-400/10", Eye],
  lose: ["خسران", "text-red-400 border-red-500/30 bg-red-500/10 animate-pulse", AlertTriangle],
  nospend: ["بدون صرف", "text-gray-400 border-gray-500/30", Eye],
} as const;
const money = (n: number) => Math.round(n).toLocaleString("en-US");

export default function CampaignStatus() {
  const router = useRouter();
  const [open, toggle] = useCollapse("dash:campaigns");
  const [rows, setRows] = useState<CampaignRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadMarketing().then((data) => setRows(campaignStats(data))).catch((e) => { console.error("Campaign status:", e); setFailed(true); });
  }, []);

  const sum = (k: "spend" | "revenue" | "profit" | "collected") => (rows ?? []).reduce((t, r) => t + r[k], 0);
  const spend = sum("spend");

  return (
    <section dir="rtl" className="rounded-2xl border border-[#D4AF37]/45 border-t-[3px] border-t-[#D4AF37] bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-5 text-right font-alexandria">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CollapseTitle open={open} onToggle={toggle}><Megaphone size={18} />حالة الحملات الإعلانية</CollapseTitle>
        <button type="button" onClick={() => router.push("/marketing")} className="text-xs font-bold text-[#D4AF37] underline cursor-pointer">بيانات الإعلانات</button>
      </div>
      <div hidden={!open}>
      <p className="mt-1 text-[11px] text-gray-400">كسبان لما أتعابك من العقود تغطي صرف الإعلان (ربح الباقة 25%)</p>
      {failed ? <p className="py-6 text-xs text-red-400">تعذّر تحميل بيانات الحملات.</p>
        : !rows ? <p className="py-6 text-xs text-gray-400 animate-pulse">جاري حساب الحملات...</p>
        : !rows.length ? <p className="py-6 text-xs text-gray-400">مفيش حملات مسجلة لسه. سجّل الصرف من "بيانات الإعلانات".</p>
        : <>
          <div className="my-4 grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
            {[["الصرف", money(spend)], ["قيمة العقود", money(sum("revenue"))], ["أتعابك", money(sum("profit"))], ["المحصّل", money(sum("collected"))], ["ROAS", spend ? (sum("revenue") / spend).toFixed(1) : "—"]].map(([label, value]) => (
              <div key={label}><div className="text-xs text-gray-400">{label}</div><div className="text-3xl font-black text-[#D4AF37]" dir="ltr">{value}</div></div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="app-table w-full min-w-[640px]">
              <thead><tr>{["الحملة", "الصرف", "ليدز", "معاينات", "تعاقدات", "أتعابك", "ROAS", "الحالة"].map((h) => <th key={h} className="!text-center">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => {
                  const [label, style, Icon] = badge[r.state];
                  return (
                    <tr key={r.name} className="[&>td]:!text-center [&>td:not(:first-child)]:!text-[#D4AF37]">
                      <td>{r.name}</td><td>{money(r.spend)}</td><td>{r.leads}</td><td>{r.visits}</td><td>{r.contracts}</td><td>{money(r.profit)}</td><td>{r.roas === null ? "—" : r.roas.toFixed(1)}</td>
                      <td><span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold ${style}`}><Icon size={11} className={r.state === "win" ? "animate-pulse" : ""} />{label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>}
      </div>
    </section>
  );
}

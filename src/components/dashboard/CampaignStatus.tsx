"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Eye, Megaphone } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { pickEstimateHeader } from "@/lib/estimateHeader";
import { breakevenRoas, campaignStats, type CampaignRow } from "@/lib/campaignStats";

// Supabase بيرجّع 1000 صف بحد أقصى في المرة
async function all(table: string, columns: string, order: string[]) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select(columns);
    for (const o of order) q = q.order(o);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

const badge = {
  win: ["كسبان", "text-green-400 border-green-500/30 bg-green-500/10", CheckCircle2],
  watch: ["تحت المراقبة", "text-amber-300 border-amber-400/30 bg-amber-400/10", Eye],
  lose: ["خسران", "text-red-400 border-red-500/30 bg-red-500/10 animate-pulse", AlertTriangle],
  nospend: ["بدون صرف", "text-gray-400 border-gray-500/30", Eye],
} as const;
const money = (n: number) => Math.round(n).toLocaleString("en-US");

export default function CampaignStatus() {
  const router = useRouter();
  const [rows, setRows] = useState<CampaignRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      const [ads, spend, leads, customers, projects, payments] = await Promise.all([
        all("mkt_ads", "id,mkt_campaigns(name)", ["id"]),
        all("mkt_ad_spend", "ad_id,day,spend", ["ad_id", "day"]),
        all("mkt_lead_profiles", "ad_id,customer_id,visit_done_at", ["customer_id"]),
        all("customers", "id,status", ["id"]),
        all("projects", "id,customer_id,contract_value,estimate_headers(grand_total,status,created_at)", ["id"]),
        all("transactions", "id,project_id,amount,type", ["id"]),
      ]);
      setRows(campaignStats({
        ads: ads.map((a) => ({ id: a.id, campaign: a.mkt_campaigns?.name ?? "—" })),
        spend, leads,
        contracted: customers.filter((c) => c.status === "تم التعاقد").map((c) => c.id),
        projects: projects.map((p) => ({ id: p.id, customer_id: p.customer_id, value: Number(pickEstimateHeader<any>(p.estimate_headers)?.grand_total || p.contract_value || 0) })),
        payments: payments.filter((t) => t.type === "inflow"),
        today: new Date().toLocaleDateString("en-CA"),
      }));
    })().catch((e) => { console.error("Campaign status:", e); setFailed(true); });
  }, []);

  const sum = (k: "spend" | "revenue" | "collected") => (rows ?? []).reduce((t, r) => t + r[k], 0);
  const spend = sum("spend");

  return (
    <section dir="rtl" className="rounded-2xl border border-[#D4AF37]/45 border-t-[3px] border-t-[#D4AF37] bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-5 text-right font-alexandria">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]"><Megaphone size={18} />حالة الحملات الإعلانية</h2>
        <button type="button" onClick={() => router.push("/marketing")} className="text-xs font-bold text-[#D4AF37] underline cursor-pointer">بيانات الإعلانات</button>
      </div>
      <p className="mt-1 text-[11px] text-gray-400">التعادل: ROAS = {breakevenRoas()} على قيمة العقود، من أول تسجيل</p>
      {failed ? <p className="py-6 text-xs text-red-400">تعذّر تحميل بيانات الحملات.</p>
        : !rows ? <p className="py-6 text-xs text-gray-400 animate-pulse">جاري حساب الحملات...</p>
        : !rows.length ? <p className="py-6 text-xs text-gray-400">مفيش حملات مسجلة لسه. سجّل الصرف من "بيانات الإعلانات".</p>
        : <>
          <div className="my-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            {[["الصرف", money(spend)], ["قيمة العقود", money(sum("revenue"))], ["المحصّل", money(sum("collected"))], ["ROAS", spend ? (sum("revenue") / spend).toFixed(1) : "—"]].map(([label, value]) => (
              <div key={label}><div className="text-xs text-gray-400">{label}</div><div className="text-3xl font-black text-[#D4AF37]" dir="ltr">{value}</div></div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead><tr>{["الحملة", "الصرف", "ليدز", "معاينات", "تعاقدات", "ROAS", "الحالة"].map((h) => <th key={h} className="!text-center">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => {
                  const [label, style, Icon] = badge[r.state];
                  return (
                    <tr key={r.name} className="[&>td]:!text-center [&>td:not(:first-child)]:!text-[#D4AF37]">
                      <td>{r.name}</td><td>{money(r.spend)}</td><td>{r.leads}</td><td>{r.visits}</td><td>{r.contracts}</td><td>{r.roas === null ? "—" : r.roas.toFixed(1)}</td>
                      <td><span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold ${style}`}><Icon size={11} className={r.state === "win" ? "animate-pulse" : ""} />{label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>}
    </section>
  );
}

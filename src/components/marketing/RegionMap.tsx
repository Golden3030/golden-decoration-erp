"use client";

import React, { useState } from "react";
import type { CampaignInput } from "@/lib/campaignStats";
import { REGIONS, regionRows } from "@/lib/regions";

const money = (n: number) => Math.round(n).toLocaleString("en-US");

export default function RegionMap({ data }: { data: CampaignInput }) {
  const rows = regionRows(data);
  const [open, setOpen] = useState("");
  if (!rows.length) return null;
  const byName = new Map(rows.map((r) => [r.name, r]));
  // اللون حسب قيمة العقود، ولو لسه مفيش عقود فحسب عدد الليدز
  const metric = rows.some((r) => r.revenue > 0) ? "revenue" : "leads";
  const max = Math.max(1, ...rows.map((r) => r[metric]));
  const picked = byName.get(open);
  const unknown = byName.get("غير محدد");

  return (
    <section className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-4">
      <h2 className="text-sm font-bold text-[#D4AF37]">خريطة المناطق (تقريبية)</h2>
      <p className="text-[11px] text-gray-400 mb-3">الأخضر الأغمق = {metric === "revenue" ? "قيمة عقود أكبر" : "ليدز أكتر"} · اضغط على المنطقة</p>
      <div dir="ltr" className="grid grid-cols-5 gap-1.5">
        {REGIONS.map((r) => {
          const v = byName.get(r.name)?.[metric] ?? 0;
          return (
            <button key={r.name} dir="rtl" type="button" aria-pressed={open === r.name} onClick={() => setOpen(r.name)}
              style={{ gridColumn: r.col, gridRow: r.row, backgroundColor: v ? `rgba(22,163,74,${0.25 + (0.75 * v) / max})` : "#020B1C" }}
              className={`min-h-16 rounded-lg border p-1 text-[10px] font-bold text-white cursor-pointer ${open === r.name ? "border-[#D4AF37] border-2" : "border-white/10"}`}>
              {r.name}<span className="block text-gray-200">{byName.get(r.name)?.leads ?? 0}</span>
            </button>
          );
        })}
      </div>
      {open && <p className="mt-3 text-xs font-bold">{open}: {picked ? `${picked.leads} ليد · ${picked.visits} معاينة · ${picked.contracts} تعاقد · ${money(picked.revenue)} ج.م` : "مفيش ليدز من المنطقة دي."}</p>}
      {unknown && <p className="mt-2 text-[11px] text-amber-300">{unknown.leads} ليد عنوانهم مش واضح ومش على الخريطة.</p>}
    </section>
  );
}

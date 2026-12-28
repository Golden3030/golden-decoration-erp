"use client";

import React, { useState } from "react";
import type { CampaignInput } from "@/lib/campaignStats";
import { adStats, funnel } from "@/lib/adStats";
import { sourceRows } from "@/lib/reportStats";

// بيتطلب بالزرار علشان مايستهلكش من رصيد Gemini مع كل فتح
export default function GeminiTips({ data }: { data: CampaignInput }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const ask = async () => {
    setBusy(true); setText("");
    const summary = {
      ads: adStats(data).slice(0, 30).map(({ name, campaign, spend, leads, visits, contracts, profit, state }) => ({ name, campaign, spend, leads, visits, contracts, fees: profit, state })),
      funnel: funnel(data).map(({ label, count }) => ({ label, count })),
      sources: sourceRows(data).map(({ name, leads, contracts, fees }) => ({ name, leads, contracts, fees })),
    };
    try {
      const res = await fetch("/api/ai/marketing-tips", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ summary }) });
      const body = await res.json();
      setText(res.ok ? body.text : body.error);
    } catch {
      setText("تعذّر الاتصال.");
    }
    setBusy(false);
  };

  return (
    <section className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-[#D4AF37]">رأي Gemini</h2>
        <button type="button" disabled={busy} onClick={ask} className="h-9 px-4 rounded-lg border border-[#D4AF37] text-[#D4AF37] text-xs font-bold cursor-pointer disabled:opacity-50">{busy ? "بيفكر..." : "اطلب نصايح"}</button>
      </div>
      {text && <p className="mt-3 text-xs leading-7 whitespace-pre-line">{text}</p>}
    </section>
  );
}

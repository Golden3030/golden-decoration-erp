"use client";

import React, { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Lead = { id: string; name: string; mobile: string; assigned_to?: string | null };

// العملاء اللي لسه من غير سيلز: المدير يختار ويوزع دفعة واحدة
export default function UnassignedCustomers({ customers, reps, onDone }: { customers: Lead[]; reps: { id: string; name: string }[]; onDone: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [rep, setRep] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const waiting = customers.filter((c) => !c.assigned_to);
  if (!waiting.length) return null;
  const chosen = picked.filter((id) => waiting.some((c) => c.id === id));

  const assign = async () => {
    setBusy(true); setMsg("");
    const { error } = await supabase.from("customers").update({ assigned_to: rep }).in("id", chosen);
    if (error) { setBusy(false); return setMsg(`تعذّر التوزيع: ${error.message}`); }
    await supabase.from("notifications").insert({ title: "ارسال وتوزيع عميل جديد", message: `📈 تم توزيع ${chosen.length} عميل على ${reps.find((r) => r.id === rep)?.name ?? "السيلز"}.`, type: "sales", link: "/CRM" });
    setPicked([]); setBusy(false); setMsg(`✓ تم توزيع ${chosen.length} عميل.`);
    onDone();
  };

  return (
    <section dir="rtl" className="rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-4 text-right">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[#D4AF37]">عملاء في انتظار التوزيع ({waiting.length})</h2>
        <button type="button" onClick={() => setPicked(chosen.length === waiting.length ? [] : waiting.map((c) => c.id))} className="text-xs font-bold text-[#D4AF37] underline cursor-pointer">
          {chosen.length === waiting.length ? "إلغاء التحديد" : "تحديد الكل"}
        </button>
      </div>
      <div className="my-3 max-h-60 overflow-y-auto">
        {waiting.map((c) => (
          <label key={c.id} className="flex items-center gap-3 border-b border-white/5 py-2.5 text-xs font-bold text-white cursor-pointer">
            <input type="checkbox" className="h-4 w-4 accent-[#D4AF37]" checked={chosen.includes(c.id)} onChange={(e) => setPicked(e.target.checked ? [...chosen, c.id] : chosen.filter((id) => id !== c.id))} />
            <span className="flex-1">{c.name}</span><span className="font-mono text-gray-400" dir="ltr">{c.mobile}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="السيلز" value={rep} onChange={(e) => setRep(e.target.value)} className="h-10 flex-1 min-w-40 rounded-xl bg-[#020B1C] border border-[#D4AF37]/35 text-[#D4AF37] text-xs font-bold px-3">
          <option value="">اختار السيلز</option>
          {reps.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <button type="button" disabled={busy || !rep || !chosen.length} onClick={assign} className="h-10 px-5 rounded-xl border border-[#D4AF37] text-[#D4AF37] text-xs font-bold cursor-pointer disabled:opacity-40">توزيع ({chosen.length})</button>
        {msg && <span className="text-xs text-gray-300">{msg}</span>}
      </div>
    </section>
  );
}

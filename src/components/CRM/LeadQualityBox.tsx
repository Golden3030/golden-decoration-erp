"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { leadQuality, qualityLabel } from "@/lib/leadQuality";

type State = { id: string; created_at: string; unit_received: boolean; qualified: boolean; exists: boolean };

export default function LeadQualityBox({ customerCode, area, budget }: { customerCode: string; area: number; budget: number }) {
  const [s, setS] = useState<State | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    setS(null); setMsg("");
    (async () => {
      const c = await supabase.from("customers").select("id,created_at").eq("customer_code", customerCode).maybeSingle();
      if (!c.data) return;
      const p = await supabase.from("mkt_lead_profiles").select("unit_received,qualified").eq("customer_id", c.data.id).maybeSingle();
      if (!alive) return;
      if (p.error) return setMsg(`تعذّر التحميل: ${p.error.message}`);
      setS({ id: c.data.id, created_at: c.data.created_at, unit_received: !!p.data?.unit_received, qualified: !!p.data?.qualified, exists: !!p.data });
    })();
    return () => { alive = false; };
  }, [customerCode]);

  if (!s) return msg ? <p className="text-xs text-red-400">{msg}</p> : null;

  const save = async () => {
    const row = { budget: budget || null, unit_received: s.unit_received, qualified: s.qualified };
    const { error } = s.exists
      ? await supabase.from("mkt_lead_profiles").update(row).eq("customer_id", s.id)
      : await supabase.from("mkt_lead_profiles").insert({ ...row, customer_id: s.id, lead_at: s.created_at });
    if (!error) setS({ ...s, exists: true });
    setMsg(error ? `ما اتحفظش: ${error.message}` : "✓ اتحفظ");
  };
  const q = leadQuality({ area_m2: area, budget, unit_received: s.unit_received, qualified: s.qualified });

  return (
    <div className="space-y-3 border-t border-[#D4AF37]/25 pt-4">
      <p className="text-[12px] font-bold text-[#D4AF37]">تقييم العميل</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-center">
        {([["unit_received", "جاهزة للتشطيب"], ["qualified", "عميل جاد"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={s[k]} onClick={() => setS({ ...s, [k]: !s[k] })}
            className={`h-10 rounded-xl border text-xs font-bold text-[#D4AF37] cursor-pointer ${s[k] ? "border-2 border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.6)]" : "border-[#D4AF37]/40"}`}>{s[k] ? "✓ " : ""}{label}</button>
        ))}
        <button type="button" onClick={save} className="h-10 rounded-xl border border-[#D4AF37] text-[#D4AF37] text-xs font-bold cursor-pointer">حفظ التقييم</button>
      </div>
      <p className="text-xs text-gray-300">{q ? `${q.score} من 100 (${qualityLabel(q.score)}) · ${q.tier}` : "الدرجة بتظهر لما المساحة والإجمالي يتسجلوا في بيانات المشروع."} {msg}</p>
    </div>
  );
}

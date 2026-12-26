"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { autoRate, MIN_AREA, PACKAGES, type PathKind } from "@/lib/contractPath";

const box = "w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-[#D4AF37] font-bold px-3 text-xs text-center";
type Terms = { path: PathKind | ""; package: string; manual_value: string };
const empty: Terms = { path: "", package: "", manual_value: "" };

export default function ContractPath({ customerCode, area, locked, onUseValue }: { customerCode: string; area: number; locked: boolean; onUseValue: (v: number) => void }) {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [terms, setTerms] = useState<Terms>(empty);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    setCustomerId(null); setTerms(empty); setMsg("");
    (async () => {
      const c = await supabase.from("customers").select("id").eq("customer_code", customerCode).maybeSingle();
      if (!c.data || !alive) return;
      const t = await supabase.from("crm_contract_terms").select("path,package,manual_value").eq("customer_id", c.data.id).maybeSingle();
      if (!alive) return;
      if (t.error) return setMsg(`تعذّر تحميل مسار التعاقد: ${t.error.message}`);
      if (t.data) setTerms({ path: t.data.path ?? "", package: t.data.package ?? "", manual_value: String(t.data.manual_value ?? "") });
      setCustomerId(c.data.id);
    })();
    return () => { alive = false; };
  }, [customerCode]);

  const save = async (next: Terms) => {
    setTerms(next);
    const { error } = await supabase.from("crm_contract_terms").upsert(
      { customer_id: customerId, path: next.path || null, package: next.package || null, manual_value: next.manual_value ? Number(next.manual_value) : null, updated_at: new Date().toISOString() },
      { onConflict: "customer_id" });
    setMsg(error ? `ما اتحفظش: ${error.message}` : "✓ اتحفظ");
  };

  const small = area > 0 && area < MIN_AREA;
  const price = PACKAGES.find((p) => p.name === terms.package)?.price;
  const rate = terms.path === "supervision" || terms.path === "fixed" ? autoRate(terms.path, area) : null;
  const perMeter = terms.path === "package" ? price : terms.path === "fixed" ? rate : null;
  const total = !small && perMeter && area > 0 ? area * perMeter : null;
  const disabled = locked || !customerId;

  return (
    <div className="space-y-3 border-t border-[#D4AF37]/25 pt-4">
      <p className="text-[12px] font-bold text-[#D4AF37]">مسار التعاقد</p>
      <div className="grid grid-cols-3 gap-2">
        {([["package", "باقة"], ["supervision", "نسبة إشراف"], ["fixed", "نسبة ثابتة"]] as const).map(([key, label]) => (
          <button key={key} type="button" disabled={disabled} aria-pressed={terms.path === key} onClick={() => save({ path: key, package: "", manual_value: "" })}
            className={`h-11 rounded-xl border border-[#D4AF37]/50 text-xs font-bold cursor-pointer disabled:opacity-40 ${terms.path === key ? "bg-[#D4AF37] text-[#020B1C]" : "text-[#D4AF37]"}`}>{label}</button>
        ))}
      </div>

      {terms.path === "package" && (
        <select aria-label="الباقة" className={box} disabled={disabled} value={terms.package} onChange={(e) => save({ ...terms, package: e.target.value })}>
          <option value="">اختار الباقة</option>
          {PACKAGES.map((p) => <option key={p.name} value={p.name}>{p.name} · {p.price.toLocaleString("en-US")} ج/م²</option>)}
        </select>
      )}

      {terms.path && !area && <p className="text-xs text-gray-400">اكتب مساحة الوحدة علشان القيمة تتحدد.</p>}

      {terms.path && small && (
        <label className="block text-xs text-amber-300">أقل من {MIN_AREA} م²: اكتب {terms.path === "supervision" ? "النسبة %" : terms.path === "fixed" ? "المبلغ للمتر" : "سعر المتر"} بعد مراجعة الإدارة
          <input type="number" min="0" className={box} disabled={disabled} value={terms.manual_value}
            onChange={(e) => setTerms({ ...terms, manual_value: e.target.value })} onBlur={() => save(terms)} />
        </label>
      )}

      {terms.path === "supervision" && rate !== null && <p className={`${box} grid place-items-center`}>نسبة الإشراف: {rate}%</p>}
      {terms.path === "fixed" && rate !== null && <p className={`${box} grid place-items-center`}>{rate.toLocaleString("en-US")} ج للمتر</p>}

      {total !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">{terms.path === "fixed" ? "أتعاب الإدارة" : "إجمالي الباقة"}: <b className="text-[#D4AF37]">{total.toLocaleString("en-US")} ج.م</b></span>
          {terms.path === "package" && <button type="button" disabled={disabled} onClick={() => onUseValue(total)} className="h-9 px-3 rounded-lg border border-[#D4AF37] text-[#D4AF37] font-bold cursor-pointer disabled:opacity-40">استخدمها كقيمة العقد</button>}
        </div>
      )}
      {msg && <p className="text-[11px] text-gray-400">{msg}</p>}
    </div>
  );
}

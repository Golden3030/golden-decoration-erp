"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { pickEstimateHeader } from "@/lib/estimateHeader";
import { autoRate, contractTotal, MIN_AREA, PACKAGES, type PathKind } from "@/lib/contractPath";

const box = "w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-[#D4AF37] font-bold px-3 text-xs text-center";
type Terms = { path: PathKind | ""; package: string; manual_value: string };
const empty: Terms = { path: "", package: "", manual_value: "" };

export default function ContractPath({ customerCode, projectId, area, locked, value, onUseValue, onComputed, percent, onPercent }: { customerCode: string; projectId?: string; area: number; locked: boolean; value: number; onUseValue: (v: number) => void; onComputed: (isComputed: boolean) => void; percent: number; onPercent: (p: number) => void }) {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [terms, setTerms] = useState<Terms>(empty);
  const [msg, setMsg] = useState("");
  const [header, setHeader] = useState<any>(null);
  const [cost, setCost] = useState(0); // خامات + مصنعيات المقايسة، قبل الإشراف
  useEffect(() => {
    let alive = true;
    setCost(0);
    setHeader(null);
    if (projectId) supabase.from("estimate_headers").select("id,materials_total,labor_total,engineering_percentage,status,created_at").eq("project_id", projectId).then(({ data }) => {
      const h = pickEstimateHeader<any>(data);
      if (alive) setHeader(h);
      if (alive) setCost(Number(h?.materials_total || 0) + Number(h?.labor_total || 0));
    });
    return () => { alive = false; };
  }, [projectId]);
  const [loadedFor, setLoadedFor] = useState(""); // يمنع كتابة إجمالي عميل على عميل تاني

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
      setLoadedFor(customerCode);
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
  const rate = terms.path === "supervision" || terms.path === "fixed" ? autoRate(terms.path, area) : null;
  const total = contractTotal({ path: terms.path, area, packageName: terms.package, manual: Number(terms.manual_value), cost });
  const disabled = locked || !customerId;

  // نسبة الإشراف في المقايسة بتيجي من مسار التعاقد. المقايسة النهائية مابتتغيرش
  const pct = terms.path === "supervision" && !locked && loadedFor === customerCode
    ? (area < MIN_AREA ? Number(terms.manual_value) : autoRate("supervision", area)) || null : null;
  useEffect(() => { if (pct !== null && percent !== pct) onPercent(pct); }, [pct, percent]);
  useEffect(() => {
    if (pct === null || !header?.id || header.status === "نهائية" || Number(header.engineering_percentage) === pct || !(cost > 0)) return;
    supabase.from("estimate_headers").update({ engineering_percentage: pct, grand_total: (cost * (100 + pct)) / 100 }).eq("id", header.id)
      .then(({ error }) => { if (error) setMsg(`نسبة المقايسة ما اتحدثتش: ${error.message}`); else setHeader({ ...header, engineering_percentage: pct }); });
  }, [pct, header, cost]);

  // الإجمالي المحسوب بيتكتب في خانة الإجمالي لوحده
  const ready = loadedFor === customerCode;
  useEffect(() => { onComputed(ready && total !== null); }, [ready, total]);
  useEffect(() => {
    if (ready && !locked && total !== null && value !== total) onUseValue(total);
  }, [ready, locked, total, value]);

  return (
    <div className="space-y-3 border-t border-[#D4AF37]/25 pt-4">
      <p className="text-[12px] font-bold text-[#D4AF37]">مسار التعاقد</p>
      <fieldset disabled={disabled} className="disabled:opacity-40">
        <SegmentedTabs<PathKind | ""> ariaLabel="مسار التعاقد" value={terms.path} onChange={(key) => save({ path: key, package: "", manual_value: "" })}
          options={[{ key: "package", label: "باقة" }, { key: "supervision", label: "نسبة إشراف" }, { key: "fixed", label: "نسبة ثابتة" }]} />
      </fieldset>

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

      {(terms.path === "supervision" || terms.path === "fixed") && !(cost > 0) && <p className="text-xs text-gray-400">الإجمالي هيتحسب بعد إصدار المقايسة.</p>}
      {terms.path === "supervision" && header?.status === "نهائية" && Number(header.engineering_percentage) !== autoRate("supervision", area) && !small && (
        <p className="text-xs text-amber-300">المقايسة النهائية محفوظة بنسبة {header.engineering_percentage}% ومش هتتغير لوحدها.</p>
      )}
      {msg && <p className="text-[11px] text-gray-400">{msg}</p>}
    </div>
  );
}

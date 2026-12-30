"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { pickEstimateHeader } from "@/lib/estimateHeader";
import { autoRate, contractTotal, MIN_AREA, PACKAGES, type PathKind } from "@/lib/contractPath";

const box = "w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-[#D4AF37] font-bold px-3 text-xs text-center";
type Terms = { path: PathKind | ""; package: string; manual_value: string };
const empty: Terms = { path: "", package: "", manual_value: "" };

export default function ContractPath({ customerCode, projectId, area, locked, value, onUseValue, onComputed, percent, fixedFee, onFee, liveCost, packageFee, packageName }: { customerCode: string; projectId?: string; area: number; locked: boolean; value: number; onUseValue: (v: number) => void; onComputed: (isComputed: boolean) => void; percent: number; fixedFee: number | null; onFee: (percent: number, fixed: number | null, pkg: number | null, pkgName: string) => void; liveCost: number; packageFee: number | null; packageName: string }) {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [terms, setTerms] = useState<Terms>(empty);
  const [msg, setMsg] = useState("");
  const [header, setHeader] = useState<any>(null);
  const [savedCost, setCost] = useState(0); // خامات + مصنعيات المقايسة، قبل الإشراف
  useEffect(() => {
    let alive = true;
    setCost(0);
    setHeader(null);
    if (projectId) supabase.from("estimate_headers").select("id,materials_total,labor_total,engineering_percentage,engineering_fixed,package_total,status,created_at").eq("project_id", projectId).then(({ data, error }) => {
      if (error && alive) setMsg(`تعذّر قراءة المقايسة: ${error.message}`);
      const h = pickEstimateHeader<any>(data);
      if (alive) setHeader(h);
      if (alive) setCost(Number(h?.materials_total || 0) + Number(h?.labor_total || 0));
    });
    return () => { alive = false; };
  }, [projectId]);
  const cost = liveCost > 0 ? liveCost : savedCost; // المقايسة المفتوحة دلوقتي أحدث من المحفوظة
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
    // إجمالي الباقة مايفضلش بعد ما المسار يتغير
    if (terms.path === "package" && next.path !== "package") onUseValue(0);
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

  // المقايسة بتتبع مسار التعاقد: نسبة إشراف، أو مبلغ ثابت، أو سعر باقة شامل
  const active = loadedFor === customerCode && area > 0;
  const chosen = (kind: "supervision" | "fixed") => (area < MIN_AREA ? Number(terms.manual_value) : autoRate(kind, area)) || null;
  const pct = active && terms.path === "supervision" ? chosen("supervision") : null;
  const perMeter = active && terms.path === "fixed" ? chosen("fixed") : null;
  const fixed = perMeter ? Math.round(area * perMeter) : null;
  const pkg = active && terms.path === "package" ? total : null;
  const feeKey = pct !== null ? `p${pct}` : fixed !== null ? `f${fixed}` : pkg !== null ? `k${pkg}` : "";
  useEffect(() => {
    if (!active) return;
    if (pct !== null) { if (percent !== pct || fixedFee !== null || packageFee !== null) onFee(pct, null, null, ""); }
    else if (fixed !== null) { if (fixedFee !== fixed || packageFee !== null) onFee(0, fixed, null, ""); }
    else if (pkg !== null) { if (packageFee !== pkg || packageName !== terms.package || fixedFee !== null) onFee(0, null, pkg, terms.package); }
    else if (fixedFee !== null || packageFee !== null) onFee(percent || 15, null, null, "");
  }, [active, feeKey, percent, fixedFee, packageFee, packageName]);
  useEffect(() => {
    if (locked || !feeKey || !header?.id || header.status === "نهائية") return;
    if (pkg === null && !(cost > 0)) return;
    const row = { engineering_percentage: pct ?? 0, engineering_fixed: fixed, package_total: pkg, package_name: pkg !== null ? terms.package : null, grand_total: pkg ?? cost + (fixed ?? (cost * pct!) / 100) };
    if (Number(header.engineering_percentage) === row.engineering_percentage && (header.engineering_fixed ?? null) === fixed && (header.package_total ?? null) === pkg) return;
    supabase.from("estimate_headers").update(row).eq("id", header.id)
      .then(({ error }) => { if (error) setMsg(`المقايسة ما اتحدثتش: ${error.message}`); else setHeader({ ...header, ...row }); });
  }, [locked, feeKey, header, cost]);

  // الإجمالي المحسوب بيتكتب في خانة الإجمالي لوحده
  const ready = loadedFor === customerCode;
  useEffect(() => { onComputed(ready && total !== null); }, [ready, total]);
  useEffect(() => {
    if (ready && !locked && total !== null && value !== total) onUseValue(total);
  }, [ready, locked, total, value]);

  return (
    <div className="space-y-3 border-t border-[#D4AF37]/25 pt-4">
      <p className="text-[12px] font-bold text-[#D4AF37]">مسار التعاقد</p>
      <div className="grid grid-cols-3 gap-2">
        {([["package", "باقة"], ["supervision", "نسبة إشراف"], ["fixed", "نسبة ثابتة"]] as const).map(([key, label]) => (
          <button key={key} type="button" disabled={disabled} aria-pressed={terms.path === key} onClick={() => save({ path: key, package: "", manual_value: "" })}
            className={`h-11 rounded-xl border text-xs font-bold text-[#D4AF37] cursor-pointer disabled:opacity-40 ${terms.path === key ? "border-2 border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.6)] animate-pulse" : "border-[#D4AF37]/50"}`}>{label}</button>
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

      {(terms.path === "supervision" || terms.path === "fixed") && !(cost > 0) && <p className="text-xs text-gray-400">الإجمالي هيتحسب بعد إصدار المقايسة.</p>}
      {terms.path === "supervision" && header?.status === "نهائية" && Number(header.engineering_percentage) !== autoRate("supervision", area) && !small && (
        <p className="text-xs text-amber-300">المقايسة النهائية محفوظة بنسبة {header.engineering_percentage}% ومش هتتغير لوحدها.</p>
      )}
      {msg && <p className="text-[11px] text-gray-400">{msg}</p>}
    </div>
  );
}

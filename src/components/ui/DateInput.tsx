"use client";

// بديل خانة تاريخ المتصفح (بتتعكس مع العربي). بيقبل نفس الخصائص: value و onChange و disabled و required
import React, { useEffect, useState } from "react";

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const pad = (n: number | string) => String(n).padStart(2, "0");
type Kind = "date" | "month" | "datetime-local";

const parse = (value: string) => {
  const [date = "", time = ""] = value.split("T");
  const [y = "", m = "", d = ""] = date.split("-");
  const [h = "", min = ""] = time.split(":");
  return { y, m, d, h, min };
};
const compose = (p: ReturnType<typeof parse>, type: Kind) => {
  if (!p.y || !p.m) return "";
  if (type === "month") return `${p.y}-${p.m}`;
  if (!p.d) return "";
  return type === "date" ? `${p.y}-${p.m}-${p.d}` : `${p.y}-${p.m}-${p.d}T${p.h || "12"}:${p.min || "00"}`;
};

interface Props {
  type?: Kind; value?: string | null; defaultValue?: string; name?: string; disabled?: boolean; required?: boolean; className?: string;
  onChange?: (e: { target: { value: string } }) => void;
}

export default function DateInput({ type = "date", value, defaultValue = "", name, disabled, required, onChange }: Props) {
  const [parts, setParts] = useState(() => parse(value ?? defaultValue));
  const current = compose(parts, type);
  // لو القيمة اتغيرت من برّه (تفريغ النموذج أو فتح سجل تاني)
  useEffect(() => {
    if (value !== undefined && (value ?? "") !== current && (value || current)) setParts(parse(value ?? ""));
  }, [value]);

  const set = (key: keyof ReturnType<typeof parse>, v: string) => {
    const next = { ...parts, [key]: v };
    if (next.y && next.m && next.d) next.d = pad(Math.min(Number(next.d), new Date(Number(next.y), Number(next.m), 0).getDate()));
    setParts(next);
    onChange?.({ target: { value: compose(next, type) } });
  };

  const now = new Date().getFullYear();
  const years = [...new Set([...Array.from({ length: 12 }, (_, i) => String(now - 6 + i)), ...(parts.y ? [parts.y] : [])])].sort();
  const range = (from: number, count: number): [string, string][] => Array.from({ length: count }, (_, i) => [pad(from + i), String(from + i)]);
  const pick = (key: keyof ReturnType<typeof parse>, label: string, options: [string, string][]) => (
    <select aria-label={label} disabled={disabled} required={required && key !== "h" && key !== "min"} value={parts[key]} onChange={(e) => set(key, e.target.value)}
      className="h-10 flex-1 min-w-16 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-center text-xs font-bold text-[#D4AF37] px-1 disabled:opacity-50">
      <option value="">{label}</option>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );

  return (
    <div className="flex flex-wrap gap-1 w-full">
      {type !== "month" && pick("d", "اليوم", range(1, parts.m ? new Date(Number(parts.y || 2024), Number(parts.m), 0).getDate() : 31))}
      {pick("m", "الشهر", MONTHS.map((t, i) => [pad(i + 1), t]))}
      {pick("y", "السنة", years.map((y) => [y, y]))}
      {type === "datetime-local" && <>
        {pick("h", "الساعة", Array.from({ length: 24 }, (_, h) => [pad(h), `${h % 12 || 12} ${h < 12 ? "ص" : "م"}`]))}
        {pick("min", "الدقيقة", Array.from({ length: 60 }, (_, m) => [pad(m), pad(m)]))}
      </>}
      {name && <input type="hidden" name={name} value={current} />}
    </div>
  );
}

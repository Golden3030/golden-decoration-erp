"use client";

// خانات رقم وتاريخ ثابتة الشكل: خانة التاريخ بتاعة المتصفح بتتعكس مع العربي
import React, { useState } from "react";
import { groupDigits } from "@/lib/marketing";

const base = "h-10 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-center text-sm font-bold text-[#D4AF37] px-2";
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const pad = (n: number | string) => String(n).padStart(2, "0");

export function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (raw: string) => void }) {
  return <input dir="ltr" inputMode="decimal" aria-label={label} placeholder={label} className={`${base} w-full`}
    value={groupDigits(value)} onChange={(e) => onChange(groupDigits(e.target.value).replace(/,/g, ""))} />;
}

function Pick({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <select aria-label={label} className={`${base} flex-1 min-w-0`} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label}</option>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
}

// القيمة: YYYY-MM-DD أو YYYY-MM-DDTHH:mm ، وفاضية لحد ما اليوم والشهر والسنة يتختاروا
export function DateField({ value, onChange, withTime = false }: { value: string; onChange: (v: string) => void; withTime?: boolean }) {
  const [parts, setParts] = useState(() => {
    const [date = "", time = ""] = value.split("T");
    const [y = "", m = "", d = ""] = date.split("-");
    const [h = "", min = ""] = time.split(":");
    return { y, m, d, h, min };
  });
  const year = new Date().getFullYear();
  const days = parts.m ? new Date(Number(parts.y || 2024), Number(parts.m), 0).getDate() : 31;
  const range = (from: number, count: number): [string, string][] => Array.from({ length: count }, (_, i) => [pad(from + i), String(from + i)]);

  const set = (key: keyof typeof parts, v: string) => {
    const next = { ...parts, [key]: v };
    if (next.y && next.m && next.d) next.d = pad(Math.min(Number(next.d), new Date(Number(next.y), Number(next.m), 0).getDate()));
    setParts(next);
    const date = next.y && next.m && next.d ? `${next.y}-${next.m}-${next.d}` : "";
    onChange(date && withTime ? `${date}T${next.h || "12"}:${next.min || "00"}` : date);
  };

  return (
    <div className="flex flex-wrap gap-1">
      <Pick label="اليوم" value={parts.d} options={range(1, days)} onChange={(v) => set("d", v)} />
      <Pick label="الشهر" value={parts.m} options={MONTHS.map((t, i) => [pad(i + 1), t])} onChange={(v) => set("m", v)} />
      <Pick label="السنة" value={parts.y} options={range(year - 3, 5)} onChange={(v) => set("y", v)} />
      {withTime && <>
        <Pick label="الساعة" value={parts.h} options={Array.from({ length: 24 }, (_, h) => [pad(h), `${h % 12 || 12} ${h < 12 ? "ص" : "م"}`])} onChange={(v) => set("h", v)} />
        <Pick label="الدقيقة" value={parts.min} options={Array.from({ length: 60 }, (_, m) => [pad(m), pad(m)])} onChange={(v) => set("min", v)} />
      </>}
    </div>
  );
}

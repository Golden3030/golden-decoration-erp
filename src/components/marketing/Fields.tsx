"use client";

// خانات رقم وتاريخ ثابتة الشكل: خانة التاريخ بتاعة المتصفح بتتعكس مع العربي
import React from "react";
import DateInput from "@/components/ui/DateInput";
import { groupDigits } from "@/lib/marketing";

const base = "h-10 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-center text-sm font-bold text-[#D4AF37] px-2";

export function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (raw: string) => void }) {
  return <input dir="ltr" inputMode="decimal" aria-label={label} placeholder={label} className={`${base} w-full`}
    value={groupDigits(value)} onChange={(e) => onChange(groupDigits(e.target.value).replace(/,/g, ""))} />;
}

// القيمة: YYYY-MM-DD أو YYYY-MM-DDTHH:mm
export function DateField({ value, onChange, withTime = false }: { value: string; onChange: (v: string) => void; withTime?: boolean }) {
  return <DateInput type={withTime ? "datetime-local" : "date"} value={value} onChange={(e) => onChange(e.target.value)} />;
}

"use client";

// حقول إدخال موحدة لوحدة Golden AI Designer (RTL، كحلي وذهبي، بنفس مقاسات حقول النظام).
import type { ReactNode } from "react";
import { normalizeHex } from "@/lib/colorAdvisor";
import { formatGrouped, normalizeNumberTyping } from "@/lib/numberFormat";

export const INPUT_CLASS =
  "w-full h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-[#F0E6D2] px-3 text-xs font-bold outline-none focus:border-[#D4AF37] transition-all placeholder-gray-600 disabled:opacity-50";

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="bg-[#07132a] border border-[#D4AF37]/40 rounded-2xl p-4 md:p-5 space-y-4">
      <div>
        <h2 className="text-sm font-black text-[#D4AF37]">{title}</h2>
        {hint && <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function Field({ label, error, children, wide }: { label: string; error?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block space-y-1.5 ${wide ? "col-span-2" : ""}`}>
      <span className="block text-[11px] font-bold text-[#F0E6D2]/80">{label}</span>
      {children}
      {error && <span className="block text-[11px] font-bold text-rose-400">{error}</span>}
    </label>
  );
}

export function TextInput(props: {
  value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: "text" | "numeric" | "decimal" | "tel"; dir?: "rtl" | "ltr"; maxLength?: number; className?: string;
}) {
  return (
    <input
      type="text"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      placeholder={props.placeholder}
      inputMode={props.inputMode}
      dir={props.dir}
      maxLength={props.maxLength}
      className={INPUT_CLASS + (props.className ? " " + props.className : "")}
    />
  );
}

// حقل رقمي: الرقم في النص وبشكل ثابت من اليسار لليمين، مع فاصل الآلاف (اختياري). القيمة المخزنة رقم خام بدون فواصل
export function NumberInput(props: {
  value: string; onChange: (v: string) => void; allowDecimals?: boolean; group?: boolean; placeholder?: string;
}) {
  const shown = props.group ? formatGrouped(props.value) : props.value;
  return (
    <input
      type="text"
      inputMode={props.allowDecimals ? "decimal" : "numeric"}
      dir="ltr"
      value={shown}
      onChange={(e) => props.onChange(normalizeNumberTyping(e.target.value, !!props.allowDecimals).slice(0, 15))}
      placeholder={props.placeholder}
      className={INPUT_CLASS + " text-center"}
    />
  );
}

export function SelectInput({ value, onChange, options, emptyLabel = "غير محدد" }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; emptyLabel?: string;
}) {
  const hasCurrent = value === "" || options.some((o) => o.value === value);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={INPUT_CLASS + " cursor-pointer"}>
      <option value="">{emptyLabel}</option>
      {!hasCurrent && <option value={value}>{value}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function Swatch({ hex, size = 28, title }: { hex: string; size?: number; title?: string }) {
  return (
    <span
      title={title}
      className="inline-block shrink-0 rounded-lg border border-white/20"
      style={{ width: size, height: size, backgroundColor: hex }}
    />
  );
}

// اختيار لون: مربع لون + منتقي ألوان النظام + كود HEX يدوي
export function ColorField({ value, onChange, placeholder = "#D8C8B0" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const valid = normalizeHex(value);
  return (
    <div className="flex items-center gap-2">
      <label className="relative h-11 w-11 shrink-0 rounded-xl border border-[#243556] overflow-hidden cursor-pointer" title="اختيار لون">
        <span className="absolute inset-0" style={{ backgroundColor: valid ?? "#020B1C" }} />
        {!valid && <span className="absolute inset-0 flex items-center justify-center text-gray-500 text-lg font-black">+</span>}
        <input
          type="color"
          value={valid ? valid.toLowerCase() : "#d8c8b0"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="absolute inset-0 opacity-0 cursor-pointer"
          aria-label="منتقي اللون"
        />
      </label>
      <input
        type="text"
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={INPUT_CLASS + " font-mono text-left"}
      />
    </div>
  );
}

// يعرض مربعات الألوان لقائمة HEX مكتوبة كنص
export function SwatchRow({ hexes }: { hexes: string[] }) {
  if (hexes.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {hexes.map((h) => (
        <span key={h} className="inline-flex items-center gap-1 text-[10px] font-mono text-gray-300" dir="ltr">
          <Swatch hex={h} size={16} /> {h}
        </span>
      ))}
    </div>
  );
}
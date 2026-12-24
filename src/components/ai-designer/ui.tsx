"use client";
// أزرار وأقسام «Golden AI Designer»: أحجام مدمجة ودرجتين أهمية.
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

const STYLES = {
  primary: "bg-gradient-to-l from-[#D4AF37] to-[#b8932a] text-[#07132a] hover:brightness-110",
  secondary: "border border-[#243556] text-[#F0E6D2] hover:border-[#D4AF37]",
  danger: "border border-rose-500/50 text-rose-300 hover:bg-rose-500/10",
};

export function ActionButton({ variant = "primary", disabled, onClick, children }: {
  variant?: keyof typeof STYLES; disabled?: boolean; onClick?: () => void; children: ReactNode;
}) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`inline-flex w-fit min-w-28 mx-1 h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-bold cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed ${STYLES[variant]}`}>
      {children}
    </button>
  );
}

export function Section({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl border border-[#243556] bg-[#07132a]">
      <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-black text-[#D4AF37]">
        {title}<ChevronDown size={16} className="transition group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-4 pb-4">{children}</div>
    </details>
  );
}

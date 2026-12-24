"use client";
// أزرار وأقسام «Golden AI Designer»: أحجام مدمجة ودرجتين أهمية.
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";

// بيستخدم الزرار الموحد للبرنامج (GoldButton) بحجم على قد الكلام
export function ActionButton({ variant = "primary", disabled, onClick, children }: {
  variant?: "primary" | "secondary" | "danger"; disabled?: boolean; onClick?: () => void; children: ReactNode;
}) {
  return (
    <GoldButton toggle active={variant === "primary"} disabled={disabled} onClick={onClick}
      className={`!inline-flex w-fit min-w-28 mx-1 !px-5 ${variant === "danger" ? "!text-rose-300 !border-rose-500/50" : ""}`}>
      {children}
    </GoldButton>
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

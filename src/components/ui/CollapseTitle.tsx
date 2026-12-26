"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

// حالة الفتح بتتحفظ على الجهاز ده بس
export function useCollapse(key: string) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try { setOpen(localStorage.getItem(key) !== "closed"); } catch {}
  }, [key]);
  const toggle = () => {
    setOpen(!open);
    try { localStorage.setItem(key, open ? "closed" : "open"); } catch {}
  };
  return [open, toggle] as const;
}

export default function CollapseTitle({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-bold text-[#D4AF37]">
      <button type="button" aria-expanded={open} onClick={onToggle} title={open ? "اضغط لإخفاء البيانات" : "اضغط لإظهار البيانات"}
        className="flex items-center gap-2 min-h-9 cursor-pointer select-none">
        {children}
        <span className="grid place-items-center w-7 h-7 rounded-full border border-[#D4AF37]/60">
          <ChevronDown size={16} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
    </h2>
  );
}

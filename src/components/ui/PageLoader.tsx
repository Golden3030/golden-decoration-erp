import React from "react";
import { Layers } from "lucide-react";

// شاشة التحميل الموحدة: نفس أيقونة وحجم اللوحات التنفيذية
export default function PageLoader({ text }: { text: string }) {
  return (
    <div dir="rtl" className="min-h-screen bg-[#020B1C] flex items-center justify-center text-center">
      <div>
        <Layers className="animate-spin text-[#D4AF37] mx-auto mb-3" size={40} />
        <p className="text-[#D4AF37] text-sm font-bold select-none animate-pulse">{text}</p>
      </div>
    </div>
  );
}

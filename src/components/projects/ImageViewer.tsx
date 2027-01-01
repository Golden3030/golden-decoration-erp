"use client";

import { useState } from "react";

// عارض بالتكبير والتصغير للمخطط وصور المشروع
export default function ImageViewer({ src, title, onClose }: { src: string; title: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const btn = "px-3 h-9 rounded-lg border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-black cursor-pointer";
  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col" dir="rtl">
      <div className="flex items-center justify-between gap-2 p-3">
        <p className="text-white text-xs font-black truncate">{title}</p>
        <div className="flex gap-2 shrink-0">
          <button type="button" className={btn} onClick={() => setZoom((z) => Math.min(4, z + 0.5))}>تكبير ＋</button>
          <button type="button" className={btn} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>تصغير －</button>
          <button type="button" className={btn} onClick={onClose}>إغلاق</button>
        </div>
      </div>
      <div className="flex-1 overflow-auto" dir="ltr">
        <img src={src} alt={title} style={{ width: `${zoom * 100}%`, maxWidth: "none" }} className={zoom === 1 ? "h-full object-contain" : "h-auto"} />
      </div>
    </div>
  );
}

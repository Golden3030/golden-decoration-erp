"use client";

import ImagePanZoomViewer from "@/components/shop-drawings/ImagePanZoomViewer";

// نفس زووم اللوحات التنفيذية (عجلة الماوس، السحب، ملء الشاشة) داخل نافذة كاملة
export default function ImageViewer({ src, title, onClose }: { src: string; title: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col p-3 gap-2" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <p className="text-white text-xs font-black truncate">{title}</p>
        <button type="button" onClick={onClose} className="px-4 h-9 rounded-lg border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-black cursor-pointer shrink-0">إغلاق</button>
      </div>
      <div className="flex-1 min-h-0">
        <ImagePanZoomViewer src={src} alt={title} className="w-full h-full" />
      </div>
    </div>
  );
}

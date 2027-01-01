"use client";

import { useState } from "react";
import ImageViewer from "@/components/projects/ImageViewer";
import { Photo, usePortalMedia } from "@/components/portal/ItemMedia";
import { allocatePayments } from "@/lib/money";

const CARD = "bg-[#07132a] border-2 border-[#D4AF37]/20 rounded-3xl p-5 space-y-3 text-right";
const TITLE = "text-[#D4AF37] text-base font-black border-b border-[#1f2d4d] pb-2";
const TYPES: Record<string, string> = { drawing: "اللوحة المعتمدة", "3d": "تصميم 3D", before: "قبل", during: "أثناء", after: "بعد" };
const money = (n: any) => Number(n || 0).toLocaleString("en-US");

// دفعات العميل ومعرض صور مشروعه حسب الفراغ
export default function ProjectExtras({ projectId }: { projectId: string }) {
  const { media, failed } = usePortalMedia(projectId);
  const [viewer, setViewer] = useState<{ src: string; title: string } | null>(null);
  if (failed) return <p className="text-center text-xs font-bold text-red-400">تعذر تحميل الدفعات والصور. حدّث الصفحة أو تواصل معنا.</p>;
  if (!media) return null;
  const received = Number(media.received || 0);
  const payments: any[] = allocatePayments<any>(media.payments || [], received);
  const photos: any[] = media.photos || [];
  const spaces = Array.from(new Set(photos.map((p) => p.space || "صور عامة")));

  return (
    <>
      <div className={CARD}>
        <h3 className={TITLE}>💳 دفعاتك</h3>
        <p className="text-sm font-black text-emerald-400">إجمالي المدفوع: {money(received)} ج.م</p>
        {payments.length === 0 && <p className="text-center text-xs font-bold text-gray-500">تُعرض خطة الدفعات فور اعتمادها.</p>}
        {payments.map((p, i) => (
          <div key={i} className="flex justify-between gap-3 text-sm">
            <div>
              <p className="text-white font-black">{p.name}</p>
              <p className="text-[11px] font-bold text-gray-400">{p.percentage}%{p.due ? ` · الاستحقاق ${p.due}` : ""}</p>
            </div>
            <div className="text-left shrink-0">
              <p className="text-[#D4AF37] font-black">{money(p.amount)} ج.م</p>
              <p className={`text-[11px] font-bold ${p.remaining <= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                {p.remaining <= 0 ? "تم السداد ✓" : p.covered > 0 ? `مدفوع ${money(p.covered)} — باقي ${money(p.remaining)}` : "لم تُسدد"}
              </p>
            </div>
          </div>
        ))}
      </div>

      {photos.length > 0 && (
        <div className={CARD}>
          <h3 className={TITLE}>📸 معرض مشروعك</h3>
          {spaces.map((space) => (
            <div key={space} className="space-y-1">
              <p className="text-xs font-black text-white">{space}</p>
              <div className="grid grid-cols-2 gap-2">
                {photos.filter((p) => (p.space || "صور عامة") === space).map((p) => (
                  <div key={p.id}>
                    <Photo photo={p} projectId={projectId} title={`${space} · ${TYPES[p.type] || ""}`} onOpen={(src, title) => setViewer({ src, title })} />
                    <p className="text-[11px] font-bold text-gray-400 text-center">{TYPES[p.type]}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {viewer && <ImageViewer src={viewer.src} title={viewer.title} onClose={() => setViewer(null)} />}
    </>
  );
}

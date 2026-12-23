"use client";

// لوحة التصميم (المودبورد): الصورة الواقعية + لوحة «تفاصيل التصميم والفرش» + شريط الإضاءة والألوان والطراز والمساحة.
// كل النصوص من بيانات المشروع والكتالوج (buildBoardData)، والصورة هي نتيجة Gemini اللي اترفعت. الطباعة/حفظ PDF من المتصفح (print).
import { Home, Maximize2, Palette, Sun } from "lucide-react";
import type { BoardData } from "@/lib/boardData";
import { designImageUrl } from "@/lib/designImagesApi";

const CELL_ICONS = { light: Sun, colors: Palette, style: Home, area: Maximize2 } as const;

// يظهر اللوحة بس وقت الطباعة (مع الحفاظ على الألوان)
const PRINT_CSS = `
@media print {
  @page { size: A3 landscape; margin: 8mm; }
  body * { visibility: hidden !important; }
  #design-board, #design-board * { visibility: visible !important; }
  #design-board { position: fixed; inset: 0; width: 100%; border: none !important; border-radius: 0 !important; }
  #design-board, #design-board * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

interface Props {
  data: BoardData;
  renderImagePath: string;
  imageOnly?: boolean; // لوحة جاهزة من Gemini: نعرض الصورة كما هي بدون لوحة التفاصيل
}

export default function BoardView({ data, renderImagePath, imageOnly = false }: Props) {
  const src = designImageUrl(renderImagePath);
  return (
    <div id="design-board" dir="rtl" className="rounded-2xl overflow-hidden border border-[#D4AF37]/50 bg-[#F4EFE6] text-[#2B2620]">
      <style>{PRINT_CSS}</style>
      <div className={imageOnly ? "" : "flex flex-col-reverse md:flex-row"}>
        {!imageOnly && (
          <aside className="md:w-72 shrink-0 p-3 space-y-2 bg-[#F4EFE6]">
            <div className="rounded-xl bg-[#E6DAC3] px-3 py-2 text-center">
              <div className="text-sm font-black">{data.heading}</div>
              {data.subtitle && <div className="text-[10px] font-bold text-[#6b5d44]">{data.subtitle}</div>}
            </div>
            {data.rows.map((r) => (
              <div key={r.key} className="flex items-center gap-2 rounded-xl bg-white/60 p-2">
                {r.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={designImageUrl(r.image.path)} alt={r.title} className="h-12 w-14 rounded-lg object-cover shrink-0" />
                ) : (
                  <span className="h-12 w-14 rounded-lg shrink-0 border border-black/10" style={{ backgroundColor: r.swatchHex ?? "#E8E2D6" }} aria-hidden />
                )}
                <div className="min-w-0 text-right">
                  <div className="text-xs font-black">{r.title}</div>
                  <div className="text-[11px] leading-snug text-[#4a4034]">{r.text}</div>
                </div>
              </div>
            ))}
          </aside>
        )}
        <div className="flex-1 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="تصور تصميمي للفراغ" className="w-full h-full object-cover block" />
        </div>
      </div>
      {!imageOnly && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#D9CEB8]">
          {data.cells.map((c) => {
            const Icon = CELL_ICONS[c.key];
            return (
              <div key={c.key} className="flex items-center gap-2 bg-[#F4EFE6] px-3 py-2">
                <Icon size={20} className="shrink-0 text-[#6b5d44]" aria-hidden />
                <div className="min-w-0 text-right">
                  <div className="text-[10px] font-bold text-[#6b5d44]">{c.title}</div>
                  <div className="text-xs font-black truncate">{c.value}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 bg-[#EAE2D1] px-3 py-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Golden Decoration" className="h-6 w-auto" />
        <span className="text-[9px] text-[#6b5d44]">تصور تصميمي وليس رسماً تنفيذياً معتمداً</span>
      </div>
    </div>
  );
}
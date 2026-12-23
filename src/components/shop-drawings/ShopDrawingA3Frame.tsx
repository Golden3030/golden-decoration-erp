"use client";

import React, { useRef } from "react";
import { Printer, Download } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import ImagePanZoomViewer from "./ImagePanZoomViewer";

interface TableDef {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

interface Props {
  drawingCode: string;
  drawingTitleAr: string;
  drawingTitleEn: string;
  projectName: string;
  clientName: string;
  unitCode: string;
  unitArea?: string | number;
  unitComponents?: string;
  titleBlockProject?: string;
  titleBlockBlock?: string;
  titleBlockModel?: string;
  titleBlockOwner?: string;
  revision?: string;
  dateStr?: string;
  imageSrc?: string | null;
  notes?: string;
  tables?: TableDef[];
  interactiveViewer?: boolean;
}

export default function ShopDrawingA3Frame({
  drawingCode,
  drawingTitleAr,
  drawingTitleEn,
  projectName,
  clientName,
  unitCode,
  unitArea,
  unitComponents,
  titleBlockProject,
  titleBlockBlock,
  titleBlockModel,
  titleBlockOwner,
  revision = "01",
  dateStr = new Date().toLocaleDateString("en-GB"),
  imageSrc,
  notes,
  tables = [],
  interactiveViewer = true
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-3">
      {/* تنسيقات الطباعة A3 Landscape */}
      <style jsx global>{`
        @media print {
          @page {
            size: A3 landscape;
            margin: 0;
          }
          body {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          header, aside, .print\\:hidden {
            display: none !important;
          }
          .a3-sheet-container {
            width: 420mm !important;
            height: 297mm !important;
            max-width: 420mm !important;
            max-height: 297mm !important;
            margin: 0 auto !important;
            padding: 8mm !important;
            box-sizing: border-box !important;
            page-break-after: always !important;
            page-break-inside: avoid !important;
            background: white !important;
            color: #111 !important;
            border: 2px solid #000 !important;
          }
          .a3-sheet-container * {
            color: #111 !important;
            border-color: #444 !important;
          }
        }
      `}</style>

      {/* شريط الإجراءات العلوي */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#0c1e3d] text-[#D4AF37] border border-[#D4AF37]/40">
            {drawingCode}
          </span>
          <span className="text-xs font-bold text-gray-200">
            {drawingTitleAr} - A3 Landscape (420 × 297 mm)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {imageSrc && (
            <a
              href={imageSrc}
              download={`${drawingCode}-${projectName || "project"}.png`}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#243556] text-gray-300 hover:text-[#D4AF37] hover:border-[#D4AF37]/50 text-xs font-bold transition-all"
            >
              <Download size={14} /> تنزيل الصورة
            </a>
          )}
          <GoldButton onClick={handlePrint} size="md">
            <Printer size={15} /> طباعة / تصدير PDF (A3)
          </GoldButton>
        </div>
      </div>

      {/* لوحة A3 الهندسية الحية */}
      <div
        ref={frameRef}
        className="a3-sheet-container w-full bg-[#07132a] border-2 border-[#D4AF37]/70 rounded-2xl p-4 md:p-6 shadow-2xl flex flex-col justify-between relative overflow-hidden"
        style={{ minHeight: "560px" }}
      >
        <div className="absolute inset-2 border border-[#D4AF37]/30 pointer-events-none rounded-xl" />
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[460px] pb-3">
          {/* الجانب الأيسر: المسقط المعماري */}
          <div className="lg:col-span-8 flex flex-col h-full">
            <div className="flex-1 w-full h-[460px] lg:h-full relative rounded-xl overflow-hidden border border-[#243556] bg-[#020B1C]/90">
              {imageSrc ? (
                interactiveViewer ? (
                  <ImagePanZoomViewer src={imageSrc} alt={drawingTitleAr} className="w-full h-full" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageSrc} alt={drawingTitleAr} className="w-full h-full object-contain" />
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-gray-500 space-y-3">
                  <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] text-2xl font-mono">
                    CAD
                  </div>
                  <p className="text-xs font-bold text-gray-300">لم يتم توليد أو رفع مخطط هذه اللوحة بعد.</p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3 overflow-y-auto max-h-[520px] pr-1">
            <div className="bg-[#020B1C] border border-[#D4AF37]/40 rounded-xl p-3 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black text-[#D4AF37] tracking-wider">GOLDEN DECORATION</h4>
                <p className="text-[9px] text-gray-400 font-mono">ARCHITECTURAL & INTERIOR CONTRACTING</p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Golden Decoration Logo" className="h-8 w-auto object-contain" />
            </div>

            {tables.length > 0 ? (
              tables.map((table, tIdx) => (
                <div key={tIdx} className="bg-[#020B1C] border border-[#243556] rounded-xl p-2.5 space-y-1.5">
                  <h5 className="text-[11px] font-bold text-[#D4AF37] border-b border-[#243556] pb-1">
                    {table.title}
                  </h5>
                  <div className="overflow-x-auto text-[10px]">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-[#243556] text-gray-400 font-bold">
                          {table.headers.map((h, hIdx) => (
                            <th key={hIdx} className="py-1 px-1.5">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1f2d4d]/60">
                        {table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[#07132a] text-gray-300">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="py-1 px-1.5 font-medium">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-[#020B1C] border border-[#243556] rounded-xl p-3 text-[11px] text-gray-400 space-y-1">
                <span className="font-bold text-[#D4AF37] block">الملاحظات التنفيذية العامة:</span>
                <p className="leading-relaxed text-[10px] text-gray-300">
                  {notes || "تطابق جميع المقاسات على الطبيعة من شرب الموقع (+1.00 م) قبل بدء التكسير أو التمديدات. لا تُعتمد أي تعديلات إلا بموافقة مهندس المكتب الفني."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* خرطوشة اللوحة الهندسية السفلية (The Engineering Title Block) */}
        <div className="bg-[#020B1C] border border-[#D4AF37]/60 rounded-xl p-3 grid grid-cols-2 md:grid-cols-6 gap-2 text-right text-[10px]">
          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">المكتب الاستشاري والمنفذ:</span>
            <span className="text-[#D4AF37] font-black text-[11px] block">GOLDEN DECORATION</span>
            <span className="text-gray-400 text-[9px] block">المكتب الفني والتنفيذ</span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">Project / Owner:</span>
            <span className="text-white font-bold block truncate">{titleBlockProject || projectName || "مشروع بدون اسم"}</span>
            <span className="text-gray-400 text-[9px] block truncate">Owner: {titleBlockOwner || clientName || "-"}</span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">Block / Model / Area:</span>
            <span className="text-[#D4AF37] font-mono font-bold block truncate">
              {titleBlockBlock || "-"} / {titleBlockModel || unitCode || "GD-UNIT-01"}
            </span>
            <span className="text-gray-400 text-[9px] block truncate">
              {unitArea ? `${unitArea} م²` : "-"}{unitComponents ? ` • ${unitComponents}` : ""}
            </span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">اسم ورقم اللوحة:</span>
            <span className="text-white font-black text-[11px] block">{drawingTitleAr}</span>
            <span className="text-[#D4AF37] font-mono font-bold text-[10px] block">{drawingCode}</span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5 font-mono">
            <span className="text-gray-500 block text-[9px]">SCALE / REV / DATE:</span>
            <span className="text-gray-300 font-bold block">1:50 @ A3</span>
            <span className="text-gray-400 text-[9px] block">REV: {revision} • {dateStr}</span>
          </div>


          <div className="space-y-0.5 flex flex-col justify-between">
            <span className="text-gray-500 block text-[9px]">الاعتماد الفني:</span>
            <span className="text-emerald-400 font-bold text-[10px] block">✓ معتمد للتنفيذ</span>
            <span className="text-gray-400 text-[8px] block font-mono">ENG. APPROVAL</span>
          </div>
        </div>
      </div>
    </div>
  );
}

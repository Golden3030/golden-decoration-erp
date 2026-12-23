"use client";

// عارض متجهي: التكبير يتم بتغيير viewBox (وليس CSS scale) فيظل الرسم حاداً عند أي تكبير
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import CadSheet, { type Box } from "./CadSheet";
import type { CadElement } from "@/lib/cadTypes";

interface Props {
  imageSrc: string;
  elements: CadElement[];
  underlay?: CadElement[];
  highlightId?: string | null;
  interactive?: boolean;
}

export interface CadViewerHandle {
  getSvg: () => SVGSVGElement | null;
}

const CadViewer = forwardRef<CadViewerHandle, Props>(function CadViewer(
  { imageSrc, elements, underlay, highlightId, interactive = true },
  ref
) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<Box | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const printRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useImperativeHandle(ref, () => ({ getSvg: () => printRef.current }));

  useEffect(() => {
    setSize(null);
    setView(null);
    const img = new Image();
    img.onload = () => setSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = imageSrc;
    return () => { img.onload = null; };
  }, [imageSrc]);

  // إحداثيات المؤشر داخل الرسم
  const toSvg = (clientX: number, clientY: number) => {
    const matrix = svgRef.current?.getScreenCTM();
    return matrix ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()) : null;
  };

  const zoom = useCallback((factor: number, at?: { x: number; y: number }) => {
    if (!size) return;
    setView((prev) => {
      const v = prev || { x: 0, y: 0, ...size };
      const w = Math.min(size.w * 2, Math.max(size.w / 12, v.w / factor));
      const k = w / v.w;
      const c = at || { x: v.x + v.w / 2, y: v.y + v.h / 2 };
      return { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w, h: v.h * k };
    });
  }, [size]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, toSvg(e.clientX, e.clientY) || undefined);
    };
    host.addEventListener("wheel", onWheel, { passive: false });
    return () => host.removeEventListener("wheel", onWheel);
  }, [zoom, interactive, size]);

  if (!size) {
    return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">جاري تحميل المسقط...</div>;
  }

  const sheet = { imageSrc, width: size.w, height: size.h, elements, underlay };
  const button = "w-8 h-8 flex items-center justify-center rounded-lg text-gray-200 hover:text-[#D4AF37] cursor-pointer";

  return (
    <div className="relative w-full h-full">
      <div
        ref={hostRef}
        className="w-full h-full print:hidden select-none cursor-grab"
        style={{ touchAction: interactive ? "none" : "auto" }}
        onPointerDown={(e) => {
          if (!interactive) return;
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const from = toSvg(drag.current.x, drag.current.y);
          const to = toSvg(e.clientX, e.clientY);
          drag.current = { x: e.clientX, y: e.clientY };
          if (!from || !to) return;
          setView((prev) => {
            const v = prev || { x: 0, y: 0, ...size };
            return { ...v, x: v.x - (to.x - from.x), y: v.y - (to.y - from.y) };
          });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <CadSheet ref={svgRef} {...sheet} viewBox={view || undefined} highlightId={highlightId} className="w-full h-full" />
      </div>

      {/* نسخة الطباعة: المسقط كامل دائماً مهما كان التكبير على الشاشة */}
      <CadSheet ref={printRef} {...sheet} className="hidden print:block w-full h-full" />

      {interactive && (
        <div className="absolute top-2 left-2 flex gap-1 bg-[#07132a]/90 border border-[#D4AF37]/40 rounded-xl p-1 print:hidden">
          <button type="button" className={button} title="تكبير" onClick={() => zoom(1.3)}><ZoomIn size={16} /></button>
          <button type="button" className={button} title="تصغير" onClick={() => zoom(1 / 1.3)}><ZoomOut size={16} /></button>
          <button type="button" className={button} title="إعادة ضبط" onClick={() => setView(null)}><RotateCcw size={15} /></button>
        </div>
      )}
    </div>
  );
});

export default CadViewer;

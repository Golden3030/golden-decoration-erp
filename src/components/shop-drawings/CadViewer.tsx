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
  drawing?: DrawTool | null; // أداة الرسم اليدوي
  onDraw?: (points: CadElement["points"]) => void;
  onSize?: (size: { w: number; h: number }) => void;
}

export interface DrawTool {
  type: "wall" | "opening" | "furniture" | "zone" | "dimension" | "label" | "run" | "symbol";
  kind: string;
  box?: { w: number; h: number }; // قطعة أثاث: توضع بنقرة واحدة
  rotation?: number;
  chain?: boolean; // مسار متصل: نهاية كل قطعة بداية التالية
}

export interface CadViewerHandle {
  getSvg: () => SVGSVGElement | null;
}

const CadViewer = forwardRef<CadViewerHandle, Props>(function CadViewer(
  { imageSrc, elements, underlay, highlightId, interactive = true, drawing, onDraw, onSize },
  ref
) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<Box | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const printRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setStart(null);
    const cancel = (e: KeyboardEvent) => e.key === "Escape" && setStart(null);
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [drawing?.kind, imageSrc]);

  useImperativeHandle(ref, () => ({ getSvg: () => printRef.current }));

  useEffect(() => {
    setSize(null);
    setView(null);
    const img = new Image();
    img.onload = () => {
      const loaded = { w: img.naturalWidth, h: img.naturalHeight };
      setSize(loaded);
      onSize?.(loaded);
    };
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

  // نقطة المؤشر بالإحداثيات النسبية، مع محاذاة أفقية/رأسية تلقائية
  const pointAt = (clientX: number, clientY: number) => {
    const p = toSvg(clientX, clientY);
    if (!p) return null;
    let { x, y } = p;
    if (start) {
      const sx = (start.x / 1000) * size.w;
      const sy = (start.y / 1000) * size.h;
      if (Math.abs(x - sx) < Math.abs(y - sy) * 0.18) x = sx;
      if (Math.abs(y - sy) < Math.abs(x - sx) * 0.18) y = sy;
    }
    const clamp = (n: number) => Math.min(1000, Math.max(0, n));
    return { x: clamp((x / size.w) * 1000), y: clamp((y / size.h) * 1000) };
  };

  const boxed = (c: { x: number; y: number }, box: { w: number; h: number }) => [
    { x: c.x - box.w / 2, y: c.y - box.h / 2 },
    { x: c.x + box.w / 2, y: c.y + box.h / 2 }
  ];
  const preview: CadElement[] = !drawing
    ? []
    : drawing.box
    ? cursor ? [{ id: "draft", type: drawing.type, kind: drawing.kind, rotation: drawing.rotation, points: boxed(cursor, drawing.box) }] : []
    : start ? [{ id: "draft", type: drawing.type, kind: drawing.kind, points: [start, cursor || start], thickness: 10 }] : [];
  const button = "w-8 h-8 flex items-center justify-center rounded-lg text-gray-200 hover:text-[#D4AF37] cursor-pointer";

  return (
    <div className="relative w-full h-full">
      <div
        ref={hostRef}
        className={`w-full h-full print:hidden select-none ${drawing ? "cursor-crosshair" : "cursor-grab"}`}
        style={{ touchAction: interactive ? "none" : "auto" }}
        onPointerDown={(e) => {
          if (!interactive) return;
          drag.current = down.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drawing) setCursor(pointAt(e.clientX, e.clientY));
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
        onPointerUp={(e) => {
          drag.current = null;
          const from = down.current;
          down.current = null;
          // نقرة (بدون سحب) = نقطة رسم، والسحب = تحريك المسقط
          if (!drawing || !from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5) return;
          const point = pointAt(e.clientX, e.clientY);
          if (!point) return;
          if (drawing.box) {
            onDraw?.(boxed(point, drawing.box));
          } else if (!start) {
            setStart(point);
            setCursor(point);
          } else {
            onDraw?.([start, point]);
            setStart(drawing.chain ? point : null);
          }
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        <CadSheet ref={svgRef} {...sheet} elements={[...elements, ...preview]} viewBox={view || undefined} highlightId={highlightId} className="w-full h-full" />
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

"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, Move } from "lucide-react";

interface Props {
  src: string;
  alt?: string;
  className?: string;
  minScale?: number;
  maxScale?: number;
}

export default function ImagePanZoomViewer({
  src,
  alt = "مخطط هندسي",
  className = "",
  minScale = 0.5,
  maxScale = 4.0
}: Props) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // إعادة ضبط الموضع والتكبير
  const handleReset = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.25, maxScale));
  };

  const handleZoomOut = () => {
    setScale((prev) => Math.max(prev - 0.25, minScale));
  };

  // معالجة حركة بكرة الماوس للتكبير والتصغير
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 0.15 : -0.15;
    setScale((prev) => {
      const next = prev + zoomFactor;
      return Math.min(Math.max(next, minScale), maxScale);
    });
  };

  // معالجة السحب بالماوس
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // زر الماوس الأيسر فقط
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => setIsDragging(false);
    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
  }, []);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      className={`relative overflow-hidden bg-[#020B1C] border border-[#243556] rounded-xl select-none group ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      } ${className}`}
      style={{ touchAction: "none" }}
    >
      {/* شريط التحكم السريع العائم */}
      <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5 bg-[#07132a]/90 backdrop-blur-md border border-[#D4AF37]/40 rounded-xl p-1 shadow-lg opacity-80 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={handleZoomIn}
          title="تكبير (+)"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-300 hover:text-[#D4AF37] hover:bg-[#0c1e3d] transition-all cursor-pointer"
        >
          <ZoomIn size={16} />
        </button>
        <span className="text-[11px] font-mono font-bold text-[#D4AF37] px-1.5">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={handleZoomOut}
          title="تصغير (-)"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-300 hover:text-[#D4AF37] hover:bg-[#0c1e3d] transition-all cursor-pointer"
        >
          <ZoomOut size={16} />
        </button>
        <div className="w-[1px] h-4 bg-[#243556]" />
        <button
          type="button"
          onClick={handleReset}
          title="إعادة ضبط الرؤية"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-300 hover:text-[#D4AF37] hover:bg-[#0c1e3d] transition-all cursor-pointer"
        >
          <RotateCcw size={15} />
        </button>
      </div>

      {/* مؤشر توجيه للمستخدم */}
      <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[10px] text-gray-400 pointer-events-none">
        <Move size={12} className="text-[#D4AF37]" />
        <span>بكرة الماوس للتكبير • اسحب لتحريك المخطط</span>
      </div>

      {/* مساحة عرض الصورة مع التحويل الديناميكي */}
      <div
        className="w-full h-full flex items-center justify-center transition-transform duration-75"
        style={{
          transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
          transformOrigin: "center center"
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="max-w-full max-h-full object-contain pointer-events-none drop-shadow-md"
        />
      </div>
    </div>
  );
}

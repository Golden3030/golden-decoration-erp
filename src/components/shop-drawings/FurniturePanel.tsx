"use client";

import React from "react";
import { FURNITURE_PRESETS } from "@/lib/furniture";
import type { CadElement } from "@/lib/cadTypes";

interface Props {
  pieces: CadElement[];
  preset: number;
  setPreset: (index: number) => void;
  dims: { w: string; d: string };
  setDims: (dims: { w: string; d: string }) => void;
  rotation: number;
  setRotation: (rotation: number) => void;
  tool: string | null; // "place" أو "scale" أو "move:<id>"
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  planMeters: number | null;
  baseApproved: boolean;
  onRotate: (id: string) => void;
  onDelete: (id: string) => void;
  onHover: (id: string | null) => void;
}

const button = "px-3 py-1.5 rounded-lg border border-[#243556] text-xs font-bold text-gray-200 cursor-pointer disabled:opacity-40";
const active = "px-3 py-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37] text-black text-xs font-bold cursor-pointer";
const field = "w-full bg-[#020B1C] border border-[#243556] rounded-lg p-2 text-xs text-gray-200 outline-none";

export default function FurniturePanel(p: Props) {
  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-2">
      <h3 className="text-xs font-bold text-[#D4AF37]">توزيع الفرش (الإصدار 9)</h3>
      {!p.baseApproved && <p className="text-[11px] text-amber-300">اعتمد لوحة التعديل المعماري أولاً حتى يظهر الفرش فوق المسقط المعدل.</p>}
      <button type="button" className={p.tool === "scale" ? active : button} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "1) اضبط المقياس (انقر ركنين متقابلين لغرفة)"}
      </button>

      {p.hasScale && (
        <div className="space-y-1 text-[11px] text-gray-400">
          <button type="button" className={p.tool === "measure" ? active : button} onClick={() => p.setTool(p.tool === "measure" ? null : "measure")}>
            تأكد من المقياس: قِس حائط معروف
          </button>
          <p>عرض صورة المسقط كاملة حسب المقياس: {p.planMeters?.toFixed(2)} م</p>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {FURNITURE_PRESETS.map((item, i) => (
          <button key={item.name} type="button" className={p.preset === i ? active : button} onClick={() => p.setPreset(i)}>
            {item.name}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-gray-400">
        <label className="flex-1">العرض (م)<input className={field} inputMode="decimal" value={p.dims.w} onChange={(e) => p.setDims({ ...p.dims, w: e.target.value })} /></label>
        <label className="flex-1">العمق (م)<input className={field} inputMode="decimal" value={p.dims.d} onChange={(e) => p.setDims({ ...p.dims, d: e.target.value })} /></label>
      </div>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => p.setRotation((p.rotation + 90) % 360)}>دوران: {p.rotation}°</button>
        <button type="button" disabled={!p.hasScale} className={p.tool === "place" ? active : button} onClick={() => p.setTool(p.tool === "place" ? null : "place")}>
          {p.tool === "place" ? "انقر على المسقط (Esc للإنهاء)" : "ضع على المسقط"}
        </button>
      </div>

      {p.pieces.map((el) => (
        <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5">
          <span className="flex-1 text-[11px] text-gray-300 truncate">{el.name} ({el.size})</span>
          <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>
          <button type="button" className={button} title="دوران 90°" onClick={() => p.onRotate(el.id)}>↻</button>
          <button type="button" title="حذف" className="text-red-400 text-sm cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
        </div>
      ))}
    </div>
  );
}

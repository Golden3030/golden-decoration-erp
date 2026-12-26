"use client";

import React, { useState } from "react";
import { FURNITURE_GROUPS, FURNITURE_PRESETS } from "@/lib/furniture";
import type { CadElement } from "@/lib/cadTypes";
import { active, button, field, title } from "./panelStyles";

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
  customName: string;
  setCustomName: (name: string) => void;
  baseApproved: boolean;
  onRotate: (id: string) => void;
  onDelete: (id: string) => void;
  onHover: (id: string | null) => void;
}

export default function FurniturePanel(p: Props) {
  const [group, setGroup] = useState(0);
  const selected = FURNITURE_PRESETS[p.preset] || { name: p.customName || "عنصر آخر" }; // ‎-1 = خارج القائمة
  const tab = (on: boolean) =>
    `py-1.5 rounded-lg border-2 text-[11px] font-black text-[#D4AF37] cursor-pointer active:scale-95 ${on ? "border-[#D4AF37] bg-gradient-to-b from-[#0c1e3d] to-[#040e20] shadow-[0_0_12px_rgba(212,175,55,0.35)]" : "border-transparent"}`;

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#D4AF37]">توزيع الفرش (الإصدار 20)</h3>
      {!p.baseApproved && <p className="text-[11px] text-amber-300">اعتمد لوحة التعديل المعماري أولاً حتى يظهر الفرش فوق المسقط المعدل.</p>}

      <h4 className={title}>1) المقياس</h4>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={p.tool === "scale" ? active : button} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
          {p.hasScale ? "إعادة الضبط ✓" : "ضبط (ركنين لغرفة)"}
        </button>
        <button type="button" disabled={!p.hasScale} className={p.tool === "measure" ? active : button} onClick={() => p.setTool(p.tool === "measure" ? null : "measure")}>
          قياس للتأكد
        </button>
      </div>
      {p.hasScale && <p className="text-[10px] text-gray-500">عرض صورة المسقط: {p.planMeters?.toFixed(2)} م</p>}

      <h4 className={title}>2) اختر القطعة</h4>
      <div className="grid grid-cols-4 gap-1 bg-[#020B1C] rounded-lg p-1">
        {FURNITURE_GROUPS.map((g, i) => (
          <button key={g.label} type="button" className={tab(group === i)} onClick={() => setGroup(i)}>{g.label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {FURNITURE_PRESETS.map((item, i) =>
          FURNITURE_GROUPS[group].kinds.includes(item.kind) ? (
            <button key={item.name} type="button" className={`${p.preset === i ? active : button} flex justify-between items-center gap-1`} onClick={() => p.setPreset(i)}>
              <span>{item.name}</span>
              <span className="text-[9px] opacity-60" dir="ltr">{item.w}×{item.d}</span>
            </button>
          ) : null
        )}
      </div>

      <div className="flex gap-1.5">
        <input className={field} placeholder="عنصر غير موجود؟ اكتب اسمه" value={p.customName} onChange={(e) => { p.setCustomName(e.target.value); p.setPreset(-1); }} />
        <button type="button" disabled={!p.hasScale || !p.customName.trim()} className={p.tool === "draw" ? active : button} onClick={() => { p.setPreset(-1); p.setTool(p.tool === "draw" ? null : "draw"); }}>
          ارسمه
        </button>
      </div>

      <h4 className={title}>3) ضع «{selected.name}»</h4>
      <div className="grid grid-cols-3 gap-2 items-end text-[11px] text-[#D4AF37]">
        <label>العرض (م)<input className={field} inputMode="decimal" value={p.dims.w} onChange={(e) => p.setDims({ ...p.dims, w: e.target.value })} /></label>
        <label>العمق (م)<input className={field} inputMode="decimal" value={p.dims.d} onChange={(e) => p.setDims({ ...p.dims, d: e.target.value })} /></label>
        <button type="button" className={`${button} py-2`} onClick={() => p.setRotation((p.rotation + 90) % 360)}>↻ {p.rotation}°</button>
      </div>
      <button type="button" disabled={!p.hasScale} className={`${p.tool === "place" ? active : button} w-full py-2`} onClick={() => p.setTool(p.tool === "place" ? null : "place")}>
        {p.tool === "place" ? "انقر على المسقط (Esc للخروج)" : "ضع على المسقط"}
      </button>

      {p.pieces.length > 0 && (
        <details open>
          <summary className={`${title} cursor-pointer`}>القطع الموضوعة ({p.pieces.length})</summary>
          <div className="space-y-1 pt-2 max-h-56 overflow-y-auto">
            {p.pieces.map((el) => (
              <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5 bg-[#020B1C] rounded-lg px-2 py-1">
                <span className="flex-1 text-[11px] text-[#D4AF37] truncate">{el.name}</span>
                <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>
                <button type="button" className={button} title="دوران 90°" onClick={() => p.onRotate(el.id)}>↻</button>
                <button type="button" title="حذف" className="text-red-400 text-sm px-1 cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

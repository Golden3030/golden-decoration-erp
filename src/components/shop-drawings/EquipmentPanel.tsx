"use client";

import React from "react";
import { EQUIPMENT, type EquipmentKey } from "@/lib/sheetData";
import type { CadElement } from "@/lib/cadTypes";

export interface EquipmentForm { key: EquipmentKey; room: string; spec: string; height: string }

interface Props {
  items: CadElement[];
  form: EquipmentForm;
  setForm: (form: EquipmentForm) => void;
  rooms: string[];
  rotation: number;
  setRotation: (rotation: number) => void;
  tool: string | null;
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  baseApproved: boolean;
  notes: string;
  setNotes: (notes: string) => void;
  onRotate: (id: string) => void;
  onDelete: (id: string) => void;
  onHover: (id: string | null) => void;
}

const button = "px-3 py-1.5 rounded-lg border border-[#243556] text-xs font-bold text-gray-200 cursor-pointer disabled:opacity-40";
const active = "px-3 py-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37] text-black text-xs font-bold cursor-pointer";
const field = "w-full bg-[#020B1C] border border-[#243556] rounded-lg p-2 text-xs text-gray-200 outline-none";

export default function EquipmentPanel(p: Props) {
  const item = EQUIPMENT[p.form.key];
  const ceiling = item.kind.startsWith("ceiling");
  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-2">
      <h3 className="text-xs font-bold text-[#D4AF37]">التجهيزات والأسقف</h3>
      {!p.baseApproved && <p className="text-[11px] text-amber-300">اعتمد لوحة الفرش أولاً حتى تظهر تحت التجهيزات.</p>}
      <button type="button" className={p.tool === "scale" ? active : button} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "اضبط المقياس (انقر ركنين متقابلين لغرفة)"}
      </button>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(EQUIPMENT) as EquipmentKey[]).map((key) => (
          <button key={key} type="button" className={p.form.key === key ? active : button} onClick={() => { p.setForm({ ...p.form, key, spec: EQUIPMENT[key].spec }); p.setTool(null); }}>
            {EQUIPMENT[key].label}
          </button>
        ))}
      </div>
      <input className={field} list="gd-rooms" placeholder="الفراغ" value={p.form.room} onChange={(e) => p.setForm({ ...p.form, room: e.target.value })} />
      <datalist id="gd-rooms">{p.rooms.map((r) => <option key={r} value={r} />)}</datalist>
      <label className="block text-[11px] text-gray-400">{item.specLabel}<input className={field} value={p.form.spec} onChange={(e) => p.setForm({ ...p.form, spec: e.target.value })} /></label>
      {ceiling && <label className="block text-[11px] text-gray-400">ارتفاع السقف (م)<input className={field} inputMode="decimal" value={p.form.height} onChange={(e) => p.setForm({ ...p.form, height: e.target.value })} /></label>}
      <div className="flex gap-2">
        {!ceiling && <button type="button" className={button} onClick={() => p.setRotation((p.rotation + 90) % 360)}>دوران: {p.rotation}°</button>}
        <button type="button" disabled={!p.hasScale} className={p.tool === "eq" ? active : button} onClick={() => p.setTool(p.tool === "eq" ? null : "eq")}>
          {p.tool !== "eq" ? "ضع على المسقط" : ceiling ? "انقر ركنين متقابلين" : "انقر على المسقط"}
        </button>
      </div>
      {p.items.map((el) => (
        <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5">
          <span className="flex-1 text-[11px] text-gray-300 truncate">{el.tag} {el.room}</span>
          {el.type === "furniture" && (
            <>
              <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>
              <button type="button" className={button} title="دوران 90°" onClick={() => p.onRotate(el.id)}>↻</button>
            </>
          )}
          <button type="button" title="حذف" className="text-red-400 text-sm cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
        </div>
      ))}
      <label className="block text-[11px] text-gray-400">ملاحظات التنسيق (سطر لكل ملاحظة)
        <textarea className={`${field} h-20`} value={p.notes} onChange={(e) => p.setNotes(e.target.value)} />
      </label>
    </div>
  );
}

"use client";

import React from "react";
import { EQUIPMENT, type EquipmentKey } from "@/lib/sheetData";
import type { CadElement } from "@/lib/cadTypes";
import { active, button, field } from "./panelStyles";

export interface EquipmentForm {
  key: EquipmentKey;
  name: string; // للعنصر غير الموجود في القائمة
  room: string;
  spec: string;
  height: string;
  w: string;
  d: string;
  length: string;
}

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

const label = "block text-[11px] text-[#D4AF37]";

export default function EquipmentPanel(p: Props) {
  const item = EQUIPMENT[p.form.key];
  const ceiling = item.kind.startsWith("ceiling");
  const linear = item.kind === "led";
  const typed = ceiling ? Number(p.form.w) > 0 && Number(p.form.d) > 0 : linear ? Number(p.form.length) > 0 : true;
  const input = (name: "w" | "d" | "length" | "height", text: string) => (
    <label className={label}>{text}
      <input className={field} inputMode="decimal" value={p.form[name]} onChange={(e) => p.setForm({ ...p.form, [name]: e.target.value.replace(",", ".") })} />
    </label>
  );

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-2">
      <h3 className="text-xs font-bold text-[#D4AF37]">التجهيزات والأسقف</h3>
      {!p.baseApproved && <p className="text-[11px] text-amber-300">اعتمد لوحة الفرش أولاً حتى تظهر تحت التجهيزات.</p>}
      <button type="button" className={`${p.tool === "scale" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "اضبط المقياس (ركنين لغرفة)"}
      </button>
      <div className="grid grid-cols-2 gap-1.5">
        {(Object.keys(EQUIPMENT) as EquipmentKey[]).map((key) => {
          const next = EQUIPMENT[key];
          return (
            <button key={key} type="button" className={p.form.key === key ? active : button}
              onClick={() => { p.setForm({ ...p.form, key, spec: next.spec, w: next.w ? String(next.w) : "", d: next.d ? String(next.d) : "", length: "" }); p.setTool(null); }}>
              {next.label}
            </button>
          );
        })}
      </div>

      {p.form.key === "other" && (
        <input className={field} placeholder="اسم العنصر" value={p.form.name} onChange={(e) => p.setForm({ ...p.form, name: e.target.value })} />
      )}
      <input className={field} list="gd-rooms" placeholder="الفراغ" value={p.form.room} onChange={(e) => p.setForm({ ...p.form, room: e.target.value })} />
      <datalist id="gd-rooms">{p.rooms.map((r) => <option key={r} value={r} />)}</datalist>
      <label className={label}>{item.specLabel}<input className={field} value={p.form.spec} onChange={(e) => p.setForm({ ...p.form, spec: e.target.value })} /></label>

      {linear ? (
        input("length", "الطول (متر طولي)")
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {input("w", ceiling ? "الطول (م)" : "العرض (م)")}
          {input("d", ceiling ? "العرض (م)" : "العمق (م)")}
        </div>
      )}
      {(ceiling || linear) && input("height", "ارتفاع السقف (م)")}
      {(ceiling || linear) && <p className="text-[10px] text-gray-400">اكتب المقاس وانقر مرة واحدة، أو اتركه فارغاً وارسمه بنقرتين فيتحسب من المقياس.</p>}

      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => p.setRotation((p.rotation + 90) % 360)}>↻ {p.rotation}°</button>
        <button type="button" disabled={!p.hasScale} className={`${p.tool === "eq" ? active : button} flex-1`} onClick={() => p.setTool(p.tool === "eq" ? null : "eq")}>
          {p.tool === "eq" ? (typed ? "انقر على المسقط (Esc للخروج)" : "انقر البداية والنهاية (Esc للخروج)") : typed ? "ضع على المسقط" : "ارسم على المسقط"}
        </button>
      </div>

      {p.items.map((el) => (
        <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5 bg-[#020B1C] rounded-lg px-2 py-1">
          <span className="flex-1 text-[11px] text-[#D4AF37] truncate">{el.tag} {el.name || el.room}</span>
          {el.type === "furniture" && (
            <>
              <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>
              <button type="button" className={button} title="دوران 90°" onClick={() => p.onRotate(el.id)}>↻</button>
            </>
          )}
          <button type="button" title="حذف" className="text-red-400 text-sm px-1 cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
        </div>
      ))}
      <label className={label}>ملاحظات التنسيق (سطر لكل ملاحظة)
        <textarea className={`${field} h-20`} value={p.notes} onChange={(e) => p.setNotes(e.target.value)} />
      </label>
    </div>
  );
}

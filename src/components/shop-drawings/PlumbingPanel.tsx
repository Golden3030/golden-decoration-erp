"use client";

import React, { useState } from "react";
import { PIPE_STYLE, PLUMB, plumbGlyph, type Materials, type PlumbGroup } from "@/lib/sheetPlumbing";
import type { CadElement } from "@/lib/cadTypes";
import { active, button, field, title } from "./panelStyles";

export interface PlumbForm { kind: string; install: string; room: string; wd: string; height: string; dd: string; slope: string; to: string; size: string; name: string }

interface Props {
  items: CadElement[];
  form: PlumbForm;
  setForm: (form: PlumbForm) => void;
  materials: Materials;
  setMaterials: (materials: Materials) => void;
  rooms: string[];
  tool: string | null;
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  baseApproved: boolean;
  notes: string;
  setNotes: (notes: string) => void;
  onDelete: (id: string) => void;
  onHover: (id: string | null) => void;
}

const GROUPS: [PlumbGroup, string][] = [["fixture", "أجهزة"], ["valve", "محابس وصفايات"], ["pipe", "مواسير"]];
const label = "block text-[11px] text-[#D4AF37]";

export default function PlumbingPanel(p: Props) {
  const [group, setGroup] = useState<PlumbGroup>("fixture");
  const item = PLUMB[p.form.kind];
  const pipe = item.group === "pipe";
  const set = (change: Partial<PlumbForm>) => p.setForm({ ...p.form, ...change });
  const pick = (kind: string) => {
    const n = PLUMB[kind];
    set({ kind, install: n.install?.[0] || "", wd: n.wd || "", height: n.height || "", dd: n.dd || "", slope: n.slope || "", to: n.to || "", size: n.size || "", name: "" });
    p.setTool(p.hasScale ? "plumb" : null);
  };
  const input = (key: "wd" | "height" | "dd" | "slope" | "to", text: string) => (
    <label className={label}>{text}<input className={field} value={p.form[key]} onChange={(e) => set({ [key]: e.target.value })} /></label>
  );

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#D4AF37]">السباكة (الإصدار 15)</h3>
      {!p.baseApproved && <p className="text-[11px] text-amber-300">اعتمد لوحة الفرش أولاً حتى تظهر تحت السباكة.</p>}
      <button type="button" className={`${p.tool === "scale" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "اضبط المقياس (ركنين لغرفة)"}
      </button>

      <div className="grid grid-cols-3 gap-1">
        {GROUPS.map(([key, name]) => <button key={key} type="button" className={group === key ? active : button} onClick={() => setGroup(key)}>{name}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(PLUMB).filter(([, v]) => v.group === group).map(([kind, v]) => (
          <button key={kind} type="button" className={`${p.form.kind === kind ? active : button} flex items-center gap-1.5`} onClick={() => pick(kind)}>
            <svg viewBox="-12 -12 24 24" className="w-6 h-6 shrink-0 bg-white rounded" dangerouslySetInnerHTML={{ __html: PIPE_STYLE[kind] ? `<path d="M-11,0 H11" stroke="${PIPE_STYLE[kind].color}" stroke-width="3" ${PIPE_STYLE[kind].dash ? 'stroke-dasharray="5 3"' : ""}/>` : plumbGlyph(kind, 9) }} />
            <span className="flex-1 text-right">{v.label}</span>
          </button>
        ))}
      </div>

      <h4 className={title}>{pipe ? "ارسم" : "ضع"} «{item.label}»</h4>
      {item.install && (
        <div className="grid grid-cols-2 gap-1.5">
          {item.install.map((v) => <button key={v} type="button" className={p.form.install === v ? active : button} onClick={() => set({ install: v })}>{v}</button>)}
        </div>
      )}
      {p.form.kind === "pl_custom" && <input className={field} placeholder="اسم العنصر" value={p.form.name} onChange={(e) => set({ name: e.target.value })} />}
      {item.size && <label className={label}>مقاس الصفاية (طول×عرض سم)<input className={field} dir="ltr" value={p.form.size} onChange={(e) => set({ size: e.target.value })} /></label>}
      {!pipe && (
        <>
          <input className={field} list="gd-plumb-rooms" placeholder="الموقع / الفراغ" value={p.form.room} onChange={(e) => set({ room: e.target.value })} />
          <datalist id="gd-plumb-rooms">{p.rooms.map((r) => <option key={r} value={r} />)}</datalist>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        {item.wd && input("wd", "القطر")}
        {item.height && input("height", "الارتفاع (سم)")}
        {item.dd && input("dd", "قطر الصرف")}
        {item.dd && input("slope", "الميل")}
        {item.dd && input("to", "نقطة الربط")}
      </div>
      <button type="button" disabled={!p.hasScale} className={`${p.tool === "plumb" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "plumb" ? null : "plumb")}>
        {p.tool === "plumb" ? (pipe ? "انقر نقاط المسار بالتتابع (Esc للخروج)" : "انقر على المسقط (Esc للخروج)") : pipe ? "ارسم المسار" : "ضع على المسقط"}
      </button>

      <div className="grid grid-cols-2 gap-2">
        <label className={label}>خامة التغذية<input className={field} value={p.materials.supply} onChange={(e) => p.setMaterials({ ...p.materials, supply: e.target.value })} /></label>
        <label className={label}>خامة الصرف<input className={field} value={p.materials.drain} onChange={(e) => p.setMaterials({ ...p.materials, drain: e.target.value })} /></label>
        <label className={label}>منسوب المسير (سم)<input className={field} inputMode="numeric" value={p.materials.level ?? "0"} onChange={(e) => p.setMaterials({ ...p.materials, level: e.target.value })} /></label>
      </div>

      <details>
        <summary className={`${title} cursor-pointer`}>العناصر الموضوعة ({p.items.length})</summary>
        <div className="space-y-1 pt-2 max-h-56 overflow-y-auto">
          {p.items.length > 0 && <button type="button" className={`${button} w-full`} onClick={() => p.onDelete(p.items[p.items.length - 1].id)}>↶ تراجع عن آخر إضافة</button>}
          {p.items.map((el) => (
            <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5 bg-[#020B1C] rounded-lg px-2 py-1">
              <span className="flex-1 text-[11px] text-[#D4AF37] truncate">{el.tag} {PLUMB[el.kind]?.label} {el.type === "run" ? `(${el.size} م)` : ""}</span>
              {el.type === "symbol" && <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>}
              <button type="button" title="حذف" className="text-red-400 text-sm px-1 cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
            </div>
          ))}
        </div>
      </details>

      <label className={label}>ملاحظات التنفيذ (سطر لكل ملاحظة)
        <textarea className={`${field} h-24`} value={p.notes} onChange={(e) => p.setNotes(e.target.value)} />
      </label>
      <p className="text-[10px] text-gray-400">الأقطار والارتفاعات والميول قيم مبدئية تُراجع قبل التنفيذ.</p>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { BOX_SIZES, ELEC, ELEC_GROUPS, circuitWarnings, glyph, type Circuit } from "@/lib/sheetElectrical";
import type { CadElement } from "@/lib/cadTypes";
import { active, button, field, title } from "./panelStyles";

export interface ElecForm { kind: string; circuit: string; height: string; box: string; length: string; name: string }

interface Props {
  items: CadElement[];
  form: ElecForm;
  setForm: (form: ElecForm) => void;
  circuits: Circuit[];
  setCircuits: (circuits: Circuit[]) => void;
  rotation: number;
  setRotation: (rotation: number) => void;
  tool: string | null;
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  baseApproved: boolean;
  notes: string;
  setNotes: (notes: string) => void;
  onDelete: (id: string) => void;
  onHover: (id: string | null) => void;
}

const label = "block text-[11px] text-[#D4AF37]";

export default function ElectricalPanel(p: Props) {
  const [group, setGroup] = useState(ELEC_GROUPS[0][0]);
  const item = ELEC[p.form.kind];
  const led = p.form.kind === "el_led";
  const set = (change: Partial<ElecForm>) => p.setForm({ ...p.form, ...change });
  const pick = (kind: string) => {
    const next = ELEC[kind];
    set({ kind, circuit: next.circuit, height: next.height || "", box: next.box || "بدون", length: "", name: "" });
    p.setTool(p.hasScale ? "elec" : null);
  };
  const edit = (i: number, change: Partial<Circuit>) => p.setCircuits(p.circuits.map((c, n) => (n === i ? { ...c, ...change } : c)));
  const warnings = circuitWarnings(p.circuits);

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#D4AF37]">الكهرباء والإنارة (الإصدار 15)</h3>
      {!p.baseApproved && <p className="text-[11px] text-amber-300">اعتمد لوحتي الفرش والتجهيزات أولاً حتى تظهرا تحت الكهرباء.</p>}
      <button type="button" className={`${p.tool === "scale" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "اضبط المقياس (ركنين لغرفة)"}
      </button>

      <div className="grid grid-cols-4 gap-1">
        {ELEC_GROUPS.map(([key, name]) => (
          <button key={key} type="button" className={group === key ? active : button} onClick={() => setGroup(key)}>{name}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(ELEC).filter(([, v]) => v.group === group).map(([kind, v]) => (
          <button key={kind} type="button" className={`${p.form.kind === kind ? active : button} flex items-center gap-1.5`} onClick={() => pick(kind)}>
            <svg viewBox="-18 -18 36 36" className="w-6 h-6 shrink-0 bg-white rounded" dangerouslySetInnerHTML={{ __html: kind === "el_led" ? '<path d="M-16,0 H16" stroke="#d97706" stroke-width="4" stroke-dasharray="6 4"/>' : glyph(kind, 9) }} />
            <span className="flex-1 text-right">{v.label}</span>
          </button>
        ))}
      </div>

      <h4 className={title}>ضع «{item.label}»</h4>
      {p.form.kind === "el_custom" && <input className={field} placeholder="اسم العنصر" value={p.form.name} onChange={(e) => set({ name: e.target.value })} />}
      <div className="grid grid-cols-2 gap-2">
        {item.circuit && (
          <label className={label}>الدائرة
            <select className={field} value={p.form.circuit} onChange={(e) => set({ circuit: e.target.value })}>
              {p.circuits.map((c) => <option key={c.id} value={c.id}>{c.id} - {c.name}</option>)}
            </select>
          </label>
        )}
        {item.height && <label className={label}>الارتفاع (سم)<input className={field} inputMode="numeric" value={p.form.height} onChange={(e) => set({ height: e.target.value })} /></label>}
        {item.box && (
          <label className={label}>علبة الماجيك
            <select className={field} value={p.form.box} onChange={(e) => set({ box: e.target.value })}>
              {BOX_SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        )}
        {led && <label className={label}>الطول (م.ط)<input className={field} inputMode="decimal" placeholder="فارغ = ارسمه" value={p.form.length} onChange={(e) => set({ length: e.target.value.replace(",", ".") })} /></label>}
      </div>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => p.setRotation((p.rotation + 90) % 360)}>↻ {p.rotation}°</button>
        <button type="button" disabled={!p.hasScale} className={`${p.tool === "elec" ? active : button} flex-1`} onClick={() => p.setTool(p.tool === "elec" ? null : "elec")}>
          {p.tool === "elec" ? (led && !(Number(p.form.length) > 0) ? "انقر البداية والنهاية (Esc للخروج)" : "انقر على المسقط (Esc للخروج)") : "ضع على المسقط"}
        </button>
      </div>

      <details>
        <summary className={`${title} cursor-pointer`}>العناصر الموضوعة ({p.items.length})</summary>
        <div className="space-y-1 pt-2 max-h-56 overflow-y-auto">
          {p.items.length > 0 && <button type="button" className={`${button} w-full`} onClick={() => p.onDelete(p.items[p.items.length - 1].id)}>↶ تراجع عن آخر إضافة</button>}
          {p.items.map((el) => (
            <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5 bg-[#020B1C] rounded-lg px-2 py-1">
              <span className="flex-1 text-[11px] text-[#D4AF37] truncate">{el.name || ELEC[el.kind]?.label} {el.room} {el.kind === "el_led" ? `(${el.size} م)` : ""}</span>
              {el.type === "symbol" && <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>}
              <button type="button" title="حذف" className="text-red-400 text-sm px-1 cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
            </div>
          ))}
        </div>
      </details>

      <details open={warnings.length > 0 || undefined}>
        <summary className={`${title} cursor-pointer`}>الدوائر والقواطع والأسلاك</summary>
        <div className="space-y-1 pt-2">
          <div className="grid grid-cols-[2rem_1fr_3rem_3rem_1rem] gap-1 text-[10px] text-gray-400"><span /><span>الوصف</span><span>قاطع A</span><span>سلك مم²</span></div>
          {p.circuits.map((c, i) => (
            <div key={c.id} className="grid grid-cols-[2rem_1fr_3rem_3rem_1rem] gap-1 items-center">
              <span className="text-[11px] text-[#D4AF37] font-bold">{c.id}</span>
              <input className={field} value={c.name} onChange={(e) => edit(i, { name: e.target.value })} />
              <input className={field} inputMode="numeric" value={c.breaker} onChange={(e) => edit(i, { breaker: e.target.value })} />
              <input className={field} inputMode="decimal" value={c.wire} onChange={(e) => edit(i, { wire: e.target.value })} />
              <button type="button" title="حذف الدائرة" className="text-red-400 cursor-pointer" onClick={() => window.confirm(`حذف الدائرة ${c.id}؟`) && p.setCircuits(p.circuits.filter((_, n) => n !== i))}>×</button>
            </div>
          ))}
          <button type="button" className={`${button} w-full`} onClick={() => {
            const next = Math.max(0, ...p.circuits.map((c) => Number(c.id.slice(1)))) + 1;
            p.setCircuits([...p.circuits, { id: `C${next}`, name: "دائرة جديدة", breaker: "", wire: "" }]);
          }}>+ دائرة</button>
          {warnings.map((w) => <p key={w} className="text-[11px] text-amber-300">• {w}</p>)}
          <p className="text-[10px] text-gray-400">القيم مبدئية، ويعتمدها مهندس كهرباء حسب الأحمال الفعلية.</p>
        </div>
      </details>

      <label className={label}>ملاحظات اللوحة (سطر لكل ملاحظة)
        <textarea className={`${field} h-20`} value={p.notes} onChange={(e) => p.setNotes(e.target.value)} />
      </label>
    </div>
  );
}

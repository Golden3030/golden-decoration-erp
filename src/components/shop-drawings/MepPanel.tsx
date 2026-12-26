"use client";

import React from "react";
import { GYP_MATERIALS, MEP } from "@/lib/sheetMep";
import type { CadElement } from "@/lib/cadTypes";
import { active, button, field, title } from "./panelStyles";

export interface MepForm { kind: string; room: string; name: string; data: Record<string, string> }

interface Props {
  code: string;
  items: CadElement[];
  form: MepForm;
  setForm: (form: MepForm) => void;
  materials: Record<string, string>;
  setMaterials: (materials: Record<string, string>) => void;
  tool: string | null;
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  notes: string;
  setNotes: (notes: string) => void;
  onImport?: () => void;
  onDelete: (id: string) => void;
  onRotate: (id: string) => void;
  onHover: (id: string | null) => void;
}

const label = "block text-[11px] text-[#D4AF37]";

export default function MepPanel(p: Props) {
  const catalog = MEP[p.code];
  const item = catalog[p.form.kind];
  const pick = (kind: string) => {
    p.setForm({ ...p.form, kind, name: "", data: Object.fromEntries(catalog[kind].fields.map(([k, , v]) => [k, v])) });
    p.setTool(null);
  };
  const hint = item?.shape === "zone" ? "انقر ركنين متقابلين من الداخل" : item?.shape === "run" ? "انقر نقاط المسار" : "انقر على المسقط";

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#D4AF37]">{p.code === "GD-HVC-01" ? "التكييف والفريون" : p.code === "GD-FLR-01" ? "الأرضيات" : p.code === "GD-WAL-01" ? "سيراميك الحوائط" : "الأسقف والجبس بورد"} (الإصدار 18)</h3>
      <button type="button" className={`${p.tool === "scale" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "اضبط المقياس (ركنين لغرفة)"}
      </button>
      {p.code === "GD-WAL-01" && <p className="text-[11px] text-[#D4AF37]">ارسم كل حائط بنقرتين وأنت مواجهه: من اليسار إلى اليمين. المخارج تظهر على الواجهة من لوحتي السباكة والكهرباء المعتمدتين.</p>}
      {p.onImport && <button type="button" className={`${button} w-full`} onClick={p.onImport}>استيراد الوحدات من لوحة التجهيزات</button>}
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(catalog).map(([kind, v]) => (
          <button key={kind} type="button" className={p.form.kind === kind ? active : button} onClick={() => pick(kind)}>{v.label}</button>
        ))}
      </div>
      {item && (
        <div className="space-y-2">
          <h4 className={title}>{item.label}</h4>
          {p.form.kind.endsWith("custom") && <input className={field} placeholder="اسم العنصر" value={p.form.name} onChange={(e) => p.setForm({ ...p.form, name: e.target.value })} />}
          <input className={field} placeholder="الفراغ / الموقع" value={p.form.room} onChange={(e) => p.setForm({ ...p.form, room: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            {item.fields.map(([key, name, , options]) => {
              const change = (value: string) => p.setForm({ ...p.form, data: { ...p.form.data, [key]: value } });
              return (
                <label key={key} className={label}>{name}
                  {options ? (
                    <select className={field} value={p.form.data[key] ?? ""} onChange={(e) => change(e.target.value)}>
                      {options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input className={field} value={p.form.data[key] ?? ""} onChange={(e) => change(e.target.value)} />
                  )}
                </label>
              );
            })}
          </div>
          <button type="button" disabled={!p.hasScale} className={`${p.tool === "mep" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "mep" ? null : "mep")}>
            {p.tool === "mep" ? `${hint} (Esc للخروج)` : "ارسم على المسقط"}
          </button>
        </div>
      )}
      {p.code === "GD-GYP-01" && (
        <details>
          <summary className={`${title} cursor-pointer`}>جدول الخامات</summary>
          <div className="space-y-2 pt-2">
            {GYP_MATERIALS.map(([key, name]) => (
              <label key={key} className={label}>{name}
                <input className={field} placeholder="[REV]" value={p.materials[key] || ""} onChange={(e) => p.setMaterials({ ...p.materials, [key]: e.target.value })} />
              </label>
            ))}
          </div>
        </details>
      )}
      <details>
        <summary className={`${title} cursor-pointer`}>العناصر الموضوعة ({p.items.length})</summary>
        <div className="space-y-1 pt-2 max-h-56 overflow-y-auto">
          {p.items.map((el) => (
            <div key={el.id} onMouseEnter={() => p.onHover(el.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-1.5 bg-[#020B1C] rounded-lg px-2 py-1">
              <span className="flex-1 text-[11px] text-[#D4AF37] truncate">{el.tag} {el.name || catalog[el.kind]?.label} {el.room}</span>
              {(el.type === "symbol" || el.type === "furniture") && <button type="button" className={p.tool === `move:${el.id}` ? active : button} onClick={() => p.setTool(p.tool === `move:${el.id}` ? null : `move:${el.id}`)}>انقل</button>}
              {el.type === "furniture" && <button type="button" title="دوران 90°" className={button} onClick={() => p.onRotate(el.id)}>↻</button>}
              <button type="button" title="حذف" className="text-red-400 text-sm px-1 cursor-pointer" onClick={() => p.onDelete(el.id)}>×</button>
            </div>
          ))}
        </div>
      </details>
      <label className={label}>ملاحظات (سطر لكل ملاحظة)
        <textarea className={`${field} h-24`} value={p.notes} onChange={(e) => p.setNotes(e.target.value)} />
      </label>
    </div>
  );
}

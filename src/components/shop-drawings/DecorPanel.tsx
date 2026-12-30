"use client";

import React from "react";
import { DECOR_TYPES } from "@/lib/sheetDecorTypes";
import { DEFAULT_MEP_NOTES, PART_KINDS, presetParts, readParts, renderPrompt, type Part } from "@/lib/sheetDecor";
import { MOLDING_FIELDS, TRIMS, moldingWarnings } from "@/lib/sheetMolding";
import { toSizedDataUrl, type CadElement } from "@/lib/cadTypes";
import { active, button, field, title } from "./panelStyles";

interface Props {
  units: CadElement[];
  selected: string | null;
  setSelected: (id: string) => void;
  onAdd: (type: string) => void;
  onData: (id: string, data: Record<string, string>) => void; // width و room حقول خاصة
  onDelete: (id: string) => void;
}

const NUMBERS: [keyof Part, string][] = [["x", "من اليسار"], ["y", "من الأرض"], ["w", "عرض"], ["h", "ارتفاع"], ["d", "عمق"]];
const label = "block text-[11px] text-[#D4AF37]";

export default function DecorPanel(p: Props) {
  const unit = p.units.find((u) => u.id === p.selected) || p.units[p.units.length - 1];
  const molding = unit?.data?.type === "molding";
  const type = DECOR_TYPES[unit?.data?.type || ""];
  const parts = unit && !molding ? readParts(unit) : [];
  const set = (data: Record<string, string>) => unit && p.onData(unit.id, data);
  const save = (next: Part[]) => set({ parts: JSON.stringify(next) });
  const edit = (i: number, change: Partial<Part>) => save(parts.map((x, n) => (n === i ? { ...x, ...change } : x)));
  const input = (name: string, text: string, value: string) => (
    <label className={label}>{text}<input className={field} value={value} onChange={(e) => set({ [name]: e.target.value })} /></label>
  );
  const upload = async (key: "ref" | "render", file?: File) => {
    if (!file || !unit) return;
    const url = URL.createObjectURL(file);
    try {
      set({ [key]: await toSizedDataUrl(url, 1100) });
    } catch (err: any) {
      alert(err.message);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#D4AF37]">الديكورات (الإصدار 25)</h3>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" className={button} onClick={() => p.onAdd("tv")}>+ مكتبة تلفزيون</button>
        <button type="button" className={button} onClick={() => p.onAdd("molding")}>+ بانوهات</button>
        {Object.entries(DECOR_TYPES).map(([key, t]) => <button key={key} type="button" className={button} onClick={() => p.onAdd(key)}>+ {t.label}</button>)}
      </div>
      <div className="flex flex-wrap gap-1">
        {p.units.map((u) => <button key={u.id} type="button" className={u.id === unit?.id ? active : button} onClick={() => p.setSelected(u.id)}>{u.tag} {u.data?.type === "molding" ? "بانوه" : DECOR_TYPES[u.data?.type || ""]?.short || "TV"}</button>)}
      </div>

      {unit && (
        <>
          {input("room", "الفراغ / الحائط", unit.room || "")}
          {input("width", "عرض الحائط (م)", unit.size || "")}
          {molding ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {MOLDING_FIELDS.map(([key, text, fallback]) => <React.Fragment key={key}>{input(key, text, unit.data?.[key] ?? fallback)}</React.Fragment>)}
              </div>
              <p className="text-[10px] text-gray-400">اترك عروض الإطارات فارغة لتوزيع متماثل، أو اكتبها مثل: 600,1100,1200,1100,600</p>
              {moldingWarnings(unit).map((w) => <p key={w} className="text-[11px] text-amber-300">• {w}</p>)}
              <details>
                <summary className={`${title} cursor-pointer`}>خامات ومقاطع البروفيلات</summary>
                <div className="space-y-2 pt-2">
                  {TRIMS.map(([code, name, size], i) => (
                    <div key={code} className="grid grid-cols-2 gap-1">
                      {input(`mat${i}`, `${code} ${name} - الخامة`, unit.data?.[`mat${i}`] || "")}
                      {input(`size${i}`, `المقطع (${size})`, unit.data?.[`size${i}`] || "")}
                    </div>
                  ))}
                </div>
              </details>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {input("height", "الارتفاع سم", unit.data?.height || "")}
                {input("thickness", "سمك اللوح سم", unit.data?.thickness || "")}
              </div>
              <button type="button" className={`${button} w-full`} onClick={() => (!parts.length || window.confirm("استبدال القطع الحالية؟")) && save((type?.preset || presetParts)(Math.round(Number(unit.size) * 100), Number(unit.data?.height) || 280))}>
                {type ? `تكوين مبدئي: ${type.label}` : "تكوين مبدئي لمكتبة تلفزيون"}
              </button>
              <h4 className={title}>القطع (بالسنتيمتر)</h4>
              <p className="text-[10px] text-gray-400">الأسفل في القائمة يظهر في الأمام.</p>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {parts.map((x, i) => (
                  <div key={i} className="bg-[#020B1C] rounded-lg p-2 space-y-1">
                    <div className="flex gap-1 items-center">
                      <span className="text-[11px] text-[#D4AF37]">{i + 1}</span>
                      <select className={field} value={x.kind} onChange={(e) => edit(i, { kind: e.target.value })}>
                        {Object.entries(PART_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <input className={field} placeholder="الاسم" value={x.name} onChange={(e) => edit(i, { name: e.target.value })} />
                      <button type="button" title="للخلف" className="text-[#D4AF37] px-1 cursor-pointer" onClick={() => i > 0 && save(parts.map((x2, n) => (n === i ? parts[i - 1] : n === i - 1 ? x : x2)))}>▲</button>
                      <button type="button" title="للأمام" className="text-[#D4AF37] px-1 cursor-pointer" onClick={() => i < parts.length - 1 && save(parts.map((x2, n) => (n === i ? parts[i + 1] : n === i + 1 ? x : x2)))}>▼</button>
                      <button type="button" className="text-red-400 px-1 cursor-pointer" onClick={() => save(parts.filter((_, n) => n !== i))}>×</button>
                    </div>
                    <div className="grid grid-cols-5 gap-1 text-[10px] text-gray-400">
                      {NUMBERS.map(([key, name]) => <label key={key}>{name}<input className={field} inputMode="numeric" value={x[key]} onChange={(e) => edit(i, { [key]: Number(e.target.value) || 0 })} /></label>)}
                    </div>
                    <input className={field} placeholder="الخامة" value={x.material} onChange={(e) => edit(i, { material: e.target.value })} />
                    <input className={field} placeholder="المواصفة / المورد" value={x.spec || ""} onChange={(e) => edit(i, { spec: e.target.value })} />
                    {(x.kind === "upholstery" || x.kind === "bars") && (
                      <div className="grid grid-cols-2 gap-1 text-[10px] text-gray-400">
                        <label>{x.kind === "bars" ? "عدد الشرائح" : "عدد الأعمدة"}<input className={field} value={x.doors} onChange={(e) => edit(i, { doors: Number(e.target.value) || 0 })} /></label>
                        {x.kind === "upholstery" && <label>عدد الصفوف<input className={field} value={x.shelves} onChange={(e) => edit(i, { shelves: Number(e.target.value) || 0 })} /></label>}
                      </div>
                    )}
                    {x.kind === "cabinet" && (
                      <div className="grid grid-cols-2 gap-1 text-[10px] text-gray-400">
                        <label>عدد الدرف<input className={field} value={x.doors} onChange={(e) => edit(i, { doors: Number(e.target.value) || 0 })} /></label>
                        <label>أرفف داخلية<input className={field} value={x.shelves} onChange={(e) => edit(i, { shelves: Number(e.target.value) || 0 })} /></label>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" className={`${button} w-full`} onClick={() => save([...parts, { kind: "panel", name: "عنصر جديد", x: 0, y: 0, w: 60, h: 40, d: 2, material: "[REV]", doors: 0, shelves: 0 }])}>+ إضافة عنصر</button>
              <label className={label}>ملاحظات الكهرباء والإضاءة
                <textarea className={`${field} h-24`} value={unit.data?.mep ?? (type ? type.mep.join("\n") : DEFAULT_MEP_NOTES)} onChange={(e) => set({ mep: e.target.value })} />
              </label>
            </>
          )}

          <h4 className={title}>الصور والرندر 3D</h4>
          <label className={label}>الصورة المرجعية<input type="file" accept="image/*" className={field} onChange={(e) => upload("ref", e.target.files?.[0])} /></label>
          <button type="button" className={`${button} w-full`} onClick={async () => {
            try {
              await navigator.clipboard.writeText(renderPrompt(unit));
              alert("تم نسخ برومت الرندر. الصقه في أداة الصور مع الصورة المرجعية.");
            } catch {
              window.prompt("انسخ البرومت:", renderPrompt(unit));
            }
          }}>نسخ برومت الرندر 3D</button>
          <label className={label}>صورة الرندر الناتجة<input type="file" accept="image/*" className={field} onChange={(e) => upload("render", e.target.files?.[0])} /></label>
          <button type="button" className="text-xs text-red-400 cursor-pointer" onClick={() => window.confirm(`حذف ${unit.tag}؟`) && p.onDelete(unit.id)}>حذف الوحدة</button>
        </>
      )}
    </div>
  );
}

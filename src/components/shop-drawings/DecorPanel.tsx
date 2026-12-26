"use client";

import React from "react";
import { DEFAULT_MEP_NOTES, PART_KINDS, presetParts, readParts, renderPrompt, type Part } from "@/lib/sheetDecor";
import { toSizedDataUrl, type CadElement } from "@/lib/cadTypes";
import { active, button, field, title } from "./panelStyles";

interface Props {
  units: CadElement[];
  room: string;
  setRoom: (room: string) => void;
  selected: string | null;
  setSelected: (id: string) => void;
  tool: string | null;
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  onStartDraw: () => void;
  onData: (id: string, data: Record<string, string>) => void;
  onDelete: (id: string) => void;
}

const NUMBERS: [keyof Part, string][] = [["x", "من اليسار"], ["y", "من الأرض"], ["w", "عرض"], ["h", "ارتفاع"], ["d", "عمق"]];

export default function DecorPanel(p: Props) {
  const unit = p.units.find((u) => u.id === p.selected) || p.units[p.units.length - 1];
  const parts = unit ? readParts(unit) : [];
  const save = (next: Part[]) => unit && p.onData(unit.id, { parts: JSON.stringify(next) });
  const edit = (i: number, change: Partial<Part>) => save(parts.map((x, n) => (n === i ? { ...x, ...change } : x)));
  const upload = async (key: "ref" | "render", file?: File) => {
    if (!file || !unit) return;
    const url = URL.createObjectURL(file);
    try {
      p.onData(unit.id, { [key]: await toSizedDataUrl(url, 1100) });
    } catch (err: any) {
      alert(err.message);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-3">
      <h3 className="text-xs font-bold text-[#D4AF37]">الديكورات والنجارة (الإصدار 20)</h3>
      <button type="button" className={`${p.tool === "scale" ? active : button} w-full`} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
        {p.hasScale ? "إعادة ضبط المقياس ✓" : "اضبط المقياس (ركنين لغرفة)"}
      </button>
      <input className={field} placeholder="الفراغ (مثلاً ريسبشن)" value={p.room} onChange={(e) => p.setRoom(e.target.value)} />
      <button type="button" disabled={!p.hasScale} className={`${p.tool === "mep" ? active : button} w-full`} onClick={p.onStartDraw}>
        {p.tool === "mep" ? "انقر بداية ونهاية الحائط (Esc للخروج)" : "+ وحدة جديدة: ارسم عرضها على المسقط"}
      </button>
      <div className="flex flex-wrap gap-1">
        {p.units.map((u) => <button key={u.id} type="button" className={u.id === unit?.id ? active : button} onClick={() => p.setSelected(u.id)}>{u.tag} {u.room}</button>)}
      </div>

      {unit && (
        <>
          <div className="grid grid-cols-3 gap-2 text-[11px] text-[#D4AF37]">
            <label>العرض م<input className={field} inputMode="decimal" value={unit.size || ""} onChange={(e) => p.onData(unit.id, { width: e.target.value })} /></label>
            <label>الارتفاع سم<input className={field} inputMode="numeric" value={unit.data?.height || ""} onChange={(e) => p.onData(unit.id, { height: e.target.value })} /></label>
            <label>سمك اللوح سم<input className={field} inputMode="decimal" value={unit.data?.thickness || ""} onChange={(e) => p.onData(unit.id, { thickness: e.target.value })} /></label>
          </div>
          <button type="button" className={`${button} w-full`} onClick={() => (!parts.length || window.confirm("استبدال القطع الحالية؟")) && save(presetParts(Math.round(Number(unit.size) * 100), Number(unit.data?.height) || 280))}>
            تكوين مبدئي لمكتبة تلفزيون
          </button>
          <h4 className={title}>القطع (المقاسات بالسنتيمتر)</h4>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {parts.map((x, i) => (
              <div key={i} className="bg-[#020B1C] rounded-lg p-2 space-y-1">
                <div className="flex gap-1 items-center">
                  <span className="text-[11px] text-[#D4AF37]">{i + 1}</span>
                  <select className={field} value={x.kind} onChange={(e) => edit(i, { kind: e.target.value })}>
                    {Object.entries(PART_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <input className={field} placeholder="الاسم" value={x.name} onChange={(e) => edit(i, { name: e.target.value })} />
                  <button type="button" className="text-red-400 px-1 cursor-pointer" onClick={() => save(parts.filter((_, n) => n !== i))}>×</button>
                </div>
                <div className="grid grid-cols-5 gap-1 text-[10px] text-gray-400">
                  {NUMBERS.map(([key, name]) => <label key={key}>{name}<input className={field} inputMode="numeric" value={x[key]} onChange={(e) => edit(i, { [key]: Number(e.target.value) || 0 })} /></label>)}
                </div>
                <input className={field} placeholder="الخامة" value={x.material} onChange={(e) => edit(i, { material: e.target.value })} />
                <input className={field} placeholder="المواصفة / المورد" value={x.spec || ""} onChange={(e) => edit(i, { spec: e.target.value })} />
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

          <label className="block text-[11px] text-[#D4AF37]">ملاحظات الكهرباء / HDMI / LED
            <textarea className={`${field} h-24`} value={unit.data?.mep ?? DEFAULT_MEP_NOTES} onChange={(e) => p.onData(unit.id, { mep: e.target.value })} />
          </label>
          <h4 className={title}>الصور</h4>
          <label className="block text-[11px] text-[#D4AF37]">الصورة المرجعية<input type="file" accept="image/*" className={field} onChange={(e) => upload("ref", e.target.files?.[0])} /></label>
          <button type="button" className={`${button} w-full`} onClick={async () => {
            try {
              await navigator.clipboard.writeText(renderPrompt(unit));
              alert("تم نسخ برومت الرندر. الصقه في أداة الصور مع الصورة المرجعية.");
            } catch {
              window.prompt("انسخ البرومت:", renderPrompt(unit));
            }
          }}>نسخ برومت الرندر 3D</button>
          <label className="block text-[11px] text-[#D4AF37]">صورة الرندر الناتجة<input type="file" accept="image/*" className={field} onChange={(e) => upload("render", e.target.files?.[0])} /></label>
          <button type="button" className="text-xs text-red-400 cursor-pointer" onClick={() => window.confirm(`حذف الوحدة ${unit.tag}؟`) && p.onDelete(unit.id)}>حذف الوحدة</button>
        </>
      )}
    </div>
  );
}

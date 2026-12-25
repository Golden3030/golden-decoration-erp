"use client";

// أسماء الفراغات ومقاساتها، أرقام الأبواب والشبابيك، وخطوط الأبعاد
import React from "react";
import type { CadElement } from "@/lib/cadTypes";

export interface NoteForm { name: string; size: string }

interface Props {
  form: NoteForm;
  setForm: (form: NoteForm) => void;
  tool: string | null;
  setTool: (tool: string | null) => void;
  hasScale: boolean;
  items: CadElement[]; // المضاف على المسقط، بترتيب الإضافة
  onDelete: (id: string) => void;
  onHover: (id: string | null) => void;
}

const describe = (e: CadElement) =>
  e.kind === "dimension" ? `خط أبعاد ${e.text || ""}` : e.kind === "room" ? `فراغ ${e.name || ""}` : `${e.kind === "door_tag" ? "باب" : "شباك"} ${e.tag || ""}`;

const button = "px-3 py-1.5 rounded-lg border border-[#243556] text-xs font-bold text-gray-200 cursor-pointer disabled:opacity-40";
const active = "px-3 py-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37] text-black text-xs font-bold cursor-pointer";
const field = "w-full bg-[#020B1C] border border-[#243556] rounded-lg p-2 text-xs text-gray-200 outline-none";

export default function AnnotationPanel(p: Props) {
  const tools = [["note:room", "اسم فراغ"], ["note:door", "رقم باب"], ["note:window", "رقم شباك"], ["note:dim", "خط أبعاد"]];
  return (
    <details className="bg-[#07132a] border border-[#243556] rounded-2xl p-4">
      <summary className="text-xs font-bold text-[#D4AF37] cursor-pointer">أسماء الفراغات والأبعاد (اختياري)</summary>
      <div className="space-y-2 pt-3">
      <p className="text-[11px] text-gray-400">تكتب على اللوحة اسم ومقاس كل فراغ وأرقام الأبواب والشبابيك، ومنها تتعمل جداول المساحات والأبواب والشبابيك.</p>
      <input className={field} placeholder="اسم الفراغ (للفراغ فقط) مثل: Bedroom 1" value={p.form.name} onChange={(e) => p.setForm({ ...p.form, name: e.target.value })} />
      <input className={field} placeholder="المقاس: فراغ 3.8x2.8 (م) · باب 90x220 (سم)" value={p.form.size} onChange={(e) => p.setForm({ ...p.form, size: e.target.value })} />
      <div className="flex flex-wrap gap-1.5">
        {tools.map(([key, label]) => (
          <button key={key} type="button" disabled={key === "note:dim" && !p.hasScale} className={p.tool === key ? active : button} onClick={() => p.setTool(p.tool === key ? null : key)}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-gray-400">الفراغ والباب والشباك بنقرة واحدة، وخط الأبعاد بنقرتين ويتحسب طوله من المقياس. Esc يلغي الخط قبل النقرة الثانية.</p>
      {p.items.length > 0 && (
        <div className="space-y-1">
          <button type="button" className={`${button} w-full`} onClick={() => p.onDelete(p.items[p.items.length - 1].id)}>
            ↶ تراجع عن آخر إضافة
          </button>
          <div className="max-h-40 overflow-y-auto space-y-1">
            {p.items.map((e) => (
              <div key={e.id} onMouseEnter={() => p.onHover(e.id)} onMouseLeave={() => p.onHover(null)} className="flex items-center gap-2 bg-[#020B1C] rounded-lg px-2 py-1">
                <span className="flex-1 text-[11px] text-gray-300 truncate">{describe(e)}</span>
                <button type="button" title="حذف" className="text-red-400 text-sm px-1 cursor-pointer" onClick={() => p.onDelete(e.id)}>×</button>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </details>
  );
}

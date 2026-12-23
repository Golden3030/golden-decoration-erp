"use client";

import React, { useState } from "react";
import { ARC_KINDS, addItem, buildGeminiPrompt, parseItems, type ArcItem, type ArcKind } from "@/lib/arcItems";

interface Props {
  notes: string;
  items: ArcItem[];
  setItems: (items: ArcItem[]) => void;
  tool: string | null; // معرف البند الجاري رسمه أو "scale"
  setTool: (tool: string | null) => void;
  drawn: (item: ArcItem) => boolean;
  onErase: (item: ArcItem) => void;
  hasScale: boolean;
  height: string;
  setHeight: (value: string) => void;
  issues: string[];
}

const card = "bg-[#07132a] border border-[#D4AF37]/50 rounded-2xl p-4 space-y-2";
const button = "px-3 py-1.5 rounded-lg border border-[#243556] text-xs font-bold text-gray-200 cursor-pointer";
const active = "px-3 py-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37] text-black text-xs font-bold cursor-pointer";
const field = "w-full bg-[#020B1C] border border-[#243556] rounded-lg p-2 text-xs text-gray-200 outline-none";

export default function ArcPanel(p: Props) {
  const [reply, setReply] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildGeminiPrompt(p.notes));
      alert("تم نسخ البرومت. الصقه في Gemini مع صورة المسقط.");
    } catch {
      window.prompt("انسخ البرومت:", buildGeminiPrompt(p.notes));
    }
  };

  const importReply = () => {
    const result = parseItems(reply, p.items);
    p.setItems(result.items);
    setSkipped(result.skipped);
    setReply("");
  };

  const update = (id: string, change: Partial<ArcItem>) =>
    p.setItems(p.items.map((i) => (i.id === id ? { ...i, ...change } : i)));

  return (
    <div className={card}>
      <h3 className="text-xs font-bold text-[#D4AF37]">1) البنود (الإصدار 3)</h3>
      <p className="text-[11px] text-gray-400">انسخ البرومت التالي، والصقه في Gemini مع صورة المسقط، ثم الصق رده في الخانة التي تحته. ملاحظاتك من خانة «ملاحظات خاصة» تدخل في البرومت تلقائياً.</p>
      <textarea readOnly value={buildGeminiPrompt(p.notes)} onFocus={(e) => e.currentTarget.select()} className={`${field} h-24`} />
      <button type="button" className={button} onClick={copyPrompt}>نسخ برومت Gemini</button>
      <textarea
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder="الصق رد Gemini هنا، أو اكتب بنداً في كل سطر"
        className={`${field} h-20`}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={!reply.trim()} onClick={importReply}>إضافة البنود</button>
        {(Object.keys(ARC_KINDS) as ArcKind[]).map((kind) => (
          <button key={kind} type="button" className={button} onClick={() => p.setItems(addItem(p.items, kind))}>
            + {ARC_KINDS[kind].label}
          </button>
        ))}
      </div>
      {skipped.length > 0 && (
        <div className="text-[11px] text-amber-200">
          <b>لم تتحول لبنود (راجعها):</b>
          {skipped.map((s, i) => <p key={i}>• {s}</p>)}
        </div>
      )}

      <h3 className="text-xs font-bold text-[#D4AF37] pt-2">2) المقياس والارتفاع</h3>
      <div className="flex gap-2">
        <button type="button" className={p.tool === "scale" ? active : button} onClick={() => p.setTool(p.tool === "scale" ? null : "scale")}>
          {p.hasScale ? "إعادة ضبط المقياس ✓" : "ضبط المقياس (نقرتين)"}
        </button>
        <input value={p.height} onChange={(e) => p.setHeight(e.target.value)} placeholder="ارتفاع الحائط بالمتر" inputMode="decimal" className={field} />
      </div>

      <h3 className="text-xs font-bold text-[#D4AF37] pt-2">3) رسم كل بند</h3>
      <p className="text-[11px] text-gray-400">اضغط «ارسم» ثم انقر البداية والنهاية على المسقط. العجلة للتكبير، السحب للتحريك، Esc للإلغاء.</p>
      {p.items.map((item) => (
        <div key={item.id} className="flex items-center gap-1.5">
          <span className="text-[11px] text-gray-300 w-16 shrink-0">{item.tag} {ARC_KINDS[item.kind].label}</span>
          <input value={item.location} onChange={(e) => update(item.id, { location: e.target.value })} placeholder="المكان" className={field} />
          <button
            type="button"
            className={p.tool === item.id ? active : button}
            onClick={() => p.setTool(p.tool === item.id ? null : item.id)}
          >
            {p.drawn(item) ? "أعد ✓" : "ارسم"}
          </button>
          <button type="button" title="حذف البند" className="text-red-400 text-sm cursor-pointer" onClick={() => { p.onErase(item); p.setItems(p.items.filter((i) => i.id !== item.id)); }}>
            ×
          </button>
        </div>
      ))}

      {p.issues.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 text-[11px] text-amber-200">
          <b>تنبيهات قبل الاعتماد:</b>
          {p.issues.map((s, i) => <p key={i}>• {s}</p>)}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { computePlumbing, type PlumbingResult, type PlumbingSystem } from "@/lib/plumbing";

// حاسبة خامات السباكة: لكل حمام (أبعاده ونوع النظام عادي أو دفن) + مطبخ اختياري. تغذية بولي 25 مم (3/4 بوصة) وصرف PVC.

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";

interface BathRow { id: string; name: string; lengthM: string; widthM: string; areaM2: string; useArea: boolean; system: PlumbingSystem }
const newId = () => Math.random().toString(36).slice(2, 8);
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const blank = (name: string): BathRow => ({ id: newId(), name, lengthM: "", widthM: "", areaM2: "", useArea: false, system: "normal" });

export default function PlumbingCalculator() {
  const [baths, setBaths] = useState<BathRow[]>([]);
  const [kitchen, setKitchen] = useState(true);
  const [result, setResult] = useState<PlumbingResult | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResult(null);
  const patch = (id: string, v: Partial<BathRow>) => { setBaths((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x))); touch(); };

  function loadExample() {
    setBaths([
      { id: newId(), name: "حمام عادي", lengthM: "3", widthM: "2", areaM2: "", useArea: false, system: "normal" },
      { id: newId(), name: "حمام دفن", lengthM: "2", widthM: "2", areaM2: "", useArea: false, system: "buried" }
    ]);
    setKitchen(true); touch(); setError("");
  }

  function run() {
    setError("");
    const input = baths.map((b) => ({
      name: b.name || "حمام", system: b.system,
      lengthM: b.useArea ? 0 : num(b.lengthM), widthM: b.useArea ? 0 : num(b.widthM), areaM2: b.useArea ? num(b.areaM2) : undefined
    })).filter((b) => (b.lengthM > 0 && b.widthM > 0) || (b.areaM2 && b.areaM2 > 0));
    if (input.length === 0) { setError("أضف حمام واحد على الأقل بطوله وعرضه (أو مساحته)."); setResult(null); return; }
    setResult(computePlumbing(input, kitchen));
  }

  const r = result;
  const SYS = { normal: "عادي", buried: "دفن" } as const;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-2">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة خامات السباكة</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          لكل حمام اكتب طوله وعرضه ونوع التأسيس (عادي أو دفن)، وضيف المطبخ لو موجود. هتطلع مواسير التغذية بولي 25 مم (3/4 بوصة)، والتيهات، والكيعان، والمحابس، ومواسير الصرف، والبيبات.
        </p>
        <GhostButton onClick={loadExample}>جرّب مثال: حمام عادي + حمام دفن + مطبخ</GhostButton>
      </div>

      <div className="space-y-3">
        {baths.length === 0 && <p className="text-gray-500 text-xs font-bold">لسه مفيش حمامات. أضف حمام أو جرّب المثال.</p>}
        {baths.map((x) => (
          <div key={x.id} className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
            <div className="flex items-end gap-2">
              <div className="flex-1"><label className={labelClass}>الاسم</label><input type="text" value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} className={inputClass} /></div>
              <button type="button" aria-label="حذف الحمام" onClick={() => { setBaths((p) => p.filter((y) => y.id !== x.id)); touch(); }} className="h-10 w-10 shrink-0 rounded-lg border border-rose-500/40 text-rose-300 flex items-center justify-center"><Trash2 size={14} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {x.useArea ? (
                <div className="col-span-2"><label className={labelClass}>المساحة (م²)</label><input type="text" inputMode="decimal" value={x.areaM2} onChange={(e) => patch(x.id, { areaM2: clean(e.target.value) })} className={inputClass} /></div>
              ) : (
                <>
                  <div><label className={labelClass}>الطول (م)</label><input type="text" inputMode="decimal" value={x.lengthM} onChange={(e) => patch(x.id, { lengthM: clean(e.target.value) })} className={inputClass} /></div>
                  <div><label className={labelClass}>العرض (م)</label><input type="text" inputMode="decimal" value={x.widthM} onChange={(e) => patch(x.id, { widthM: clean(e.target.value) })} className={inputClass} /></div>
                </>
              )}
              <div className="col-span-2">
                <label className={labelClass}>نوع التأسيس</label>
                <select value={x.system} onChange={(e) => patch(x.id, { system: e.target.value as PlumbingSystem })} className={inputClass}>
                  <option value="normal">عادي</option><option value="buried">دفن</option>
                </select>
              </div>
            </div>
            <ToggleSwitch checked={x.useArea} onChange={(v) => patch(x.id, { useArea: v })} label="اكتب المساحة بدل الطول والعرض (الصرف بيتقدّر)" className="w-full" />
          </div>
        ))}
        <GoldButton toggle active={false} onClick={() => { setBaths((p) => [...p, blank(`حمام ${p.length + 1}`)]); touch(); }}><Plus size={14} /> إضافة حمام</GoldButton>
      </div>

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4">
        <ToggleSwitch checked={kitchen} onChange={(v) => { setKitchen(v); touch(); }} label="الشقة فيها مطبخ (بيضيف مواسير وتيهات وكيعان ومحبس وبيبة)" className="w-full" />
      </div>

      <GoldButton size="lg" className="w-full" onClick={run}>احسب</GoldButton>
      {error && <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 text-rose-300 text-xs font-bold">{error}</div>}

      {r && (
        <div className="space-y-4">
          <div className="bg-[#020B1C] border border-[#D4AF37]/50 rounded-xl p-4 space-y-2">
            <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">الكميات المطلوبة</h4>
            {([
              ["مواسير بولي 25 مم (4 م) إجمالي", `${r.pipesTotal} ماسورة`],
              ...(r.pipesFiber > 0 ? [["منها بولي عادي", `${r.pipesNormal}`], ["منها بولي فايبر (مياه ساخنة)", `${r.pipesFiber}`]] : []),
              ["تيهات لحام 25 مم", `${r.tees}`],
              ["كيعان لحام 25 مم (90° و45°)", `${r.weldedElbows}`],
              ["كيعان بسن نحاس 25 × 1/2\"", `${r.threadedElbows}`],
              ...(r.earElbows > 0 ? [["كيعان بسن بأذن 25 × 1/2\" (دفن)", `${r.earElbows}`]] : []),
              ...(r.sleeves > 0 ? [["جلبة/كوع بسن 25 × 3/4\" (دفن)", `${r.sleeves}`]] : []),
              ["محابس 3/4\"", `${r.valves}`],
              ["مواسير صرف 2 بوصة (3 م)", `${r.drain2}`],
              ["مواسير صرف 4 بوصة (3 م)", `${r.drain4}`],
              ["بيبات أرضية", `${r.floorDrains}`]
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          {r.warnings.map((w) => (
            <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
          ))}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-2">
            <p className="text-[#D4AF37] text-[11px] font-black">تفاصيل كل حمام</p>
            {r.bathrooms.map((x) => (
              <p key={x.name + x.areaM2} className="text-gray-300 text-[11px] font-bold">
                • {x.name} ({SYS[x.system]}): {f1(x.areaM2)} م²، مواسير {f1(x.pipesExact)}، تيهات {x.tees}، كيعان بسن {x.threadedElbows}، صرف 2 بوصة {x.drain2} و4 بوصة {x.drain4}
              </p>
            ))}
            {r.kitchen && <p className="text-gray-300 text-[11px] font-bold">• المطبخ: مواسير 3.5، تيهات 5، كيعان بسن 5، محبس 1، بيبة 1</p>}
          </div>

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">طريقة الحساب</p>
            {r.assumptions.map((a) => <p key={a} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {a}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
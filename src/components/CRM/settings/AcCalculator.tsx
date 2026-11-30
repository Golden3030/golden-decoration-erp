"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { AC_SPECS, computeAc, DEFAULT_AC_OPTIONS, type AcResult, type HpKey } from "@/lib/acPiping";

// حاسبة تأسيس التكييف (مواسير الفريون): لكل جهاز طول المسار والقدرة (تلقائي من مساحة الغرفة أو بإدخالك)، وبتطلع النحاس والعزل والشريط والكنترول والجراب والصرف.

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";

interface UnitRow {
  id: string; name: string; lengthM: string; widthM: string; hp: "auto" | "1.5" | "2.25" | "3" | "4" | "5";
  pipingM: string; drainM: string; verticalM: string; panelM: string; sunny: boolean; floor: boolean;
}
const newId = () => Math.random().toString(36).slice(2, 8);
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const blank = (name: string): UnitRow => ({ id: newId(), name, lengthM: "", widthM: "", hp: "auto", pipingM: "", drainM: "", verticalM: "", panelM: "", sunny: false, floor: false });

export default function AcCalculator() {
  const D = DEFAULT_AC_OPTIONS;
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [showAdv, setShowAdv] = useState(false);
  const [btu, setBtu] = useState(String(D.btuPerM2));
  const [bandage, setBandage] = useState(String(D.bandageMPerRoll));
  const [extra, setExtra] = useState(String(D.extraPipeM));
  const [controlExtra, setControlExtra] = useState(String(D.controlExtraM));
  const [drainLen, setDrainLen] = useState(String(D.drainPipeLenM));
  const [electrical, setElectrical] = useState(false);
  const [result, setResult] = useState<AcResult | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResult(null);
  const patch = (id: string, v: Partial<UnitRow>) => { setUnits((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x))); touch(); };

  function loadExample() {
    setUnits([{ ...blank("ريسبشن"), lengthM: "8", widthM: "4", pipingM: "6" }]);
    touch(); setError("");
  }

  function run() {
    setError("");
    const input = units.map((x) => ({
      name: x.name || "جهاز",
      areaM2: num(x.lengthM) > 0 && num(x.widthM) > 0 ? num(x.lengthM) * num(x.widthM) : undefined,
      manualHp: x.hp === "auto" ? undefined : (Number(x.hp) as HpKey),
      pipingM: num(x.pipingM), drainM: num(x.drainM) || undefined, verticalDiffM: x.verticalM ? num(x.verticalM) : undefined,
      sunny: x.sunny, floorRouted: x.floor, panelDistM: num(x.panelM) || undefined
    })).filter((x) => x.pipingM > 0);
    if (input.length === 0) { setError("أضف جهاز واحد على الأقل بطول المسار (م)."); setResult(null); return; }
    if (![btu, bandage, extra, controlExtra, drainLen].every((v) => num(v) > 0)) { setError("المعدلات لازم تكون أكبر من صفر."); setResult(null); return; }
    setResult(computeAc(input, {
      btuPerM2: num(btu), bandageMPerRoll: num(bandage), extraPipeM: num(extra), controlExtraM: num(controlExtra), drainPipeLenM: num(drainLen), includeElectrical: electrical
    }));
  }

  const field = (label: string, value: string, set: (v: string) => void, extraCls = "") => (
    <div className={extraCls}><label className={labelClass}>{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => { set(clean(e.target.value)); touch(); }} className={inputClass} /></div>
  );
  const r = result;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-2">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة تأسيس التكييف (مواسير الفريون)</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          لكل تكييف اكتب أبعاد الغرفة (لاقتراح القدرة) أو اختار القدرة، وطول المسار من الوحدة الداخلية للخارجية. هتطلع النحاس السائل والسحب والعزل والشريط وكابل الكنترول والجراب والصرف.
        </p>
        <GhostButton onClick={loadExample}>جرّب مثال: ريسبشن 4 × 8 م، مسار 6 م</GhostButton>
      </div>

      <div className="space-y-3">
        {units.length === 0 && <p className="text-gray-500 text-xs font-bold">لسه مفيش تكييفات. أضف جهاز أو جرّب المثال.</p>}
        {units.map((x) => (
          <div key={x.id} className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
            <div className="flex items-end gap-2">
              <div className="flex-1"><label className={labelClass}>اسم الغرفة</label><input type="text" value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} className={inputClass} /></div>
              <button type="button" aria-label="حذف الجهاز" onClick={() => { setUnits((p) => p.filter((y) => y.id !== x.id)); touch(); }} className="h-10 w-10 shrink-0 rounded-lg border border-rose-500/40 text-rose-300 flex items-center justify-center"><Trash2 size={14} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {field("طول الغرفة (م)", x.lengthM, (v) => patch(x.id, { lengthM: v }))}
              {field("عرض الغرفة (م)", x.widthM, (v) => patch(x.id, { widthM: v }))}
              <div className="col-span-2">
                <label className={labelClass}>القدرة</label>
                <select value={x.hp} onChange={(e) => patch(x.id, { hp: e.target.value as UnitRow["hp"] })} className={inputClass}>
                  <option value="auto">تلقائي حسب مساحة الغرفة</option>
                  {(Object.keys(AC_SPECS) as unknown as HpKey[]).map((k) => <option key={k} value={String(k)}>{AC_SPECS[k].label}</option>)}
                </select>
              </div>
              {field("طول المسار (م)", x.pipingM, (v) => patch(x.id, { pipingM: v }))}
              {field("طول الصرف (م) اختياري", x.drainM, (v) => patch(x.id, { drainM: v }))}
              {field("فرق الارتفاع (م) اختياري", x.verticalM, (v) => patch(x.id, { verticalM: v }))}
              {electrical && field("بعد اللوحة (م) لسلك الكهرباء", x.panelM, (v) => patch(x.id, { panelM: v }))}
            </div>
            <ToggleSwitch checked={x.sunny} onChange={(v) => patch(x.id, { sunny: v })} label="دور أخير أو واجهة مشمسة (+25% على المساحة)" className="w-full" />
            <ToggleSwitch checked={x.floor} onChange={(v) => patch(x.id, { floor: v })} label="المواسير هتتمدد في الأرضية (خرطوم جراب)" className="w-full" />
          </div>
        ))}
        <GoldButton toggle active={false} onClick={() => { setUnits((p) => [...p, blank(`تكييف ${p.length + 1}`)]); touch(); }}><Plus size={14} /> إضافة تكييف</GoldButton>
      </div>

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <ToggleSwitch checked={electrical} onChange={(v) => { setElectrical(v); touch(); }} label="إدراج سلك وقاطع كهرباء التكييف هنا (اقفلها لو محسوبين في حاسبة الكهرباء)" className="w-full" />
        <ToggleSwitch checked={showAdv} onChange={setShowAdv} label="إظهار المعدلات والإعدادات" className="w-full" />
        {showAdv && (
          <div className="grid grid-cols-2 gap-2">
            {field("BTU لكل م² (للتحقق) 800 إلى 1000", btu, setBtu)}
            {field("زيادة النحاس للرباط (م)", extra, setExtra)}
            {field("لفة شريط لكل (م) 4 إلى 5", bandage, setBandage)}
            {field("زيادة الكنترول (م)", controlExtra, setControlExtra)}
            {field("طول ماسورة الصرف (م)", drainLen, setDrainLen, "col-span-2")}
          </div>
        )}
      </div>

      <GoldButton size="lg" className="w-full" onClick={run}>احسب</GoldButton>
      {error && <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 text-rose-300 text-xs font-bold">{error}</div>}

      {r && (
        <div className="space-y-4">
          <div className="bg-[#020B1C] border border-[#D4AF37]/50 rounded-xl p-4 space-y-2">
            <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">قائمة المشتريات (إجمالي كل الأجهزة)</h4>
            {([
              ...r.totals.copper.map((c) => [`ماسورة نحاس ${c.role} ${c.inch}"`, `${f1(c.lengthM)} م`]),
              ...r.totals.insulation.map((c) => [`عزل أرمافليكس ${c.inch}"`, `${f1(c.lengthM)} م`]),
              ["شريط تغليف PVC (باندج)", `${r.totals.bandageRolls} لفة`],
              ["كابل كنترول ترموستات مرن (5 أو 7 طرف × 1.5 مم)", `${f1(r.totals.controlCableM)} م`],
              ...(r.totals.sleeveM > 0 ? [["خرطوم جراب حماية 2 بوصة (للأرضية)", `${f1(r.totals.sleeveM)} م`]] : []),
              ["ماسورة صرف PVC 3/4 بوصة (25 مم)", `${r.totals.drainPipes} ماسورة`],
              ...r.totals.breakers.map((b) => [`قاطع ${b.amp} أمبير (سلك ${b.wireMm} مم)`, `${b.count}`]),
              ...r.totals.wireM.map((w) => [`سلك ${w.mm} مم (3 فردات + 15%)`, `${f1(w.lengthM)} م`])
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          {r.warnings.map((w) => (
            <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
          ))}

          {r.units.map((x) => (
            <div key={x.name} className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
              <p className="text-white font-black text-xs">{x.name}: {x.spec.label}{x.hpAuto ? " (مقترحة)" : ""}</p>
              <p className="text-gray-400 text-[11px] font-bold">
                أقطار النحاس {x.spec.liquidInch} بوصة سائل × {x.spec.gasInch} بوصة سحب، سمك الجدار {x.spec.wallMm} مم
              </p>
              <p className="text-gray-400 text-[11px] font-bold">
                نحاس {f1(x.copperEachM)} م لكل ماسورة، عزل {f1(x.insulationTotalM)} م، شريط {x.bandageRolls} لفة، كنترول {f1(x.controlCableM)} م، صرف {x.drainPipes} ماسورة{x.sleeveM > 0 ? `، جراب ${f1(x.sleeveM)} م` : ""}
              </p>
              {x.needBtuLow !== null && (
                <p className="text-gray-500 text-[10px] font-bold">
                  الاحتياج {Math.round(x.needBtuLow).toLocaleString("en-US")} إلى {Math.round(x.needBtuHigh ?? 0).toLocaleString("en-US")} BTU، والجهاز {x.spec.btu.toLocaleString("en-US")} BTU
                </p>
              )}
            </div>
          ))}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">طريقة الحساب</p>
            {[
              "نحاس: (طول المسار + 1.5 م) لكل ماسورة، قطعة واحدة بدون لحام مدفون. عزل: نفس الطول لكل ماسورة (يعني × 2 للجهاز).",
              "شريط التغليف لفة لكل 4 إلى 5 م، وبيتحسب على إجمالي الأطوال. كابل الكنترول: طول المسار + 2 م (سيب 50 سم زيادة عند كل طرف).",
              "خرطوم الجراب (1.5 أو 2 بوصة) بطول المسار، بس لو المواسير في الأرضية. الصرف: ماسورة PVC 3/4 بوصة (25 مم) بميل لا يقل عن 1 سم/م لأقرب بيبة أو منور.",
              "القدرة المقترحة بمساحة الغرفة: 15 م² = 1.5 حصان، حتى 22 = 2.25، حتى 32 = 3، حتى 42 = 4، وأكتر = 5. بتتقارن بـ 800 إلى 1000 BTU/م² وبيظهر تحذير لو الجهاز أقل."
            ].map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">اشتراطات الاستلام الهندسي</p>
            {[
              "ممنوع اللحام داخل الحائط: ماسورة النحاس قطعة واحدة متصلة من الوحدة الداخلية للخارجية.",
              "الكبس بغاز النيتروجين الجاف 300 إلى 350 PSI قبل قفل المحارة أو السيراميك، وعداد الضغط راكب 24 ساعة.",
              "تقفيل أطراف النحاس (لحام أو شريط محكم) لمنع دخول الأتربة والرطوبة والأسمنت.",
              "طول مسار الفريون لا يتجاوز 15 إلى 20 م، وفرق الارتفاع الرأسي بين الوحدتين لا يزيد عن 7 إلى 10 م."
            ].map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
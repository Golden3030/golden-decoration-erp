"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { computeMasis, DEFAULT_MASIS, masisAreaFromApartment, type MasisKind, type MasisResult } from "@/lib/masisCalc";

// حاسبة المصيص (الدهارة) للأسقف: شاشة منفصلة عن المحارة. جبس مصيص، أسمنت أبيض، أديبوند 65، وجير مطفي اختياري.
// وضعين: بمساحة الشقة (مصيص كامل 0.85 أو غرف فقط 0.55)، أو بالغرف وأبعادها.

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";

type Mode = "quick" | "precise";
interface RoomRow { id: string; name: string; lengthM: string; widthM: string }
const newId = () => Math.random().toString(36).slice(2, 8);
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

export default function MasisCalculator() {
  const D = DEFAULT_MASIS;
  const [mode, setMode] = useState<Mode>("quick");
  const [area, setArea] = useState("");
  const [kind, setKind] = useState<MasisKind>("full");
  const [customFactor, setCustomFactor] = useState("0.7");
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [lime, setLime] = useState(false);
  const [showAdv, setShowAdv] = useState(false);
  const [bagKg, setBagKg] = useState(String(D.bagKg));
  const [coverage, setCoverage] = useState(String(D.coveragePerBagM2));
  const [whiteKg, setWhiteKg] = useState(String(D.whiteCementBagKg));
  const [whiteRatio, setWhiteRatio] = useState(String(D.whiteCementPerMasisBags));
  const [adibond, setAdibond] = useState(String(D.adibondLPerM2));
  const [jerry, setJerry] = useState("5");
  const [result, setResult] = useState<MasisResult | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResult(null);
  const patch = (id: string, v: Partial<RoomRow>) => { setRooms((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x))); touch(); };

  function loadExample() {
    if (mode === "quick") { setArea("100"); setKind("full"); }
    else {
      setRooms([
        { id: newId(), name: "غرفة نوم 1", lengthM: "4", widthM: "3" },
        { id: newId(), name: "غرفة نوم 2", lengthM: "3.5", widthM: "3.5" },
        { id: newId(), name: "طرقة", lengthM: "4", widthM: "1.2" }
      ]);
    }
    touch(); setError("");
  }

  function run() {
    setError("");
    let masisArea = 0;
    if (mode === "quick") {
      if (!(num(area) > 0)) { setError("اكتب مساحة الشقة بالمتر المربع."); setResult(null); return; }
      masisArea = masisAreaFromApartment(num(area), kind, num(customFactor));
    } else {
      masisArea = rooms.reduce((s, r) => s + (num(r.lengthM) > 0 && num(r.widthM) > 0 ? num(r.lengthM) * num(r.widthM) : 0), 0);
      if (!(masisArea > 0)) { setError("أضف غرفة واحدة على الأقل بطولها وعرضها."); setResult(null); return; }
    }
    if (![bagKg, coverage, whiteKg, whiteRatio, adibond, jerry].every((v) => num(v) > 0)) { setError("كل المعدلات لازم تكون أكبر من صفر."); setResult(null); return; }
    setResult(computeMasis({
      ...D, areaM2: masisArea, bagKg: num(bagKg), coveragePerBagM2: num(coverage), whiteCementBagKg: num(whiteKg),
      whiteCementPerMasisBags: num(whiteRatio), adibondLPerM2: num(adibond), jerrycanL: num(jerry), includeLime: lime
    }));
  }

  const field = (label: string, value: string, set: (v: string) => void, extra = "") => (
    <div className={extra}><label className={labelClass}>{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => { set(clean(e.target.value)); touch(); }} className={inputClass} /></div>
  );
  const r = result;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة المصيص (الدهارة) للأسقف</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          جبس مصيص وأسمنت أبيض وأديبوند 65 لأسقف المصيص. تقدر تحسبها بمساحة الشقة أو بالغرف وأبعادها. الجير المطفي اختياري.
        </p>
        <SegmentedTabs size="sm" ariaLabel="وضع الحساب" value={mode} onChange={(m) => { setMode(m); touch(); }} options={[{ key: "quick", label: "تقدير سريع (مساحة الشقة)" }, { key: "precise", label: "بالغرف والأبعاد" }]} />
        <GhostButton onClick={loadExample}>{mode === "quick" ? "جرّب مثال: شقة 100 م² مصيص كامل" : "جرّب مثال: غرفتين وطرقة"}</GhostButton>
      </div>

      {mode === "quick" ? (
        <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
          {field("مساحة الشقة (م²)", area, setArea)}
          <SegmentedTabs size="sm" ariaLabel="نوع المصيص" value={kind} onChange={(k) => { setKind(k); touch(); }} options={[{ key: "full", label: "مصيص كامل × 0.85" }, { key: "rooms", label: "غرف فقط × 0.55" }, { key: "custom", label: "معامل تاني" }]} />
          {kind === "custom" && field("المعامل", customFactor, setCustomFactor)}
          <p className="text-gray-500 text-[10px] font-bold">مصيص كامل بخصم الحمام والمطبخ. غرف فقط (باقة Silver) بخصم الريسبشن (جبس بورد) والحمام والمطبخ.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rooms.length === 0 && <p className="text-gray-500 text-xs font-bold">لسه مفيش غرف. أضف غرفة أو جرّب المثال.</p>}
          {rooms.map((x) => (
            <div key={x.id} className="grid grid-cols-[1fr_5rem_5rem_auto] gap-2 items-end">
              <div><label className={labelClass}>الاسم</label><input type="text" value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>الطول (م)</label><input type="text" inputMode="decimal" value={x.lengthM} onChange={(e) => patch(x.id, { lengthM: clean(e.target.value) })} className={inputClass} /></div>
              <div><label className={labelClass}>العرض (م)</label><input type="text" inputMode="decimal" value={x.widthM} onChange={(e) => patch(x.id, { widthM: clean(e.target.value) })} className={inputClass} /></div>
              <button type="button" aria-label="حذف الغرفة" onClick={() => { setRooms((p) => p.filter((y) => y.id !== x.id)); touch(); }} className="h-10 w-10 rounded-lg border border-rose-500/40 text-rose-300 flex items-center justify-center"><Trash2 size={14} /></button>
            </div>
          ))}
          <GoldButton toggle active={false} onClick={() => { setRooms((p) => [...p, { id: newId(), name: `غرفة ${p.length + 1}`, lengthM: "", widthM: "" }]); touch(); }}><Plus size={14} /> إضافة غرفة</GoldButton>
          <p className="text-gray-500 text-[10px] font-bold">مساحة سقف كل غرفة = الطول × العرض. ضيف بس الغرف اللي سقفها مصيص.</p>
        </div>
      )}

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <ToggleSwitch checked={lime} onChange={(v) => { setLime(v); touch(); }} label="جير مطفي (سلطاني) لإبطاء الشك (اختياري)" className="w-full" />
        <ToggleSwitch checked={showAdv} onChange={setShowAdv} label="إظهار المعدلات والإعدادات" className="w-full" />
        {showAdv && (
          <div className="grid grid-cols-2 gap-2">
            {field("شكارة المصيص (كجم)", bagKg, setBagKg)}
            {field("الشكارة تفرد (م²) 7 إلى 8", coverage, setCoverage)}
            {field("شكارة الأسمنت الأبيض (كجم)", whiteKg, setWhiteKg)}
            {field("شكاير مصيص لكل شكارة أبيض", whiteRatio, setWhiteRatio)}
            {field("أديبوند (لتر/م²)", adibond, setAdibond)}
            <div>
              <label className={labelClass}>جركن الأديبوند (لتر)</label>
              <select value={jerry} onChange={(e) => { setJerry(e.target.value); touch(); }} className={inputClass}>
                <option value="5">5 لتر</option><option value="20">20 لتر</option>
              </select>
            </div>
          </div>
        )}
      </div>

      <GoldButton size="lg" className="w-full" onClick={run}>احسب</GoldButton>
      {error && <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 text-rose-300 text-xs font-bold">{error}</div>}

      {r && (
        <div className="space-y-4">
          <div className="bg-[#020B1C] border border-[#D4AF37]/50 rounded-xl p-4 space-y-2">
            <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">الكميات المطلوبة</h4>
            {([
              ["مساحة المصيص", `${f1(r.areaM2)} م²`],
              ["جبس مصيص", `${r.masisBags} شكارة (${r.masisKg} كجم)`],
              ["أسمنت أبيض", `${r.whiteCementBags} شكارة`],
              ["أديبوند 65", `${r.adibondL} لتر = ${r.adibondJerrycans} جركن`],
              ...(lime ? [["جير مطفي (سلطاني)", `${r.limeBags} شكارة`]] : [])
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          {r.warnings.map((w) => (
            <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
          ))}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">طريقة الحساب</p>
            {r.assumptions.map((a) => <p key={a} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {a}</p>)}
          </div>

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">اشتراطات استلام المصيص</p>
            {[
              "تخشين أو دهان السقف الخرساني: ممنوع فرد المصيص مباشرة على خرسانة ناعمة (نجارة كونتر) من غير دهانها بمادة رابطة (أديبوند) أو طرطشة خفيفة، وإلا المصيص هيقع بالكامل بعد كده.",
              "قبل الدهانات: عزل السقف المصيص بسيلر مائي عالي الجودة (أو سيلر حراري/سينتون لو المصيص ضعيف) قبل سحب المعجون، عشان الدهان ما يتقشرش."
            ].map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
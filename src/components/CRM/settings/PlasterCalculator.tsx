"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import {
  computePlaster, computePlasterPrecise, DEFAULT_HEIGHT_M, DEFAULT_PLASTER,
  type PlasterInput, type PlasterResult, type PlasterRoomResult
} from "@/lib/plasterCalc";

// حاسبة المحارة (طرطشة + ضهارة): وضعين: تقدير سريع بمساحة الشقة، وقياس دقيق بالغرف والأبعاد (محيط × ارتفاع ناقص الفتحات).
// بتطلع الأسمنت والرمل وزوايا الفريسبو وشبك الفايبر والأديبوند.

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";

type Mode = "quick" | "precise";
interface RoomRow { id: string; name: string; lengthM: string; widthM: string; heightM: string; doors: string; windows: string; ceiling: boolean }
const newId = () => Math.random().toString(36).slice(2, 8);
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const f2 = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US");
const blank = (name: string): RoomRow => ({ id: newId(), name, lengthM: "", widthM: "", heightM: "", doors: "1", windows: "0", ceiling: true });

export default function PlasterCalculator() {
  const D = DEFAULT_PLASTER;
  const [mode, setMode] = useState<Mode>("quick");
  const [area, setArea] = useState("");
  const [height, setHeight] = useState(String(DEFAULT_HEIGHT_M));
  const [ceilings, setCeilings] = useState(true);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [doorW, setDoorW] = useState("0.9");
  const [doorH, setDoorH] = useState("2.1");
  const [winW, setWinW] = useState("1.2");
  const [winH, setWinH] = useState("1.2");
  const [showAdv, setShowAdv] = useState(false);
  const [wallFactor, setWallFactor] = useState(String(D.wallFactor));
  const [ceilFactor, setCeilFactor] = useState(String(D.ceilingFactor));
  const [thickness, setThickness] = useState(String(D.thicknessCm));
  const [cement, setCement] = useState(String(D.cementKgPerM2));
  const [sand, setSand] = useState(String(D.sandM3PerM2));
  const [frisbo, setFrisbo] = useState(String(D.frisboMPerM2));
  const [mesh, setMesh] = useState(String(D.meshMPerM2));
  const [adibond, setAdibond] = useState(String(D.adibondLPerM2));
  const [concrete, setConcrete] = useState("");
  const [result, setResult] = useState<(PlasterResult & { rooms?: PlasterRoomResult[]; apartmentAreaUsedM2?: number }) | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResult(null);
  const patch = (id: string, v: Partial<RoomRow>) => { setRooms((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x))); touch(); };

  function loadExample() {
    if (mode === "quick") {
      setArea("100"); setHeight("2.8"); setCeilings(true);
    } else {
      setRooms([
        { id: newId(), name: "صالة", lengthM: "5", widthM: "4", heightM: "", doors: "1", windows: "1", ceiling: true },
        { id: newId(), name: "حمام", lengthM: "3", widthM: "2", heightM: "", doors: "1", windows: "0", ceiling: false }
      ]);
      setDoorW("0.9"); setDoorH("2.1"); setWinW("1.5"); setWinH("1.2");
    }
    touch(); setError("");
  }

  function run() {
    setError("");
    const base: PlasterInput = {
      ...D, wallFactor: num(wallFactor), ceilingFactor: num(ceilFactor), includeCeilings: ceilings, thicknessCm: num(thickness),
      cementKgPerM2: num(cement), sandM3PerM2: num(sand), frisboMPerM2: num(frisbo), meshMPerM2: num(mesh), adibondLPerM2: num(adibond),
      concreteAreaM2: num(concrete) || undefined, ceilingHeightM: mode === "quick" ? num(height) || undefined : undefined
    };
    if (![wallFactor, ceilFactor, thickness, cement, sand].every((v) => num(v) > 0)) { setError("المعاملات والسمك لازم يكونوا أكبر من صفر."); setResult(null); return; }
    if (mode === "quick") {
      if (!(num(area) > 0)) { setError("اكتب مساحة الشقة بالمتر المربع."); setResult(null); return; }
      setResult(computePlaster({ ...base, apartmentAreaM2: num(area) }));
    } else {
      const valid = rooms.filter((r) => num(r.lengthM) > 0 && num(r.widthM) > 0);
      if (valid.length === 0) { setError("أضف غرفة واحدة على الأقل بطولها وعرضها."); setResult(null); return; }
      setResult(computePlasterPrecise(
        valid.map((r) => ({
          name: r.name || "غرفة", lengthM: num(r.lengthM), widthM: num(r.widthM), heightM: num(r.heightM) || num(height) || undefined,
          doors: Math.floor(num(r.doors)), doorWM: num(doorW), doorHM: num(doorH), windows: Math.floor(num(r.windows)), windowWM: num(winW), windowHM: num(winH),
          plasterCeiling: r.ceiling
        })),
        base, num(area) || undefined
      ));
    }
  }

  const field = (label: string, value: string, set: (v: string) => void, extra = "") => (
    <div className={extra}><label className={labelClass}>{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => { set(clean(e.target.value)); touch(); }} className={inputClass} /></div>
  );
  const r = result;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة المحارة</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          التقدير السريع بمساحة الشقة بس، أو القياس الدقيق بالغرف والأبعاد (محيط الغرفة × الارتفاع ناقص الفتحات). بتطلع الأسمنت والرمل وزوايا الفريسبو وشبك الفايبر والأديبوند.
        </p>
        <SegmentedTabs size="sm" ariaLabel="وضع الحساب" value={mode} onChange={(m) => { setMode(m); touch(); }} options={[{ key: "quick", label: "تقدير سريع (مساحة الشقة)" }, { key: "precise", label: "قياس دقيق (غرف وأبعاد)" }]} />
        <GhostButton onClick={loadExample}>{mode === "quick" ? "جرّب مثال: شقة 100 م²" : "جرّب مثال: صالة 4×5 + حمام 2×3"}</GhostButton>
      </div>

      {mode === "quick" ? (
        <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {field("مساحة الشقة (م²)", area, setArea)}
            {field("ارتفاع السقف (م)", height, setHeight)}
          </div>
          <ToggleSwitch checked={ceilings} onChange={(v) => { setCeilings(v); touch(); }} label="الأسقف بمحارة (بخصم الحمامات والمطبخ)" className="w-full" />
          <p className="text-gray-500 text-[10px] font-bold">معامل الحوائط {wallFactor} مبني على ارتفاع 2.8 م، وبيتعدل بنسبة الارتفاع.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
            <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">الارتفاع والفتحات</h4>
            <div className="grid grid-cols-2 gap-2">
              {field("الارتفاع الافتراضي (م)", height, setHeight, "col-span-2")}
              {field("عرض الباب (م)", doorW, setDoorW)}
              {field("ارتفاع الباب (م)", doorH, setDoorH)}
              {field("عرض الشباك (م)", winW, setWinW)}
              {field("ارتفاع الشباك (م)", winH, setWinH)}
              {field("مساحة الشقة للإكسسوارات (م²) اختياري", area, setArea, "col-span-2")}
            </div>
          </div>
          {rooms.length === 0 && <p className="text-gray-500 text-xs font-bold">لسه مفيش غرف. أضف غرفة أو جرّب المثال.</p>}
          {rooms.map((x) => (
            <div key={x.id} className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
              <div className="flex items-end gap-2">
                <div className="flex-1"><label className={labelClass}>اسم الغرفة</label><input type="text" value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} className={inputClass} /></div>
                <button type="button" aria-label="حذف الغرفة" onClick={() => { setRooms((p) => p.filter((y) => y.id !== x.id)); touch(); }} className="h-10 w-10 shrink-0 rounded-lg border border-rose-500/40 text-rose-300 flex items-center justify-center"><Trash2 size={14} /></button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {field("الطول (م)", x.lengthM, (v) => patch(x.id, { lengthM: v }))}
                {field("العرض (م)", x.widthM, (v) => patch(x.id, { widthM: v }))}
                {field("الارتفاع (م)", x.heightM, (v) => patch(x.id, { heightM: v }))}
                {field("أبواب", x.doors, (v) => patch(x.id, { doors: v }))}
                {field("شبابيك", x.windows, (v) => patch(x.id, { windows: v }))}
              </div>
              <ToggleSwitch checked={x.ceiling} onChange={(v) => patch(x.id, { ceiling: v })} label="السقف بمحارة (اقفلها لو جبس بورد)" className="w-full" />
            </div>
          ))}
          <GoldButton toggle active={false} onClick={() => { setRooms((p) => [...p, blank(`غرفة ${p.length + 1}`)]); touch(); }}><Plus size={14} /> إضافة غرفة</GoldButton>
        </div>
      )}

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <ToggleSwitch checked={showAdv} onChange={setShowAdv} label="إظهار المعدلات والإعدادات" className="w-full" />
        {showAdv && (
          <div className="grid grid-cols-2 gap-2">
            {mode === "quick" && field("معامل الحوائط 2.4 إلى 2.6", wallFactor, setWallFactor)}
            {mode === "quick" && field("معامل الأسقف", ceilFactor, setCeilFactor)}
            {field("سمك المحارة (سم)", thickness, setThickness)}
            {field("أسمنت (كجم/م²) 11 إلى 12.5", cement, setCement)}
            {field("رمل (م³/م²) 0.025 إلى 0.028", sand, setSand)}
            {field("فريسبو (م لكل م² شقة)", frisbo, setFrisbo)}
            {field("شبك فايبر (م لكل م² شقة)", mesh, setMesh)}
            {field("أديبوند (لتر لكل م² محارة)", adibond, setAdibond)}
            {field("مساحة الخرسانة للأديبوند (م²) اختياري", concrete, setConcrete, "col-span-2")}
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
              ["مساحة الحوائط", `${f1(r.wallAreaM2)} م²`],
              ["مساحة الأسقف", `${f1(r.ceilingAreaM2)} م²`],
              ["إجمالي المحارة", `${f1(r.plasterAreaM2)} م²`],
              ["أسمنت", `${f1(r.cementKg)} كجم = ${r.cementBags} شكارة`],
              ["رمل", `${f2(r.sandM3)} م³`],
              ["زوايا فريسبو", `${f1(r.frisboM)} م = ${r.frisboBars} عود (3 م)`],
              ["شبك فايبر عرض 20 سم", `${f1(r.meshM)} م = ${r.meshRolls} لفة (50 م)`],
              ["أديبوند 65", `${f1(r.adibondL)} لتر = ${r.adibondJerrycans} جركن (20 لتر)`]
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          {r.warnings.map((w) => (
            <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
          ))}

          {r.rooms && r.rooms.length > 0 && (
            <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
              <p className="text-[#D4AF37] text-[11px] font-black">تفاصيل كل غرفة</p>
              {r.rooms.map((x) => (
                <p key={x.name} className="text-gray-300 text-[11px] font-bold">
                  • {x.name}: محيط {f1(x.perimeterM)} م × ارتفاع = {f1(x.grossWallsM2)} م²، فتحات {f1(x.openingsM2)}، صافي حوائط {f1(x.wallsM2)} م²، سقف {f1(x.ceilingM2)} م²
                </p>
              ))}
            </div>
          )}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">طريقة الحساب</p>
            {r.assumptions.map((a) => <p key={a} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {a}</p>)}
          </div>

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">شروط استلام المحارة</p>
            {[
              "الطرطشة المسمارية: رش الحوائط بالماء قبل الطرطشة، وتكون الطرطشة خشنة بتغطي 100% من السطح، وتتروي بالماء يومين قبل عمل البُؤج.",
              "تربيع الحمامات والمطبخ: التأكد من تعامد الزوايا (90 درجة) بالزاوية الحديد، عشان ما تظهرش شطرات في السيراميك.",
              "استقامة الحوائط: مراجعة الحيطة بالقدة الألومنيوم (2 أو 3 م) رأسي وأفقي ومائل، والتفاوت لا يزيد عن 2 إلى 3 مم.",
              "زوايا الفريسبو بتتثبت بمونة أسمنتية فقط، ويُمنع الجبس تماماً."
            ].map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
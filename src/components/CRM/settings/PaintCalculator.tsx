"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { computePaint, DEFAULT_PAINT, paintAreasFromRooms, PAINT_QUICK_FACTOR, type PaintResult, type PaintRoomResult, type PuttyCoats } from "@/lib/paintCalc";

// حاسبة الدهانات والمعجون: سيلر مائي، معجون (2 أو 3 سكاكين)، بطانة، دهان نهائي، صنفرة وأدوات.
// وضعين: تقدير سريع بمساحة الشقة (× 3.2 إلى 3.4)، وقياس دقيق بالغرف (حوائط وأسقف صافية).

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";

type Mode = "quick" | "precise";
interface RoomRow { id: string; name: string; lengthM: string; widthM: string; heightM: string; doors: string; windows: string; walls: boolean; ceiling: boolean }
const newId = () => Math.random().toString(36).slice(2, 8);
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const blank = (name: string): RoomRow => ({ id: newId(), name, lengthM: "", widthM: "", heightM: "", doors: "1", windows: "0", walls: true, ceiling: true });
const pack = (p: { buckets: number; gallons: number } | null, bucketL: string) =>
  !p ? "" : `${p.buckets} بستلة (${bucketL})${p.gallons > 0 ? ` + ${p.gallons} جالون` : ""}`;

export default function PaintCalculator() {
  const D = DEFAULT_PAINT;
  const [mode, setMode] = useState<Mode>("quick");
  const [apartment, setApartment] = useState("");
  const [factor, setFactor] = useState(String(PAINT_QUICK_FACTOR));
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [height, setHeight] = useState("2.8");
  const [doorW, setDoorW] = useState("0.9");
  const [doorH, setDoorH] = useState("2.1");
  const [winW, setWinW] = useState("1.2");
  const [winH, setWinH] = useState("1.2");
  const [coats, setCoats] = useState<"2" | "3">("3");
  const [sealer, setSealer] = useState(true);
  const [primer, setPrimer] = useState(true);
  const [gallon, setGallon] = useState(false);
  const [showAdv, setShowAdv] = useState(false);
  const [rates, setRates] = useState({
    sealerBucketCov: String(D.sealerBucketCov), sealerGallonCov: String(D.sealerGallonCov), puttyCov3: String(D.puttyCov3), puttyCov2: String(D.puttyCov2),
    primerBucketCov: String(D.primerBucketCov), primerGallonCov: String(D.primerGallonCov), finalBucketCov: String(D.finalBucketCov), sandpaperM2: String(D.sandpaperM2)
  });
  const [result, setResult] = useState<(PaintResult & { rooms?: PaintRoomResult[]; wallsM2?: number; ceilingsM2?: number; extraWarnings?: string[] }) | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResult(null);
  const patch = (id: string, v: Partial<RoomRow>) => { setRooms((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x))); touch(); };

  function loadExample() {
    if (mode === "quick") setApartment("100");
    else {
      setRooms([
        { id: newId(), name: "صالة", lengthM: "5", widthM: "4", heightM: "", doors: "1", windows: "1", walls: true, ceiling: true },
        { id: newId(), name: "غرفة", lengthM: "4", widthM: "3", heightM: "", doors: "1", windows: "1", walls: true, ceiling: true },
        { id: newId(), name: "حمام", lengthM: "3", widthM: "2", heightM: "", doors: "1", windows: "0", walls: false, ceiling: true }
      ]);
      setWinW("1.5"); setWinH("1.2");
    }
    touch(); setError("");
  }

  function run() {
    setError("");
    const rate = (k: keyof typeof rates) => num(rates[k]);
    if (!Object.values(rates).every((v) => num(v) > 0)) { setError("كل معدلات الفرد لازم تكون أكبر من صفر."); setResult(null); return; }
    const base = {
      ...D, puttyCoats: Number(coats) as PuttyCoats, includeSealer: sealer, includePrimer: primer, gallonForRemainder: gallon,
      sealerBucketCov: rate("sealerBucketCov"), sealerGallonCov: rate("sealerGallonCov"), puttyCov3: rate("puttyCov3"), puttyCov2: rate("puttyCov2"),
      primerBucketCov: rate("primerBucketCov"), primerGallonCov: rate("primerGallonCov"), finalBucketCov: rate("finalBucketCov"), sandpaperM2: rate("sandpaperM2")
    };
    if (mode === "quick") {
      if (!(num(apartment) > 0) || !(num(factor) > 0)) { setError("اكتب مساحة الشقة والمعامل."); setResult(null); return; }
      setResult(computePaint({ ...base, areaM2: num(apartment) * num(factor) }));
    } else {
      const valid = rooms.filter((r) => num(r.lengthM) > 0 && num(r.widthM) > 0);
      if (valid.length === 0) { setError("أضف غرفة واحدة على الأقل بطولها وعرضها."); setResult(null); return; }
      const a = paintAreasFromRooms(valid.map((r) => ({
        name: r.name || "غرفة", lengthM: num(r.lengthM), widthM: num(r.widthM), heightM: num(r.heightM) || num(height) || undefined,
        doors: Math.floor(num(r.doors)), doorWM: num(doorW), doorHM: num(doorH), windows: Math.floor(num(r.windows)), windowWM: num(winW), windowHM: num(winH),
        paintWalls: r.walls, paintCeiling: r.ceiling
      })));
      setResult({ ...computePaint({ ...base, areaM2: a.wallsM2 + a.ceilingsM2 }), rooms: a.rooms, wallsM2: a.wallsM2, ceilingsM2: a.ceilingsM2, extraWarnings: a.warnings });
    }
  }

  const field = (label: string, value: string, set: (v: string) => void, extra = "") => (
    <div className={extra}><label className={labelClass}>{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => { set(clean(e.target.value)); touch(); }} className={inputClass} /></div>
  );
  const rateField = (label: string, k: keyof typeof rates, extra = "") => field(label, rates[k], (v) => setRates((p) => ({ ...p, [k]: v })), extra);
  const r = result;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة الدهانات والمعجون</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          سيلر مائي، معجون (2 أو 3 سكاكين)، بطانة، دهان نهائي، صنفرة وأدوات. تقدير سريع بمساحة الشقة، أو قياس دقيق بالغرف (حوائط وأسقف صافية).
        </p>
        <SegmentedTabs size="sm" ariaLabel="وضع الحساب" value={mode} onChange={(m) => { setMode(m); touch(); }} options={[{ key: "quick", label: "تقدير سريع (مساحة الشقة)" }, { key: "precise", label: "قياس دقيق (غرف)" }]} />
        <GhostButton onClick={loadExample}>{mode === "quick" ? "جرّب مثال: شقة 100 م²" : "جرّب مثال: صالة + غرفة + حمام"}</GhostButton>
      </div>

      {mode === "quick" ? (
        <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {field("مساحة الشقة (م²)", apartment, setApartment)}
            {field("معامل المساحة المدهونة 3.2 إلى 3.4", factor, setFactor)}
          </div>
          <p className="text-gray-500 text-[10px] font-bold">المعامل = حوالي 2.5 حوائط + 0.85 أسقف (بخصم الحمامات والمطبخ والفتحات). شقة 100 م² = {f1(100 * (num(factor) || 0))} م².</p>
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
              <ToggleSwitch checked={x.walls} onChange={(v) => patch(x.id, { walls: v })} label="الحوائط بدهان (اقفلها للحمام والمطبخ المتكسيين)" className="w-full" />
              <ToggleSwitch checked={x.ceiling} onChange={(v) => patch(x.id, { ceiling: v })} label="السقف بدهان" className="w-full" />
            </div>
          ))}
          <GoldButton toggle active={false} onClick={() => { setRooms((p) => [...p, blank(`غرفة ${p.length + 1}`)]); touch(); }}><Plus size={14} /> إضافة غرفة</GoldButton>
        </div>
      )}

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">الباقة</h4>
        <SegmentedTabs size="sm" ariaLabel="سكاكين المعجون" value={coats} onChange={(c) => { setCoats(c); touch(); }} options={[{ key: "3", label: "3 سكاكين معجون" }, { key: "2", label: "2 سكينة (اقتصادية)" }]} />
        <ToggleSwitch checked={sealer} onChange={(v) => { setSealer(v); touch(); }} label="سيلر مائي (عازل المحارة)" className="w-full" />
        <ToggleSwitch checked={primer} onChange={(v) => { setPrimer(v); touch(); }} label="بطانة بلاستيك مط" className="w-full" />
        <ToggleSwitch checked={gallon} onChange={(v) => { setGallon(v); touch(); }} label="الباقي في جالون بدل بستلة كاملة (زي جدولك)" className="w-full" />
        <ToggleSwitch checked={showAdv} onChange={setShowAdv} label="إظهار معدلات الفرد" className="w-full" />
        {showAdv && (
          <div className="grid grid-cols-2 gap-2">
            {rateField("سيلر: بستلة 10 لتر تفرد (م²)", "sealerBucketCov")}
            {rateField("سيلر: جالون يفرد (م²)", "sealerGallonCov")}
            {rateField("معجون 3 سكاكين: شكارة 15 كجم (م²)", "puttyCov3")}
            {rateField("معجون 2 سكينة: شكارة (م²)", "puttyCov2")}
            {rateField("بطانة: بستلة 9 لتر تفرد (م²)", "primerBucketCov")}
            {rateField("بطانة: جالون يفرد (م²)", "primerGallonCov")}
            {rateField("دهان نهائي: بستلة 9 لتر وجهين (م²)", "finalBucketCov")}
            {rateField("صنفرة: فرخ لكل (م²)", "sandpaperM2")}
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
              ["المساحة المدهونة", `${f1(r.areaM2)} م²${r.wallsM2 !== undefined ? ` (حوائط ${f1(r.wallsM2)} + أسقف ${f1(r.ceilingsM2 ?? 0)})` : ""}`],
              ...(r.sealer ? [["سيلر مائي", pack(r.sealer, "10 لتر")]] : []),
              [`معجون بلاستيك (${coats} سكاكين)`, `${r.puttyBags} شكارة (15 كجم) = ${r.puttyKg} كجم`],
              ...(r.primer ? [["بطانة بلاستيك مط", pack(r.primer, "9 لتر")]] : []),
              ["دهان نهائي (وجهين)", `${r.finalBuckets} بستلة (9 لتر)`],
              ["ورق صنفرة (120 و180 و220)", `${r.sandpaperSheets} فرخ`],
              ["رولات دهان", `${r.rollers}`],
              ["فرش", `${r.brushes}`],
              ["تيب ورق", `${r.tapeRolls}`]
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          {[...(r.extraWarnings || []), ...r.warnings].map((w) => (
            <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
          ))}

          {r.rooms && r.rooms.length > 0 && (
            <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
              <p className="text-[#D4AF37] text-[11px] font-black">تفاصيل كل غرفة</p>
              {r.rooms.map((x) => <p key={x.name} className="text-gray-300 text-[11px] font-bold">• {x.name}: حوائط {f1(x.wallsM2)} م²، سقف {f1(x.ceilingM2)} م²</p>)}
            </div>
          )}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">طريقة الحساب</p>
            {r.assumptions.map((a) => <p key={a} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {a}</p>)}
          </div>

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">اشتراطات استلام النقاش</p>
            {[
              "مراشمة وصنفرة المحارة: تنظيف الحوائط من بقايا المونة والجبس بحجر الجلخ قبل السيلر.",
              "تلوين السكاكين: تلوين كل سكينة معجون بلون خفيف مختلف (أصفر أو رمادي فاتح) للتأكد إن الصنايعي سحب السكاكين بالكامل.",
              "كشاف الإضاءة الجانبية: استلام المعجون قبل البطانة بتسليط كشاف موازي للحائط لكشف التموجات والخدوش وتلقيطها فوراً."
            ].map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
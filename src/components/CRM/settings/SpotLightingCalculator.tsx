"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { computeRoomLighting, ROOM_LUX, SPOT_ACCEPTANCE, SPOT_SHARE, type RoomLightResult, type RoomType, type SpotSource } from "@/lib/spotLighting";

// حاسبة إضاءة الغرف لقسم المشتريات: سبوتات (أو بانلات للمطبخ والحمام) بقاعدة اللومن، مع رسم توضيحي للتوزيع ومقارنته بالمسافات المعتمدة.

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";
const newId = () => Math.random().toString(36).slice(2, 8);
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

interface Row { id: string; name: string; type: RoomType; lengthM: string; widthM: string; dark: boolean }

// رسم توضيحي للغرفة من فوق: العرض أفقي والطول رأسي، والنقاط في الشبكة المحسوبة
function PlanSvg({ r, widthM, lengthM }: { r: RoomLightResult; widthM: number; lengthM: number }) {
  if (!r.layout) return null;
  const maxW = 280, maxH = 340;
  const scale = Math.min(maxW / widthM, maxH / lengthM);
  const w = widthM * scale, h = lengthM * scale;
  const pad = 14;
  const L = r.layout;
  return (
    <svg viewBox={`0 0 ${w + pad * 2} ${h + pad * 2 + 16}`} className="w-full max-w-xs rounded-lg border border-[#1f2d4d] bg-[#020B1C]" role="img" aria-label="رسم توضيحي لتوزيع الإضاءة من فوق">
      <rect x={pad} y={pad} width={w} height={h} fill="#0b1b38" stroke="#D4AF37" strokeOpacity={0.6} strokeWidth={1.5} />
      {L.points.map((p, i) => (
        <circle key={i} cx={pad + (p.xCm / 100) * scale} cy={pad + (p.yCm / 100) * scale} r={r.fixture === "panels" ? 7 : 4.5}
          fill={r.fixture === "panels" ? "#38bdf8" : "#D4AF37"} fillOpacity={0.9} />
      ))}
      <text x={pad + w / 2} y={pad + h + 12} textAnchor="middle" fontSize="8" fill="#9ca3af">
        {`${f1(widthM)} × ${f1(lengthM)} م | هامش ${f1(L.marginWidthCm)} و${f1(L.marginLengthCm)} سم | تباعد ${f1(L.gapWidthCm)} و${f1(L.gapLengthCm)} سم`}
      </text>
    </svg>
  );
}

export default function SpotLightingCalculator() {
  const [rows, setRows] = useState<Row[]>([]);
  const [source, setSource] = useState<SpotSource>("spots_only");
  const [customShare, setCustomShare] = useState("0.8");
  const [watts, setWatts] = useState("7");
  const [results, setResults] = useState<{ row: Row; res: RoomLightResult }[] | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResults(null);
  const patch = (id: string, v: Partial<Row>) => { setRows((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x))); touch(); };

  function loadExample() {
    setRows([
      { id: newId(), name: "ريسبشن", type: "living", lengthM: "5", widthM: "4", dark: false },
      { id: newId(), name: "غرفة نوم", type: "bedroom", lengthM: "4", widthM: "3", dark: false },
      { id: newId(), name: "مطبخ", type: "kitchen", lengthM: "3", widthM: "3", dark: false },
      { id: newId(), name: "حمام", type: "bathroom", lengthM: "2.5", widthM: "2", dark: false },
      { id: newId(), name: "طرقة", type: "corridor", lengthM: "4", widthM: "1", dark: false }
    ]);
    touch(); setError("");
  }

  function run() {
    setError("");
    const valid = rows.filter((r) => num(r.lengthM) > 0 && num(r.widthM) > 0);
    if (valid.length === 0) { setError("أضف غرفة واحدة على الأقل بطولها وعرضها."); setResults(null); return; }
    setResults(valid.map((row) => ({
      row,
      res: computeRoomLighting({ roomType: row.type, lengthM: num(row.lengthM), widthM: num(row.widthM), darkWalls: row.dark, source, customShare: num(customShare), spotWatts: num(watts) })
    })));
  }

  const totals = results && {
    spots: results.reduce((s, x) => s + x.res.spots.count, 0),
    panels: results.reduce((s, x) => s + x.res.panels.count, 0),
    watts: results.reduce((s, x) => s + x.res.totalWatts, 0),
    lumens: results.reduce((s, x) => s + x.res.requiredLumens, 0)
  };

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة إضاءة الغرف (سبوتات وبانلات)</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          العدد بقاعدة اللومن: المساحة × اللوكس المعياري للغرفة × معامل الانعكاس، وبعدين ÷ لومن السبوت. المطبخ والحمام بانلات 18 وات.
          التوزيع بيتحسب من أبعاد الغرفة، وبيبلّغ لو الهامش أو التباعد خرج عن المعتمد.
        </p>
        <GhostButton onClick={loadExample}>جرّب مثال: شقة بريسبشن ونوم ومطبخ وحمام وطرقة</GhostButton>
      </div>

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <p className="text-[#D4AF37] text-[11px] font-black">مصدر الإضاءة في الغرف العادية</p>
        <SegmentedTabs size="sm" ariaLabel="مصدر الإضاءة" value={source} onChange={(s) => { setSource(s); touch(); }}
          options={[{ key: "spots_only", label: "سبوتات فقط" }, { key: "with_pocket", label: "مع بيت نور" }, { key: "with_chandelier", label: "مع نجفة" }, { key: "custom", label: "نسبة مخصصة" }]} />
        <p className="text-gray-500 text-[10px] font-bold">
          {source === "custom" ? "نسبة اللومن اللي السبوتات بتغطيها." : `السبوتات بتغطي ${Math.round(SPOT_SHARE[source] * 100)}% من اللومن${source === "with_pocket" ? " (الليد المخفي بيغطي 30 إلى 40%)" : ""}.`}
        </p>
        {source === "custom" && (
          <div><label className={labelClass}>النسبة (0 إلى 1)</label><input type="text" inputMode="decimal" value={customShare} onChange={(e) => { setCustomShare(clean(e.target.value)); touch(); }} className={inputClass} /></div>
        )}
        <div>
          <label className={labelClass}>قدرة السبوت</label>
          <select value={watts} onChange={(e) => { setWatts(e.target.value); touch(); }} className={inputClass}>
            <option value="7">7 وات (630 لومن)</option><option value="10">10 وات (900 لومن)</option><option value="12">12 وات (1080 لومن)</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {rows.length === 0 && <p className="text-gray-500 text-xs font-bold">لسه مفيش غرف. أضف غرفة أو جرّب المثال.</p>}
        {rows.map((x) => (
          <div key={x.id} className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-3 space-y-2">
            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div><label className={labelClass}>الاسم</label><input type="text" value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} className={inputClass} /></div>
              <button type="button" aria-label="حذف الغرفة" onClick={() => { setRows((p) => p.filter((y) => y.id !== x.id)); touch(); }} className="h-10 w-10 rounded-lg border border-rose-500/40 text-rose-300 flex items-center justify-center"><Trash2 size={14} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelClass}>نوع الغرفة</label>
                <select value={x.type} onChange={(e) => patch(x.id, { type: e.target.value as RoomType })} className={inputClass}>
                  {(Object.keys(ROOM_LUX) as RoomType[]).map((t) => <option key={t} value={t}>{ROOM_LUX[t].name}</option>)}
                </select>
              </div>
              <div><label className={labelClass}>الطول (م)</label><input type="text" inputMode="decimal" value={x.lengthM} onChange={(e) => patch(x.id, { lengthM: clean(e.target.value) })} className={inputClass} /></div>
              <div><label className={labelClass}>العرض (م)</label><input type="text" inputMode="decimal" value={x.widthM} onChange={(e) => patch(x.id, { widthM: clean(e.target.value) })} className={inputClass} /></div>
            </div>
            <ToggleSwitch checked={x.dark} onChange={(v) => patch(x.id, { dark: v })} label="ألوان حيطان غامقة (معامل 1.25 بدل 1.15)" className="text-[11px] font-bold text-gray-300" />
          </div>
        ))}
        <GoldButton toggle active={false} onClick={() => { setRows((p) => [...p, { id: newId(), name: `غرفة ${p.length + 1}`, type: "living", lengthM: "", widthM: "", dark: false }]); touch(); }}><Plus size={14} /> إضافة غرفة</GoldButton>
      </div>

      <GoldButton size="lg" className="w-full" onClick={run}>احسب</GoldButton>
      {error && <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 text-rose-300 text-xs font-bold">{error}</div>}

      {results && totals && (
        <div className="space-y-4">
          <div className="bg-[#020B1C] border border-[#D4AF37]/50 rounded-xl p-4 space-y-2">
            <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">إجمالي المشتريات</h4>
            {([
              ["سبوت ليد " + watts + " وات", `${totals.spots} سبوت`],
              ["بانل ليد 18 وات", `${totals.panels} بانل`],
              ["إجمالي القدرة", `${totals.watts} وات`],
              ["إجمالي اللومن المطلوب", `${totals.lumens.toLocaleString("en-US")} لومن`]
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          {results.map(({ row, res }) => (
            <div key={row.id} className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-2">
              <div className="flex justify-between gap-3 items-start">
                <p className="text-[#D4AF37] font-black text-xs">{row.name} ({res.roomName})</p>
                <p className="text-white font-black text-xs text-left">{res.fixture === "spots" ? `${res.spots.count} سبوت` : `${res.panels.count} بانل`}</p>
              </div>
              <p className="text-gray-400 text-[10px] font-bold">{f1(res.areaM2)} م² · {res.lux} لوكس · {res.requiredLumens.toLocaleString("en-US")} لومن · {res.kelvin}</p>
              <details>
                <summary className="cursor-pointer text-[11px] font-black text-[#A17A4C] select-none">التوزيع وطريقة الحساب</summary>
                <div className="space-y-2 mt-2">
                  <PlanSvg r={res} widthM={num(row.widthM)} lengthM={num(row.lengthM)} />
                  {res.assumptions.map((a) => <p key={a} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {a}</p>)}
                </div>
              </details>
              {res.warnings.map((w) => (
                <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
              ))}
            </div>
          ))}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">اشتراطات استلام الإضاءة</p>
            {SPOT_ACCEPTANCE.map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
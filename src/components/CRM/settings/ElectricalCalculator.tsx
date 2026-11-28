"use client";

import { useState } from "react";
import GoldButton from "@/components/ui/GoldButton";
import GhostButton from "@/components/ui/GhostButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { computeElectrical, DEFAULT_ELECTRICAL, type ElectricalResult } from "@/lib/electrical";

// حاسبة خامات تأسيس الكهرباء: خراطيم، أسلاك، علب، قواطع ولوحة، بالنقاط. القواعد من وصفك (طول النقطة 4 إلى 5 م، سلك الإنارة × 2.5، وباقي الدوائر × 3 × 1.15).

const inputClass = "h-10 w-full rounded-lg bg-[#020B1C] border border-[#D4AF37]/30 text-white px-2.5 outline-none text-xs font-bold";
const labelClass = "block text-[10px] mb-1 font-bold text-gray-400";
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const clean = (v: string) => v.replace(/[^0-9.]/g, "");
const f1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

type PanelKey = "16" | "24" | "custom";
const CELL: Record<string, { fill: string; label: string }> = {
  light: { fill: "#facc15", label: "إنارة" },
  sockets: { fill: "#3b82f6", label: "برايز" },
  heavy: { fill: "#ef4444", label: "ثقيل (مطبخ، تكييف، سخان)" },
  spare: { fill: "#374151", label: "فاضي" }
};

// رسم لوحة القواطع: كل مربع = خط. إنارة (أصفر)، برايز (أزرق)، ثقيل (أحمر)، فاضي (رمادي). لو الدوائر أكتر من الخطوط بتظهر مربعات زيادة بحدود حمرا.
function PanelSvg({ r, lines }: { r: ElectricalResult; lines: number }) {
  const cells: string[] = [
    ...Array(r.circuits.heavy).fill("heavy"), ...Array(r.circuits.sockets).fill("sockets"), ...Array(r.circuits.lighting).fill("light")
  ];
  const total = Math.max(lines, cells.length);
  while (cells.length < total) cells.push("spare");
  const perRow = 8;
  const rows = Math.ceil(total / perRow);
  const size = 26, gap = 5;
  const W = perRow * (size + gap) + gap;
  const H = rows * (size + gap) + gap;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xs rounded-md bg-[#020B1C] border border-[#1f2d4d]" role="img" aria-label="رسم لوحة القواطع">
      {cells.map((c, i) => {
        const x = gap + (i % perRow) * (size + gap);
        const y = gap + Math.floor(i / perRow) * (size + gap);
        const extra = i >= lines;
        return <rect key={i} x={x} y={y} width={size} height={size} rx={4} fill={CELL[c].fill} fillOpacity={c === "spare" ? 0.5 : 0.9} stroke={extra ? "#f43f5e" : "#020B1C"} strokeWidth={extra ? 2.5 : 1} />;
      })}
    </svg>
  );
}

export default function ElectricalCalculator() {
  const D = DEFAULT_ELECTRICAL;
  const [light, setLight] = useState("");
  const [gyp, setGyp] = useState("0");
  const [sockets, setSockets] = useState("");
  const [kitchen, setKitchen] = useState("0");
  const [acS, setAcS] = useState("0");
  const [acL, setAcL] = useState("0");
  const [heater, setHeater] = useState("0");
  const [switches, setSwitches] = useState("");
  const [panel, setPanel] = useState<PanelKey>("24");
  const [customLines, setCustomLines] = useState("32");
  const [area, setArea] = useState("");
  const [showAdv, setShowAdv] = useState(false);
  const [lightMm, setLightMm] = useState<"1.5" | "2">("2");
  const [pointLen, setPointLen] = useState(String(D.pointLenM));
  const [heavyLen, setHeavyLen] = useState(String(D.heavyLenM));
  const [perCircuit, setPerCircuit] = useState(String(D.socketsPerCircuit));
  const [reserve, setReserve] = useState("0");
  const [r16, setR16] = useState(String(D.rollLen16));
  const [r23, setR23] = useState(String(D.rollLen23));
  const [r13, setR13] = useState(String(D.rollLen13));
  const [wireRoll, setWireRoll] = useState(String(D.wireRollM));
  const [result, setResult] = useState<ElectricalResult | null>(null);
  const [error, setError] = useState("");

  const touch = () => setResult(null);
  const lines = panel === "custom" ? Math.floor(num(customLines)) : Number(panel);

  function loadExample() {
    setLight("20"); setGyp("5"); setSockets("10"); setKitchen("2"); setAcS("2"); setAcL("0"); setHeater("1"); setSwitches("12");
    setPanel("16"); setArea("60"); touch(); setError("");
  }

  function run() {
    setError("");
    if (![pointLen, heavyLen, perCircuit, r16, r23, r13, wireRoll].every((v) => num(v) > 0) || !(lines > 0)) { setError("طول النقطة وأطوال اللفات وعدد خطوط اللوحة لازم يكونوا أكبر من صفر."); setResult(null); return; }
    setResult(computeElectrical({
      lightPoints: Math.floor(num(light)), lightPointsInGypsum: Math.floor(num(gyp)), normalSockets: Math.floor(num(sockets)),
      kitchenSockets: Math.floor(num(kitchen)), acSmall: Math.floor(num(acS)), acLarge: Math.floor(num(acL)), waterHeaters: Math.floor(num(heater)),
      switchBoxes: Math.floor(num(switches)), panelLines: lines, reserveLines: Math.floor(num(reserve)), socketsPerCircuit: num(perCircuit),
      lightWireMm: lightMm === "1.5" ? 1.5 : 2, pointLenM: num(pointLen), heavyLenM: num(heavyLen),
      rollLen16: num(r16), rollLen23: num(r23), rollLen13: num(r13), wireRollM: num(wireRoll), areaM2: num(area) || undefined
    }));
  }

  const field = (label: string, value: string, set: (v: string) => void, extra = "") => (
    <div className={extra}><label className={labelClass}>{label}</label><input type="text" inputMode="decimal" value={value} onChange={(e) => { set(clean(e.target.value)); touch(); }} className={inputClass} /></div>
  );
  const r = result;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-2">
        <h3 className="text-[#D4AF37] font-black text-sm">حاسبة خامات تأسيس الكهرباء</h3>
        <p className="text-slate-300 text-xs font-bold leading-relaxed">
          اكتب عدد النقاط، وهتطلع الخراطيم بأقطارها ولفاتها، والأسلاك بمقاطعها، والعلب، والقواطع، وتوزيع اللوحة. نقاط الإنارة على القاطع الواحد (1 أو 2 أو 3) بتتحدد تلقائي حسب عدد خطوط اللوحة.
        </p>
        <GhostButton onClick={loadExample}>جرّب مثال: شقة صغيرة بلوحة 16 خط</GhostButton>
      </div>

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">النقاط</h4>
        <div className="grid grid-cols-2 gap-2">
          {field("نقاط إنارة", light, setLight)}
          {field("منها في جبس بورد (خرطوم 13 مم)", gyp, setGyp)}
          {field("برايز عادية", sockets, setSockets)}
          {field("برايز مطبخ وغسالة وثلاجة وفرن", kitchen, setKitchen)}
          {field("تكييف حتى 2.25 حصان", acS, setAcS)}
          {field("تكييف 3 حصان فأكثر", acL, setAcL)}
          {field("سخان", heater, setHeater)}
          {field("علب مفاتيح", switches, setSwitches)}
        </div>
      </div>

      <div className="bg-[#020B1C] border border-[#D4AF37]/30 rounded-xl p-4 space-y-3">
        <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">لوحة المفاتيح</h4>
        <SegmentedTabs size="sm" ariaLabel="خطوط اللوحة" value={panel} onChange={(k) => { setPanel(k); touch(); }} options={[{ key: "16", label: "16 خط" }, { key: "24", label: "24 خط" }, { key: "custom", label: "رقم تاني" }]} />
        {panel === "custom" && field("عدد خطوط اللوحة", customLines, setCustomLines)}
        {field("مساحة الشقة للمقارنة (م²) اختياري", area, setArea)}
        <ToggleSwitch checked={showAdv} onChange={setShowAdv} label="إظهار المعدلات والإعدادات" className="w-full" />
        {showAdv && (
          <div className="grid grid-cols-2 gap-2">
            {field("طول الخرطوم للنقطة (م) 4 إلى 5", pointLen, setPointLen)}
            {field("طول الخط الثقيل (م)", heavyLen, setHeavyLen)}
            {field("برايز على الخط الواحد 4 إلى 6", perCircuit, setPerCircuit)}
            {field("خطوط احتياطي", reserve, setReserve)}
            <div>
              <label className={labelClass}>سلك الإنارة (مم)</label>
              <select value={lightMm} onChange={(e) => { setLightMm(e.target.value as "1.5" | "2"); touch(); }} className={inputClass}>
                <option value="1.5">1.5</option><option value="2">2</option>
              </select>
            </div>
            {field("لفة سلك (م)", wireRoll, setWireRoll)}
            {field("لفة خرطوم 16 مم (م)", r16, setR16)}
            {field("لفة خرطوم 23 مم (م)", r23, setR23)}
            {field("لفة خرطوم 13 مم (م)", r13, setR13, "col-span-2")}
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
              ...(r.conduit16.lengthM > 0 ? [["خرطوم 16 مم (إنارة وبرايز)", `${f1(r.conduit16.lengthM)} م = ${r.conduit16.rolls} لفة`]] : []),
              ...(r.conduit23.lengthM > 0 ? [["خرطوم 23 مم (خطوط ثقيلة)", `${f1(r.conduit23.lengthM)} م = ${r.conduit23.rolls} لفة`]] : []),
              ...(r.conduit13.lengthM > 0 ? [["خرطوم 13 مم (جبس بورد)", `${f1(r.conduit13.lengthM)} م = ${r.conduit13.rolls} لفة`]] : []),
              ...r.wires.map((x) => [`سلك ${x.mm} مم (${x.use})`, `${f1(x.lengthM)} م = ${x.rolls} لفة`]),
              ["علب (برايز ونقاط ثقيلة ومفاتيح)", `${r.boxes} علبة`]
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">{k}</span><span className="text-white text-left">{v}</span>
              </div>
            ))}
          </div>

          <div className="bg-[#020B1C] border border-[#D4AF37]/50 rounded-xl p-4 space-y-2">
            <h4 className="text-[#D4AF37] font-black text-sm border-r-4 border-[#D4AF37] pr-2">القواطع واللوحة</h4>
            <p className="text-white text-xs font-black">نقاط الإنارة على القاطع الواحد: {r.circuits.lightPerBreaker}</p>
            <p className="text-gray-400 text-[11px] font-bold">
              الدوائر {r.circuits.total} من {lines} خط ({r.panelOverflow ? "اللوحة مش كفاية" : `فاضي ${r.circuits.spare}`})
            </p>
            {r.breakers.map((b) => (
              <div key={b.rating} className="flex justify-between gap-3 text-xs font-bold border-b border-[#1f2d4d] last:border-0 pb-1.5 last:pb-0">
                <span className="text-gray-400">قاطع {b.rating} ({b.use})</span><span className="text-white">{b.count}</span>
              </div>
            ))}
            <PanelSvg r={r} lines={lines} />
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-bold text-gray-400">
              {Object.entries(CELL).map(([k, v]) => (
                <span key={k}><span className="inline-block w-3 h-3 rounded-sm align-middle ml-1" style={{ background: v.fill }} />{v.label}</span>
              ))}
            </div>
            <p className="text-gray-500 text-[10px] font-bold">كل مربع خط في اللوحة. القاطع الرئيسي من خارج الخطوط.</p>
          </div>

          {r.warnings.map((w) => (
            <p key={w} className="text-amber-300 text-[11px] font-bold bg-amber-950/20 border border-amber-500/30 rounded-lg p-2">⚠️ {w}</p>
          ))}

          {r.areaCheck && (
            <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
              <p className="text-[#D4AF37] text-[11px] font-black">مقارنة بتقدير المساحة</p>
              <p className="text-gray-300 text-[11px] font-bold">• {r.areaCheck.conduit}</p>
              <p className="text-gray-300 text-[11px] font-bold">• {r.areaCheck.wire}</p>
              <p className="text-gray-300 text-[11px] font-bold">• {r.areaCheck.boxes}</p>
            </div>
          )}

          <div className="bg-[#020B1C] border border-[#1f2d4d] rounded-xl p-4 space-y-1">
            <p className="text-[#D4AF37] text-[11px] font-black">طريقة الحساب وارتفاعات العلب</p>
            {[
              "طول الخرطوم للنقطة الواحدة 4 إلى 5 م (شامل نصيبها من الخط الرئيسي والهالك).",
              "الأسلاك: الإنارة = طول الخرطوم × 2.5، وباقي الدوائر (برايز وتكييف وسخان) = طول الخرطوم × 3 فردات × 1.15.",
              "مقاطع الأسلاك: إنارة 1.5 أو 2، برايز 3، مطبخ وتكييف صغير 4، تكييف 3 حصان فأكثر وسخان 6.",
              "العلب = برايز + نقاط ثقيلة + علب المفاتيح (نقطة الإنارة في السقف مالهاش علبة). العلب المزدوجة 7×14 مش محسوبة.",
              "الإنارة على القاطع الواحد 1 ثم 2 ثم 3 (أقل رقم يكفي خطوط اللوحة)، وكل جهاز ثقيل على خط مستقل.",
              "الكابل الرئيسي من العداد للوحة مش محسوب (طوله مش مدخل).",
              "ارتفاعات العلب من الشرب: المفاتيح 110 إلى 120 سم، البرايز 35 إلى 40 سم، برايز المطبخ فوق الرخامة 115 إلى 125 سم، مخرج التكييف 210 إلى 220 سم، علبة الشاشة 110 إلى 130 سم."
            ].map((n) => <p key={n} className="text-gray-400 text-[10px] font-bold leading-relaxed">• {n}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
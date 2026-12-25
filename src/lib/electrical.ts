// عناصر الكهرباء والإنارة ورموزها، وجداول الحصر والدوائر
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

export type ElecGroup = "light" | "socket" | "switch" | "other";
export interface ElecItem { label: string; group: ElecGroup; spec: string; height?: string; box?: string; circuit: string }

export const ELEC_GROUPS: [ElecGroup, string][] = [["light", "إنارة"], ["socket", "برايز"], ["switch", "مفاتيح"], ["other", "علب ولوحة"]];
export const BOX_SIZES = ["3 موديول", "4 موديول", "6 موديول", "مستديرة", "بدون"];

export const ELEC: Record<string, ElecItem> = {
  el_spot: { label: "سبوت LED", group: "light", spec: "4000K - 9W", circuit: "C1" },
  el_chandelier: { label: "نجفة / معلقة", group: "light", spec: "4000K", circuit: "C1" },
  el_ceiling: { label: "بلافونيرة", group: "light", spec: "4000K - 18W", circuit: "C1" },
  el_mirror: { label: "إضاءة مرآة / دولاب", group: "light", spec: "4000K", circuit: "C1" },
  el_wp_light: { label: "إنارة خارجية WP", group: "light", spec: "4000K - 12W", circuit: "C1" },
  el_led: { label: "شريط LED", group: "light", spec: "4000K - 12W/m", circuit: "C1" },
  el_socket: { label: "بريزة دوبلكس", group: "socket", spec: "عمومية", height: "30", box: "3 موديول", circuit: "C2" },
  el_counter: { label: "بريزة رخامة مطبخ", group: "socket", spec: "المطبخ", height: "110", box: "3 موديول", circuit: "C3" },
  el_tv: { label: "بريزة تلفزيون + داتا", group: "socket", spec: "TV", height: "100", box: "4 موديول", circuit: "C2" },
  el_wp: { label: "بريزة خارجية WP", group: "socket", spec: "التراس", height: "40", box: "3 موديول", circuit: "C2" },
  el_heater: { label: "مخرج سخان", group: "socket", spec: "دائرة مستقلة", height: "180", box: "3 موديول", circuit: "C4" },
  el_ac: { label: "مخرج تكييف", group: "socket", spec: "دائرة مستقلة", height: "220", box: "3 موديول", circuit: "C5" },
  el_sw1: { label: "مفتاح مفرد", group: "switch", spec: "إنارة", height: "120", box: "3 موديول", circuit: "C1" },
  el_sw2: { label: "مفتاح مزدوج", group: "switch", spec: "إنارة", height: "120", box: "3 موديول", circuit: "C1" },
  el_sw3: { label: "مفتاح ثلاثي", group: "switch", spec: "إنارة", height: "120", box: "3 موديول", circuit: "C1" },
  el_2way: { label: "مفتاح ديفياتير", group: "switch", spec: "طرفين", height: "120", box: "3 موديول", circuit: "C1" },
  el_dimmer: { label: "مفتاح ديمر", group: "switch", spec: "خافت", height: "120", box: "3 موديول", circuit: "C1" },
  el_wp_sw: { label: "مفتاح خارجي WP", group: "switch", spec: "التراس", height: "120", box: "3 موديول", circuit: "C1" },
  el_magic: { label: "علبة ماجيك إضافية", group: "other", spec: "", box: "3 موديول", circuit: "" },
  el_junction: { label: "علبة توزيع (بواط)", group: "other", spec: "", circuit: "" },
  el_db: { label: "لوحة التوزيع DB", group: "other", spec: "مخفية", height: "160", circuit: "" }
};

// رمز كل عنصر كنص SVG (يستخدم في الرسم ومفتاح الرموز معاً)
export function glyph(kind: string, r: number): string {
  const group = ELEC[kind]?.group;
  const color = group === "light" ? "#d97706" : group === "socket" ? "#1d4ed8" : "#111827";
  const sw = r * 0.18;
  const line = (d: string) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;
  const circle = (radius: number, fill = "#fff", cx = 0, cy = 0) => `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${color}" stroke-width="${sw}"/>`;
  const word = (value: string, y = 0, size = 0.8) => `<text x="0" y="${y}" font-size="${r * size}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${color}" direction="ltr">${value}</text>`;
  const cross = (k: number) => line(`M${-r * k},0 H${r * k} M0,${-r * k} V${r * k}`);
  const box = (value: string) => `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="${color}" stroke-width="${sw}"/>${word(value)}`;
  // برايز: نصف دائرة بخطين
  const socket = (tag: string) => `<path d="M${-r},0 A${r},${r} 0 0 1 ${r},0 Z" fill="#fff" stroke="${color}" stroke-width="${sw}"/>${line(`M${-r},${r * 0.35} H${r} M${-r * 0.35},${-r} V${-r * 1.5} M${r * 0.35},${-r} V${-r * 1.5}`)}${tag ? word(tag, r * 0.9, 0.75) : ""}`;
  // مفاتيح: دائرة صغيرة بذراع
  const toggle = (tag: string) => `${circle(r * 0.45)}${line(`M${r * 0.32},${-r * 0.32} L${r * 1.1},${-r * 1.1} h${r * 0.4}`)}${tag ? word(tag, r * 1.05, 0.75) : ""}`;

  switch (kind) {
    case "el_spot": return circle(r * 0.75) + cross(1);
    case "el_chandelier": return circle(r) + circle(r * 0.45) + cross(1.4);
    case "el_ceiling": return circle(r) + circle(r * 0.6);
    case "el_mirror": return `<rect x="${-r * 1.4}" y="${-r * 0.35}" width="${r * 2.8}" height="${r * 0.7}" fill="#fff" stroke="${color}" stroke-width="${sw}"/>`;
    case "el_wp_light": return circle(r) + word("WP", 0, 0.85);
    case "el_socket": return socket("");
    case "el_counter": return socket("C");
    case "el_tv": return box("TV");
    case "el_wp": return socket("WP");
    case "el_heater": return box("WH");
    case "el_ac": return box("AC");
    case "el_sw1": return toggle("");
    case "el_sw2": return toggle("2G");
    case "el_sw3": return toggle("3G");
    case "el_2way": return toggle("2W");
    case "el_dimmer": return toggle("DM");
    case "el_wp_sw": return toggle("WP");
    case "el_magic": return box("M");
    case "el_junction": return circle(r) + word("J");
    case "el_db": return `<path d="M${-r * 1.6},${r * 0.7} L${r * 1.6},${-r * 0.7} V${r * 0.7} Z" fill="${color}"/><rect x="${-r * 1.6}" y="${-r * 0.7}" width="${r * 3.2}" height="${r * 1.4}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;
    default: return "";
  }
}

export interface Circuit { id: string; name: string; breaker: string; wire: string }

// قيم مبدئية شائعة، يجب مراجعتها واعتمادها من مهندس كهرباء حسب الأحمال
export const DEFAULT_CIRCUITS: Circuit[] = [
  { id: "C1", name: "الإنارة", breaker: "10", wire: "2" },
  { id: "C2", name: "البرايز العمومية", breaker: "16", wire: "3" },
  { id: "C3", name: "برايز المطبخ", breaker: "20", wire: "4" },
  { id: "C4", name: "السخان", breaker: "25", wire: "4" },
  { id: "C5", name: "تكييف 1", breaker: "25", wire: "4" },
  { id: "C6", name: "تكييف 2", breaker: "25", wire: "4" },
  { id: "C7", name: "تكييف 3", breaker: "25", wire: "4" }
];

// فحص تقريبي: أكبر قاطع معتاد لكل مقطع سلك نحاس داخل مواسير
const MAX_BREAKER: [number, number][] = [[1.5, 10], [2, 16], [3, 20], [4, 25], [6, 32], [10, 50], [16, 63]];
export function circuitWarnings(circuits: Circuit[]): string[] {
  return circuits.flatMap((c) => {
    const breaker = Number(c.breaker), wire = Number(c.wire);
    if (!breaker || !wire) return [`${c.id}: القاطع أو مقطع السلك غير محدد.`];
    const max = [...MAX_BREAKER].reverse().find(([mm]) => wire >= mm)?.[1] || 0;
    return breaker > max ? [`${c.id}: قاطع ${breaker}A كبير على سلك ${wire} مم² (الأقصى المعتاد ${max}A).`] : [];
  });
}

export function electricalTables(elements: CadElement[], circuits: Circuit[]): SheetTable[] {
  const meters = (list: CadElement[]) => list.reduce((sum, e) => sum + (Number(e.size) || 0), 0);
  const of = (kind: string) => elements.filter((e) => e.kind === kind);
  const byGroup = (group: ElecGroup) => Object.keys(ELEC).filter((k) => ELEC[k].group === group && of(k).length);
  const count = (kind: string) => (kind === "el_led" ? `${meters(of(kind)).toFixed(2)} م.ط` : of(kind).length);
  const ids = (list: CadElement[]) => list.map((e) => e.id);

  const lighting: SheetTable = {
    title: "جدول الإنارة", headers: ["النوع", "المواصفة", "الكمية"], widths: [45, 35, 20],
    rows: byGroup("light").map((k) => [ELEC[k].label, ELEC[k].spec, count(k)]),
    ids: byGroup("light").map((k) => ids(of(k)))
  };
  // البرايز والمفاتيح تُجمع حسب النوع والارتفاع
  const points = (title: string, group: ElecGroup): SheetTable => {
    const map = new Map<string, CadElement[]>();
    for (const e of elements.filter((x) => ELEC[x.kind]?.group === group)) {
      const key = `${e.kind}|${e.height || ""}`;
      map.set(key, [...(map.get(key) || []), e]);
    }
    const all = Array.from(map.values());
    return {
      title, headers: ["النوع", "الارتفاع (سم)", "العدد"], widths: [55, 25, 20],
      rows: all.map((g) => [ELEC[g[0].kind].label, g[0].height || "-", g.length]), ids: all.map(ids)
    };
  };

  // علبة ماجيك لكل نقطة حسب مقاسها المختار
  const boxes = new Map<string, number>();
  for (const e of elements) if (e.spec && BOX_SIZES.includes(e.spec) && e.spec !== "بدون") boxes.set(e.spec, (boxes.get(e.spec) || 0) + 1);
  const boxRows: (string | number)[][] = Array.from(boxes, ([size, n]) => [`علبة ماجيك ${size}`, n]);
  if (of("el_junction").length) boxRows.push(["علبة توزيع (بواط)", of("el_junction").length]);
  if (boxRows.length) boxRows.push(["الإجمالي", boxRows.reduce((sum, r) => sum + Number(r[1]), 0)]);

  const circuitTable: SheetTable = {
    title: "جدول الدوائر والقواطع", headers: ["الدائرة", "الوصف", "القاطع", "السلك", "النقاط"], widths: [13, 41, 16, 16, 14],
    rows: circuits.map((c) => [c.id, c.name, c.breaker ? `${c.breaker}A` : "-", c.wire ? `${c.wire} مم²` : "-", elements.filter((e) => e.room === c.id && ELEC[e.kind]?.group !== "switch").length]),
    ids: circuits.map(() => [])
  };

  return [
    lighting,
    points("جدول البرايز", "socket"),
    points("جدول المفاتيح", "switch"),
    { title: "حصر علب الماجيك والبواط", headers: ["النوع", "العدد"], widths: [75, 25], rows: boxRows, ids: boxRows.map(() => []) },
    circuitTable
  ].filter((t) => t.rows.length);
}

// ===== حاسبة الخامات (رجعت بعد ما اتمسحت بملف رموز اللوحات) =====
// حاسبة خامات تأسيس الكهرباء (خراطيم، أسلاك، علب، قواطع ولوحة) بالنقاط، مع مقارنة بتقدير المساحة.
// القواعد من وصف المستخدم:
//  - خرطوم النقطة الواحدة 4 إلى 5 م (الطول الكامل بنصيبها من الخطوط الرئيسية والهالك).
//  - الأسلاك: دوائر الإنارة = طول الخرطوم × 2.5، وباقي الدوائر (برايز وتكييف وسخان) = طول الخرطوم × 3 × 1.15.
//  - مقاطع الأسلاك: إنارة 1.5 أو 2، برايز 3، مطبخ وتكييف صغير 4، تكييف 3 حصان فأكثر وسخان 6. لفة السلك 90 م.
//  - خراطيم: 16 مم للإنارة والبرايز، 23 مم للخطوط الثقيلة (تكييف وسخان ومطبخ)، 13 مم لإنارة الجبس بورد.
//  - اللوحة 16 أو 24 خط: نقاط الإنارة على القاطع الواحد 1 أو 2 أو 3 حسب عدد خطوط اللوحة.
//  - تقدير المساحة: خراطيم 3.5 إلى 4.5 م لكل م²، أسلاك 12 إلى 15 م لكل م²، علب 0.4 إلى 0.5 لكل م².
// دوال بحتة.

export interface ElectricalInput {
  lightPoints: number;            // نقاط إنارة
  lightPointsInGypsum: number;    // منها نقاط في جبس بورد (خرطوم 13 مم)
  normalSockets: number;          // برايز عادية
  kitchenSockets: number;         // برايز مطبخ وغسالة وثلاجة وفرن (خط مستقل لكل واحد)
  acSmall: number;                // تكييف حتى 2.25 حصان
  acLarge: number;                // تكييف 3 حصان فأكثر
  waterHeaters: number;           // سخان
  switchBoxes: number;            // علب مفاتيح
  panelLines: number;             // عدد خطوط اللوحة (16 أو 24)
  reserveLines: number;           // خطوط احتياطي
  socketsPerCircuit: number;      // برايز على الخط الواحد (4 إلى 6)
  lightWireMm: 1.5 | 2;           // مقطع سلك الإنارة
  pointLenM: number;              // طول الخرطوم للنقطة (4 إلى 5)
  heavyLenM: number;              // طول الخرطوم للخط الثقيل
  rollLen16: number; rollLen23: number; rollLen13: number; wireRollM: number;
  areaM2?: number;                // مساحة الشقة (للمقارنة بالتقدير السريع)
}

export interface RollLine { lengthM: number; rolls: number; rollLenM: number }
export interface WireLine extends RollLine { mm: number; use: string }

export interface ElectricalResult {
  conduit16: RollLine;
  conduit23: RollLine;
  conduit13: RollLine;
  wires: WireLine[];
  boxes: number;
  circuits: { lighting: number; sockets: number; heavy: number; total: number; lightPerBreaker: 1 | 2 | 3; spare: number };
  breakers: { rating: string; count: number; use: string }[];
  panelOverflow: boolean;
  wireLengths: { light: number; normal: number; medium: number; big: number }; // أطوال الأسلاك قبل التقريب للفات (م)
  totalConduitM: number;
  totalWireM: number;
  areaCheck: { conduit: string; wire: string; boxes: string } | null;
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);
const line = (lengthM: number, rollLenM: number): RollLine => ({ lengthM, rollLenM, rolls: lengthM > 0 && rollLenM > 0 ? ceilN(lengthM / rollLenM) : 0 });

export function computeElectrical(i: ElectricalInput): ElectricalResult {
  const warnings: string[] = [];
  const heavyPoints = i.kitchenSockets + i.acSmall + i.acLarge + i.waterHeaters;
  const gyp = Math.min(Math.max(0, i.lightPointsInGypsum), i.lightPoints);

  // الخراطيم
  const c16 = (i.lightPoints - gyp) * i.pointLenM + i.normalSockets * i.pointLenM;
  const c23 = heavyPoints * i.heavyLenM;
  const c13 = gyp * i.pointLenM;

  // الأسلاك (طول الخرطوم × عدد الفردات)
  const lightWire = i.lightPoints * i.pointLenM * 2.5;
  const normalWire = i.normalSockets * i.pointLenM * 3 * 1.15;
  const med = (i.kitchenSockets + i.acSmall) * i.heavyLenM * 3 * 1.15;     // 4 مم: مطبخ وتكييف صغير
  const big = (i.acLarge + i.waterHeaters) * i.heavyLenM * 3 * 1.15;       // 6 مم: تكييف كبير وسخان
  const wires: WireLine[] = [
    { mm: i.lightWireMm, use: "إنارة", ...line(lightWire, i.wireRollM) },
    { mm: 3, use: "برايز عادية", ...line(normalWire, i.wireRollM) },
    { mm: 4, use: "مطبخ وتكييف صغير", ...line(med, i.wireRollM) },
    { mm: 6, use: "تكييف كبير وسخان", ...line(big, i.wireRollM) }
  ].filter((w) => w.lengthM > 0);

  // العلب: برايز + نقاط ثقيلة + مفاتيح (نقطة الإنارة في السقف مالهاش علبة حائط)
  const boxes = i.normalSockets + i.kitchenSockets + i.acSmall + i.acLarge + i.waterHeaters + i.switchBoxes;

  // الدوائر واللوحة: الإنارة 1 أو 2 أو 3 نقط على القاطع حسب خطوط اللوحة
  const socketCircuits = i.normalSockets > 0 ? ceilN(i.normalSockets / Math.max(1, i.socketsPerCircuit)) : 0;
  const fixed = heavyPoints + socketCircuits + Math.max(0, i.reserveLines);
  let k: 1 | 2 | 3 = 3;
  for (const cand of [1, 2, 3] as const) {
    if (fixed + ceilN(i.lightPoints / cand) <= i.panelLines) { k = cand; break; }
  }
  const lightCircuits = i.lightPoints > 0 ? ceilN(i.lightPoints / k) : 0;
  const total = fixed + lightCircuits;
  const overflow = total > i.panelLines;
  if (overflow) {
    warnings.push(`الدوائر المطلوبة (${total}) أكتر من خطوط اللوحة (${i.panelLines}) حتى مع 3 نقاط إنارة على القاطع. محتاج لوحة أكبر أو تقليل الدوائر.`);
  }
  const breakers = [
    { rating: "10 أمبير", count: lightCircuits, use: "إنارة" },
    { rating: "16 أمبير", count: socketCircuits, use: "برايز عادية" },
    { rating: "20 إلى 25 أمبير", count: i.kitchenSockets + i.acSmall, use: "مطبخ وتكييف صغير" },
    { rating: "32 أمبير", count: i.acLarge + i.waterHeaters, use: "تكييف كبير وسخان" }
  ].filter((b) => b.count > 0);

  // مقارنة بتقدير المساحة (لو المساحة مدخلة)
  const totalConduit = c16 + c23 + c13;
  const totalWire = lightWire + normalWire + med + big;
  let areaCheck: ElectricalResult["areaCheck"] = null;
  if (i.areaM2 && i.areaM2 > 0) {
    const rng = (v: number, lo: number, hi: number, unit: string) => {
      const a = lo * i.areaM2!, b = hi * i.areaM2!;
      return `${Math.round(v)} ${unit} (المتوقع بالمساحة ${Math.round(a)} إلى ${Math.round(b)}) ${v < a ? "أقل من المعتاد" : v > b ? "أكتر من المعتاد" : "ضمن المعتاد"}`;
    };
    areaCheck = {
      conduit: rng(totalConduit, 3.5, 4.5, "م خرطوم"),
      wire: rng(totalWire, 12, 15, "م سلك"),
      boxes: rng(boxes, 0.4, 0.5, "علبة")
    };
  }

  if (i.lightPoints + i.normalSockets + heavyPoints === 0) warnings.push("اكتب عدد النقاط (إنارة أو برايز أو أجهزة).");
  if (i.lightPointsInGypsum > i.lightPoints) warnings.push("نقاط الجبس بورد أكتر من نقاط الإنارة، فاتحسبت كلها جبس.");

  return {
    conduit16: line(c16, i.rollLen16), conduit23: line(c23, i.rollLen23), conduit13: line(c13, i.rollLen13),
    wires, boxes,
    circuits: { lighting: lightCircuits, sockets: socketCircuits, heavy: heavyPoints, total, lightPerBreaker: k, spare: Math.max(0, i.panelLines - total) },
    breakers, panelOverflow: overflow, wireLengths: { light: lightWire, normal: normalWire, medium: med, big }, totalConduitM: totalConduit, totalWireM: totalWire, areaCheck, warnings
  };
}

export const DEFAULT_ELECTRICAL: ElectricalInput = {
  lightPoints: 0, lightPointsInGypsum: 0, normalSockets: 0, kitchenSockets: 0, acSmall: 0, acLarge: 0, waterHeaters: 0, switchBoxes: 0,
  panelLines: 24, reserveLines: 0, socketsPerCircuit: 5, lightWireMm: 2, pointLenM: 4.5, heavyLenM: 4.5,
  rollLen16: 40, rollLen23: 25, rollLen13: 50, wireRollM: 90
};

// الشقة النموذجية لكل 100 م² (أعداد نقاط واقعية) للحصر الفوري ولمشروع مسجل من غير بيانات في تاب الكهرباء. تتعدّل مع الاستخدام العملي.
export const ELECTRICAL_REFERENCE_PER_100M2 = {
  lightPoints: 40, lightPointsInGypsum: 15, normalSockets: 35, kitchenSockets: 4, acSmall: 3, acLarge: 0, waterHeaters: 1, switchBoxes: 12
};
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
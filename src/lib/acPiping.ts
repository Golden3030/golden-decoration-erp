// حاسبة تأسيس مواسير الفريون (التكييف): نحاس سائل وسحب، عزل أرمافليكس، شريط تغليف، كابل كنترول، خرطوم جراب، وصرف.
// المعادلات من وصف المستخدم، لكل جهاز بمسار طوله L (من الوحدة الداخلية للخارجية):
//   مواسير النحاس: (L + 1.5) م لكل ماسورة (سائل وسحب)، قطعة واحدة بدون لحام مدفون.
//   عزل أرمافليكس: (L + 1.5) × 2 (عزل مستقل لكل ماسورة).
//   شريط تغليف: لفة لكل 4 إلى 5 م طولي.
//   كابل كنترول: (L + 2) م (ترموستات مرن 5 أو 7 طرف، 1.5 مم).
//   خرطوم جراب حماية: L م (للتمديد في الأرضية فقط).
//   صرف تكييف: ماسورة PVC 3/4 بوصة (25 مم) بطول 3 م، بميل لأقرب بيبة أو منور.
//   كهرباء: سلك 4 مم (حتى 2.25 حصان) أو 6 مم (3 حصان فأكثر) + قاطع حسب القدرة.
// دوال بحتة.

export type HpKey = 1.5 | 2.25 | 3 | 4 | 5;

export interface AcSpec {
  label: string;
  btu: number;           // القدرة بالـ BTU/ساعة
  liquidInch: string;    // قطر ماسورة السائل
  gasInch: string;       // قطر ماسورة السحب
  wallMm: string;        // سمك جدار النحاس الموصى به
  wireMm: 4 | 6;         // مقطع سلك الكهرباء
  breakerA: number;      // القاطع (أمبير)
  autoMaxAreaM2: number; // أقصى مساحة للتوصية التلقائية بالقدرة دي
}

export const AC_SPECS: Record<HpKey, AcSpec> = {
  1.5: { label: "1.5 حصان", btu: 12000, liquidInch: "1/4", gasInch: "1/2", wallMm: "0.70 إلى 0.80", wireMm: 4, breakerA: 20, autoMaxAreaM2: 15 },
  2.25: { label: "2.25 حصان", btu: 18000, liquidInch: "1/4", gasInch: "5/8", wallMm: "0.80", wireMm: 4, breakerA: 25, autoMaxAreaM2: 22 },
  3: { label: "3 حصان", btu: 24000, liquidInch: "3/8", gasInch: "5/8", wallMm: "0.80 إلى 0.90", wireMm: 6, breakerA: 32, autoMaxAreaM2: 32 },
  4: { label: "4 حصان", btu: 30000, liquidInch: "3/8", gasInch: "3/4", wallMm: "0.90 إلى 1.00", wireMm: 6, breakerA: 32, autoMaxAreaM2: 42 },
  5: { label: "5 حصان", btu: 36000, liquidInch: "3/8", gasInch: "3/4", wallMm: "0.90 إلى 1.00", wireMm: 6, breakerA: 40, autoMaxAreaM2: Infinity }
};
const HP_ORDER: HpKey[] = [1.5, 2.25, 3, 4, 5];

export interface AcUnitInput {
  name: string;
  areaM2?: number;          // مساحة الغرفة (لاقتراح القدرة)
  manualHp?: HpKey;         // قدرة بإدخال المهندس (بتغلب الاقتراح)
  pipingM: number;          // طول المسار (م)
  drainM?: number;          // طول خط الصرف (الافتراضي = طول المسار)
  verticalDiffM?: number;   // فرق الارتفاع بين الوحدتين
  sunny: boolean;           // دور أخير أو واجهة مشمسة (+25% على المساحة)
  floorRouted: boolean;     // المواسير في الأرضية (خرطوم جراب)
  panelDistM?: number;      // بعد اللوحة (م) لسلك الكهرباء
}

export interface AcOptions {
  btuPerM2: number;             // 800 إلى 1000 (للتحقق من القدرة)
  extraPipeM: number;           // 1.5
  controlExtraM: number;        // 2
  bandageMPerRoll: number;      // لفة لكل كام متر (4.5)
  drainPipeLenM: number;        // 3
  includeElectrical: boolean;   // سلك وقاطع (لو مش محسوبين في حاسبة الكهرباء)
}

export interface AcUnitResult {
  name: string;
  hp: HpKey;
  hpAuto: boolean;
  spec: AcSpec;
  effectiveAreaM2: number | null;
  needBtuLow: number | null;    // عند 800
  needBtuHigh: number | null;   // عند 1000
  copperEachM: number;          // طول كل ماسورة نحاس
  insulationTotalM: number;
  bandageRolls: number;
  controlCableM: number;
  sleeveM: number;
  drainPipes: number;
  wireM: number | null;
  warnings: string[];
}

export interface AcTotals {
  copper: { inch: string; role: "سائل" | "سحب"; lengthM: number }[];
  insulation: { inch: string; lengthM: number }[];
  bandageRolls: number;
  controlCableM: number;
  sleeveM: number;
  drainPipes: number;
  breakers: { amp: number; wireMm: 4 | 6; count: number }[];
  wireM: { mm: 4 | 6; lengthM: number }[];
}

export interface AcResult {
  units: AcUnitResult[];
  totals: AcTotals;
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);
const r1 = (n: number) => Math.round(n * 10) / 10;

export function suggestHp(effectiveAreaM2: number): HpKey {
  for (const hp of HP_ORDER) if (effectiveAreaM2 <= AC_SPECS[hp].autoMaxAreaM2) return hp;
  return 5;
}

export function computeAc(units: AcUnitInput[], o: AcOptions): AcResult {
  const warnings: string[] = [];
  const results: AcUnitResult[] = [];

  for (const u of units) {
    if (!(u.pipingM > 0)) continue;
    const uw: string[] = [];
    const area = u.areaM2 && u.areaM2 > 0 ? u.areaM2 : null;
    const eff = area !== null ? (u.sunny ? area * 1.25 : area) : null;
    let hp: HpKey;
    let auto = false;
    if (u.manualHp) hp = u.manualHp;
    else if (eff !== null) { hp = suggestHp(eff); auto = true; }
    else { hp = 3; auto = true; uw.push(`${u.name}: مفيش مساحة ولا قدرة مكتوبة، فاتفترض 3 حصان. اكتب المساحة أو اختار القدرة.`); }
    const spec = AC_SPECS[hp];

    const needLow = eff !== null ? eff * o.btuPerM2 : null;
    const needHigh = eff !== null ? eff * 1000 : null;
    if (needLow !== null && spec.btu < needLow - 1e-6) {
      uw.push(`${u.name}: ${spec.label} (${spec.btu.toLocaleString("en-US")} BTU) أقل من الاحتياج بمعامل ${o.btuPerM2} BTU/م² (${Math.round(needLow).toLocaleString("en-US")} BTU). فكّر في قدرة أكبر.`);
    }
    if (u.pipingM > 20) uw.push(`${u.name}: طول المسار ${u.pipingM} م أكبر من الحد الأقصى (15 إلى 20 م).`);
    else if (u.pipingM > 15) uw.push(`${u.name}: طول المسار ${u.pipingM} م أكبر من 15 م، راجع مواصفات الجهاز.`);
    if (u.verticalDiffM !== undefined) {
      if (u.verticalDiffM > 10) uw.push(`${u.name}: فرق الارتفاع ${u.verticalDiffM} م أكبر من الحد الأقصى (7 إلى 10 م).`);
      else if (u.verticalDiffM > 7) uw.push(`${u.name}: فرق الارتفاع ${u.verticalDiffM} م أكبر من 7 م، راجع مواصفات الجهاز.`);
    }

    const copper = u.pipingM + o.extraPipeM;
    const drain = u.drainM !== undefined && u.drainM > 0 ? u.drainM : u.pipingM;
    const wire = o.includeElectrical && u.panelDistM && u.panelDistM > 0 ? u.panelDistM * 3 * 1.15 : null;
    results.push({
      name: u.name, hp, hpAuto: auto, spec, effectiveAreaM2: eff, needBtuLow: needLow, needBtuHigh: needHigh,
      copperEachM: copper, insulationTotalM: copper * 2, bandageRolls: ceilN(copper / o.bandageMPerRoll),
      controlCableM: u.pipingM + o.controlExtraM, sleeveM: u.floorRouted ? u.pipingM : 0,
      drainPipes: Math.max(1, ceilN(drain / o.drainPipeLenM)), wireM: wire, warnings: uw
    });
    warnings.push(...uw);
  }

  if (results.length === 0) warnings.push("أضف جهاز واحد على الأقل بطول المسار.");

  // الإجماليات: النحاس والعزل بالقطر، والشريط من مجموع الأطوال
  const copperMap = new Map<string, { inch: string; role: "سائل" | "سحب"; lengthM: number }>();
  const insMap = new Map<string, number>();
  for (const r of results) {
    const add = (inch: string, role: "سائل" | "سحب") => {
      const k = `${role}|${inch}`;
      const e = copperMap.get(k);
      if (e) e.lengthM += r.copperEachM; else copperMap.set(k, { inch, role, lengthM: r.copperEachM });
      insMap.set(inch, (insMap.get(inch) || 0) + r.copperEachM);
    };
    add(r.spec.liquidInch, "سائل");
    add(r.spec.gasInch, "سحب");
  }
  const breakerMap = new Map<number, { amp: number; wireMm: 4 | 6; count: number }>();
  const wireMap = new Map<4 | 6, number>();
  for (const r of results) {
    const b = breakerMap.get(r.spec.breakerA);
    if (b) b.count++; else breakerMap.set(r.spec.breakerA, { amp: r.spec.breakerA, wireMm: r.spec.wireMm, count: 1 });
    if (r.wireM !== null) wireMap.set(r.spec.wireMm, (wireMap.get(r.spec.wireMm) || 0) + r.wireM);
  }
  const totalCopperEach = results.reduce((s, r) => s + r.copperEachM, 0);

  return {
    units: results,
    totals: {
      copper: Array.from(copperMap.values()).map((c) => ({ ...c, lengthM: r1(c.lengthM) })),
      insulation: Array.from(insMap.entries()).map(([inch, l]) => ({ inch, lengthM: r1(l) })),
      bandageRolls: totalCopperEach > 0 ? ceilN(totalCopperEach / o.bandageMPerRoll) : 0,
      controlCableM: r1(results.reduce((s, r) => s + r.controlCableM, 0)),
      sleeveM: r1(results.reduce((s, r) => s + r.sleeveM, 0)),
      drainPipes: results.reduce((s, r) => s + r.drainPipes, 0),
      breakers: Array.from(breakerMap.values()).sort((a, b) => a.amp - b.amp),
      wireM: Array.from(wireMap.entries()).map(([mm, l]) => ({ mm, lengthM: r1(l) }))
    },
    warnings
  };
}

export const DEFAULT_AC_OPTIONS: AcOptions = {
  btuPerM2: 800, extraPipeM: 1.5, controlExtraM: 2, bandageMPerRoll: 4.5, drainPipeLenM: 3, includeElectrical: false
};
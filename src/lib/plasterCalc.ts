// حاسبة المحارة من مساحة الشقة (معاينة سريعة) أو من مساحات فعلية: أسمنت، رمل، زوايا فريسبو، شبك فايبر، وأديبوند.
// المعادلات والمعدلات من وصف المستخدم (محارة طرطشة + ضهارة، سمك 2 سم، شاملة الهالك حوالي 10%):
//   حوائط صافية = مساحة الشقة × 2.4 إلى 2.6، أسقف = مساحة الشقة × 0.85 (بخصم الحمامات والمطبخ)
//   أسمنت 11 إلى 12.5 كجم/م²، رمل 0.025 إلى 0.028 م³/م²
//   زوايا فريسبو 0.35 إلى 0.45 م لكل م² من مساحة الشقة (عود 3 م)
//   شبك فايبر 0.5 م لكل م² من مساحة الشقة (لفة 50 م)
//   أديبوند 65 للطرطشة: جركن 20 لتر لشقة 100 م²
//   لو الأسقف مش هتتحارة: كميات الجدول × 0.75
// الافتراضيات هنا بتطابق الجدول الاسترشادي (شقة 100 و150 م²). دوال بحتة.

export interface PlasterInput {
  apartmentAreaM2: number;
  wallFactor: number;           // 2.4 إلى 2.6 (عند ارتفاع 2.8 م)
  ceilingHeightM?: number;      // ارتفاع السقف: معامل الحوائط بيتعدل بنسبة (الارتفاع ÷ 2.8)
  ceilingFactor: number;        // 0.85
  includeCeilings: boolean;
  wallAreaOverrideM2?: number;  // مساحة حوائط فعلية (بدل المعامل)
  ceilingAreaOverrideM2?: number;
  thicknessCm: number;          // السمك (معدلات الأسمنت والرمل مبنية على 2 سم)
  cementKgPerM2: number;        // 11 إلى 12.5
  cementBagKg: number;          // 50
  sandM3PerM2: number;          // 0.025 إلى 0.028
  frisboMPerM2: number;         // 0.35 إلى 0.45 م لكل م² من مساحة الشقة
  frisboBarM: number;           // 3
  meshMPerM2: number;           // 0.5
  meshRollM: number;            // 50
  adibondLPerM2: number;        // لتر لكل م² محارة (من الجدول: 20 لتر لـ 335 م²)
  concreteAreaM2?: number;      // لو مدخلة: أديبوند 0.125 لتر لكل م² خرسانة بدل التقدير
  adibondJerrycanL: number;     // 20
}

export interface PlasterResult {
  wallAreaM2: number;
  ceilingAreaM2: number;
  plasterAreaM2: number;
  thicknessFactor: number;
  cementKg: number;
  cementBags: number;
  sandM3: number;
  frisboM: number;
  frisboBars: number;
  meshM: number;
  meshRolls: number;
  adibondL: number;
  adibondJerrycans: number;
  assumptions: string[];
  warnings: string[];
}

export const BASE_THICKNESS_CM = 2;
export const BASE_HEIGHT_M = 2.8; // الارتفاع اللي معامل الحوائط 2.5 مبني عليه
const ceilN = (x: number) => Math.ceil(x - 1e-9);

export function computePlaster(i: PlasterInput): PlasterResult {
  const warnings: string[] = [];
  const A = Math.max(0, i.apartmentAreaM2);
  const heightRatio = (i.ceilingHeightM && i.ceilingHeightM > 0 ? i.ceilingHeightM : BASE_HEIGHT_M) / BASE_HEIGHT_M;
  const walls = i.wallAreaOverrideM2 !== undefined ? i.wallAreaOverrideM2 : A * i.wallFactor * heightRatio;
  const ceilings = !i.includeCeilings
    ? 0
    : i.ceilingAreaOverrideM2 !== undefined ? i.ceilingAreaOverrideM2 : A * i.ceilingFactor;
  const plaster = walls + ceilings;
  const tf = (i.thicknessCm > 0 ? i.thicknessCm : BASE_THICKNESS_CM) / BASE_THICKNESS_CM;

  const cementKg = plaster * i.cementKgPerM2 * tf;
  const sandM3 = plaster * i.sandM3PerM2 * tf;

  // إكسسوارات المحارة بتتحسب من مساحة الشقة. لو الأسقف مش هتتحارة: × 0.75 (قاعدة المستخدم)
  const accFactor = i.includeCeilings ? 1 : 0.75;
  const frisboM = A * i.frisboMPerM2 * accFactor;
  const meshM = A * i.meshMPerM2 * accFactor;

  const adibondL = i.concreteAreaM2 && i.concreteAreaM2 > 0 ? i.concreteAreaM2 * 0.125 : plaster * i.adibondLPerM2;

  if (!(plaster > 0)) warnings.push("اكتب مساحة الشقة (أو مساحات الحوائط والأسقف).");
  if (A === 0 && plaster > 0) warnings.push("مساحة الشقة غير مكتوبة، فزوايا الفريسبو وشبك الفايبر مش محسوبين (بيتحسبوا منها).");
  if (i.wallFactor < 2.4 || i.wallFactor > 2.6) warnings.push("معامل الحوائط خارج 2.4 إلى 2.6.");
  if (i.cementKgPerM2 < 11 || i.cementKgPerM2 > 12.5) warnings.push("استهلاك الأسمنت خارج 11 إلى 12.5 كجم/م².");

  const assumptions = [
    i.wallAreaOverrideM2 !== undefined
      ? "الحوائط والأسقف من القياس الفعلي (محيط الغرفة × الارتفاع ناقص الفتحات، والأسقف = أرضية الغرف المعلّمة)."
      : `الحوائط الصافية = مساحة الشقة × ${i.wallFactor}${heightRatio !== 1 ? ` × ${Math.round(heightRatio * 1000) / 1000} (ارتفاع ${i.ceilingHeightM} م ÷ ${BASE_HEIGHT_M})` : ""}، والأسقف = مساحة الشقة × ${i.ceilingFactor} (بخصم الحمامات والمطبخ).`,
    `أسمنت ${i.cementKgPerM2} كجم لكل م² ورمل ${i.sandM3PerM2} م³ لكل م² (سمك ${BASE_THICKNESS_CM} سم، طرطشة + ضهارة، شاملة هالك حوالي 10%)${tf !== 1 ? `، مضروبة في ${tf} للسمك ${i.thicknessCm} سم` : ""}.`,
    `زوايا فريسبو ${i.frisboMPerM2} م لكل م² من مساحة الشقة (عود ${i.frisboBarM} م)، وشبك فايبر ${i.meshMPerM2} م لكل م² (لفة ${i.meshRollM} م).`,
    i.concreteAreaM2 && i.concreteAreaM2 > 0
      ? "أديبوند 65: 0.125 لتر لكل م² خرسانة (أعمدة وكمرات) من المساحة المكتوبة."
      : `أديبوند 65: ${i.adibondLPerM2} لتر لكل م² محارة (مأخوذ من جدولك: جركن 20 لتر لشقة 100 م²). لو كتبت مساحة الخرسانة بيتحسب 0.125 لتر لكل م².`,
    i.includeCeilings ? "المحارة على الحوائط والأسقف." : "الأسقف مش هتتحارة: زوايا الفريسبو وشبك الفايبر × 0.75 (قاعدتك)، والباقي بمساحة الحوائط بس."
  ];

  return {
    wallAreaM2: walls, ceilingAreaM2: ceilings, plasterAreaM2: plaster, thicknessFactor: tf,
    cementKg, cementBags: cementKg > 0 ? ceilN(cementKg / i.cementBagKg) : 0, sandM3,
    frisboM, frisboBars: frisboM > 0 ? ceilN(frisboM / i.frisboBarM) : 0,
    meshM, meshRolls: meshM > 0 ? ceilN(meshM / i.meshRollM) : 0,
    adibondL, adibondJerrycans: adibondL > 0 ? ceilN(adibondL / i.adibondJerrycanL) : 0,
    assumptions, warnings
  };
}

export const DEFAULT_PLASTER: PlasterInput = {
  apartmentAreaM2: 0, wallFactor: 2.5, ceilingFactor: 0.85, includeCeilings: true, thicknessCm: 2,
  cementKgPerM2: 12, cementBagKg: 50, sandM3PerM2: 0.028, frisboMPerM2: 0.44, frisboBarM: 3,
  meshMPerM2: 0.5, meshRollM: 50, adibondLPerM2: 0.059, adibondJerrycanL: 20
};

// ---------- القياس الدقيق: غرف وأبعاد ----------
export interface PlasterRoom {
  name: string;
  lengthM: number;
  widthM: number;
  heightM?: number;       // الافتراضي 2.8
  doors: number;
  doorWM: number;
  doorHM: number;
  windows: number;
  windowWM: number;
  windowHM: number;
  plasterCeiling: boolean; // السقف بمحارة (اقفلها للغرف اللي فيها جبس بورد)
}

export interface PlasterRoomResult {
  name: string;
  perimeterM: number;
  grossWallsM2: number;
  openingsM2: number;
  wallsM2: number;
  ceilingM2: number;
}

export interface PreciseResult extends PlasterResult {
  rooms: PlasterRoomResult[];
  apartmentAreaUsedM2: number;
}

export const DEFAULT_HEIGHT_M = 2.8;

export function computePlasterPrecise(rooms: PlasterRoom[], base: PlasterInput, apartmentAreaM2?: number): PreciseResult {
  const detail: PlasterRoomResult[] = [];
  const warnings: string[] = [];
  for (const r of rooms) {
    if (!(r.lengthM > 0) || !(r.widthM > 0)) continue;
    const h = r.heightM && r.heightM > 0 ? r.heightM : DEFAULT_HEIGHT_M;
    const perimeter = 2 * (r.lengthM + r.widthM);
    const gross = perimeter * h;
    const openings = r.doors * r.doorWM * r.doorHM + r.windows * r.windowWM * r.windowHM;
    if (openings > gross) warnings.push(`فتحات ${r.name} أكبر من مساحة حوائطها.`);
    detail.push({
      name: r.name, perimeterM: perimeter, grossWallsM2: gross, openingsM2: Math.min(openings, gross),
      wallsM2: Math.max(0, gross - openings), ceilingM2: r.plasterCeiling ? r.lengthM * r.widthM : 0
    });
  }
  const walls = detail.reduce((s, r) => s + r.wallsM2, 0);
  const ceilings = detail.reduce((s, r) => s + r.ceilingM2, 0);
  const floors = rooms.filter((r) => r.lengthM > 0 && r.widthM > 0).reduce((s, r) => s + r.lengthM * r.widthM, 0);
  const apt = apartmentAreaM2 && apartmentAreaM2 > 0 ? apartmentAreaM2 : floors;
  if (!(apartmentAreaM2 && apartmentAreaM2 > 0) && detail.length > 0) {
    warnings.push("مساحة الشقة مش مكتوبة، فزوايا الفريسبو وشبك الفايبر اتحسبوا من مجموع أرضيات الغرف المكتوبة.");
  }
  const res = computePlaster({
    ...base, apartmentAreaM2: apt, wallAreaOverrideM2: walls, ceilingAreaOverrideM2: ceilings, includeCeilings: ceilings > 0
  });
  if (detail.length === 0) res.warnings.unshift("أضف غرفة واحدة على الأقل بطولها وعرضها.");
  return { ...res, warnings: [...warnings, ...res.warnings], rooms: detail, apartmentAreaUsedM2: apt };
}
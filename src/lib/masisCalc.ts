// حاسبة المصيص (الدهارة) للأسقف: جبس مصيص، أسمنت أبيض، أديبوند 65، وجير مطفي اختياري.
// المعادلات والمعدلات من وصف المستخدم (سُمك 0.5 إلى 1 سم):
//   مساحة المصيص = مساحة الشقة × 0.85 (مصيص كامل، بخصم الحمام والمطبخ) أو × 0.55 (غرف فقط، باقة Silver: جبس بورد في الريسبشن)
//   شكاير المصيص (25 كجم) = ceil(المساحة ÷ 7.5)
//   أسمنت أبيض (40 كجم) = ceil(شكاير المصيص ÷ 4.5)
//   أديبوند 65 (لتر) = ceil(المساحة × 0.10)
//   جير مطفي (اختياري): شكارة لكل 10 شكاير مصيص
// دوال بحتة.

export type MasisKind = "full" | "rooms" | "custom";

export interface MasisInput {
  areaM2: number;               // مساحة المصيص
  bagKg: number;                // شكارة المصيص (25)
  coveragePerBagM2: number;     // الشكارة تفرد 7 إلى 8 م² (7.5)
  whiteCementBagKg: number;     // 40 (أو 50)
  whiteCementPerMasisBags: number; // شكارة أسمنت أبيض لكل كام شكارة مصيص (4.5)
  adibondLPerM2: number;        // 0.10
  jerrycanL: number;            // جركن 5 أو 20 لتر
  includeLime: boolean;         // جير مطفي (سلطاني) اختياري لإبطاء الشك
  limeMasisBagsPerBag: number;  // شكارة جير لكل كام شكارة مصيص (10)
}

export interface MasisResult {
  areaM2: number;
  masisBags: number;
  masisKg: number;
  whiteCementBags: number;
  adibondL: number;
  adibondJerrycans: number;
  limeBags: number;
  assumptions: string[];
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);
const BASE_WHITE_BAG_KG = 40; // نسبة 4.5 مبنية على شكارة 40 كجم

export function masisAreaFromApartment(apartmentAreaM2: number, kind: MasisKind, customFactor?: number): number {
  const factor = kind === "full" ? 0.85 : kind === "rooms" ? 0.55 : customFactor ?? 0;
  return Math.max(0, apartmentAreaM2) * factor;
}

export function computeMasis(i: MasisInput): MasisResult {
  const warnings: string[] = [];
  const area = Math.max(0, i.areaM2);
  const masisBags = area > 0 ? ceilN(area / i.coveragePerBagM2) : 0;
  // لو الأسمنت الأبيض شكارة 50 كجم بدل 40: الكمية بالوزن نفسها
  const whiteCementBags = masisBags > 0 ? ceilN((masisBags / i.whiteCementPerMasisBags) * (BASE_WHITE_BAG_KG / i.whiteCementBagKg)) : 0;
  const adibondL = area > 0 ? ceilN(area * i.adibondLPerM2) : 0;
  const limeBags = i.includeLime && masisBags > 0 ? ceilN(masisBags / i.limeMasisBagsPerBag) : 0;

  if (!(area > 0)) warnings.push("اكتب مساحة المصيص (أو مساحة الشقة).");
  if (i.coveragePerBagM2 < 7 || i.coveragePerBagM2 > 8) warnings.push("تغطية الشكارة خارج 7 إلى 8 م².");

  const assumptions = [
    `الشكارة (${i.bagKg} كجم) بتفرد ${i.coveragePerBagM2} م² (حوالي ${Math.round((i.bagKg / i.coveragePerBagM2) * 10) / 10} كجم/م²) لسُمك 0.5 إلى 1 سم على طبقة بطانة وضهارة ناعمة بالبروة.`,
    `أسمنت أبيض: شكارة (${i.whiteCementBagKg} كجم) لكل ${i.whiteCementPerMasisBags} شكارة مصيص (نسبة خلط 1 : 4) لزيادة الصلابة ومنع التشقق.`,
    `أديبوند 65 (مادة ربط): ${i.adibondLPerM2} لتر/م² على السقف الخرساني الناعم قبل المصيص.`,
    i.includeLime ? `جير مطفي (سلطاني): شكارة لكل ${i.limeMasisBagsPerBag} شكاير مصيص لإبطاء الشك.` : "الجير المطفي (إبطاء الشك) غير محسوب، تقدر تفعّله."
  ];

  return { areaM2: area, masisBags, masisKg: masisBags * i.bagKg, whiteCementBags, adibondL, adibondJerrycans: adibondL > 0 ? ceilN(adibondL / i.jerrycanL) : 0, limeBags, assumptions, warnings };
}

export const DEFAULT_MASIS: MasisInput = {
  areaM2: 0, bagKg: 25, coveragePerBagM2: 7.5, whiteCementBagKg: 40, whiteCementPerMasisBags: 4.5,
  adibondLPerM2: 0.1, jerrycanL: 5, includeLime: false, limeMasisBagsPerBag: 10
};
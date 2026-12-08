// محرك الحصر الفني (محاكي الكميات): يستنتج المساحات الهندسية التقديرية من مساحة الشقة الإجمالية،
// ثم يحسب الخامات المطلوبة من جداول المعاملات في قاعدة البيانات، ويقرّب لأقرب وحدة شراء صحيحة.
// دوال بحتة بدون اتصال بقاعدة البيانات، فهي قابلة للاختبار.

import { masisAreaFromApartment, DEFAULT_MASIS, type MasisKind } from "./masisCalc";
import { PAINT_QUICK_FACTOR } from "./paintCalc";
import { simulateTiling, type TileSpec } from "./cuttingEngine";
import { buildQuickRooms } from "./takeoffEngine";
import { computeFlatGypsumCeiling, type FlatCeilingInput } from "./gypsumCeiling";
import { computeLightPocketCeiling } from "./gypsumPocket";
import { computePlumbing, type PlumbingSystem } from "./plumbing";
import { computeAc, DEFAULT_AC_OPTIONS, type AcUnitInput } from "./acPiping";
import { computeElectrical, DEFAULT_ELECTRICAL, ELECTRICAL_REFERENCE_PER_100M2, type ElectricalInput } from "./electrical";

export type Basis =
  | "wall_area" | "ceiling_area" | "perimeter_ml" | "floor_area" | "wall_tile_area"
  | "waterproof_area" | "apartment_area" | "paint_area" | "masonry_area" | "per_unit"
  | "flat_ceiling_area" | "light_pocket_ml" // جبس فلات بالمتر المربع، وبيت نور بالمتر الطولي
  | "baseboard_ml" // طول الوزرة (م.ط): أساس مستقل عن perimeter_ml (محيط الشادو جاب)
  | "tile_floor_m2" | "tile_wall_m2" // السيراميك: مساحة البلاط المشترى (أرضيات وحوائط) بعد قص حقيقي، بدل هالك ثابت 10%
  | "gyp_boards" | "gyp_omega_bars" | "gyp_c_bars" | "gyp_hangers" | "gyp_clips" | "gyp_connectors" // الجبس بورد من حاسبة الأسقف (ألواح، أعواد أوميجا وسي بالعدد، تيش، كليبسات، وصلات)
  | "plumb_pipes_normal" | "plumb_pipes_fiber" | "plumb_fittings" | "plumb_elbows_threaded" | "plumb_elbows_ear" | "plumb_sleeves" | "plumb_valves" | "plumb_drain2" | "plumb_drain4" | "plumb_floor_drains" // السباكة (أعداد من حاسبة السباكة)
  | "ac_cu_1_4_m" | "ac_cu_3_8_m" | "ac_cu_1_2_m" | "ac_cu_5_8_m" | "ac_cu_3_4_m" | "ac_ins_1_4_m" | "ac_ins_3_8_m" | "ac_ins_1_2_m" | "ac_ins_5_8_m" | "ac_ins_3_4_m" // التكييف: نحاس وعزل بالقطر (م)
  | "ac_bandage_rolls" | "ac_control_m" | "ac_sleeve_m" | "ac_drain_pipes" // التكييف: شريط، كابل كنترول، خرطوم جراب، مواسير صرف
  | "elec_conduit16_m" | "elec_conduit23_m" | "elec_conduit13_m" // خراطيم الكهرباء بالمتر (من حاسبة الكهرباء)
  | "elec_wire_l15_m" | "elec_wire_l2_m" | "elec_wire_3_m" | "elec_wire_4_m" | "elec_wire_6_m" | "elec_boxes" // أسلاك الكهرباء بالمتر (إنارة 1.5 أو 2، برايز 3، مطبخ وتكييف 4، سخان وتكييف كبير 6) وعدد العلب
  | "insulation_area" | "insulation_ml" // العزل: مساحة الأرضية + رفع على الحوائط (م²)، ومحيط الغرف الرطبة لشريط الفايبر (م.ط)
  | "plaster_area"  // مساحة المحارة: حوائط المحارة الصافية (الأسقف لا تُحارّ في الحصر)
  | "masis_area" | "masis_bags"; // الدهارة (المصيص): مساحتها بالمتر المربع، وعدد شكاير المصيص (بعد التقريب لأعلى)

// بنود اختيارية: ما بتدخل أي حصر إلا لو طُلبت صراحةً (inp.includeOptional)، فمفيش بند جديد يظهر في المشروع المسجل أو التقدير السريع من نفسه
// مجموعات البدائل المتبادلة: لما بديل يتفعّل الباقي بيتطفّي (الشادو جاب أو الشادو لايت، العزل الأسمنتي أو الممبرين). مجموعات زي thickness في المباني مش متبادلة (نص الطوبة والطوبة الكاملة ممكن يتفعلوا مع بعض).
export const EXCLUSIVE_VARIANT_GROUPS: string[] = ["shadow", "insulation_system"];

export const OPTIONAL_ITEM_KEYS: string[] = ["masis"];

export type Rounding = "ceil" | "half" | "none";

export interface BomItem {
  key: string;
  name_ar: string;
  sort_order: number;
  active_set: "A" | "B";
  golden_notes: string | null;
  is_active: boolean;
  labor_per_m2?: number;          // مصنعية البند (جنيه لكل م² من مساحة الأساس)
  labor_basis?: Basis;            // المساحة التي تُحسب عليها المصنعية
  estimate_category?: string | null; // قسم المقايسة الذي يذهب إليه البند
}

export interface BomMaterial {
  id: string;
  item_key: string;
  set_name: "A" | "B";
  name_ar: string;
  basis: Basis;
  coefficient: number;
  coeff_unit: string | null;
  purchase_unit: string;
  pack_size: number;
  rounding: Rounding;
  variant_group: string | null;
  variant_label: string | null;
  extra_factor_key: string | null;
  is_active: boolean;
  sort_order: number;
  notes: string | null;
  unit_price?: number;            // سعر وحدة الشراء بالجنيه
}

export interface BomRoomFactor {
  factor_key: string;
  room_type: string; // bedroom | kitchen | bathroom | reception
  factor: number;
}

// ---------- المصنعيات (تاب منفصل في الإعدادات): بالمتر، أو مقطوعة، أو سباكة حسب عدد الحمامات ونوع التأسيس ----------
// per_m2: جنيه لكل م² | per_ml: جنيه لكل متر طولي | lump: مبلغ مقطوع للشقة
// per_1000_bricks: جنيه لكل ألف طوبة | plumbing_tiers: سباكة مقطوعة حسب عدد الحمامات ونوع التأسيس
export type LaborKind = "per_m2" | "per_ml" | "lump" | "per_1000_bricks" | "plumbing_tiers";
export type PlumbingInstall = "buried" | "regular"; // دفن أو عادي

// البند الواحد ممكن يكون له أكتر من سطر مصنعية (مثلاً سيراميك أرضيات وسيراميك حوائط، أو جبس فلات وبيت نور)
export interface LaborRate {
  item_key: string;
  line_key: string;
  line_name: string;
  sort_order: number;
  kind: LaborKind;
  basis: Basis;   // المساحة/الطول اللي تُحسب عليه المصنعية (للنوعين per_m2 و per_ml فقط)
  rate: number;   // سعر الوحدة أو المبلغ المقطوع
}

export interface LaborLine {
  name: string;
  kind: LaborKind;
  unit: string;   // م² أو م.ط أو ألف طوبة
  base: number;   // الكمية المحسوب عليها
  rate: number;
  cost: number;
}

export interface PlumbingTier {
  bathrooms_tier: 1 | 2 | 3; // 3 = ثلاثة حمامات فأكثر
  install_type: PlumbingInstall;
  price: number;
}

export interface LaborConfig {
  rates: LaborRate[];
  plumbing: PlumbingTier[];
}

export const PLUMBING_INSTALL_LABELS: Record<PlumbingInstall, string> = { buried: "تأسيس دفن", regular: "تأسيس عادي" };

export interface LumpLabor {
  itemKey: string;
  name: string;
  amount: number;
  basis: string;
  category: string;
}

export type DerivedAreas = Record<Exclude<Basis, "per_unit">, number>;

export const AREA_LABELS: Record<Basis, string> = {
  wall_area: "مساحة الحوائط (م²)",
  plaster_area: "مساحة المحارة (م²)",
  tile_floor_m2: "بلاط أرضيات مشترى بعد القص (م²)",
  tile_wall_m2: "بلاط حوائط مشترى بعد القص (م²)",
  gyp_boards: "ألواح جبس بورد (لوح)",
  gyp_omega_bars: "أعواد أوميجا (عود)",
  gyp_c_bars: "أعواد سي (عود)",
  gyp_hangers: "تيش (قطعة)",
  gyp_clips: "كليبسات تقاطع (قطعة)",
  gyp_connectors: "وصلات أعواد (قطعة)",
  plumb_pipes_normal: "مواسير تغذية 25 مم بولي (ماسورة 4 م)",
  plumb_pipes_fiber: "مواسير تغذية 25 مم فايبر (ماسورة 4 م)",
  plumb_fittings: "تيهات وكيعان لحام (قطعة)",
  plumb_elbows_threaded: "كيعان بسن نحاس (قطعة)",
  plumb_elbows_ear: "كيعان بسن بأذن (قطعة)",
  plumb_sleeves: "جلب / أكواع بسن 3/4 (قطعة)",
  plumb_valves: "محابس 3/4 بوصة (محبس)",
  plumb_drain2: "مواسير صرف 2 بوصة (ماسورة 3 م)",
  plumb_drain4: "مواسير صرف 4 بوصة (ماسورة 3 م)",
  plumb_floor_drains: "بيبات أرضية (بيبة)",
  ac_cu_1_4_m: "نحاس تكييف 1/4 (م)", ac_cu_3_8_m: "نحاس تكييف 3/8 (م)", ac_cu_1_2_m: "نحاس تكييف 1/2 (م)", ac_cu_5_8_m: "نحاس تكييف 5/8 (م)", ac_cu_3_4_m: "نحاس تكييف 3/4 (م)",
  ac_ins_1_4_m: "عزل أرمافليكس 1/4 (م)", ac_ins_3_8_m: "عزل أرمافليكس 3/8 (م)", ac_ins_1_2_m: "عزل أرمافليكس 1/2 (م)", ac_ins_5_8_m: "عزل أرمافليكس 5/8 (م)", ac_ins_3_4_m: "عزل أرمافليكس 3/4 (م)",
  ac_bandage_rolls: "شريط تغليف تكييف (لفة)", ac_control_m: "كابل كنترول تكييف (م)", ac_sleeve_m: "خرطوم جراب تكييف (م)", ac_drain_pipes: "مواسير صرف تكييف (ماسورة 3 م)",
  elec_conduit16_m: "خرطوم كهرباء 16 مم (م)",
  elec_conduit23_m: "خرطوم كهرباء 23 مم (م)",
  elec_conduit13_m: "خرطوم كهرباء 13 مم (م)",
  elec_wire_l15_m: "سلك إنارة 1.5 مم (م)",
  elec_wire_l2_m: "سلك إنارة 2 مم (م)",
  elec_wire_3_m: "سلك برايز 3 مم (م)",
  elec_wire_4_m: "سلك 4 مم (م)",
  elec_wire_6_m: "سلك 6 مم (م)",
  elec_boxes: "عدد علب الكهرباء (علبة)",
  insulation_area: "مساحة العزل مع الرفع (م²)",
  insulation_ml: "محيط العزل لشريط الفايبر (م.ط)",
  ceiling_area: "مساحة الأسقف والجبس بورد",
  perimeter_ml: "محيط الشادو جاب (م.ط)",
  baseboard_ml: "طول الوزرة (م.ط)",
  masis_area: "مساحة الدهارة (المصيص) (م²)",
  masis_bags: "عدد شكاير المصيص (شكارة)",
  floor_area: "مساحة سيراميك الأرضيات",
  wall_tile_area: "مساحة سيراميك الحوائط (حمامات ومطابخ)",
  waterproof_area: "مساحة العزل (حمامات ومطابخ)",
  apartment_area: "مساحة الشقة الإجمالية",
  paint_area: "مساحة الدهان (حوائط + أسقف)",
  masonry_area: "مساحة المباني",
  flat_ceiling_area: "مساحة الجبس بورد الفلات (م²)",
  light_pocket_ml: "طول بيت النور (م.ط)",
  per_unit: "لكل شقة"
};

// النسب المعمارية القياسية (قابلة للتعديل من المستخدم داخل المحاكي)
// محيط غرفة من مساحتها بنسبة طول/عرض ثابتة (تقدير، لأن أطوال الحيطان غير مسجلة): مصدر واحد للمشروع المسجل والحصر الفوري
export const ROOM_ASPECT_RATIO = 1.3;
export function roomPerimeterFromArea(area: number, ratio: number = ROOM_ASPECT_RATIO): number {
  return 2 * (1 + ratio) * Math.sqrt(Math.max(0, area) / ratio);
}

// أوزان الغرف الرطبة في الحصر الفوري (نفس أوزان توزيع الغرف في التقدير السريع: حمام 0.6 ومطبخ 1.0)
const QUICK_WET_WEIGHTS = { bathroom: 0.6, kitchen: 1.0 };

export const DEFAULT_RATIOS = {
  wall: 2.8,          // الحوائط = المساحة × 2.8
  insulationUpturnM: 0.3, // رفع العزل على الحوائط 30 سم (نفس افتراضي حاسبة العزل، من غير خصم أبواب)
  plasterWall: 2.5,   // حوائط المحارة الصافية = المساحة × 2.5 (نفس معامل حاسبة المحارة، بعد خصم الفتحات)
  ceiling: 1,         // الأسقف = المساحة × 1
  perimeter: 2,       // محيط الشادو جاب = المساحة × 2 × نسبة الأسقف المعلقة (لا توجد قاعدة ثابتة، يُعدَّل يدوياً)
  baseboard: 2,       // طول الوزرة = المساحة × 2 م.ط (مستقل عن الشادو جاب، يُعدَّل يدوياً)
  floor: 1,           // سيراميك الأرضيات = المساحة × 1
  wallTileOneBath: 0.45, // حمام واحد ومطبخ
  wallTileTwoBath: 0.55, // حمامان ومطبخ
  waterproof: 0.12    // العزل = المساحة × 0.12
};

export interface SimInput {
  totalArea: number;
  bedrooms: number;
  bathrooms: number;
  kitchens: number;
  receptions: number;
  ceilingShare?: number;                              // نسبة الأسقف المعلقة المختارة (0 إلى 1)، الافتراضي 1
  masonryArea?: number;                               // مساحة المباني (تُدخل يدوياً، الافتراضي 0)
  overrides?: Partial<Record<keyof DerivedAreas, number>>; // تعديل يدوي لأي مساحة مشتقة
  plumbingInstall?: PlumbingInstall;                  // نوع تأسيس السباكة (دفن أو عادي) لمصنعية السباكة المقطوعة
  itemFactors?: Record<string, number>;               // معامل ضرب لكل خامات بند معين (مثلاً سمك المحارة ÷ 2)
  includeOptional?: string[];                         // البنود الاختيارية المطلوبة (مثلاً ["masis"])
  masisKind?: MasisKind;                              // مساحة الدهارة: كامل (0.85) أو غرف فقط (0.55) أو نسبة مخصصة
  masisCustomFactor?: number;                         // النسبة المخصصة × مساحة الشقة (لو النوع custom)
  electricalCounts?: Partial<Pick<ElectricalInput, "lightPoints" | "lightPointsInGypsum" | "normalSockets" | "kitchenSockets" | "acSmall" | "acLarge" | "waterHeaters" | "switchBoxes">>; // أعداد نقاط الكهرباء (من تاب الكهرباء)، غير محدد = الشقة النموذجية بالمساحة
  bricksCount?: number;                               // عدد الطوب (لمصنعية المباني بالألف طوبة). غير مدخل = لا تُحسب ويظهر تحذير
}

// كميات الكهرباء بالمتر من حاسبة الكهرباء: بأعداد النقاط لو متاحة، وإلا بالشقة النموذجية (لكل 100 م²) مضروبة في مساحة الشقة
export type ElectricalAreas = Pick<DerivedAreas, "elec_conduit16_m" | "elec_conduit23_m" | "elec_conduit13_m" | "elec_wire_l15_m" | "elec_wire_l2_m" | "elec_wire_3_m" | "elec_wire_4_m" | "elec_wire_6_m" | "elec_boxes">;
export function electricalAreasFor(apartmentArea: number, counts?: SimInput["electricalCounts"]): ElectricalAreas {
  const k = Math.max(0, apartmentArea) / 100;
  const ref = ELECTRICAL_REFERENCE_PER_100M2;
  const c = counts ?? {
    lightPoints: ref.lightPoints * k, lightPointsInGypsum: ref.lightPointsInGypsum * k, normalSockets: ref.normalSockets * k, kitchenSockets: ref.kitchenSockets * k,
    acSmall: ref.acSmall * k, acLarge: ref.acLarge * k, waterHeaters: ref.waterHeaters * k, switchBoxes: ref.switchBoxes * k
  };
  const r = computeElectrical({ ...DEFAULT_ELECTRICAL, ...c });
  const lightIs15 = DEFAULT_ELECTRICAL.lightWireMm === 1.5;
  return {
    elec_conduit16_m: r.conduit16.lengthM, elec_conduit23_m: r.conduit23.lengthM, elec_conduit13_m: r.conduit13.lengthM,
    elec_wire_l15_m: lightIs15 ? r.wireLengths.light : 0, elec_wire_l2_m: lightIs15 ? 0 : r.wireLengths.light,
    elec_wire_3_m: r.wireLengths.normal, elec_wire_4_m: r.wireLengths.medium, elec_wire_6_m: r.wireLengths.big, elec_boxes: r.boxes
  };
}

// السيراميك من محاكي القص: نسبة المشترى ÷ صافي المساحة لأرضيات الغرف (بلاط أرضيات) ولحوائط الحمامات والمطابخ (بلاط حوائط).
// المساحة × النسبة = البلاط المشترى بدل هالك ثابت 10%. المقاسات افتراضية (أرضيات 60×60، حوائط 30×60، فوغة 3 مم، إعادة استخدام القصاصات زي المحاكي) وتتعدّل من هنا.
export const TILE_DEFAULTS: { floor: TileSpec; wall: TileSpec } = {
  floor: { widthCm: 60, lengthCm: 60, groutMm: 3, minOffcutCm: 10, reuseOffcuts: true, allowRotate: true },
  wall: { widthCm: 30, lengthCm: 60, groutMm: 3, minOffcutCm: 10, reuseOffcuts: true, allowRotate: true }
};
export function tileRatiosFor(
  floorRooms: { widthM: number; lengthM: number }[], tiledRooms: { widthM: number; lengthM: number }[], heightM: number, tiles: { floor: TileSpec; wall: TileSpec } = TILE_DEFAULTS
): { floor: number; wall: number } {
  const ratio = (tile: TileSpec, surfaces: { name: string; widthM: number; lengthM: number }[]) => {
    const list = surfaces.filter((x) => x.widthM > 0 && x.lengthM > 0);
    if (list.length === 0) return 1;
    const t = simulateTiling(tile, list, "auto").totals;
    return t.netAreaM2 > 0 ? t.purchasedM2 / t.netAreaM2 : 1;
  };
  const floor = ratio(tiles.floor, floorRooms.map((r, i) => ({ name: `أرضية ${i + 1}`, widthM: r.widthM, lengthM: r.lengthM })));
  const walls: { name: string; widthM: number; lengthM: number }[] = [];
  tiledRooms.forEach((r, i) => {
    walls.push({ name: `حيطة ${i + 1}أ`, widthM: r.widthM, lengthM: heightM }, { name: `حيطة ${i + 1}ب`, widthM: r.widthM, lengthM: heightM });
    walls.push({ name: `حيطة ${i + 1}ج`, widthM: r.lengthM, lengthM: heightM }, { name: `حيطة ${i + 1}د`, widthM: r.lengthM, lengthM: heightM });
  });
  return { floor, wall: ratio(tiles.wall, walls) };
}

// الجبس بورد من حاسبة الأسقف (فلات وبيت نور) لكل سقف بأبعاده: ألواح بالقص الحقيقي، وأعواد أوميجا وسي، تيش وكليبسات ووصلات.
// زاوية الحيطان وشادو جاب والشريط والمعجون بتفضل بمعاملات المحيط والمساحة.
export interface GypsumSpaceDims { widthM: number; lengthM: number; pocket: boolean }
export type GypsumAreas = Pick<DerivedAreas, "gyp_boards" | "gyp_omega_bars" | "gyp_c_bars" | "gyp_hangers" | "gyp_clips" | "gyp_connectors">;
// نفس افتراضيات شاشة حاسبة الأسقف (لوح 120×240، عود 3 م، سي كل 80، أوميجا كل 60، تيش كل 90، بيت نور: رف 40، سقوط 15، مراية 6)
const GYPSUM_FLAT: Omit<FlatCeilingInput, "widthM" | "lengthM"> = {
  boardWidthCm: 120, boardLengthCm: 240, barLengthM: 3, edge: "angle", cSpacingCm: 80, omegaSpacingCm: 60, hangerSpacingCm: 90, cDirection: "along_length", kerfMm: 0
};
const GYPSUM_POCKET = { shelfCm: 40, dropCm: 15, mirrorCm: 6, crossSpacingCm: 40, studSpacingCm: 60 };
// أبعاد سقف من مساحته بنسبة طول/عرض ثابتة (لما الأبعاد مش مسجلة)
export function dimsFromArea(area: number): { widthM: number; lengthM: number } {
  const w = Math.sqrt(Math.max(0, area) / ROOM_ASPECT_RATIO);
  return { widthM: w, lengthM: w * ROOM_ASPECT_RATIO };
}
export function gypsumAreasFor(spaces: GypsumSpaceDims[]): GypsumAreas {
  const out: GypsumAreas = { gyp_boards: 0, gyp_omega_bars: 0, gyp_c_bars: 0, gyp_hangers: 0, gyp_clips: 0, gyp_connectors: 0 };
  for (const sp of spaces) {
    if (!(sp.widthM > 0) || !(sp.lengthM > 0)) continue;
    const flatIn: FlatCeilingInput = { ...GYPSUM_FLAT, widthM: sp.widthM, lengthM: sp.lengthM };
    if (sp.pocket) {
      const r = computeLightPocketCeiling({ flat: flatIn, ...GYPSUM_POCKET });
      out.gyp_boards += r.flat.boards.totals.totalTiles + r.pocketBoards;
      out.gyp_omega_bars += r.flat.omega.result.totals.barsCount + r.omega.totals.barsCount;
      out.gyp_c_bars += r.flat.c.result.totals.barsCount + r.studs.totals.barsCount;
      out.gyp_hangers += r.flat.hangers; out.gyp_clips += r.flat.clips; out.gyp_connectors += r.flat.connectors;
    } else {
      const r = computeFlatGypsumCeiling({ ...flatIn, skipEdge: true });
      out.gyp_boards += r.boards.totals.totalTiles;
      out.gyp_omega_bars += r.omega.result.totals.barsCount;
      out.gyp_c_bars += r.c.result.totals.barsCount;
      out.gyp_hangers += r.hangers; out.gyp_clips += r.clips; out.gyp_connectors += r.connectors;
    }
  }
  return out;
}

// السباكة من حاسبة السباكة: حمامات بمساحاتها + مطبخ، ونوع التأسيس (عادي أو دفن)
export type PlumbingAreas = Pick<DerivedAreas, "plumb_pipes_normal" | "plumb_pipes_fiber" | "plumb_fittings" | "plumb_elbows_threaded" | "plumb_elbows_ear" | "plumb_sleeves" | "plumb_valves" | "plumb_drain2" | "plumb_drain4" | "plumb_floor_drains">;
export function plumbingAreasFor(bathroomAreas: number[], kitchen: boolean, system: PlumbingSystem): PlumbingAreas {
  const r = computePlumbing(bathroomAreas.map((a, i) => ({ name: `حمام ${i + 1}`, lengthM: 0, widthM: 0, areaM2: a, system })), kitchen);
  return {
    plumb_pipes_normal: r.pipesNormal, plumb_pipes_fiber: r.pipesFiber, plumb_fittings: r.tees + r.weldedElbows, plumb_elbows_threaded: r.threadedElbows,
    plumb_elbows_ear: r.earElbows, plumb_sleeves: r.sleeves, plumb_valves: r.valves, plumb_drain2: r.drain2, plumb_drain4: r.drain4, plumb_floor_drains: r.floorDrains
  };
}

// التكييف من حاسبة فريون التكييف (من غير كهرباء وقواطع: محسوبين في بند الكهرباء)
export type AcAreas = Pick<DerivedAreas, "ac_cu_1_4_m" | "ac_cu_3_8_m" | "ac_cu_1_2_m" | "ac_cu_5_8_m" | "ac_cu_3_4_m" | "ac_ins_1_4_m" | "ac_ins_3_8_m" | "ac_ins_1_2_m" | "ac_ins_5_8_m" | "ac_ins_3_4_m" | "ac_bandage_rolls" | "ac_control_m" | "ac_sleeve_m" | "ac_drain_pipes">;
// الشقة النموذجية للتكييف: 3 وحدات 2.25 حصان لكل 100 م²، مسار 5 م لكل وحدة، تمديد في الحيطة
export const AC_MODEL = { unitsPer100m2: 3, hp: 2.25 as const, pipingM: 5 };
export function modelAcUnits(apartmentArea: number): AcUnitInput[] {
  const n = Math.max(0, Math.round((apartmentArea / 100) * AC_MODEL.unitsPer100m2));
  return Array.from({ length: n }, (_, i) => ({ name: `وحدة ${i + 1}`, manualHp: AC_MODEL.hp, pipingM: AC_MODEL.pipingM, sunny: false, floorRouted: false }));
}
export function acAreasFor(units: AcUnitInput[]): AcAreas {
  const r = computeAc(units, { ...DEFAULT_AC_OPTIONS, includeElectrical: false });
  const cu = (inch: string) => r.totals.copper.filter((c) => c.inch === inch).reduce((s, c) => s + c.lengthM, 0);
  const ins = (inch: string) => r.totals.insulation.filter((c) => c.inch === inch).reduce((s, c) => s + c.lengthM, 0);
  return {
    ac_cu_1_4_m: cu("1/4"), ac_cu_3_8_m: cu("3/8"), ac_cu_1_2_m: cu("1/2"), ac_cu_5_8_m: cu("5/8"), ac_cu_3_4_m: cu("3/4"),
    ac_ins_1_4_m: ins("1/4"), ac_ins_3_8_m: ins("3/8"), ac_ins_1_2_m: ins("1/2"), ac_ins_5_8_m: ins("5/8"), ac_ins_3_4_m: ins("3/4"),
    ac_bandage_rolls: r.totals.bandageRolls, ac_control_m: r.totals.controlCableM, ac_sleeve_m: r.totals.sleeveM, ac_drain_pipes: r.totals.drainPipes
  };
}

export function deriveAreas(inp: SimInput): DerivedAreas {
  const A = Math.max(0, Number(inp.totalArea) || 0);
  const share = Math.min(1, Math.max(0, inp.ceilingShare ?? 1));
  const tileRatio = inp.bathrooms >= 2 ? DEFAULT_RATIOS.wallTileTwoBath : DEFAULT_RATIOS.wallTileOneBath;

  const base: DerivedAreas = {
    wall_area: A * DEFAULT_RATIOS.wall,
    plaster_area: A * DEFAULT_RATIOS.plasterWall,
    insulation_area: 0,
    insulation_ml: 0,
    tile_floor_m2: 0, tile_wall_m2: 0,
    gyp_boards: 0, gyp_omega_bars: 0, gyp_c_bars: 0, gyp_hangers: 0, gyp_clips: 0, gyp_connectors: 0,
    plumb_pipes_normal: 0, plumb_pipes_fiber: 0, plumb_fittings: 0, plumb_elbows_threaded: 0, plumb_elbows_ear: 0, plumb_sleeves: 0, plumb_valves: 0, plumb_drain2: 0, plumb_drain4: 0, plumb_floor_drains: 0,
    ac_cu_1_4_m: 0, ac_cu_3_8_m: 0, ac_cu_1_2_m: 0, ac_cu_5_8_m: 0, ac_cu_3_4_m: 0, ac_ins_1_4_m: 0, ac_ins_3_8_m: 0, ac_ins_1_2_m: 0, ac_ins_5_8_m: 0, ac_ins_3_4_m: 0,
    ac_bandage_rolls: 0, ac_control_m: 0, ac_sleeve_m: 0, ac_drain_pipes: 0,
    elec_conduit16_m: 0, elec_conduit23_m: 0, elec_conduit13_m: 0, elec_wire_l15_m: 0, elec_wire_l2_m: 0, elec_wire_3_m: 0, elec_wire_4_m: 0, elec_wire_6_m: 0, elec_boxes: 0,
    ceiling_area: A * DEFAULT_RATIOS.ceiling * share,
    perimeter_ml: A * DEFAULT_RATIOS.perimeter * share,
    baseboard_ml: A * DEFAULT_RATIOS.baseboard,
    floor_area: A * DEFAULT_RATIOS.floor,
    wall_tile_area: A * tileRatio,
    waterproof_area: A * DEFAULT_RATIOS.waterproof,
    apartment_area: A,
    paint_area: 0,
    masonry_area: Math.max(0, inp.masonryArea ?? 0),
    flat_ceiling_area: 0,
    light_pocket_ml: 0,
    // الدهارة: صفر ما لم تُطلب صراحةً (حتى ما تظهر في قوائم المساحات وهي مش مفعّلة)
    masis_area: inp.includeOptional?.includes("masis") ? masisAreaFromApartment(A, inp.masisKind ?? "full", inp.masisCustomFactor) : 0,
    masis_bags: 0
  };
  const ov = inp.overrides || {};
  (Object.keys(ov) as (keyof DerivedAreas)[]).forEach((k) => {
    const v = Number(ov[k]);
    if (Number.isFinite(v) && v >= 0) base[k] = v;
  });
  // عدد شكاير المصيص = ceil(مساحة الدهارة ÷ تغطية الشكارة): أساس لحساب الأسمنت الأبيض والجير بنفس سلسلة معادلة masisCalc
  // الكهرباء: من حاسبة الكهرباء (بأعداد التاب لو متاحة، وإلا بالشقة النموذجية بالمساحة). كل أساس ممكن يتعدّل يدوياً لوحده
  {
    const e = electricalAreasFor(A, inp.electricalCounts);
    for (const key of Object.keys(e) as (keyof ElectricalAreas)[]) if (ov[key] === undefined) base[key] = e[key];
  }
  // السيراميك: غرف التقدير السريع (بأوزانها وطرقة واحدة) بأبعاد مقدّرة، وحوائط الحمامات والمطابخ بارتفاع 3 م. بلاط الأرضيات = floor_area × نسبة القص، وبلاط الحوائط = wall_tile_area × نسبة القص
  {
    const rooms = buildQuickRooms({ totalArea: A, bedrooms: Math.round(inp.bedrooms), bathrooms: Math.round(inp.bathrooms), receptions: Math.round(inp.receptions), kitchens: Math.round(inp.kitchens), corridors: 1 });
    const dims = (r: { area: number }) => dimsFromArea(r.area);
    const tr = tileRatiosFor(rooms.map(dims), rooms.filter((r) => r.kind === "bathroom" || r.kind === "kitchen").map(dims), 3);
    if (ov.tile_floor_m2 === undefined) base.tile_floor_m2 = base.floor_area * tr.floor;
    if (ov.tile_wall_m2 === undefined) base.tile_wall_m2 = base.wall_tile_area * tr.wall;
  }
  // الجبس: مساحة الأسقف المعلقة (ceiling_area بعد أي تعديل يدوي) موزعة على غرف النوم والريسبشن بالتساوي، كل سقف بأبعاد مقدّرة
  {
    const nRooms = Math.max(1, Math.round(inp.bedrooms) + Math.round(inp.receptions));
    const each = base.ceiling_area / nRooms;
    const d = dimsFromArea(each);
    const g = base.ceiling_area > 0 ? gypsumAreasFor(Array.from({ length: nRooms }, () => ({ ...d, pocket: false }))) : gypsumAreasFor([]);
    for (const key of Object.keys(g) as (keyof GypsumAreas)[]) if (ov[key] === undefined) base[key] = g[key];
  }
  // السباكة: حمامات المحاكي بمساحاتها من أرضية العزل الموزعة بأوزان الحمام والمطبخ، ونوع التأسيس من المحاكي (الافتراضي عادي)
  {
    const nb = Math.max(0, Math.round(inp.bathrooms)), nk = Math.max(0, Math.round(inp.kitchens));
    const sumW = nb * QUICK_WET_WEIGHTS.bathroom + nk * QUICK_WET_WEIGHTS.kitchen;
    const bathArea = sumW > 0 ? (base.waterproof_area * QUICK_WET_WEIGHTS.bathroom) / sumW : 0;
    const p = plumbingAreasFor(Array.from({ length: nb }, () => bathArea), nk > 0, inp.plumbingInstall === "buried" ? "buried" : "normal");
    for (const key of Object.keys(p) as (keyof PlumbingAreas)[]) if (ov[key] === undefined) base[key] = p[key];
    const ac = acAreasFor(modelAcUnits(A));
    for (const key of Object.keys(ac) as (keyof AcAreas)[]) if (ov[key] === undefined) base[key] = ac[key];
  }
  // العزل: أرضية الغرف الرطبة (waterproof_area بعد أي تعديل يدوي) موزعة على الحمامات والمطابخ بأوزانها، ومحيطها بنسبة الطول/العرض، والرفع على الحوائط
  if (ov.insulation_ml === undefined) {
    const weights: number[] = [
      ...Array.from({ length: Math.max(0, Math.round(inp.bathrooms)) }, () => QUICK_WET_WEIGHTS.bathroom),
      ...Array.from({ length: Math.max(0, Math.round(inp.kitchens)) }, () => QUICK_WET_WEIGHTS.kitchen)
    ];
    const list = weights.length > 0 ? weights : [1];
    const total = list.reduce((s, w) => s + w, 0);
    base.insulation_ml = base.waterproof_area > 0 ? list.reduce((s, w) => s + roomPerimeterFromArea((base.waterproof_area * w) / total), 0) : 0;
  }
  if (ov.insulation_area === undefined) base.insulation_area = base.waterproof_area + base.insulation_ml * DEFAULT_RATIOS.insulationUpturnM;
  if (ov.masis_bags === undefined) base.masis_bags = base.masis_area > 0 ? Math.ceil(base.masis_area / DEFAULT_MASIS.coveragePerBagM2 - 1e-9) : 0;
  // مساحة الدهان المركّبة تُحسب بعد التعديلات اليدوية (ما لم تُعدَّل بنفسها)
  // مساحة الدهان في الحصر الفوري: 3.3 × مساحة الشقة (حوائط 2.5 + أسقف 0.8) زي حاسبة الدهانات، مش حوائط إجمالية + أسقف
  if (ov.paint_area === undefined) base.paint_area = A * PAINT_QUICK_FACTOR;
  // الجبس بدون تحديد نوع الأسقف يُعتبر فلات بالكامل (بيت النور بيتحدد من تاب الأسقف في وضع المشروع)
  if (ov.flat_ceiling_area === undefined) base.flat_ceiling_area = base.ceiling_area;
  return base;
}

// سمك المحارة: معاملات الحصر مبنية على 2 سم (من اسم الخامتين)، وافتراضي تاب المحارة 2.5 سم
export const PLASTER_BASE_THICKNESS_CM = 2;
export const DEFAULT_PLASTER_THICKNESS_CM = 2.5;

// كمية الشراء لخامة واحدة: القاعدة × المعامل × معامل إضافي (مثلاً السمك ÷ السمك الأساسي)، ثم ÷ حجم العبوة والتقريب
// نفس المعادلة المستخدمة في الحصر، لتقدر شاشات تانية (تاب المحارة) تحسب من نفس المعاملات بدل أرقام خاصة بيها
export function materialPurchaseQty(
  m: { coefficient: number; pack_size: number; rounding: Rounding },
  base: number,
  factor = 1
): number {
  const raw = base * (Number(m.coefficient) || 0) * factor;
  return roundQty(raw / (Number(m.pack_size) || 1), m.rounding);
}

// التقريب لأقرب وحدة شراء: ceil للأعداد الصحيحة، وhalf لأقرب 0.5 (الأمتار المكعبة) لأعلى
export function roundQty(x: number, rounding: Rounding): number {
  if (!(x > 0)) return 0;
  if (rounding === "ceil") return Math.ceil(x - 1e-9);
  if (rounding === "half") return Math.ceil(x * 2 - 1e-9) / 2;
  return Math.round(x * 100) / 100;
}

export interface BomLine {
  itemKey: string;
  materialId: string;
  name: string;
  quantity: number;     // بوحدة الشراء بعد التقريب
  unit: string;
  rawQuantity: number;  // قبل التقريب
  basis: string;        // شرح طريقة الحساب
  unitPrice: number;    // سعر وحدة الشراء (0 = غير مسعّر)
  cost: number;         // الكمية × سعر الوحدة
}

export interface BomGroup {
  item: BomItem;
  lines: BomLine[];
  materialsCost: number;
  laborLines: LaborLine[]; // سطور المصنعية (بالمتر أو بالمتر الطولي أو بالألف طوبة)
  laborCost: number;
  totalCost: number;
}

export interface BomTotals {
  materials: number;
  labor: number;
  grand: number;
  unpricedLines: number;
}

export interface BomResult {
  areas: DerivedAreas;
  groups: BomGroup[];
  lumpLabor: LumpLabor[];   // مصنعيات مقطوعة (كهرباء، سباكة...) خارج جداول الخامات
  info: { label: string; value: string }[];
  warnings: string[];
  totals: BomTotals;
  note: string;
}

export function sumTotals(groups: BomGroup[], lump: LumpLabor[] = []): BomTotals {
  const materials = groups.reduce((s, g) => s + g.materialsCost, 0);
  const labor = groups.reduce((s, g) => s + g.laborCost, 0) + lump.reduce((s, l) => s + l.amount, 0);
  const unpricedLines = groups.reduce((s, g) => s + g.lines.filter((l) => !(l.unitPrice > 0)).length, 0);
  return { materials, labor, grand: materials + labor, unpricedLines };
}

export const BOM_FINAL_NOTE = "جميع الكميات تقريبية للحصر المبدئي، ويتم المراجعة حسب المخططات والمواصفات الفنية للمشروع.";

const fmt = (n: number) => Number(Math.round(n * 1000) / 1000).toLocaleString("en-US", { maximumFractionDigits: 3 });

// سطور المصنعية المحسوبة على كمية (بالمتر أو بالمتر الطولي أو بالألف طوبة) لبند واحد
function computeGroupLabor(
  item: BomItem,
  labor: LaborConfig | undefined,
  areas: DerivedAreas,
  bricksCount: number | undefined,
  warnings: string[]
): LaborLine[] {
  if (!labor) return [];
  const out: LaborLine[] = [];
  const rates = labor.rates.filter((r) => r.item_key === item.key).sort((a, b) => a.sort_order - b.sort_order);
  for (const r of rates) {
    const name = r.line_name || `مصنعية ${item.name_ar}`;
    if (r.kind === "per_m2" || r.kind === "per_ml") {
      if (!(r.rate > 0)) continue;
      const base = r.basis === "per_unit" ? 1 : areas[r.basis as Exclude<Basis, "per_unit">] || 0;
      out.push({ name, kind: r.kind, unit: r.kind === "per_ml" ? "م.ط" : "م²", base, rate: r.rate, cost: base * r.rate });
    } else if (r.kind === "per_1000_bricks") {
      if (!(r.rate > 0)) continue;
      if (bricksCount === undefined || !(bricksCount > 0)) {
        warnings.push(`${name} لم تُحسب: أدخل عدد الطوب (المصنعية بالألف طوبة).`);
        continue;
      }
      const base = bricksCount / 1000;
      out.push({ name, kind: r.kind, unit: "ألف طوبة", base, rate: r.rate, cost: base * r.rate });
    }
  }
  return out;
}

// المصنعيات المقطوعة: كهرباء وأمثالها (مبلغ ثابت للشقة)، والسباكة (سعر حسب عدد الحمامات ونوع التأسيس)
export function computeLumpLabor(
  items: BomItem[],
  labor: LaborConfig,
  bathrooms: number,
  install: PlumbingInstall | undefined
): { lines: LumpLabor[]; warnings: string[] } {
  const lines: LumpLabor[] = [];
  const warnings: string[] = [];
  for (const it of items.filter((i) => i.is_active).sort((a, b) => a.sort_order - b.sort_order)) {
    const category = it.estimate_category || "decorations";
    const rates = labor.rates.filter((x) => x.item_key === it.key).sort((a, b) => a.sort_order - b.sort_order);
    for (const r of rates) {
      const name = r.line_name || `مصنعية ${it.name_ar}`;
      if (r.kind === "lump") {
        if (r.rate > 0) {
          lines.push({ itemKey: it.key, name, amount: r.rate, basis: "مصنعية مقطوعة للشقة", category });
        } else {
          warnings.push(`${name} (مقطوعة) غير مضبوطة في تاب المصنعيات، فلم تُحسب.`);
        }
      } else if (r.kind === "plumbing_tiers") {
        if (!(bathrooms >= 1)) {
          warnings.push(`${name} لم تُحسب لأن عدد الحمامات صفر.`);
          continue;
        }
        if (!install) {
          warnings.push(`${name} لم تُحسب: نوع التأسيس (دفن أو عادي) غير محدد.`);
          continue;
        }
        const tier = (bathrooms >= 3 ? 3 : bathrooms) as 1 | 2 | 3;
        const tierLabel = tier === 1 ? "حمام واحد" : tier === 2 ? "حمامان" : "ثلاثة حمامات فأكثر";
        const row = labor.plumbing.find((x) => x.bathrooms_tier === tier && x.install_type === install);
        if (row && row.price > 0) {
          lines.push({
            itemKey: it.key,
            name,
            amount: row.price,
            basis: `مقطوعة: ${tierLabel} (${bathrooms} فعلياً)، ${PLUMBING_INSTALL_LABELS[install]}`,
            category
          });
        } else {
          warnings.push(`سعر ${name} لـ ${tierLabel} (${PLUMBING_INSTALL_LABELS[install]}) غير مضبوط في تاب المصنعيات.`);
        }
      }
    }
  }
  return { lines, warnings };
}

export function computeBom(
  items: BomItem[],
  materials: BomMaterial[],
  factors: BomRoomFactor[],
  inp: SimInput,
  labor?: LaborConfig
): BomResult {
  const areas = deriveAreas(inp);
  const groupWarnings: string[] = [];
  const counts: Record<string, number> = {
    bedroom: inp.bedrooms, kitchen: inp.kitchens, bathroom: inp.bathrooms, reception: inp.receptions
  };

  const groups: BomGroup[] = [];
  const wantedOptional = inp.includeOptional || [];
  for (const k of wantedOptional) {
    if (!items.some((i) => i.key === k && i.is_active)) groupWarnings.push(`البند الاختياري "${k}" غير موجود في جدول المعاملات (شغّل ملف SQL الخاص به في Supabase).`);
  }
  const orderedItems = [...items]
    .filter((i) => i.is_active && (!OPTIONAL_ITEM_KEYS.includes(i.key) || wantedOptional.includes(i.key)))
    .sort((a, b) => a.sort_order - b.sort_order);

  for (const item of orderedItems) {
    // مجموعات البدائل المتبادلة (EXCLUSIVE_VARIANT_GROUPS): بديل واحد بس مفعّل. البديل = variant_label (ممكن أكتر من خامة)، ومن غير تسمية كل خامة بديل لوحدها.
    // لو بديلين مختلفين مفعّلين بنحسب الأول (حسب الترتيب) ونحذّر. باقي المجموعات (زي سُمك المباني) مش متبادلة: كل المفعّل بيتحسب.
    const keptVariant = new Map<string, { key: string; shown: string }>();
    const warnedVariant = new Set<string>();
    const mats = materials
      .filter((m) => m.item_key === item.key && m.set_name === item.active_set && m.is_active)
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((m) => {
        if (!m.variant_group || !EXCLUSIVE_VARIANT_GROUPS.includes(m.variant_group)) return true;
        const key = m.variant_label || `row:${m.id}`;
        const shown = m.variant_label || m.name_ar;
        const kept = keptVariant.get(m.variant_group);
        if (kept === undefined) { keptVariant.set(m.variant_group, { key, shown }); return true; }
        if (kept.key === key) return true;
        const wk = `${m.variant_group}|${key}`;
        if (!warnedVariant.has(wk)) {
          warnedVariant.add(wk);
          groupWarnings.push(`${item.name_ar}: بديلين مفعّلين في مجموعة "${m.variant_group}" ("${kept.shown}" و"${shown}")، اتحسب "${kept.shown}" بس. طفّي واحد منهم من إعدادات المعاملات.`);
        }
        return false;
      });

    const lines: BomLine[] = [];
    for (const m of mats) {
      const base = m.basis === "per_unit" ? 1 : areas[m.basis];
      // معامل البند (سمك المحارة) بيضرب الأسمنت والرمل بس، مش الشبك ولا الزوايا ولا الأديبوند (زي حاسبة المحارة)
      const factorApplies = item.key !== "plaster" || /[أا]سمنت|رمل/.test(m.name_ar);
      const itemFactor = factorApplies ? (inp.itemFactors?.[item.key] ?? 1) : 1;
      let raw = base * m.coefficient * itemFactor;
      let extraText = itemFactor !== 1 ? ` × ${fmt(itemFactor)} (معامل البند)` : "";

      // علب الكهرباء (وأي خامة لها معامل مخارج): الكمية = المساحة × معامل + عدد الغرف × معامل المخارج
      if (m.extra_factor_key) {
        const extra = factors
          .filter((f) => f.factor_key === m.extra_factor_key)
          .reduce((s, f) => s + (counts[f.room_type] || 0) * f.factor, 0);
        raw += extra;
        extraText = ` + ${fmt(extra)} حسب عدد الغرف`;
      }

      if (!(raw > 0)) continue; // بند بدون كمية (مثل المباني لو المساحة صفر)

      const packs = raw / (m.pack_size || 1);
      const qty = roundQty(packs, m.rounding);
      const baseText = m.basis === "per_unit" ? "لكل شقة" : `${fmt(base)} (${AREA_LABELS[m.basis].split(" (")[0]})`;
      lines.push({
        itemKey: item.key,
        materialId: m.id,
        name: m.name_ar,
        quantity: qty,
        unit: m.purchase_unit,
        rawQuantity: raw,
        basis:
          `${baseText} × ${fmt(m.coefficient)}${extraText}` +
          (m.pack_size > 1 ? ` ÷ ${fmt(m.pack_size)} للوحدة` : ""),
        unitPrice: Number(m.unit_price) || 0,
        cost: qty * (Number(m.unit_price) || 0)
      });
    }
    if (lines.length > 0) {
      const materialsCost = lines.reduce((s, l) => s + l.cost, 0);
      // عدد الطوب لمصنعية الألف طوبة: المدخل يدوي لو موجود، وإلا من صفوف الطوب في نفس البند (الاسم بيبدأ بـ "طوب") بدل ما المصنعية تتشال
      const autoBricks = lines.filter((l) => /^طوب/.test(l.name)).reduce((s, l) => s + l.rawQuantity, 0);
      const manualBricks = inp.bricksCount !== undefined && inp.bricksCount > 0;
      const laborLines = computeGroupLabor(item, labor, areas, manualBricks ? inp.bricksCount : autoBricks > 0 ? autoBricks : undefined, groupWarnings);
      if (!manualBricks && autoBricks > 0 && laborLines.some((l) => l.kind === "per_1000_bricks")) {
        groupWarnings.push(`${item.name_ar}: عدد الطوب لمصنعية الألف طوبة اتحسب من صفوف الطوب (${Math.round(autoBricks).toLocaleString("en-US")} طوبة) لأنه مش مدخل.`);
      }
      const laborCost = laborLines.reduce((sum, l) => sum + l.cost, 0);
      groups.push({ item, lines, materialsCost, laborLines, laborCost, totalCost: materialsCost + laborCost });
    }
  }

  // مخارج السباكة: معلومة إرشادية فقط (لم يحدد النص أي خامة تُضرب فيها)
  const outletFactors = factors.filter((f) => f.factor_key === "plumbing_outlets");
  const outlets = outletFactors.reduce((s, f) => s + (counts[f.room_type] || 0) * f.factor, 0);
  const info = outlets > 0 ? [{ label: "عدد مخارج السباكة التقديري (حمامات ومطابخ)", value: fmt(outlets) + " مخرج" }] : [];

  const lump = labor ? computeLumpLabor(items, labor, inp.bathrooms, inp.plumbingInstall) : { lines: [], warnings: [] };
  return {
    areas, groups, lumpLabor: lump.lines, info, warnings: [...groupWarnings, ...lump.warnings],
    totals: sumTotals(groups, lump.lines), note: BOM_FINAL_NOTE
  };
}
// ---------- التقدير السريع (مكالمة عميل): نفس الجداول لكن بخيارات حالة الشقة والجبس بورد ----------
export interface QuickBomInput {
  totalArea: number;
  bedrooms: number;
  bathrooms: number;
  kitchens: number;
  receptions: number;
  state: "brick" | "plastered"; // على الطوب الأحمر أو على المحارة (المحارة لا تُحتسب لو الشقة متحارة)
  gypsumShare: number;          // نسبة الأسقف المعلقة بالجبس بورد من الشقة (0 = بدون جبس بورد)
  plumbingInstall?: PlumbingInstall; // نوع تأسيس السباكة (دفن أو عادي)
}

export function computeQuickBom(
  items: BomItem[],
  materials: BomMaterial[],
  factors: BomRoomFactor[],
  p: QuickBomInput,
  labor?: LaborConfig
): BomResult {
  const base: SimInput = {
    totalArea: p.totalArea,
    bedrooms: p.bedrooms,
    bathrooms: Math.max(1, p.bathrooms),
    kitchens: Math.max(1, p.kitchens),
    receptions: Math.max(1, p.receptions),
    plumbingInstall: p.plumbingInstall
  };

  // كل البنود ما عدا الجبس بورد (والمحارة لو الشقة متحارة). الأسقف تُدهن كلها حتى بدون جبس بورد.
  const main = computeBom(
    items.filter((i) => i.key !== "gypsum" && !(p.state === "plastered" && i.key === "plaster")),
    materials, factors, { ...base, ceilingShare: 1 }, labor
  );

  let gypsumGroups: BomGroup[] = [];
  const share = Math.min(1, Math.max(0, p.gypsumShare));
  const gypsumItem = items.find((i) => i.key === "gypsum");
  if (share > 0 && gypsumItem) {
    // الجبس بورد على الغرف المختارة فقط: المساحة والمحيط يتناسبان مع نسبتها
    gypsumGroups = computeBom([gypsumItem], materials, factors, {
      ...base,
      ceilingShare: share,
      overrides: { perimeter_ml: p.totalArea * DEFAULT_RATIOS.perimeter * share }
    }, labor).groups; // المصنعيات المقطوعة تُحسب مرة واحدة من النتيجة الأساسية فقط
  }

  const groups = [...main.groups, ...gypsumGroups].sort((a, b) => a.item.sort_order - b.item.sort_order);
  return {
    areas: main.areas, groups, lumpLabor: main.lumpLabor, info: main.info, warnings: main.warnings,
    totals: sumTotals(groups, main.lumpLabor), note: BOM_FINAL_NOTE
  };
}

// ---------- ربط الحصر بالمقايسة: تحويل نتيجة الحصر لبنود بنفس شكل بنود المقايسة ----------
export interface EstimateLineShape {
  category: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  laborCost: number;
  description: string;
}

export function bomToEstimateLines(groups: BomGroup[], lump: LumpLabor[] = []): EstimateLineShape[] {
  const out: EstimateLineShape[] = [];
  for (const g of groups) {
    const category = g.item.estimate_category || "decorations";
    for (const l of g.lines) {
      out.push({
        category,
        name: `${l.name} (${g.item.name_ar})`,
        unit: l.unit,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        laborCost: 0,
        description: `من الحصر الفني: ${l.basis}`
      });
    }
    for (const ll of g.laborLines) {
      if (!(ll.cost > 0)) continue;
      out.push({
        category,
        name: ll.name,
        unit: ll.unit,
        quantity: Math.round(ll.base * 100) / 100,
        unitPrice: 0,
        laborCost: Math.round(ll.cost),
        description: `${ll.name}: ${fmt(ll.base)} ${ll.unit} × ${fmt(ll.rate)} جنيه/${ll.unit}`
      });
    }
  }
  for (const l of lump) {
    out.push({
      category: l.category,
      name: l.name,
      unit: "مقطوعة",
      quantity: 1,
      unitPrice: 0,
      laborCost: Math.round(l.amount),
      description: `${l.name}: ${l.basis}`
    });
  }
  return out;
}
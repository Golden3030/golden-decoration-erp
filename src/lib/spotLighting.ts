// حاسبة إضاءة الغرف (سبوتات وبانلات ليد) بقاعدة اللومن، لقسم المشتريات.
// القاعدة (من وصف المستخدم):
//  - اللومن المطلوب = المساحة × اللوكس المعياري للغرفة × معامل الانعكاس (1.15 للألوان الفاتحة، 1.25 للغامقة).
//  - سبوت 7 وات = 630 لومن (90 لومن لكل وات). عدد السبوتات = اللومن اللي السبوتات تغطيه ÷ لومن السبوت لأعلى، وبعدها لأقرب عدد زوجي.
//  - المطبخ والحمام: بانل 18 وات = 1550 لومن، العدد = اللومن ÷ 1550 لأعلى (بدون تقريب زوجي).
//  - نسبة تغطية السبوتات: سبوتات فقط 100%، مع بيت نور 65% (الليد المخفي بيغطي 30 إلى 40%)، مع نجفة 70%.
// التوزيع: شبكة منتظمة، الهامش من الحيط = نصف التباعد. وبيتقارن بالمعتمد (هامش 60 إلى 75 سم، تباعد 120 إلى 150 سم) وبيبلّغ لو خرج عنه.
// دوال بحتة.

export type RoomType = "living" | "bedroom" | "kids" | "kitchen" | "bathroom" | "corridor";
export type SpotSource = "spots_only" | "with_pocket" | "with_chandelier" | "custom";

export const ROOM_LUX: Record<RoomType, { name: string; lux: number; kelvin: string }> = {
  living: { name: "ريسبشن / معيشة", lux: 180, kelvin: "3000K - 4000K" },
  bedroom: { name: "غرفة نوم", lux: 130, kelvin: "3000K (دافئ)" },
  kids: { name: "غرفة أطفال / مذاكرة", lux: 280, kelvin: "4000K (محايد)" },
  kitchen: { name: "مطبخ", lux: 350, kelvin: "4000K - 6000K" },
  bathroom: { name: "حمام", lux: 220, kelvin: "4000K (محايد)" },
  corridor: { name: "طرقة / ممر", lux: 100, kelvin: "3000K" }
};

export const SPOT_SHARE: Record<Exclude<SpotSource, "custom">, number> = { spots_only: 1, with_pocket: 0.65, with_chandelier: 0.7 };

export const SPACING_RULES = { marginMinCm: 60, marginMaxCm: 75, gapMinCm: 120, gapMaxCm: 150 };

export interface RoomLightInput {
  roomType: RoomType;
  lengthM: number;
  widthM: number;
  darkWalls?: boolean;
  source?: SpotSource;
  customShare?: number;     // نسبة تغطية السبوتات لو source = custom (0 إلى 1)
  spotWatts?: number;       // 7 أو 10 أو 12
  lmPerWatt?: number;       // 90
  panelWatts?: number;      // 18
  panelLumens?: number;     // 1550
}

export interface GridLayout {
  rows: number;             // عدد الصفوف على العرض
  cols: number;             // عدد الأعمدة على الطول
  gapWidthCm: number;       // التباعد بين الصفوف (على العرض)
  gapLengthCm: number;      // التباعد بين الأعمدة (على الطول)
  marginWidthCm: number;    // الهامش من الحيط على العرض
  marginLengthCm: number;   // الهامش من الحيط على الطول
  points: { xCm: number; yCm: number }[]; // x على العرض، y على الطول
}

export interface RoomLightResult {
  roomName: string;
  areaM2: number;
  lux: number;
  kelvin: string;
  reflection: number;
  requiredLumens: number;
  fixture: "spots" | "panels";
  spots: { count: number; rawCount: number; watts: number; lumensEach: number; share: number };
  panels: { count: number; watts: number; lumensEach: number };
  deliveredLumens: number;
  totalWatts: number;
  layout: GridLayout | null;
  spacingBasedCount: number;
  assumptions: string[];
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);
const r1 = (x: number) => Math.round(x * 10) / 10;

// شبكة صفوف × أعمدة بعدد الوحدات بالظبط، أقرب لتساوي التباعد في الاتجاهين
export function gridLayout(n: number, widthM: number, lengthM: number): GridLayout | null {
  if (!(n > 0) || !(widthM > 0) || !(lengthM > 0)) return null;
  const W = widthM * 100, L = lengthM * 100;
  let best: { rows: number; cols: number; score: number } | null = null;
  for (let rows = 1; rows <= n; rows++) {
    if (n % rows !== 0) continue;
    const cols = n / rows;
    const score = Math.abs(W / rows - L / cols);
    if (!best || score < best.score - 1e-9) best = { rows, cols, score };
  }
  const { rows, cols } = best!;
  const gapW = W / rows, gapL = L / cols;
  const points: GridLayout["points"] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) points.push({ xCm: (i + 0.5) * gapW, yCm: (j + 0.5) * gapL });
  return { rows, cols, gapWidthCm: gapW, gapLengthCm: gapL, marginWidthCm: gapW / 2, marginLengthCm: gapL / 2, points };
}

// العدد لو اتبعنا المسافات المعتمدة بالحرف: هامش 60 سم وتباعد أقصاه 150 سم
export function spacingBasedCount(widthM: number, lengthM: number): number {
  const along = (dCm: number) => Math.max(1, ceilN((dCm - 2 * SPACING_RULES.marginMinCm) / SPACING_RULES.gapMaxCm) + 1);
  return along(widthM * 100) * along(lengthM * 100);
}

export function computeRoomLighting(inp: RoomLightInput): RoomLightResult {
  const warnings: string[] = [];
  const assumptions: string[] = [];
  const room = ROOM_LUX[inp.roomType] || ROOM_LUX.living;
  const area = inp.lengthM * inp.widthM;
  const reflection = inp.darkWalls ? 1.25 : 1.15;
  const requiredLumens = Math.round(area * room.lux * reflection);
  const spotWatts = inp.spotWatts ?? 7;
  const lmPerWatt = inp.lmPerWatt ?? 90;
  const panelWatts = inp.panelWatts ?? 18;
  const panelLm = inp.panelLumens ?? 1550;
  const lumensEach = spotWatts * lmPerWatt;
  const usesPanels = inp.roomType === "kitchen" || inp.roomType === "bathroom";

  const source = inp.source ?? "spots_only";
  const share = source === "custom" ? Math.min(1, Math.max(0, inp.customShare ?? 1)) : SPOT_SHARE[source];

  let spotCount = 0, rawSpots = 0, panelCount = 0;
  if (usesPanels) {
    panelCount = requiredLumens > 0 ? ceilN(requiredLumens / panelLm) : 0;
    assumptions.push(`${room.name}: بانلات ${panelWatts} وات (${panelLm} لومن للبانل)، العدد = ${requiredLumens} ÷ ${panelLm} لأعلى.`);
  } else {
    rawSpots = requiredLumens > 0 ? ceilN((requiredLumens * share) / lumensEach) : 0;
    spotCount = rawSpots % 2 !== 0 ? rawSpots + 1 : rawSpots;
    assumptions.push(`السبوت ${spotWatts} وات × ${lmPerWatt} لومن/وات = ${lumensEach} لومن. السبوتات بتغطي ${Math.round(share * 100)}% من ${requiredLumens} لومن.`);
    if (rawSpots !== spotCount) assumptions.push(`العدد ${rawSpots} اتقرّب لـ ${spotCount} (عدد زوجي للتناسق في السقف).`);
  }
  assumptions.unshift(`اللومن المطلوب = ${r1(area)} م² × ${room.lux} لوكس × ${reflection} = ${requiredLumens} لومن.`);

  const units = usesPanels ? panelCount : spotCount;
  const layout = gridLayout(units, inp.widthM, inp.lengthM);
  if (layout) {
    const R = SPACING_RULES;
    const checkAxis = (label: string, count: number, gap: number, margin: number) => {
      if (margin < R.marginMinCm - 1e-6 || margin > R.marginMaxCm + 1e-6)
        warnings.push(`الهامش من الحيط على ${label} ${r1(margin)} سم، خارج المعتمد (${R.marginMinCm} إلى ${R.marginMaxCm} سم).`);
      if (count > 1 && (gap < R.gapMinCm - 1e-6 || gap > R.gapMaxCm + 1e-6))
        warnings.push(`التباعد على ${label} ${r1(gap)} سم، خارج المعتمد (${R.gapMinCm} إلى ${R.gapMaxCm} سم).`);
    };
    checkAxis("العرض", layout.rows, layout.gapWidthCm, layout.marginWidthCm);
    checkAxis("الطول", layout.cols, layout.gapLengthCm, layout.marginLengthCm);
  }
  const bySpacing = spacingBasedCount(inp.widthM, inp.lengthM);
  if (!usesPanels && units > 0 && bySpacing !== units)
    warnings.push(`لو اتبعت المسافات المعتمدة بالحرف (هامش ${SPACING_RULES.marginMinCm} سم وتباعد حتى ${SPACING_RULES.gapMaxCm} سم) هيطلع ${bySpacing} سبوت، والعدد بقاعدة اللومن ${units}. المعتمد في الحساب: اللومن.`);
  if (!(area > 0)) warnings.push("اكتب طول وعرض الغرفة.");

  const delivered = usesPanels ? panelCount * panelLm : Math.round(spotCount * lumensEach / Math.max(share, 1e-9));
  return {
    roomName: room.name, areaM2: area, lux: room.lux, kelvin: room.kelvin, reflection, requiredLumens,
    fixture: usesPanels ? "panels" : "spots",
    spots: { count: spotCount, rawCount: rawSpots, watts: spotWatts, lumensEach, share },
    panels: { count: panelCount, watts: panelWatts, lumensEach: panelLm },
    deliveredLumens: delivered,
    totalWatts: spotCount * spotWatts + panelCount * panelWatts,
    layout, spacingBasedCount: bySpacing, assumptions, warnings
  };
}

export const SPOT_ACCEPTANCE: string[] = [
  "الهامش بين أول سبوت والحيط (أو مرايا بيت النور) من 60 إلى 75 سم، والتباعد بين السبوتات من 120 إلى 150 سم.",
  "عدد السبوتات زوجي، وموزعة في شبكة منتظمة من غير بقع مظلمة أو ظل على الحيطان.",
  "المطبخ والحمام بانلات مش سبوتات، واللون 4000K فما فوق (أبيض محايد).",
  "مقاس سبوت 7 وات 7 سم: فتحة القص في الجبس بورد على مقاسه."
];
// الطبقة الهندسية المتجهية للوحات التنفيذية (تُستخدم في الخادم والمتصفح)

export type CadType = "wall" | "opening" | "furniture" | "symbol" | "run" | "zone" | "dimension" | "label";

export interface CadElement {
  id: string;
  type: CadType;
  kind: string;
  points: { x: number; y: number }[]; // نسبية 0..1000 (x من العرض، y من الارتفاع)
  thickness?: number; // للحوائط: 0..1000 من الضلع الأكبر
  rotation?: number;
  text?: string;
  name?: string; // اسم قطعة الأثاث
  size?: string;
  room?: string; // لوحة التجهيزات
  spec?: string;
  height?: string;
  data?: Record<string, string>; // بيانات السباكة
  tag?: string; // رقم البند (هـ1، ب1...)
  cols?: number;
  rows?: number;
}

export interface CadTable {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

// رقم البند على اللوحة والجدول: هـ للهدم، ب للبناء، ف للفتحات
export function elementTag(el: CadElement, all: CadElement[]): string {
  if (el.tag) return el.tag;
  const same = all.filter((e) => e.type === el.type && (el.type === "opening" || e.kind === el.kind));
  const prefix = el.type === "opening" ? "ف" : el.kind === "demolition" ? "هـ" : "ب";
  return `${prefix}${same.findIndex((e) => e.id === el.id) + 1}`;
}

export const KIND_LABELS: Record<string, string> = {
  demolition: "حوائط مطلوب هدمها", new: "حوائط جديدة",
  door: "باب مستحدث/معدل", window: "شباك مستحدث/معدل",
  bed: "سرير", sofa: "كنبة", armchair: "فوتيه", table: "ترابيزة", dining: "سفرة", wardrobe: "دولاب",
  desk: "مكتب", tv_unit: "وحدة تلفزيون", kitchen_counter: "وحدات مطبخ", sink: "حوض مطبخ", stove: "بوتاجاز",
  fridge: "ثلاجة", washer: "غسالة", toilet: "مرحاض", basin: "حوض غسيل", shower: "شاور", generic: "قطعة أثاث",
  socket: "بريزة", socket_gfi: "بريزة محمية", socket_data: "مخرج داتا", switch: "مفتاح إنارة",
  switch_two: "مفتاح ديفياتير", spot: "سبوت", chandelier: "نجفة", ac_indoor: "تكييف - وحدة داخلية",
  ac_outdoor: "تكييف - وحدة خارجية", heater: "سخان", tv: "شاشة", water_cold: "تغذية باردة",
  water_hot: "تغذية ساخنة", drain_point: "صفاية", wc_drain: "صرف مرحاض", elevation: "علامة واجهة",
  niche: "تجويف (Niche)", start_point: "نقطة بداية الرص", circuit: "دائرة كهرباء", refrigerant: "مواسير فريون",
  condensate: "صرف تكييف", sewage: "خط صرف", led: "إضاءة LED", curtain: "بيت ستارة",
  shadow_gap: "شادو جاب", feature_wall: "تجليد حائط", wall_tile: "سيراميك حوائط",
  gypsum: "سقف جبس بورد", floor_tile: "بلاط أرضيات"
};

const FURNITURE = ["bed", "sofa", "armchair", "table", "dining", "wardrobe", "desk", "tv_unit", "kitchen_counter", "sink", "stove", "fridge", "washer", "toilet", "basin", "shower", "generic"];

type Spec = Partial<Record<CadType, string[]>>;
const COMMON: Spec = { dimension: ["dimension"], label: ["label"] };

// العناصر المسموحة لكل لوحة
export const DRAWING_SPECS: Record<string, Spec> = {
  "GD-ARC-00": { ...COMMON, wall: ["demolition", "new"], opening: ["door", "window"] },
  "GD-FUR-01": { ...COMMON, furniture: FURNITURE },
  "GD-EQP-01": { ...COMMON, symbol: ["tv", "ac_indoor", "ac_outdoor", "heater"], furniture: ["fridge", "stove", "washer"] },
  "GD-ELC-01": { ...COMMON, symbol: ["socket", "socket_gfi", "socket_data", "switch", "switch_two", "spot", "chandelier"], run: ["circuit", "led"] },
  "GD-HVC-01": { ...COMMON, symbol: ["ac_indoor", "ac_outdoor"], run: ["refrigerant", "condensate"] },
  "GD-GYP-01": { ...COMMON, zone: ["gypsum"], run: ["led", "curtain", "shadow_gap"], symbol: ["spot", "chandelier", "ac_indoor"] },
  "GD-PLM-01": { ...COMMON, symbol: ["water_cold", "water_hot", "drain_point", "wc_drain", "heater"], run: ["water_cold", "water_hot", "sewage"], furniture: ["toilet", "basin", "shower", "sink", "washer"] },
  "GD-FLR-01": { ...COMMON, zone: ["floor_tile"], symbol: ["start_point"] },
  "GD-WAL-01": { ...COMMON, run: ["wall_tile"], symbol: ["niche", "elevation"] },
  "GD-ELV-01": { ...COMMON, run: ["feature_wall"], symbol: ["elevation"] }
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// النموذج يرسل النقاط بصيغة [y, x] (صيغة Gemini الأصلية) ونحولها هنا إلى {x, y}
export function normalizeElements(raw: unknown, code: string): { elements: CadElement[]; rejected: number } {
  const spec = DRAWING_SPECS[code];
  const list = Array.isArray(raw) ? raw.slice(0, 300) : [];
  const elements: CadElement[] = [];
  let rejected = 0;

  list.forEach((item: any, i) => {
    const type = item?.type as CadType;
    let kind = String(item?.kind || "");
    if (type === "dimension" || type === "label") kind = type;
    const points = (Array.isArray(item?.points) ? item.points : [])
      .filter((p: any) => Array.isArray(p) && p.length === 2 && p.every((n: any) => Number.isFinite(Number(n))))
      .map((p: any) => ({ x: clamp(Number(p[1]), 0, 1000), y: clamp(Number(p[0]), 0, 1000) }));
    const needed = type === "symbol" || type === "label" ? 1 : type === "zone" && points.length > 2 ? 3 : 2;

    if (!spec?.[type]?.includes(kind) || points.length < needed) {
      rejected++;
      return;
    }
    elements.push({
      id: `${code}-${i}`,
      type,
      kind,
      points,
      thickness: clamp(Number(item.thickness) || 10, 4, 30),
      rotation: [0, 90, 180, 270].includes(Number(item.rotation)) ? Number(item.rotation) : 0,
      text: item.text ? String(item.text).slice(0, 60) : undefined,
      cols: item.cols ? clamp(Math.round(Number(item.cols)), 1, 60) : undefined,
      rows: item.rows ? clamp(Math.round(Number(item.rows)), 1, 60) : undefined
    });
  });

  return { elements, rejected };
}

export function normalizeTables(raw: unknown): CadTable[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t: any) => t && Array.isArray(t.headers) && Array.isArray(t.rows))
    .slice(0, 6)
    .map((t: any) => ({
      title: String(t.title || "جدول"),
      headers: t.headers.map(String),
      rows: t.rows.filter(Array.isArray).map((r: any[]) => r.map((c) => (typeof c === "number" ? c : String(c ?? "-"))))
    }));
}

// تصغير الصورة (أو تحميلها من رابط) وتحويلها إلى data URL قبل إرسالها للنموذج
export async function toSizedDataUrl(src: string, maxSide = 2000): Promise<string> {
  const blob = await (await fetch(src)).blob();
  if (!blob.type.startsWith("image/")) {
    throw new Error("ملف المسقط ليس صورة (مثلاً PDF). ارفع المسقط كصورة PNG أو JPG.");
  }
  // عنصر Image يقرأ كل صيغ الصور (ومنها SVG) ويحترم اتجاه التصوير
  const url = URL.createObjectURL(blob);
  const canvas = document.createElement("canvas");
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذر تجهيز الصورة.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  } finally {
    URL.revokeObjectURL(url);
  }
  return canvas.toDataURL("image/jpeg", 0.9);
}

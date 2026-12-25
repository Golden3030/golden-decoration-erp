// قطع الأثاث وأجهزة المطبخ بمقاساتها الافتراضية (عرض × عمق بالمتر، وظهر القطعة لأعلى)
import type { CadElement } from "@/lib/cadTypes";

export interface FurniturePreset { name: string; en: string; kind: string; w: number; d: number; appliance?: boolean }

export const FURNITURE_PRESETS: FurniturePreset[] = [
  { name: "كنبة 3", en: "Main Sofa", kind: "sofa", w: 2.2, d: 0.9 },
  { name: "فوتيه", en: "Armchair", kind: "armchair", w: 0.9, d: 0.9 },
  { name: "ترابيزة صالون", en: "Coffee Table", kind: "table", w: 1.2, d: 0.6 },
  { name: "كنسول", en: "Console", kind: "console", w: 1.2, d: 0.4 },
  { name: "وحدة تلفزيون", en: "TV Console", kind: "tv_unit", w: 1.8, d: 0.45 },
  { name: "سفرة", en: "Dining Table + Chairs", kind: "dining", w: 1.8, d: 1.4 },
  { name: "سرير مزدوج", en: "Double Bed", kind: "bed", w: 1.6, d: 2 },
  { name: "سرير مفرد", en: "Single Bed", kind: "bed", w: 1, d: 2 },
  { name: "كومودينو", en: "Nightstand", kind: "nightstand", w: 0.45, d: 0.45 },
  { name: "دولاب", en: "Wardrobe", kind: "wardrobe", w: 2, d: 0.6 },
  { name: "مكتب", en: "Study Desk", kind: "desk", w: 1.4, d: 0.7 },
  { name: "كرسي", en: "Chair", kind: "chair", w: 0.5, d: 0.5 },
  { name: "وحدة مطبخ", en: "Kitchen Counter", kind: "kitchen_counter", w: 2, d: 0.6 },
  { name: "حوض مطبخ", en: "Kitchen Sink", kind: "sink", w: 0.8, d: 0.6 },
  { name: "بوتاجاز", en: "Cooker", kind: "stove", w: 0.6, d: 0.6, appliance: true },
  { name: "ثلاجة", en: "Refrigerator", kind: "fridge", w: 0.7, d: 0.7, appliance: true },
  { name: "فرن", en: "Oven", kind: "oven", w: 0.6, d: 0.6, appliance: true },
  { name: "ميكروويف", en: "Microwave", kind: "microwave", w: 0.5, d: 0.35, appliance: true },
  { name: "شفاط", en: "Cooker Hood", kind: "hood", w: 0.6, d: 0.5, appliance: true },
  { name: "غسالة أطباق", en: "Dishwasher", kind: "dishwasher", w: 0.6, d: 0.6, appliance: true },
  { name: "غسالة", en: "Washing Machine", kind: "washer", w: 0.6, d: 0.6, appliance: true },
  { name: "مرحاض", en: "WC", kind: "toilet", w: 0.4, d: 0.7 },
  { name: "حوض غسيل", en: "Wash Basin", kind: "basin", w: 0.6, d: 0.5 },
  { name: "شاور", en: "Shower", kind: "shower", w: 0.9, d: 0.9 }
];

type Size = { w: number; h: number };

// أبعاد الصندوق على الرسم (نسبية 0..1000) مع مراعاة الدوران
export function footprint(w: number, d: number, rotation: number, metersPerWidth: number, plan: Size) {
  const [across, down] = rotation % 180 ? [d, w] : [w, d];
  return { w: (across / metersPerWidth) * 1000, h: (((down / metersPerWidth) * plan.w) / plan.h) * 1000 };
}

export function boxAt(center: { x: number; y: number }, box: Size): CadElement["points"] {
  return [
    { x: center.x - box.w / 2, y: center.y - box.h / 2 },
    { x: center.x + box.w / 2, y: center.y + box.h / 2 }
  ];
}

export const centerOf = (el: CadElement) => ({ x: (el.points[0].x + el.points[1].x) / 2, y: (el.points[0].y + el.points[1].y) / 2 });

// دوران 90° حول المركز (التبديل يتم بالبكسل حتى لا تتشوه المقاسات)
export function rotateElement(el: CadElement, plan: Size): CadElement {
  const [a, b] = el.points;
  const w = (((b.y - a.y) / 1000) * plan.h * 1000) / plan.w;
  const h = (((b.x - a.x) / 1000) * plan.w * 1000) / plan.h;
  return { ...el, rotation: ((el.rotation || 0) + 90) % 360, points: boxAt(centerOf(el), { w, h }) };
}

export const FURNITURE_GROUPS: { label: string; kinds: string[] }[] = [
  { label: "معيشة وسفرة", kinds: ["sofa", "armchair", "table", "console", "tv_unit", "dining", "chair"] },
  { label: "غرف النوم", kinds: ["bed", "nightstand", "wardrobe", "desk"] },
  { label: "المطبخ", kinds: ["kitchen_counter", "sink", "stove", "fridge", "oven", "microwave", "hood", "dishwasher", "washer"] },
  { label: "الحمام", kinds: ["toilet", "basin", "shower"] }
];

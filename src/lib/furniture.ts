// قطع الأثاث بمقاساتها الافتراضية (عرض × عمق بالمتر، وظهر القطعة لأعلى)
import type { CadElement } from "@/lib/cadTypes";

export interface FurniturePreset { name: string; kind: string; w: number; d: number }

export const FURNITURE_PRESETS: FurniturePreset[] = [
  { name: "سرير مزدوج", kind: "bed", w: 1.6, d: 2 },
  { name: "سرير مفرد", kind: "bed", w: 1, d: 2 },
  { name: "دولاب", kind: "wardrobe", w: 2, d: 0.6 },
  { name: "كنبة 3", kind: "sofa", w: 2.2, d: 0.9 },
  { name: "فوتيه", kind: "armchair", w: 0.9, d: 0.9 },
  { name: "ترابيزة صالون", kind: "table", w: 1.2, d: 0.6 },
  { name: "سفرة", kind: "dining", w: 1.8, d: 1.4 },
  { name: "وحدة تلفزيون", kind: "tv_unit", w: 1.8, d: 0.45 },
  { name: "مكتب", kind: "desk", w: 1.4, d: 0.7 },
  { name: "وحدة مطبخ", kind: "kitchen_counter", w: 2, d: 0.6 },
  { name: "حوض مطبخ", kind: "sink", w: 0.8, d: 0.6 },
  { name: "بوتاجاز", kind: "stove", w: 0.6, d: 0.6 },
  { name: "ثلاجة", kind: "fridge", w: 0.7, d: 0.7 },
  { name: "غسالة", kind: "washer", w: 0.6, d: 0.6 },
  { name: "مرحاض", kind: "toilet", w: 0.4, d: 0.7 },
  { name: "حوض غسيل", kind: "basin", w: 0.6, d: 0.5 },
  { name: "شاور", kind: "shower", w: 0.9, d: 0.9 }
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

export const groupKey = (el: CadElement) => `${el.name || el.kind}|${el.text || ""}`;

// جدول حصر الفرش: القطعة، المقاس، العدد
export function furnitureRows(elements: CadElement[]): { key: string; row: (string | number)[] }[] {
  const groups = new Map<string, { key: string; row: (string | number)[] }>();
  for (const el of elements.filter((e) => e.type === "furniture")) {
    const key = groupKey(el);
    const group = groups.get(key) || { key, row: [el.name || el.kind, el.size || "-", 0] };
    group.row[2] = Number(group.row[2]) + 1;
    groups.set(key, group);
  }
  return Array.from(groups.values());
}

// أدوات لوحة التجهيزات، وبناء جداول لوحتي الفرش والتجهيزات من العناصر المرسومة
import type { CadElement, CadTable } from "@/lib/cadTypes";
import { FURNITURE_PRESETS } from "@/lib/furniture";

export interface SheetTable extends CadTable {
  ids?: string[][]; // عناصر كل صف (للحذف)
  widths?: number[];
}

export const EQUIPMENT = {
  ac: { label: "تكييف داخلي", prefix: "AC-", kind: "ac_unit", w: 0.9, d: 0.25, spec: "SPLIT 1.5 TR", specLabel: "القدرة" },
  tv: { label: "تلفزيون", prefix: "TV-", kind: "tv_screen", w: 1.2, d: 0.1, spec: "منتصف وحدة التلفزيون", specLabel: "الموضع" },
  wh: { label: "سخان", prefix: "WH-", kind: "water_heater", w: 0.35, d: 0.35, spec: "سخان فوري", specLabel: "النوع" },
  ef: { label: "شفاط حمام", prefix: "EF-", kind: "exhaust_fan", w: 0.3, d: 0.3, spec: "بالسقف", specLabel: "التركيب" },
  cove: { label: "سقف فلات + إضاءة مخفية", prefix: "FC-", kind: "ceiling_cove", w: 0, d: 0, spec: "سقف فلات مع إضاءة مخفية", specLabel: "نوع السقف" },
  flat: { label: "سقف فلات", prefix: "FC-", kind: "ceiling_recessed", w: 0, d: 0, spec: "سقف فلات", specLabel: "نوع السقف" },
  cornice: { label: "بيت نور", prefix: "BN-", kind: "led", w: 0, d: 0, spec: "بيت نور", specLabel: "الوصف" },
  other: { label: "عنصر آخر", prefix: "X-", kind: "generic", w: 0.5, d: 0.5, spec: "", specLabel: "ملاحظة" }
};
export type EquipmentKey = keyof typeof EQUIPMENT;

export function nextRef(elements: CadElement[], prefix: string): string {
  const last = Math.max(0, ...elements.filter((e) => e.tag?.startsWith(prefix)).map((e) => Number(e.tag!.slice(prefix.length))));
  return prefix === "FC-" ? `${prefix}${String(last + 1).padStart(2, "0")}` : `${prefix}${last + 1}`;
}

const one = (title: string, headers: string[], widths: number[], list: CadElement[], row: (e: CadElement, i: number) => (string | number)[]): SheetTable => ({
  title, headers, widths, rows: list.map(row), ids: list.map((e) => [e.id])
});

function grouped(title: string, headers: string[], widths: number[], list: CadElement[], row: (e: CadElement) => (string | number)[]): SheetTable {
  const groups = new Map<string, CadElement[]>();
  for (const el of list) {
    const key = JSON.stringify(row(el));
    groups.set(key, [...(groups.get(key) || []), el]);
  }
  const all = Array.from(groups.values());
  return { title, headers, widths, rows: all.map((g) => [...row(g[0]), g.length]), ids: all.map((g) => g.map((e) => e.id)) };
}

const presetOf = (e: CadElement) => FURNITURE_PRESETS.find((p) => p.name === e.name);
const filled = (tables: SheetTable[]) => tables.filter((t) => t.rows.length);

export function furnitureTables(elements: CadElement[]): SheetTable[] {
  const of = (kind: string) => elements.filter((e) => e.kind === kind);
  const rooms = of("room");
  const areas = one("جدول المساحات الصافية", ["م", "الفراغ", "الأبعاد", "المساحة م²"], [10, 40, 34, 16], rooms, (e, i) => {
    const [w, d] = (e.size || "").split("x").map(Number);
    return [i + 1, e.name || "-", e.size ? `\u2066${e.size}\u2069 م` : "-", w && d ? (w * d).toFixed(2) : "-"];
  });
  if (rooms.length) {
    const total = areas.rows.reduce((sum, r) => sum + (Number(r[3]) || 0), 0);
    areas.rows.push(["", "إجمالي المساحة", "", total.toFixed(2)]);
    areas.ids!.push([]);
  }
  return filled([
    grouped("جدول حصر الأثاث", ["القطعة", "المقاس (م)", "العدد"], [55, 30, 15],
      elements.filter((e) => e.type === "furniture"), (e) => [e.name || e.kind, e.size || "-"]),
    areas,
    grouped("جدول حصر الأبواب", ["الرمز", "المقاس (سم)", "العدد"], [30, 50, 20], of("door_tag"), (e) => [e.tag || "-", e.size || "-"]),
    grouped("جدول حصر الشبابيك", ["الرمز", "المقاس (سم)", "العدد"], [30, 50, 20], of("window_tag"), (e) => [e.tag || "-", e.size || "-"])
  ]);
}

// الأسقف الفلات بالمتر المربع، وبيت النور بالمتر الطولي
function ceilingTable(list: CadElement[]): SheetTable {
  const numbers = (e: CadElement) => (e.size?.match(/\d+(\.\d+)?/g) || []).map(Number);
  const quantity = (e: CadElement) => (e.kind === "led" ? numbers(e)[0] || 0 : (numbers(e)[0] || 0) * (numbers(e)[1] || 0));
  const table = one("جدول الأسقف وبيت النور", ["الرمز", "الفراغ", "النوع", "المقاس (م)", "الكمية", "الارتفاع"], [10, 17, 29, 17, 15, 12], list, (e) => [
    e.tag!, e.room || "-", e.spec || "-", e.size || "-", `${quantity(e).toFixed(2)} ${e.kind === "led" ? "م.ط" : "م²"}`, e.height || "-"
  ]);
  for (const [linear, name, unit] of [[false, "إجمالي الأسقف", "م²"], [true, "إجمالي بيت النور", "م.ط"]] as const) {
    const total = list.filter((e) => (e.kind === "led") === linear).reduce((sum, e) => sum + quantity(e), 0);
    if (total > 0) {
      table.rows.push(["", "", name, "", `${total.toFixed(2)} ${unit}`, ""]);
      table.ids!.push([]);
    }
  }
  return table;
}

export function equipmentTables(elements: CadElement[], furniture: CadElement[]): SheetTable[] {
  const of = (...kinds: string[]) => elements.filter((e) => kinds.includes(e.kind));
  return filled([
    one("جدول التكييف", ["الرمز", "الفراغ", "القدرة", "التركيب"], [13, 35, 27, 25], of("ac_unit"), (e) => [e.tag!, e.room || "-", e.spec || "-", "معلق بالحائط"]),
    one("جدول التلفزيونات", ["الرمز", "الفراغ", "التركيب", "الموضع"], [13, 33, 27, 27], of("tv_screen"), (e) => [e.tag!, e.room || "-", "معلق بالحائط", e.spec || "-"]),
    one("جدول تجهيزات الحمام", ["الرمز", "الفراغ", "النوع", "المقاس (م)"], [13, 27, 38, 22], of("water_heater", "exhaust_fan"), (e) => [e.tag!, e.room || "-", e.spec || "-", e.size || "-"]),
    ceilingTable(of("ceiling_cove", "ceiling_recessed", "led")),
    one("تجهيزات أخرى", ["الرمز", "البند", "الفراغ", "المقاس (م)"], [13, 37, 28, 22], of("generic"), (e) => [e.tag!, e.name || "-", e.room || "-", e.size || "-"]),
    grouped("أجهزة المطبخ", ["الجهاز", "المقاس (م)", "العدد"], [55, 30, 15],
      furniture.filter((e) => presetOf(e)?.appliance), (e) => [e.name!, e.size || "-"])
  ]);
}

// عناصر الكهرباء والإنارة ورموزها، وجداول الحصر والدوائر
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

export type ElecGroup = "light" | "socket" | "switch" | "other";
export interface ElecItem { label: string; group: ElecGroup; spec: string; height?: string; box?: string; circuit: string }

export const ELEC_GROUPS: [ElecGroup, string][] = [["light", "إنارة"], ["socket", "برايز"], ["switch", "مفاتيح"], ["other", "علب ولوحة"]];
export const BOX_SIZES = ["3 موديول", "4 موديول", "6 موديول", "مستديرة", "بدون"];

export const ELEC: Record<string, ElecItem> = {
  el_spot: { label: "سبوت LED", group: "light", spec: "4000K - 9W", circuit: "C1" },
  el_chandelier: { label: "نجفة / معلقة", group: "light", spec: "4000K", circuit: "C1" },
  el_ceiling: { label: "بلافونيرة", group: "light", spec: "4000K - 18W", circuit: "C1" },
  el_mirror: { label: "إضاءة مرآة / دولاب", group: "light", spec: "4000K", circuit: "C1" },
  el_wp_light: { label: "إنارة خارجية WP", group: "light", spec: "4000K - 12W", circuit: "C1" },
  el_led: { label: "شريط LED", group: "light", spec: "4000K - 12W/m", circuit: "C1" },
  el_socket: { label: "بريزة دوبلكس", group: "socket", spec: "عمومية", height: "30", box: "3 موديول", circuit: "C2" },
  el_counter: { label: "بريزة رخامة مطبخ", group: "socket", spec: "المطبخ", height: "110", box: "3 موديول", circuit: "C3" },
  el_tv: { label: "بريزة تلفزيون + داتا", group: "socket", spec: "TV", height: "100", box: "4 موديول", circuit: "C2" },
  el_wp: { label: "بريزة خارجية WP", group: "socket", spec: "التراس", height: "40", box: "3 موديول", circuit: "C2" },
  el_heater: { label: "مخرج سخان", group: "socket", spec: "دائرة مستقلة", height: "180", box: "3 موديول", circuit: "C4" },
  el_ac: { label: "مخرج تكييف", group: "socket", spec: "دائرة مستقلة", height: "220", box: "3 موديول", circuit: "C5" },
  el_sw1: { label: "مفتاح مفرد", group: "switch", spec: "إنارة", height: "120", box: "3 موديول", circuit: "C1" },
  el_sw2: { label: "مفتاح مزدوج", group: "switch", spec: "إنارة", height: "120", box: "3 موديول", circuit: "C1" },
  el_sw3: { label: "مفتاح ثلاثي", group: "switch", spec: "إنارة", height: "120", box: "3 موديول", circuit: "C1" },
  el_2way: { label: "مفتاح ديفياتير", group: "switch", spec: "طرفين", height: "120", box: "3 موديول", circuit: "C1" },
  el_dimmer: { label: "مفتاح ديمر", group: "switch", spec: "خافت", height: "120", box: "3 موديول", circuit: "C1" },
  el_wp_sw: { label: "مفتاح خارجي WP", group: "switch", spec: "التراس", height: "120", box: "3 موديول", circuit: "C1" },
  el_custom: { label: "عنصر آخر", group: "other", spec: "", height: "30", box: "بدون", circuit: "" },
  el_magic: { label: "علبة ماجيك إضافية", group: "other", spec: "", box: "3 موديول", circuit: "" },
  el_junction: { label: "علبة توزيع (بواط)", group: "other", spec: "", circuit: "" },
  el_db: { label: "لوحة التوزيع DB", group: "other", spec: "مخفية", height: "160", circuit: "" }
};

// رمز كل عنصر كنص SVG (يستخدم في الرسم ومفتاح الرموز معاً)
export function glyph(kind: string, r: number): string {
  const group = ELEC[kind]?.group;
  const color = group === "light" ? "#d97706" : group === "socket" ? "#1d4ed8" : "#111827";
  const sw = r * 0.18;
  const line = (d: string) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;
  const circle = (radius: number, fill = "#fff", cx = 0, cy = 0) => `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${color}" stroke-width="${sw}"/>`;
  const word = (value: string, y = 0, size = 0.8) => `<text x="0" y="${y}" font-size="${r * size}" font-weight="400" text-anchor="middle" dominant-baseline="central" fill="${color}" direction="ltr">${value}</text>`;
  const cross = (k: number) => line(`M${-r * k},0 H${r * k} M0,${-r * k} V${r * k}`);
  const box = (value: string) => `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="${color}" stroke-width="${sw}"/>${word(value)}`;
  // برايز: نصف دائرة بخطين
  const socket = (tag: string) => `<path d="M${-r},0 A${r},${r} 0 0 1 ${r},0 Z" fill="#fff" stroke="${color}" stroke-width="${sw}"/>${line(`M${-r},${r * 0.35} H${r} M${-r * 0.35},${-r} V${-r * 1.5} M${r * 0.35},${-r} V${-r * 1.5}`)}${tag ? word(tag, r * 0.9, 0.75) : ""}`;
  // مفاتيح: دائرة صغيرة بذراع
  const toggle = (tag: string) => `${circle(r * 0.45)}${line(`M${r * 0.32},${-r * 0.32} L${r * 1.1},${-r * 1.1} h${r * 0.4}`)}${tag ? word(tag, r * 1.05, 0.75) : ""}`;

  switch (kind) {
    case "el_spot": return circle(r * 0.75) + cross(1);
    case "el_chandelier": return circle(r) + circle(r * 0.45) + cross(1.4);
    case "el_ceiling": return circle(r) + circle(r * 0.6);
    case "el_mirror": return `<rect x="${-r * 1.4}" y="${-r * 0.35}" width="${r * 2.8}" height="${r * 0.7}" fill="#fff" stroke="${color}" stroke-width="${sw}"/>`;
    case "el_wp_light": return circle(r) + word("WP", 0, 0.85);
    case "el_socket": return socket("");
    case "el_counter": return socket("C");
    case "el_tv": return box("TV");
    case "el_wp": return socket("WP");
    case "el_heater": return box("WH");
    case "el_ac": return box("AC");
    case "el_sw1": return toggle("");
    case "el_sw2": return toggle("2G");
    case "el_sw3": return toggle("3G");
    case "el_2way": return toggle("2W");
    case "el_dimmer": return toggle("DM");
    case "el_wp_sw": return toggle("WP");
    case "el_custom": return box("+");
    case "el_magic": return box("M");
    case "el_junction": return circle(r) + word("J");
    case "el_db": return `<path d="M${-r * 1.6},${r * 0.7} L${r * 1.6},${-r * 0.7} V${r * 0.7} Z" fill="${color}"/><rect x="${-r * 1.6}" y="${-r * 0.7}" width="${r * 3.2}" height="${r * 1.4}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;
    default: return "";
  }
}

export interface Circuit { id: string; name: string; breaker: string; wire: string }

// قيم مبدئية شائعة، يجب مراجعتها واعتمادها من مهندس كهرباء حسب الأحمال
export const DEFAULT_CIRCUITS: Circuit[] = [
  { id: "C1", name: "الإنارة", breaker: "10", wire: "2" },
  { id: "C2", name: "البرايز العمومية", breaker: "16", wire: "3" },
  { id: "C3", name: "برايز المطبخ", breaker: "20", wire: "4" },
  { id: "C4", name: "السخان", breaker: "25", wire: "4" },
  { id: "C5", name: "تكييف 1", breaker: "25", wire: "4" },
  { id: "C6", name: "تكييف 2", breaker: "25", wire: "4" },
  { id: "C7", name: "تكييف 3", breaker: "25", wire: "4" }
];

// فحص تقريبي: أكبر قاطع معتاد لكل مقطع سلك نحاس داخل مواسير
const MAX_BREAKER: [number, number][] = [[1.5, 10], [2, 16], [3, 20], [4, 25], [6, 32], [10, 50], [16, 63]];
export function circuitWarnings(circuits: Circuit[]): string[] {
  return circuits.flatMap((c) => {
    const breaker = Number(c.breaker), wire = Number(c.wire);
    if (!breaker || !wire) return [`${c.id}: القاطع أو مقطع السلك غير محدد.`];
    const max = [...MAX_BREAKER].reverse().find(([mm]) => wire >= mm)?.[1] || 0;
    return breaker > max ? [`${c.id}: قاطع ${breaker}A كبير على سلك ${wire} مم² (الأقصى المعتاد ${max}A).`] : [];
  });
}

export function electricalTables(elements: CadElement[], circuits: Circuit[]): SheetTable[] {
  const meters = (list: CadElement[]) => list.reduce((sum, e) => sum + (Number(e.size) || 0), 0);
  const of = (kind: string) => elements.filter((e) => e.kind === kind);
  const byGroup = (group: ElecGroup) => Object.keys(ELEC).filter((k) => ELEC[k].group === group && of(k).length);
  const count = (kind: string) => (kind === "el_led" ? `${meters(of(kind)).toFixed(2)} م.ط` : of(kind).length);
  const ids = (list: CadElement[]) => list.map((e) => e.id);

  const lighting: SheetTable = {
    title: "جدول الإنارة", headers: ["النوع", "المواصفة", "الكمية"], widths: [45, 35, 20],
    rows: byGroup("light").map((k) => [ELEC[k].label, ELEC[k].spec, count(k)]),
    ids: byGroup("light").map((k) => ids(of(k)))
  };
  // البرايز والمفاتيح تُجمع حسب النوع والارتفاع
  const points = (title: string, group: ElecGroup): SheetTable => {
    const map = new Map<string, CadElement[]>();
    for (const e of elements.filter((x) => ELEC[x.kind]?.group === group)) {
      const key = `${e.kind}|${e.height || ""}`;
      map.set(key, [...(map.get(key) || []), e]);
    }
    const all = Array.from(map.values());
    return {
      title, headers: ["النوع", "الارتفاع (سم)", "العدد"], widths: [55, 25, 20],
      rows: all.map((g) => [ELEC[g[0].kind].label, g[0].height || "-", g.length]), ids: all.map(ids)
    };
  };

  // علبة ماجيك لكل نقطة حسب مقاسها المختار
  const boxes = new Map<string, number>();
  for (const e of elements) if (e.spec && BOX_SIZES.includes(e.spec) && e.spec !== "بدون") boxes.set(e.spec, (boxes.get(e.spec) || 0) + 1);
  const boxRows: (string | number)[][] = Array.from(boxes, ([size, n]) => [`علبة ماجيك ${size}`, n]);
  if (of("el_junction").length) boxRows.push(["علبة توزيع (بواط)", of("el_junction").length]);
  if (boxRows.length) boxRows.push(["الإجمالي", boxRows.reduce((sum, r) => sum + Number(r[1]), 0)]);

  const circuitTable: SheetTable = {
    title: "جدول الدوائر والقواطع", headers: ["الدائرة", "الوصف", "القاطع", "السلك", "النقاط"], widths: [13, 41, 16, 16, 14],
    rows: circuits.map((c) => [c.id, c.name, c.breaker ? `${c.breaker}A` : "-", c.wire ? `${c.wire} مم²` : "-", elements.filter((e) => e.room === c.id && ELEC[e.kind]?.group !== "switch").length]),
    ids: circuits.map(() => [])
  };

  return [
    lighting,
    points("جدول البرايز", "socket"),
    points("جدول المفاتيح", "switch"),
    { title: "حصر علب الماجيك والبواط", headers: ["النوع", "العدد"], widths: [75, 25], rows: boxRows, ids: boxRows.map(() => []) },
    circuitTable,
    {
      title: "عناصر إضافية", headers: ["البند", "الارتفاع (سم)"], widths: [70, 30],
      rows: of("el_custom").map((e) => [e.name || "-", e.height || "-"]), ids: of("el_custom").map((e) => [e.id])
    }
  ].filter((t) => t.rows.length);
}

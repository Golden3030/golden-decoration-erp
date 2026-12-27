// لوحتا التكييف والجبس بورد: العناصر والرموز والجداول. البيانات غير المعتمدة تبقى [REV]
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";
import { PATTERNS, START_OPTIONS, floorSvg, floorTables } from "@/lib/sheetFloor";
import { WALL_STARTS } from "@/lib/sheetWall";

export type MepShape = "box" | "point" | "run" | "zone";
export interface MepItem { label: string; shape: MepShape; code: string; color: string; dash?: boolean; fill?: string; w?: number; d?: number; chain?: boolean; fields: [string, string, string, string[]?][] }

const REV = "[REV]";
export const MEP: Record<string, Record<string, MepItem>> = {
  "GD-HVC-01": {
    ac_in: { label: "وحدة داخلية", shape: "box", code: "AC", color: "#374151", w: 0.9, d: 0.25, fields: [["type", "النوع", "Split High-Wall"], ["capacity", "القدرة", REV], ["model", "الموديل", REV]] },
    ac_out: { label: "وحدة خارجية", shape: "box", code: "CU", color: "#374151", w: 0.8, d: 0.35, fields: [["capacity", "القدرة", REV], ["mount", "طريقة التثبيت", "كوابيل + قواعد مطاطية"], ["clearance", "خلوص الصيانة", REV]] },
    ac_gas: { label: "مسار فريون", shape: "run", code: "R", color: "#7c3aed", chain: true, fields: [["unit", "الوحدة", "AC-01"], ["gas", "قطر السحب", REV], ["liquid", "قطر السائل", REV], ["insulation", "العزل", "Armaflex " + REV], ["rise", "صعود/نزول رأسي (م)", "0"]] },
    ac_drain: { label: "صرف تكثيف", shape: "run", code: "D", color: "#0891b2", dash: true, chain: true, fields: [["unit", "الوحدة", "AC-01"], ["dia", "القطر", '3/4"'], ["material", "الخامة", "UPVC"], ["slope", "الميل", "1%"], ["to", "نقطة الربط", REV], ["rise", "نزول رأسي (م)", "0"]] },
    ac_sleeve: { label: "اختراق حائط", shape: "point", code: "WS", color: "#111827", fields: [["dia", "قطر الجلبة", REV], ["type", "النوع", "PVC Sleeve"], ["seal", "العزل", "فوم + سيليكون"]] },
    ac_switch: { label: "مفتاح فصل DP", shape: "point", code: "DP", color: "#b45309", fields: [["circuit", "رقم الدائرة", REV]] },
    ac_custom: { label: "عنصر آخر", shape: "point", code: "X", color: "#111827", fields: [["note", "ملاحظة", ""]] }
  },
  "GD-FLR-01": {
    fl_zone: { label: "فراغ بلاط", shape: "zone", code: "T", color: "#6b7280", fields: [["type", "نوع البلاط", "بورسلين"], ["finish", "التشطيب", REV], ["tw", "عرض البلاطة (مم)", "600"], ["th", "طول البلاطة (مم)", "600"], ["grout", "الفاصل (مم)", "2"], ["spare", "احتياطي كسر %", "3"], ["start", "نقطة البداية", START_OPTIONS[0], START_OPTIONS], ["direction", "الاتجاه", "أفقي", ["أفقي", "رأسي"]], ["pattern", "النمط", PATTERNS[0], PATTERNS]] },
    fl_strip: { label: "عتبة / شريحة انتقال", shape: "run", code: "TS", color: "#111827", fields: [["materials", "الخامتان", REV], ["type", "النوع", "عتبة رخام"], ["detail", "التفصيلة / المنسوب", REV]] },
    fl_joint: { label: "فاصل تمدد", shape: "run", code: "EJ", color: "#0891b2", dash: true, fields: [["width", "العرض (مم)", REV]] },
    fl_drain: { label: "صفاية وميول", shape: "point", code: "FD", color: "#15803d", fields: [["slope", "الميل", REV]] },
    fl_custom: { label: "عنصر آخر", shape: "point", code: "X", color: "#111827", fields: [["note", "ملاحظة", ""]] }
  },
  "GD-WAL-01": {
    wl_wall: { label: "حائط سيراميك", shape: "run", code: "W", color: "#0d9488", fields: [["height", "ارتفاع الكسوة (م) - فارغ = من السقف", ""], ["type", "نوع البلاط", "سيراميك حوائط"], ["finish", "التشطيب", REV], ["tw", "عرض البلاطة (مم)", "600"], ["th", "ارتفاع البلاطة (مم)", "300"], ["grout", "الفاصل (مم)", "2"], ["spare", "احتياطي كسر %", "3"], ["start", "نقطة البداية", WALL_STARTS[0], WALL_STARTS], ["direction", "الاتجاه", "أفقي", ["أفقي", "رأسي"]], ["pattern", "النمط", PATTERNS[0], PATTERNS]] },
    wl_open: { label: "فتحة باب / شباك", shape: "point", code: "OP", color: "#c026d3", fields: [["width", "العرض (م)", "0.9"], ["height", "الارتفاع (م)", "2.2"], ["sill", "الجلسة من الأرض (م)", "0"]] },
    wl_custom: { label: "عنصر آخر", shape: "point", code: "X", color: "#111827", fields: [["note", "ملاحظة", ""]] }
  },
  "GD-ELV-01": {
    dc_unit: { label: "وحدة ديكور", shape: "run", code: "D", color: "#a16207", fields: [["height", "الارتفاع سم", "280"], ["thickness", "سمك اللوح سم", "1.8"]] }
  },
  "GD-GYP-01": {
    gy_std: { label: "جبس بورد عادي", shape: "zone", code: "C", color: "#6b7280", fill: "#9ca3af", fields: [["level", "المنسوب النهائي", REV], ["drop", "مقدار النزول", REV], ["spacing", "مسافة القطاعات مم", "600"], ["main", "مسافة القطاع الرئيسي مم", "1000"]] },
    gy_mr: { label: "جبس مقاوم رطوبة MR", shape: "zone", code: "C", color: "#15803d", fill: "#22c55e", fields: [["level", "المنسوب النهائي", REV], ["drop", "مقدار النزول", REV], ["spacing", "مسافة القطاعات مم", "600"], ["main", "مسافة القطاع الرئيسي مم", "1000"]] },
    gy_cove: { label: "بيت نور / كوف", shape: "run", code: "LC", color: "#ca8a04", dash: true, chain: true, fields: [["width", "العرض (مم)", REV], ["depth", "العمق (مم)", REV], ["light", "الإضاءة", "LED"]] },
    gy_pocket: { label: "بيت ستارة", shape: "run", code: "CP", color: "#be185d", fields: [["width", "العرض (مم)", REV], ["depth", "العمق (مم)", REV], ["light", "المجرى", "مزدوج"]] },
    gy_ap: { label: "فتحة صيانة", shape: "point", code: "AP", color: "#111827", fields: [["size", "المقاس (سم)", "40×40"], ["use", "الغرض", "لوحة DB"]] },
    gy_section: { label: "خط قطاع", shape: "run", code: "S", color: "#dc2626", fields: [["use", "يوضح", "بيت النور / اختلاف المنسوب"]] },
    gy_joint: { label: "فاصل تمدد", shape: "run", code: "EJ", color: "#0891b2", dash: true, fields: [["use", "ملاحظة", REV]] },
    gy_custom: { label: "عنصر آخر", shape: "point", code: "X", color: "#111827", fields: [["note", "ملاحظة", ""]] }
  }
};
export const ALL_MEP: Record<string, MepItem> = { ...MEP["GD-HVC-01"], ...MEP["GD-FLR-01"], ...MEP["GD-WAL-01"], ...MEP["GD-ELV-01"], ...MEP["GD-GYP-01"] };

export const GYP_MATERIALS: [string, string, string][] = [
  ["g1", "لوح جبس عادي - النوع والسمك", "G-01"], ["g2", "لوح مقاوم للرطوبة MR", "G-02"], ["mf1", "زاوية / قطاع محيطي", "MF-01"],
  ["mf2", "قطاع رئيسي", "MF-02"], ["mf3", "قطاع فرعي", "MF-03"], ["mf4", "تعليقات وفيشر", "MF-04"], ["screw", "المسامير", "MF-05"], ["joint", "مواد الفواصل", "MF-06"]
];

export const SHEET_NUMBERS: Record<string, string> = {
  "GD-ARC-00": "GD-ARC-00", "GD-FUR-01": "GD-FUR-01", "GD-EQP-01": "GD-EQP-01",
  "GD-PLM-01": "GD-PLB-03", "GD-ELC-01": "GD-ELC-04", "GD-HVC-01": "GD-AC-05", "GD-GYP-01": "GD-CLG-05", "GD-FLR-01": "GD-TL-07", "GD-WAL-01": "GD-TL-08", "GD-ELV-01": "GD-DEC-09"
};

export const nextTag = (list: CadElement[], code: string) =>
  `${code}-${String(Math.max(0, ...list.filter((e) => e.tag?.startsWith(`${code}-`)).map((e) => Number(e.tag!.slice(code.length + 1)))) + 1).padStart(2, "0")}`;

const esc = (v: string) => v.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

// شبكة الهيكل: الفرعي كل 600 مم، والرئيسي متعامد عليه، ونقاط التعليق
function ceilingGrid(el: CadElement, x: number, y: number, w: number, h: number, u: number): string {
  const wm = Number(el.data?.wm) || 0;
  if (!wm) return "";
  const k = w / wm, step = ((Number(el.data?.spacing) || 600) / 1000) * k, main = ((Number(el.data?.main) || 1000) / 1000) * k;
  if (step < 4 * u || main < 4 * u) return "";
  const vertical = w >= h; // القطاعات الفرعية على الاتجاه القصير
  const along = vertical ? w : h, across = vertical ? h : w;
  const at = (a: number, c: number) => (vertical ? [x + a, y + c] : [x + c, y + a]);
  const seg = (a0: number, c0: number, a1: number, c1: number, extra: string) => {
    const [x1, y1] = at(a0, c0), [x2, y2] = at(a1, c1);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
  };
  let out = "";
  for (let a = step; a < along - 1; a += step) out += seg(a, 0, a, across, `stroke="#64748b" stroke-width="${0.6 * u}" stroke-dasharray="${5 * u} ${3 * u}"`);
  for (let c = main / 2; c < across; c += main) {
    out += seg(0, c, along, c, `stroke="#334155" stroke-width="${1.1 * u}" stroke-dasharray="${10 * u} ${4 * u}"`);
    for (let a = main / 2; a < along; a += main) {
      const [px, py] = at(a, c);
      out += `<path d="M${px - 4 * u},${py} h${8 * u} M${px},${py - 4 * u} v${8 * u}" stroke="#111827" stroke-width="${u}"/>`;
    }
  }
  // خط أبعاد لأول ثلاث مسافات
  for (let i = 0; i < 3 && (i + 1) * step < along; i++) {
    const c = across * 0.12;
    out += seg(i * step, c, (i + 1) * step, c, `stroke="#111" stroke-width="${0.8 * u}"`) + seg((i + 1) * step, c - 5 * u, (i + 1) * step, c + 5 * u, `stroke="#111" stroke-width="${0.8 * u}"`);
    const [tx, ty] = at((i + 0.5) * step, c);
    out += `<text x="${tx}" y="${ty - 5 * u}" font-size="${8 * u}" text-anchor="middle">${el.data?.spacing || 600}</text>`;
  }
  return out;
}

// رسم العنصر كنص SVG (نقاطه بالبكسل، u وحدة الرسم)
export function mepSvg(el: CadElement, pts: { x: number; y: number }[], u: number, patternId: string): string {
  const item = ALL_MEP[el.kind];
  const [a, b = a] = pts;
  const c = item.color;
  const word = (x: number, y: number, v: string, size = 9, color = "#111827") =>
    `<text x="${x}" y="${y}" font-size="${size * u}" text-anchor="middle" dominant-baseline="central" fill="${color}" stroke="#fff" stroke-width="${2.5 * u}" paint-order="stroke">${esc(v)}</text>`;
  const stroke = (w: number) => `stroke="${c}" stroke-width="${w * u}" ${item.dash ? `stroke-dasharray="${8 * u} ${5 * u}"` : ""}`;

  if (el.kind === "fl_zone") return floorSvg(el, a, b, u, `${patternId}-${el.id}`);
  if (el.kind === "fl_drain") {
    const r = 9 * u;
    const slopes = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => `M${a.x + x * r * 4},${a.y + y * r * 4} L${a.x + x * r * 1.6},${a.y + y * r * 1.6} l${(x * 6 - y * 4) * u},${(y * 6 + x * 4) * u}`).join(" ");
    return `<path d="${slopes}" fill="none" ${stroke(1.2)}/><rect x="${a.x - r}" y="${a.y - r}" width="${2 * r}" height="${2 * r}" fill="#fff" ${stroke(1.5)}/><path d="M${a.x - r},${a.y - r} l${2 * r},${2 * r} m0,${-2 * r} l${-2 * r},${2 * r}" fill="none" ${stroke(1)}/>` + word(a.x, a.y - r * 1.9, el.tag || "", 9);
  }
  if (item.shape === "zone") {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    const hatch = el.kind === "gy_std" ? `url(#${patternId})` : item.fill;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${hatch}" fill-opacity="${el.kind === "gy_std" ? 0.6 : 0.18}" ${stroke(1.5)}/>` +
      ceilingGrid(el, x, y, w, h, u) + word(x + w / 2, y + h / 2 - 7 * u, el.tag || "", 11) + word(x + w / 2, y + h / 2 + 7 * u, `CH = ${el.data?.level || REV}`, 9);
  }
  if (item.shape === "run") {
    let out = `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" ${stroke(el.kind === "gy_pocket" || el.kind === "fl_strip" ? 6 : el.kind === "wl_wall" || el.kind === "dc_unit" ? 7 : 2.5)}/>`;
    if (el.kind === "gy_section") {
      out += [a, b].map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${9 * u}" fill="#fff" stroke="${c}" stroke-width="${1.5 * u}"/>` + word(p.x, p.y, (el.tag || "S").replace("S-0", "").replace("S-", ""), 10, c)).join("");
    } else if (el.tag) out += word((a.x + b.x) / 2, (a.y + b.y) / 2 - 11 * u, el.tag, el.kind === "wl_wall" || el.kind === "dc_unit" ? 13 : 8, c);
    return out;
  }
  if (item.shape === "box") {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    const inner = el.kind === "ac_out"
      ? `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.min(w, h) * 0.38}" fill="none" ${stroke(1.2)}/>`
      : `<line x1="${x + w * 0.05}" y1="${y + h * 0.7}" x2="${x + w * 0.95}" y2="${y + h * 0.7}" ${stroke(1.2)}/>`;
    let arrows = "";
    if (el.kind === "ac_in") {
      const turn = el.rotation || 0;
      const depth = (turn % 180 ? w : h) / 2;
      arrows = `<g transform="translate(${x + w / 2} ${y + h / 2}) rotate(${turn})">` +
        [-18, 0, 18].map((dx) => `<path d="M${dx * u},${depth + 3 * u} l${dx * 0.4 * u},${20 * u} m${-4 * u},${-6 * u} l${4 * u},${6 * u} l${4 * u},${-6 * u}" fill="none" stroke="${c}" stroke-width="${1.2 * u}"/>`).join("") + "</g>";
    }
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" ${stroke(1.5)}/>${inner}${arrows}` + word(x + w / 2, el.kind === "ac_in" && !el.rotation ? y - 9 * u : y + h + 9 * u, el.tag || "", 10);
  }
  return `<circle cx="${a.x}" cy="${a.y}" r="${9 * u}" fill="#fff" ${stroke(1.5)}/>` + word(a.x, a.y, item.code, 7, c) + word(a.x, a.y - 16 * u, el.name || el.tag || "", 9);
}

const num = (v?: string) => Number((v || "").replace(",", ".")) || 0;

export function mepTables(code: string, elements: CadElement[], materials: Record<string, string>): SheetTable[] {
  if (code === "GD-FLR-01") return floorTables(elements);
  const of = (...kinds: string[]) => elements.filter((e) => kinds.includes(e.kind));
  const rows = (title: string, headers: string[], widths: number[], list: CadElement[], row: (e: CadElement) => string[]): SheetTable => ({
    title, headers, widths, rows: list.map(row), ids: list.map((e) => [e.id])
  });
  // قطع المسار بنفس البيانات تُجمع: الأفقي المقاس + الرأسي المكتوب مرة واحدة
  const runs = (title: string, headers: string[], widths: number[], list: CadElement[], row: (e: CadElement) => string[]): SheetTable => {
    const map = new Map<string, CadElement[]>();
    for (const e of list) map.set(row(e).join("|"), [...(map.get(row(e).join("|")) || []), e]);
    const all = Array.from(map.values());
    return {
      title, headers, widths, ids: all.map((g) => g.map((e) => e.id)),
      rows: all.map((g) => [...row(g[0]), (g.reduce((s, e) => s + num(e.size), 0) + Math.max(0, ...g.map((e) => num(e.data?.rise)))).toFixed(2)])
    };
  };
  const d = (e: CadElement, k: string) => e.data?.[k] || "-";
  const custom = rows("عناصر إضافية", ["الرمز", "البند", "الفراغ", "ملاحظة"], [14, 34, 26, 26], of("ac_custom", "gy_custom", "ac_switch"),
    (e) => [e.tag!, e.name || ALL_MEP[e.kind].label, e.room || "-", d(e, e.kind === "ac_switch" ? "circuit" : "note")]);

  const tables = code === "GD-HVC-01"
    ? [
        rows("جدول وحدات التكييف", ["الرمز", "الفراغ", "النوع", "القدرة", "الموديل"], [13, 24, 29, 18, 16], of("ac_in", "ac_out"),
          (e) => [e.tag!, e.room || "-", e.kind === "ac_out" ? "وحدة خارجية" : d(e, "type"), d(e, "capacity"), d(e, "model")]),
        runs("جدول مواسير الفريون", ["الوحدة", "السحب", "السائل", "العزل", "الطول م.ط"], [15, 16, 16, 34, 19], of("ac_gas"),
          (e) => [d(e, "unit"), d(e, "gas"), d(e, "liquid"), d(e, "insulation")]),
        runs("جدول صرف التكثيف", ["الوحدة", "القطر", "الخامة", "الميل", "الربط", "الطول"], [15, 13, 16, 11, 30, 15], of("ac_drain"),
          (e) => [d(e, "unit"), d(e, "dia"), d(e, "material"), d(e, "slope"), d(e, "to")]),
        rows("جدول الوحدات الخارجية", ["الرمز", "الموقع", "التثبيت", "خلوص الصيانة"], [14, 24, 40, 22], of("ac_out"),
          (e) => [e.tag!, e.room || "-", d(e, "mount"), d(e, "clearance")]),
        rows("جدول الاختراقات", ["الرمز", "الموقع", "القطر", "النوع", "العزل"], [13, 25, 16, 22, 24], of("ac_sleeve"),
          (e) => [e.tag!, e.room || "-", d(e, "dia"), d(e, "type"), d(e, "seal")])
      ]
    : [
        rows("جدول الأسقف", ["الرمز", "الفراغ", "النوع", "المنسوب", "النزول", "م²"], [11, 24, 30, 13, 11, 11], of("gy_std", "gy_mr"),
          (e) => [e.tag!, e.room || "-", ALL_MEP[e.kind].label, d(e, "level"), d(e, "drop"), e.size || "-"]),
        rows("جدول بيت النور وبيت الستارة", ["الرمز", "الموقع", "العرض", "العمق", "الإضاءة", "م.ط"], [13, 29, 14, 14, 17, 13], of("gy_cove", "gy_pocket"),
          (e) => [e.tag!, e.room || "-", d(e, "width"), d(e, "depth"), d(e, "light"), e.size || "-"]),
        rows("فتحات الصيانة والقطاعات", ["الرمز", "الموقع", "المقاس", "الغرض"], [13, 27, 18, 42], of("gy_ap", "gy_section"),
          (e) => [e.tag!, e.room || "-", e.data?.size || "-", d(e, "use")]),
        { title: "جدول الخامات", headers: ["الكود", "البند", "المواصفة"], widths: [13, 45, 42], rows: GYP_MATERIALS.map(([k, label, code]) => [code, label, materials[k] || REV]), ids: GYP_MATERIALS.map(() => []) }
      ];
  return [...tables, custom].filter((t) => t.rows.length);
}

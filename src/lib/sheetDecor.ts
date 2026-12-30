// الديكورات والنجارة: كل وحدة قطع بمقاسات (سم)، ومنها الواجهة والمنظور وتفريد القطع
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";
import { moldingScale } from "@/lib/sheetMolding";
import { DECOR_TYPES } from "@/lib/sheetDecorTypes";

export const PART_KINDS: Record<string, string> = { panel: "لوح / تجليد", slats: "شرائح WPC", marble: "رخام / بديل", cabinet: "وحدة تخزين", shelf: "رف", tv: "تلفزيون", led: "إضاءة LED", frame: "برواز بانوه", niche: "تجويف / صندوق عرض", arch: "تجويف مقوس", mirror: "مرآة دائرية", sconce: "أباليك", pendant: "دلاية", upholstery: "ألواح منجدة", brass: "شريحة نحاس", bronze: "مرايا برونز", glass: "باب زجاج", bars: "شرائح فاصل" };
export interface Part { kind: string; name: string; x: number; y: number; w: number; h: number; d: number; material: string; doors: number; shelves: number; spec?: string }

const num = (v?: string | number) => Number(String(v ?? "").replace(",", ".")) || 0;
export const readParts = (el: CadElement): Part[] => {
  try { return JSON.parse(el.data?.parts || "[]"); } catch { return []; }
};
const part = (kind: string, name: string, x: number, y: number, w: number, h: number, d: number, material = "[REV]", doors = 0, shelves = 0): Part =>
  ({ kind, name, x: Math.round(x), y, w: Math.round(w), h, d, material, doors, shelves });

// تكوين مبدئي بنسب اللوحة المرجعية، وكل القيم تُعدل
export function presetParts(W: number, H: number): Part[] {
  const at = (r: number) => W * r;
  return [
    part("slats", "شرائح WPC", 0, 0, at(0.11), H, 3, "WPC بلوط طبيعي [REV]"),
    part("led", "إضاءة رأسية مخفية", at(0.11), 0, 4, H, 2, "2700K في بروفيل ألومنيوم [REV]"),
    part("slats", "شرائح WPC", at(0.11) + 4, 0, at(0.12), H, 3, "WPC بلوط طبيعي [REV]"),
    part("marble", "خلفية رخام / حجر", at(0.23) + 4, 60, at(0.46), H - 60, 2, "حجر ملبد 20مم على أبلكاش [REV]"),
    part("frame", "بانوه", at(0.71), 60, at(0.13), H - 70, 2, "MDF مقاوم للرطوبة / PU دوكو [REV]"),
    part("frame", "بانوه", at(0.855), 60, at(0.135), H - 70, 2, "MDF مقاوم للرطوبة / PU دوكو [REV]"),
    part("frame", "بانوه سفلي", at(0.855), 10, at(0.135), 40, 2, "MDF / PU دوكو [REV]"),
    part("cabinet", "كونسول معلق", at(0.15), 20, at(0.68), 40, 40, "قشرة بلوط + لاكيه مطفي [REV]", 4, 0),
    part("niche", "تجويف عرض مضاء", at(0.35), 75, at(0.23), 18, 20, "قشرة بلوط + LED [REV]"),
    part("tv", "شاشة 75 بوصة", at(0.46) - 83, 110, 167, 95, 5, "-")
  ];
}

// تفريد مبدئي: الجانبان والقرصة والقاعدة والظهر والدرف والأرفف
export function cutList(parts: Part[], t: number): [string, string, number, number, number][] {
  const rows: [string, string, number, number, number][] = [];
  const add = (n: number, name: string, piece: string, a: number, b: number) => { if (n > 0 && a > 0 && b > 0) rows.push([`${n}. ${name}`, piece, +a.toFixed(1), +b.toFixed(1), 1]); };
  const many = (i: number, p: Part, piece: string, a: number, b: number, qty: number) => { if (qty > 0 && a > 0 && b > 0) rows.push([`${i}. ${p.name}`, piece, +a.toFixed(1), +b.toFixed(1), qty]); };
  parts.forEach((p, index) => {
    const i = index + 1;
    if (p.kind === "cabinet") {
      many(i, p, "جانب", p.d, p.h, 2);
      many(i, p, "قرصة / قاعدة", p.w - 2 * t, p.d, 2);
      add(i, p.name, "ظهر", p.w, p.h);
      if (p.doors) many(i, p, "درفة", p.w / p.doors - 0.3, p.h - 0.3, p.doors);
      many(i, p, "رف داخلي", p.w - 2 * t, p.d - 2, p.shelves);
    } else if (p.kind === "upholstery") many(i, p, "لوح منجد", p.w / (p.doors || 1), p.h / (p.shelves || 1), (p.doors || 1) * (p.shelves || 1));
    else if (p.kind === "bars") many(i, p, "شريحة 5سم", 5, p.h, p.doors);
    else if (p.kind === "sconce" || p.kind === "pendant") return;
    else if (p.kind === "slats") many(i, p, "شريحة 3سم", 3, p.h, Math.ceil(p.w / 4.5));
    else if (p.kind !== "tv" && p.kind !== "led") add(i, p.name, p.kind === "shelf" ? "رف" : p.kind === "frame" ? "برواز (محيط)" : "لوح", p.w, p.kind === "shelf" ? p.d : p.h);
  });
  return rows;
}

// تحويل السنتيمتر إلى موضع على الورقة، حسب نوع الوحدة
export function decorFrame(unit: CadElement): { ox: number; oy: number; k: number } {
  return unit.data?.type === "molding" ? { ox: 16, oy: 180, k: 10 / moldingScale(unit) } : { ox: 14, oy: 132, k: 10 / decorScales(unit).front };
}
export const readDims = (unit: CadElement): number[][] => {
  try { return JSON.parse(unit.data?.dims || "[]"); } catch { return []; }
};
// خطوط الأبعاد اليدوية تُضاف داخل الرسم فتظهر في الصورة والـ PDF
export function withDims(svg: string, unit: CadElement): string {
  const { k } = decorFrame(unit);
  const lines = readDims(unit).map(([x1, y1, x2, y2]) => {
    const mm = Math.round((Math.hypot(x2 - x1, y2 - y1) / k) * 10);
    let angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    if (angle > 90 || angle <= -90) angle += 180;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const tick = (x: number, y: number) => `<path d="M${x - 1},${y + 1} L${x + 1},${y - 1}" stroke="#1d4ed8" stroke-width="0.4"/>`;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1d4ed8" stroke-width="0.25"/>${tick(x1, y1)}${tick(x2, y2)}<text x="${cx}" y="${cy - 0.8}" font-size="2.6" fill="#1d4ed8" text-anchor="middle" stroke="#fff" stroke-width="0.8" paint-order="stroke" transform="rotate(${angle} ${cx} ${cy})">${mm}</text>`;
  }).join("");
  return svg.replace(/<\/svg>$/, `${lines}</svg>`);
}

export function decorTables(units: CadElement[]): SheetTable[] {
  return [{
    title: "جدول وحدات الديكور", headers: ["الرمز", "الفراغ", "العرض سم", "الارتفاع سم", "القطع"], widths: [15, 37, 18, 18, 12],
    rows: units.map((u) => [u.tag!, u.room || "-", Math.round(num(u.size) * 100), num(u.data?.height) || "[REV]", readParts(u).length]), ids: units.map((u) => [u.id])
  }].filter((t) => t.rows.length);
}

const esc = (v: string) => v.replace(/[<>&"]/g, "");
const text = (x: number, y: number, v: string | number, size = 3, fill = "#111", extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" direction="${/[\u0600-\u06FF]/.test(String(v)) ? "rtl" : "ltr"}" ${extra}>${esc(String(v))}</text>`;
const line = (x1: number, y1: number, x2: number, y2: number, w = 0.2, color = "#111", dash = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ""}/>`;
const box = (x: number, y: number, w: number, h: number, fill = "none", sw = 0.3, extra = "") =>
  `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${fill}" stroke="#111" stroke-width="${sw}" ${extra}/>`;
const tick = (x: number, y: number) => line(x - 0.9, y + 0.9, x + 0.9, y - 0.9, 0.35);
const unique = (values: number[]) => Array.from(new Set(values.map((v) => Math.round(v)))).sort((a, b) => a - b).filter((v, i, list) => !i || v - list[i - 1] > 2);

export interface Outlet { at: number; height: number; label: string }
const isElectric = (kind: string) => kind === "led" || kind === "sconce" || kind === "pendant";
export const partCode = (parts: Part[], i: number, prefix = "WD") => {
  const electric = isElectric(parts[i].kind);
  const names = Array.from(new Set(parts.filter((p) => isElectric(p.kind) === electric).map((p) => p.name)));
  return `${electric ? "EL" : prefix}-${String(names.indexOf(parts[i].name) + 1).padStart(2, "0")}`;
};
const firstOfName = (parts: Part[], i: number) => parts.findIndex((p) => p.name === parts[i].name) === i;
const fit = (size: number, room: number, list: number[]) => list.find((n) => (size * 10) / n <= room) || Math.ceil((size * 10) / room);

export function decorScales(unit: CadElement) {
  const W = Math.round(num(unit.size) * 100) || 100, H = num(unit.data?.height) || 280;
  return { W, H, front: Math.max(fit(W, 168, [20, 25, 30, 40, 50]), fit(H, 116, [20, 25, 30, 40, 50])), section: fit(H, 196, [10, 15, 20, 25, 30]) };
}

// لوحة الورشة (بالمليمتر على الورق): واجهة أمامية + مسقط أفقي + قطاع رأسي A-A
export function decorDrawing(unit: CadElement, outlets: Outlet[]): string {
  const parts = readParts(unit);
  const { W, H, front, section } = decorScales(unit);
  const k = 10 / front, ox = 14, oy = 132;
  const X = (x: number) => ox + x * k, Y = (y: number) => oy - y * k;
  const type = DECOR_TYPES[unit.data?.type || ""];
  const prefix = type?.prefix || "WD";
  // خط القطاع يمر بأهم عنصر في الوحدة
  const focus = ["tv", "arch", "niche", "cabinet", "shelf"].map((kind) => parts.find((p) => p.kind === kind)).find(Boolean);
  const cutX = focus ? focus.x + focus.w / 2 : W / 2;

  // ---------- الواجهة ----------
  let out = box(X(0), Y(H), W * k, H * k, "#fff", 0.5);
  parts.forEach((p) => {
    const x = X(p.x), y = Y(p.y + p.h), w = p.w * k, h = p.h * k;
    if (p.kind === "slats") {
      out += box(x, y, w, h, "#f3ede4");
      for (let v = 4.5; v < p.w; v += 4.5) out += line(x + v * k, y, x + v * k, y + h, 0.15, "#6b5a45");
    } else if (p.kind === "marble") {
      out += box(x, y, w, h, "#fafafa") + `<path d="M${x + w * 0.1},${y + h} L${x + w * 0.35},${y + h * 0.55} L${x + w * 0.5},${y + h * 0.4} L${x + w * 0.8},${y} M${x + w * 0.35},${y + h * 0.55} L${x + w * 0.75},${y + h * 0.7}" fill="none" stroke="#c4c4c4" stroke-width="0.25"/>`;
    } else if (p.kind === "frame") {
      out += box(x, y, w, h) + box(x + 2, y + 2, w - 4, h - 4) + box(x + 3, y + 3, w - 6, h - 6, "none", 0.15);
    } else if (p.kind === "led") {
      out += `<rect x="${x - 1}" y="${y}" width="${w + 2}" height="${h}" fill="#fde68a" fill-opacity="0.55"/>` + box(x, y, w, h, "#fbbf24", 0.15);
    } else if (p.kind === "tv") {
      out += box(x, y, w, h, "none", 0.35, 'stroke-dasharray="2 1"') + line(x, y, x + w, y + h, 0.12, "#999") + line(x + w, y, x, y + h, 0.12, "#999") + text(x + w / 2, y + h / 2, p.name, 3, "#111", 'stroke="#fff" stroke-width="1" paint-order="stroke"');
    } else if (p.kind === "niche") {
      out += box(x, y, w, h, "#fef3c7", 0.5) + line(x + 1, y + 1.2, x + w - 1, y + 1.2, 0.6, "#f59e0b");
    } else if (p.kind === "cabinet") {
      out += box(x, y, w, h, "#fff", 0.45) + line(x, y + 2, x + w, y + 2, 0.2);
      for (let d = 1; d < p.doors; d++) out += line(x + (w * d) / p.doors, y + 2, x + (w * d) / p.doors, y + h, 0.25);
    } else if (p.kind === "mirror") {
      out += `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2 + 1.5}" ry="${h / 2 + 1.5}" fill="#fde68a" fill-opacity="0.6"/><ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="#eef4f7" stroke="#111" stroke-width="0.5"/>` + line(x + w * 0.25, y + h * 0.55, x + w * 0.55, y + h * 0.25, 0.2, "#9ca3af") + text(x + w / 2, y + h / 2 + 8, `Ø${p.w * 10}`, 2.6);
    } else if (p.kind === "arch") {
      out += `<path d="M${x},${y + h} V${y + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2} V${y + h} Z" fill="#f5ead8" stroke="#111" stroke-width="0.5"/><path d="M${x + 1.5},${y + w / 2} A${w / 2 - 1.5},${w / 2 - 1.5} 0 0 1 ${x + w - 1.5},${y + w / 2}" fill="none" stroke="#f59e0b" stroke-width="1"/>`;
    } else if (p.kind === "upholstery") {
      const cols = p.doors || 1, rows = p.shelves || 1;
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) out += box(x + (w * c) / cols, y + (h * r) / rows, w / cols, h / rows, "#f4f1ea", 0.25, 'rx="2.5"');
    } else if (p.kind === "bars") {
      const n = p.doors || 1, bar = Math.min(5 * k, w / n);
      for (let c = 0; c < n; c++) out += box(x + (w * (c + 0.5)) / n - bar / 2, y, bar, h, "#e3c79b", 0.2);
    } else if (p.kind === "brass") {
      out += box(x, y, w, h, "#d4af37", 0.15);
    } else if (p.kind === "bronze") {
      out += box(x, y, w, h, "#d9c4a9") + line(x, y + h * 0.35, x + w, y + h * 0.28, 0.2, "#fff") + line(x, y + h * 0.7, x + w, y + h * 0.63, 0.2, "#fff");
    } else if (p.kind === "glass") {
      out += box(x, y, w, h, "none", 0.7) + box(x + 1.2, y + 1.2, w - 2.4, h - 2.4, "none", 0.2) + line(x + w * 0.3, y + h * 0.35, x + w * 0.7, y + h * 0.15, 0.2, "#94a3b8") + line(x + w * 0.3, y + h * 0.6, x + w * 0.7, y + h * 0.4, 0.2, "#94a3b8");
    } else if (p.kind === "sconce") {
      out += box(x, y, w, h * 0.7, "#fef3c7", 0.3, 'rx="1"') + `<circle cx="${x + w / 2}" cy="${y + h * 0.85}" r="${w / 2}" fill="#d4af37" stroke="#111" stroke-width="0.2"/>`;
    } else if (p.kind === "pendant") {
      out += line(x + w / 2, y, x + w / 2, y + h * 0.6, 0.25) + box(x, y + h * 0.6, w, h * 0.4, "#fef3c7", 0.3, 'rx="1"');
    } else out += box(x, y, w, h, "#f7f2ea");
  });
  parts.forEach((p, i) => {
    if (!firstOfName(parts, i)) return;
    const cx = X(p.x + p.w / 2), cy = (p.kind === "marble" ? Y(p.y + p.h) + 7 : Y(p.y + p.h / 2)) + (p.kind === "tv" ? 8 : 0) + (p.kind === "led" ? -p.h * k * 0.3 : 0);
    out += box(cx - 5.2, cy - 2.2, 10.4, 4, "#fff", 0.2) + text(cx, cy + 0.9, partCode(parts, i, prefix), 2.4);
  });
  outlets.forEach((o) => (out += `<circle cx="${X(o.at * 100)}" cy="${Y(o.height)}" r="1.4" fill="#fff" stroke="#1d4ed8" stroke-width="0.4"/>` + text(X(o.at * 100), Y(o.height) - 2, `+${(o.height / 100).toFixed(2)}`, 2, "#1d4ed8")));
  // سلسلة العرض ثم العرض الكلي
  const xs = unique([0, W, ...parts.filter((p) => p.kind !== "tv" && p.kind !== "niche").flatMap((p) => [p.x, p.x + p.w])].filter((v) => v >= 0 && v <= W));
  out += line(X(0), oy + 6, X(W), oy + 6) + line(X(0), oy + 12, X(W), oy + 12);
  xs.forEach((v, i) => {
    out += line(X(v), oy + 1, X(v), oy + 8, 0.12) + tick(X(v), oy + 6);
    if (i && (v - xs[i - 1]) * k > 6) out += text(X((v + xs[i - 1]) / 2), oy + 5.2, (v - xs[i - 1]) * 10, 2.3);
  });
  out += tick(X(0), oy + 12) + tick(X(W), oy + 12) + text(X(W / 2), oy + 11.2, W * 10, 2.6);
  // المناسيب يميناً وسلسلة الارتفاع يساراً (مم)
  const ys = unique([0, H, ...parts.filter((p) => p.kind !== "led").flatMap((p) => [p.y, p.y + p.h])].filter((v) => v >= 0 && v <= H));
  out += line(X(0) - 5, Y(0), X(0) - 5, Y(H));
  let lastLevel = 999;
  ys.forEach((v, i) => {
    out += tick(X(0) - 5, Y(v));
    if (i && (v - ys[i - 1]) * k > 5) out += text(X(0) - 6.5, Y((v + ys[i - 1]) / 2), (v - ys[i - 1]) * 10, 2.2, "#111", `transform="rotate(-90 ${X(0) - 6.5} ${Y((v + ys[i - 1]) / 2)})"`);
    if (lastLevel - Y(v) > 3.5) {
      lastLevel = Y(v);
      out += line(X(W), Y(v), X(W) + 9, Y(v), 0.12) + `<path d="M${X(W) + 2},${Y(v) - 1.8} h3 l-1.5,1.8 Z" fill="#111"/>` + text(X(W) + 8, Y(v) - 0.8, `+${(v / 100).toFixed(2)}`, 2.2);
    }
  });
  out += `<circle cx="${X(cutX)}" cy="${oy + 17}" r="3" fill="#fff" stroke="#111" stroke-width="0.3"/>` + text(X(cutX), oy + 18.2, "A", 3) + line(X(cutX), Y(H) - 3, X(cutX), oy + 14, 0.15, "#b91c1c", "4 1 1 1");
  out += text(ox + 24, oy + 21, "الواجهة الأمامية", 3.6) + text(ox + 24, oy + 25, `FRONT ELEVATION  1:${front}`, 2.4);

  // ---------- المسقط الأفقي ----------
  const py = 172;
  if (!type?.freestanding) out += box(X(0), py - 8, W * k, 8, "url(#hatch)", 0.3);
  parts.forEach((p) => {
    if (p.kind === "led" || p.kind === "pendant" || (p.kind === "niche" && !type?.freestanding)) return;
    if (p.kind === "arch") {
      out += box(X(p.x), py - Math.min(7, p.d * k), p.w * k, Math.min(7, p.d * k), "#fff", 0.3);
      return;
    }
    const behind = p.kind === "tv" ? 4 : 0;
    out += box(X(p.x), py + behind * k, p.w * k, p.d * k, p.kind === "tv" ? "#374151" : p.kind === "cabinet" ? "#fff" : "#f3ede4", 0.25);
    if (p.kind === "cabinet") for (let d = 1; d < p.doors; d++) out += line(X(p.x + (p.w * d) / p.doors), py, X(p.x + (p.w * d) / p.doors), py + p.d * k, 0.15);
  });
  const deep = Math.max(10, ...parts.map((p) => p.d));
  const cab = parts.find((p) => p.kind === "cabinet");
  if (cab) out += line(X(cab.x + cab.w) + 4, py, X(cab.x + cab.w) + 4, py + cab.d * k) + tick(X(cab.x + cab.w) + 4, py) + tick(X(cab.x + cab.w) + 4, py + cab.d * k) + text(X(cab.x + cab.w) + 9, py + (cab.d * k) / 2 + 1, cab.d * 10, 2.4);
  const base = py + deep * k + 5;
  out += line(X(0), base, X(W), base) + tick(X(0), base) + tick(X(W), base) + text(X(W / 2), base - 0.8, W * 10, 2.5);
  out += text(ox + 24, base + 8, "المسقط الأفقي", 3.6) + text(ox + 24, base + 12, `PLAN VIEW  1:${front}`, 2.4);

  // ---------- القطاع الرأسي ----------
  const s = 10 / section, wx = 214, sy = 214;
  const SY = (y: number) => sy - y * s;
  const recess = Math.max(0, ...parts.filter((p) => p.kind === "arch").map((p) => p.d * s));
  const wallW = Math.max(8, recess + 4);
  if (!type?.freestanding) out += box(wx - wallW, SY(H), wallW, H * s, "url(#hatch)", 0.3);
  else out += box(wx - 3, SY(H) - 0.5, 10, 2, "#374151", 0.2) + box(wx - 3, sy - 1.5, 10, 2, "#374151", 0.2);
  out += box(wx - 8, SY(H) - 6, 34, 6, "url(#hatch)", 0.3) + box(wx - 8, sy, 34, 6, "url(#hatch)", 0.3);
  const hit = parts.map((p, i) => ({ p, i })).filter(({ p }) => cutX >= p.x && cutX <= p.x + p.w);
  const back = Math.max(0, ...hit.filter(({ p }) => p.kind === "marble" || p.kind === "panel" || p.kind === "slats").map(({ p }) => p.d));
  let lastLabel = 0;
  [...hit].sort((a, b) => b.p.y + b.p.h - (a.p.y + a.p.h)).forEach(({ p, i }) => {
    const offset = p.kind === "tv" ? back + 3 : 0;
    const x = p.kind === "arch" ? wx - p.d * s : wx + offset * s, y = SY(p.y + p.h), w = Math.max(0.8, p.d * s), h = p.h * s;
    out += box(x, y, w, h, p.kind === "tv" ? "#374151" : p.kind === "niche" || p.kind === "arch" ? "#fef3c7" : p.kind === "mirror" || p.kind === "glass" || p.kind === "bronze" ? "#dbeafe" : "url(#wood)", 0.3);
    if (p.kind === "cabinet" && type?.brackets) out += line(wx - 7, y + 1.5, x + w * 0.7, y + 1.5, 0.9, "#374151") + line(wx - 7, y + 1.5, wx - 7, y + h - 1, 0.9, "#374151") + `<circle cx="${wx - 4}" cy="${y + 1.5}" r="0.9" fill="#111"/>`;
    if (p.kind === "cabinet") out += box(x + 0.8, y + 0.8, w - 1.6, h - 1.6, "#fff", 0.2) + `<circle cx="${x + w - 2}" cy="${y + h + 1.2}" r="1" fill="#fbbf24"/>`;
    if (hit.findIndex((other) => other.p.name === p.name) !== hit.findIndex((other) => other.i === i)) return;
    const ly = Math.max(lastLabel + 7.5, Math.min(sy - 4, y + h / 2));
    lastLabel = ly;
    out += line(x + w, y + h / 2, 240, ly, 0.12) + text(257, ly, partCode(parts, i, prefix), 2.5) + text(257, ly + 3.2, p.name, 2.3) + text(w < 6 ? x - 3.5 : x + w / 2, y + h / 2 + 0.8, p.h * 10, 1.9);
  });
  out += line(wx - 12, SY(0), wx - 12, SY(H)) + tick(wx - 12, SY(0)) + tick(wx - 12, SY(H)) + text(wx - 13.5, SY(H / 2), H * 10, 2.5, "#111", `transform="rotate(-90 ${wx - 13.5} ${SY(H / 2)})"`);
  out += text(232, 226, "قطاع رأسي A-A", 3.6) + text(232, 230, `SECTION A-A  1:${section}`, 2.4);

  if (type?.freestanding) {
    out += box(150, 166, 6, 52, "url(#wood)") + box(156, 180, 22, 24, "none", 0.5) + box(156, 180, 22, 3, "url(#wood)") + box(156, 201, 22, 3, "url(#wood)") + box(175, 180, 3, 24, "url(#wood)") +
      line(146, 192, 165, 192, 0.9, "#374151") + `<circle cx="160" cy="185" r="1" fill="#f59e0b"/>` +
      text(150, 163, "شريحة أرو", 2.4) + text(170, 177, "صندوق عرض", 2.4) + text(168, 210, "دسر مخفي ومسمار · مجرى ليد", 2.2) + text(163, 219, "قطاع B-B", 3.2) + text(163, 223, "SECTION B-B  1:5 (كروكي)", 2.2);
  }

  return `<svg viewBox="0 0 274 236" font-family="Arial, Tahoma, sans-serif" fill="#111"><defs>` +
    `<pattern id="hatch" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2.2" stroke="#555" stroke-width="0.3"/></pattern>` +
    `<pattern id="wood" width="1.4" height="1.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="1.4" height="1.4" fill="#f3ede4"/><line x1="0" y1="0" x2="0" y2="1.4" stroke="#8a7458" stroke-width="0.2"/></pattern>` +
    `</defs>${out}</svg>`;
}

// ملاحظات الأبعاد تُكتب من القطع نفسها
export function dimensionNotes(unit: CadElement): string[] {
  const parts = readParts(unit);
  const { W, H } = decorScales(unit);
  const main = parts.filter((p) => !["tv", "led", "sconce", "pendant"].includes(p.kind));
  const cab = parts.find((p) => p.kind === "cabinet");
  return [
    `العرض الكلي ${W * 10} مم، والارتفاع ${H * 10} مم من الأرضية.`,
    ...main.filter((p, i) => main.findIndex((x) => x.name === p.name) === i).map((p) => `${p.name}: عرض ${p.w * 10} × ارتفاع ${p.h * 10} × عمق ${p.d * 10} مم.`),
    ...(cab ? [`خلوص الكونسول عن الأرض ${cab.y * 10} مم.`] : [])
  ];
}
export const DEFAULT_MEP_NOTES = "ماسورة PVC مخفية قطر 50 مم [REV] بين خلف الشاشة والكونسول.\nمخارج كهرباء + HDMI + داتا خلف الشاشة على منسوب [REV].\nمخارج كهرباء داخل الكونسول للأجهزة [REV].\nمكان درايفر الليد داخل الكونسول ويسهل الوصول إليه.";

export function decorImages(unit: CadElement): string | null {
  const box = (src: string | undefined, x: number, title: string) => (src ? `<image href="${src}" x="${x}" y="10" width="140" height="200"/>${text(x + 70, 222, title, 5)}` : "");
  if (!unit.data?.ref && !unit.data?.render) return null;
  return `<svg viewBox="0 0 290 236" font-family="Arial, Tahoma, sans-serif">${box(unit.data.ref, 0, "الصورة المرجعية")}${box(unit.data.render, 150, "التصور ثلاثي الأبعاد")}</svg>`;
}

export function renderPrompt(unit: CadElement): string {
  if (unit.data?.type === "molding") {
    const d = unit.data;
    return `Photorealistic interior 3D render of a wall with classic molding panels (boiserie). Match the attached reference image. Wall ${Math.round(num(unit.size) * 100)} cm wide x ${d.height || 285} cm high. Baseboard ${d.base || 150} mm, chair rail at ${d.rail || 900} mm, crown molding ${d.crown || 100} mm, ${d.gap || 100} mm spacing between symmetrical upper and lower frames${d.panels ? `, frame widths ${d.panels} mm` : ", five frames"}. Straight front view, soft warm lighting, realistic shadows.`;
  }
  const W = Math.round(num(unit.size) * 100), H = num(unit.data?.height) || 280;
  const lines = readParts(unit).map((p, i) => `${i + 1}. ${p.name} (${p.kind}): ${p.w}x${p.h}x${p.d} cm, ${p.x} cm from left, ${p.y} cm from floor, material: ${p.material}`);
  return `Photorealistic interior 3D render of a wall unit. Match the attached reference image style, materials and colors exactly. Do not add or remove elements.\nWall: ${W} cm wide x ${H} cm high.\nComponents:\n${lines.join("\n")}\nStraight front view, soft warm lighting, realistic shadows.`;
}

// البانوهات: واجهة 1:25 وقطاعات البروفيل وجدول المكونات بالمتر الطولي
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

const num = (v?: string) => Number((v || "").replace(",", ".")) || 0;
export const MOLDING_FIELDS: [string, string, string][] = [
  ["height", "ارتفاع الحائط سم", "285"], ["base", "ارتفاع الوزر مم", "150"], ["rail", "منسوب كرسي البانوه مم", "900"],
  ["crown", "ارتفاع الكرنيشة مم", "100"], ["gap", "المسافة بين الإطارات مم", "100"],
  ["panels", "عروض الإطارات مم (من اليسار)", ""], ["sconce", "أرقام إطارات الأباليك", "2,4"], ["art", "رقم إطار اللوحة / المرآة", "3"],
  ["doorX", "باب: بعده من اليسار مم", ""], ["doorW", "باب: العرض مم", ""], ["doorH", "باب: الارتفاع مم", "2200"], ["casing", "عرض برواز الباب مم", "70"],
  ["sockets", "البرايز (من اليسار@من الأرض) مم", ""]
];
export const TRIMS: [string, string, string][] = [
  ["M-01", "وزر", "150×22"], ["M-02", "كرسي البانوه", "60×25"], ["M-03", "إطار علوي خارجي", "50×22"],
  ["M-04", "إطار سفلي", "40×18"], ["M-05", "كرنيشة", "120×100"], ["M-06", "إطار داخلي", "25×12"]
];

function layout(unit: CadElement) {
  const d = unit.data || {};
  const W = num(unit.size) * 1000 || 4000, H = (num(d.height) || 285) * 10;
  const base = num(d.base) || 150, rail = num(d.rail) || 900, crown = num(d.crown) || 100, gap = num(d.gap) || 100;
  const casing = num(d.casing) || 70;
  const door = num(d.doorW) > 0 ? { x: num(d.doorX), w: num(d.doorW), h: num(d.doorH) || 2200, casing } : null;
  const spans: [number, number][] = door ? [[0, door.x - casing], [door.x + door.w + casing, W]] : [[0, W]];
  let widths = (d.panels || "").split(/[,،\s]+/).map(Number).filter((v) => v > 0);
  let panels: { x: number; w: number }[] = [];
  let margin = gap;
  if (!widths.length && door) {
    for (const [a, b] of spans) {
      const free = b - a - 2 * gap;
      if (free < 200) continue;
      const count = Math.max(1, Math.round(free / 1000));
      const w = (free - gap * (count - 1)) / count;
      for (let i = 0; i < count; i++) panels.push({ x: a + gap + i * (w + gap), w });
    }
  } else {
    if (!widths.length) widths = [0.11, 0.2, 0.22, 0.2, 0.11].map((r) => Math.round((r * (W - gap * 6)) / 0.84));
    margin = (W - widths.reduce((a, b) => a + b, 0) - gap * (widths.length - 1)) / 2;
    let x = margin;
    panels = widths.map((w) => { const p = { x, w }; x += w + gap; return p; });
  }
  const sockets = (d.sockets || "").split(/[,،]+/).map((v) => v.split("@").map((n) => Number(n.trim()))).filter((v) => v.length === 2 && v.every((n) => n > 0));
  return { W, H, base, rail, crown, gap, margin, panels, door, spans, sockets, upper: [rail + gap, H - crown - gap], lower: [base + gap, rail - gap] };
}

export function moldingTables(unit: CadElement): SheetTable[] {
  const l = layout(unit);
  const perimeter = (h: number, inset: number) => l.panels.reduce((s, p) => s + 2 * (p.w - 2 * inset + (h - 2 * inset)), 0) / 1000;
  const run = (l.W - (l.door ? l.door.w + 2 * l.door.casing : 0)) / 1000;
  const lengths = [run, run, perimeter(l.upper[1] - l.upper[0], 0), perimeter(l.lower[1] - l.lower[0], 0), l.W / 1000, perimeter(l.upper[1] - l.upper[0], 70)];
  const refs = ["DET-05", "DET-03", "DET-02", "DET-04", "DET-01", "DET-02"];
  return [{
    title: "جدول المكونات والبروفيلات", headers: ["الكود", "المكوّن", "الخامة / التشطيب", "المقطع مم", "م.ط", "تفصيلة"], widths: [10, 20, 29, 21, 9, 11],
    rows: TRIMS.map(([code, name, size], i) => [code, name, unit.data?.[`mat${i}`] || "PU / MDF دوكو [REV]", unit.data?.[`size${i}`] || `${size} [REV]`, lengths[i].toFixed(1), refs[i]])
  }];
}

export function moldingWarnings(unit: CadElement): string[] {
  const l = layout(unit);
  if (l.door && l.panels.some((p) => p.x < l.door!.x + l.door!.w + l.door!.casing && p.x + p.w > l.door!.x - l.door!.casing)) return ["بعض الإطارات تتقاطع مع الباب: اترك عروض الإطارات فارغة أو عدلها."];
  return l.margin < 0 ? ["مجموع الإطارات والمسافات أكبر من عرض الحائط."] : l.upper[1] <= l.upper[0] || l.lower[1] <= l.lower[0] ? ["منسوب كرسي البانوه لا يترك مكاناً للإطارات."] : [];
}

const t = (x: number, y: number, v: string | number, size = 2.3, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" direction="${/[\u0600-\u06FF]/.test(String(v)) ? "rtl" : "ltr"}" ${extra}>${String(v).replace(/[<>&]/g, "")}</text>`;
const r = (x: number, y: number, w: number, h: number, sw = 0.3, extra = "") =>
  `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="none" stroke="#111" stroke-width="${sw}" ${extra}/>`;
const p = (d: string, sw = 0.2, extra = "") => `<path d="${d}" fill="none" stroke="#111" stroke-width="${sw}" ${extra}/>`;

export function moldingScale(unit: CadElement): number {
  const l = layout(unit);
  return [20, 25, 30, 40, 50, 75].find((n) => l.W / n <= 156 && l.H / n <= 160) || 100;
}

export function moldingDrawing(unit: CadElement): string {
  const l = layout(unit), k = 1 / moldingScale(unit);
  const ox = 16, oy = 180;
  const X = (v: number) => ox + v * k, Y = (v: number) => oy - v * k;
  const tick = (x: number, y: number) => p(`M${x - 0.8},${y + 0.8} L${x + 0.8},${y - 0.8}`, 0.35);
  let out = r(X(0), Y(l.H), l.W * k, l.H * k, 0.6);
  out += r(X(0), Y(l.base), l.W * k, l.base * k, 0.45) + r(X(0), Y(l.rail + 30), l.W * k, 60 * k, 0.45) + r(X(0), Y(l.H), l.W * k, l.crown * k, 0.45) + p(`M${X(0)},${Y(l.H - l.crown / 2)} H${X(l.W)}`, 0.15);
  const sconces = (unit.data?.sconce ?? "2,4").split(/[,،\s]+/).map(Number), art = num(unit.data?.art ?? "3");
  l.panels.forEach((panel, i) => {
    const x = X(panel.x), w = panel.w * k;
    const [u0, u1] = l.upper, [d0, d1] = l.lower;
    out += r(x, Y(u1), w, (u1 - u0) * k, 0.45) + r(x + 50 * k, Y(u1) + 50 * k, w - 100 * k, (u1 - u0 - 100) * k) + r(x + 70 * k, Y(u1) + 70 * k, w - 140 * k, (u1 - u0 - 140) * k, 0.12);
    out += r(x, Y(d1), w, (d1 - d0) * k, 0.45) + r(x + 35 * k, Y(d1) + 35 * k, w - 70 * k, (d1 - d0 - 70) * k, 0.15);
    const cx = x + w / 2;
    out += t(cx, Y(u1) + 100 * k + 2, i + 1, 2.4);
    if (i + 1 === art) out += r(cx - w * 0.3, Y(u1 - (u1 - u0) * 0.2), w * 0.6, (u1 - u0) * 0.55 * k, 0.25, 'stroke-dasharray="1.5 1"') + t(cx, Y((u0 + u1) / 2), "لوحة / مرآة", 2.6);
    if (sconces.includes(i + 1)) out += `<circle cx="${cx}" cy="${Y(1650)}" r="1.8" fill="#fde68a" stroke="#111" stroke-width="0.3"/>` + p(`M${cx - 3},${Y(1650)} h6 M${cx},${Y(1650) - 3} v6`) + t(cx, Y(1650) + 6, "EL-01 +1.65", 2);
    out += p(`M${x},${oy + 1} v7 M${x + w},${oy + 1} v7`, 0.12) + tick(x, oy + 6) + tick(x + w, oy + 6) + t(cx, oy + 5.2, Math.round(panel.w));
    if (i < l.panels.length - 1) out += t(x + w + (l.gap * k) / 2, oy + 9.5, l.gap, 1.9);
  });
  if (l.door) {
    const { x, w, h, casing } = l.door;
    out += `<rect x="${X(x - casing)}" y="${Y(h + casing)}" width="${(w + 2 * casing) * k}" height="${(h + casing) * k}" fill="#fff" stroke="#111" stroke-width="0.45"/>` + r(X(x), Y(h), w * k, h * k, 0.45) +
      p(`M${X(x - casing)},${Y(h + casing)} L${X(x)},${Y(h)} M${X(x + w + casing)},${Y(h + casing)} L${X(x + w)},${Y(h)}`, 0.2) + t(X(x + w / 2), Y(h / 2), "باب", 3.2) + t(X(x + w / 2), Y(h / 2) + 4, `${w}×${h}`, 2.2);
  }
  for (const [sx, sy] of l.sockets) out += r(X(sx) - 1.6, Y(sy) - 1.6, 3.2, 3.2, 0.35) + p(`M${X(sx) - 0.6},${Y(sy) - 0.8} v1.6 M${X(sx) + 0.6},${Y(sy) - 0.8} v1.6`, 0.35) + t(X(sx), Y(sy) + 4.5, `+${(sy / 1000).toFixed(2)}`, 1.9);
  out += p(`M${X(0)},${oy + 6} H${X(l.W)} M${X(0)},${oy + 14} H${X(l.W)}`) + tick(X(0), oy + 14) + tick(X(l.W), oy + 14) + t(X(l.W / 2), oy + 13.2, Math.round(l.W), 2.6);
  out += p(`M${X(l.W / 2)},${Y(l.H) - 5} V${oy + 2}`, 0.2, 'stroke="#b91c1c" stroke-dasharray="4 1 1 1"');
  const levels = [0, l.base, l.rail, l.H - l.crown, l.H];
  out += p(`M${ox - 6},${Y(0)} V${Y(l.H)}`);
  levels.forEach((v, i) => {
    out += tick(ox - 6, Y(v)) + p(`M${X(l.W)},${Y(v)} h7`, 0.12) + t(X(l.W) + 7, Y(v) - 0.8, `+${(v / 1000).toFixed(2)}`, 2);
    if (i) { const m = Y((v + levels[i - 1]) / 2); out += t(ox - 7.5, m, Math.round(v - levels[i - 1]), 2.1, `transform="rotate(-90 ${ox - 7.5} ${m})"`); }
  });
  out += t(ox + 40, 205, `واجهة البانوهات - ${unit.room || unit.tag}`, 3.8) + t(ox + 40, 210, `WALL MOLDING ELEVATION  1:${moldingScale(unit)}`, 2.4);

  // قطاعات البروفيل مرسومة بمقاسها: الارتفاع × البروز
  const size = (i: number) => {
    const typed = (unit.data?.[`size${i}`] || "").match(/\d+(\.\d+)?/g)?.map(Number);
    const [h, d] = typed && typed.length >= 2 ? typed : TRIMS[i][2].split("×").map(Number);
    return { h, d, rev: typed ? "" : " [REV]" };
  };
  const shapes: Record<string, (w: number, h: number) => string> = {
    crown: (w, h) => `M0,0 H${w} v${h * 0.15} q0,${h * 0.35} ${-w * 0.45},${h * 0.45} q${-w * 0.45},${h * 0.1} ${-w * 0.45},${h * 0.4} H0 Z`,
    panel: (w, h) => `M0,0 q${w},0 ${w},${h * 0.3} v${h * 0.4} q0,${h * 0.3} ${-w},${h * 0.3} Z`,
    base: (w, h) => `M0,0 h${w * 0.4} q${w * 0.6},${h * 0.05} ${w * 0.6},${h * 0.15} V${h} H0 Z`
  };
  const profile = (ref: string, name: string, trim: number, shape: keyof typeof shapes, i: number) => {
    const x = 186 + (i % 2) * 44, y = 2 + Math.floor(i / 2) * 74;
    const { h, d, rev } = size(trim);
    const n = [2, 5, 10].find((v) => h / v <= 48 && d / v <= 26) || 10;
    const w = d / n, ph = h / n, px = 12, top = 34 - ph / 2;
    return `<g transform="translate(${x} ${y})">${t(21, 4, `${ref} ${name}  1:${n}`, 2.4)}<rect x="6" y="9" width="6" height="50" fill="url(#brick)" stroke="#111" stroke-width="0.3"/>` +
      `<g transform="translate(${px} ${top})"><path d="${shapes[shape](w, ph)}" fill="#f3ede4" stroke="#111" stroke-width="0.45"/></g>` +
      p(`M${px},${top + ph + 4} h${w} M${px},${top + ph + 2} v4 M${px + w},${top + ph + 2} v4 M${px + w + 4},${top} v${ph} m-2,0 h4 M${px + w + 2},${top} h4`, 0.2) +
      t(px + w / 2, top + ph + 8, d, 2) + t(px + w + 8, 34, h, 2) +
      (trim === 4 ? p(`M6,${top} H40`, 0.8) : "") + (trim === 0 ? p(`M6,${top + ph} H40`, 0.8) + t(33, top + ph - 1, "0.00", 1.9) : "") +
      t(21, 69, `${h}×${d} مم${rev}`, 2.1) + "</g>";
  };
  out += profile("DET-01", "الكرنيشة", 4, "crown", 0) + profile("DET-02", "إطار علوي", 2, "panel", 1) +
    profile("DET-03", "كرسي البانوه", 1, "panel", 2) + profile("DET-04", "إطار سفلي", 3, "panel", 3) + profile("DET-05", "الوزر", 0, "base", 4) +
    `<g transform="translate(230 150)">${t(21, 4, "DET-06 زاوية 45°", 2.4)}<path d="M8,16 H38 V28 H20 V54 H8 Z M8,16 L20,28" fill="none" stroke="#111" stroke-width="0.6"/>${p("M11,22 l8,-3 M13,26 l8,-3", 0.5)}${t(21, 63, "لاصق PU ومسامير Brad", 2.1)}${t(21, 69, "قص 45° ومعجون", 2.1)}</g>`;
  return `<svg viewBox="0 0 274 236" font-family="Arial, Tahoma, sans-serif" fill="#111"><defs><pattern id="brick" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2" stroke="#555" stroke-width="0.3"/></pattern></defs>${out}</svg>`;
}

export const MOLDING_STEPS = [
  "فحص استواء الحائط ومعالجته قبل التوقيع.", "توقيع خطوط الشرب للوزر وكرسي البانوه ومحاور التماثل.",
  "تركيب الكرنيشة والوزر أولاً.", "تركيب الفاصل الأفقي (Chair Rail) على ميزان.", "تقطيع زوايا البانوهات 45° بدقة.",
  "التثبيت بلاصق PU ومسامير هواء Brad Nails.", "معجون للفواصل وثقوب المسامير وصنفرة ناعمة.", "دهان البرايمر ثم التشطيب النهائي."
];

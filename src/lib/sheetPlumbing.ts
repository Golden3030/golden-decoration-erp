// عناصر السباكة ورموزها وجداولها. الأقطار والمناسيب والميول قيم مبدئية تُراجع قبل التنفيذ
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

export type PlumbGroup = "fixture" | "valve" | "pipe";
export interface PlumbItem {
  label: string; group: PlumbGroup; code?: string;
  water?: "باردة" | "ساخنة وباردة"; wd?: string; height?: string;
  dd?: string; slope?: string; to?: string;
  install?: [string, string]; // خيارا التأسيس
  size?: string; // مقاس الصفاية (سم)
}

const FIX: [string, string] = ["عادي", "دفن"];
export const PLUMB: Record<string, PlumbItem> = {
  pl_wc: { label: "قاعدة", group: "fixture", code: "WC", water: "باردة", wd: '1/2"', height: "25", dd: '4" (110mm)', slope: "2%", to: "عمود الصرف", install: ["أرضي عادي", "معلق دفن"] },
  pl_basin: { label: "حوض غسيل وجه", group: "fixture", code: "WB", water: "ساخنة وباردة", wd: '1/2"', height: "55", dd: '2" (50mm)', slope: "1.5%", to: "صفاية / عمود", install: ["خلاط عادي", "خلاط دفن"] },
  pl_shower: { label: "دش / بانيو", group: "fixture", code: "SH", water: "ساخنة وباردة", wd: '1/2"', height: "100", dd: '2" (50mm)', slope: "1.5%", to: "صفاية / سيفون", install: ["خلاط عادي", "خلاط دفن"] },
  pl_shattaf: { label: "شطاف", group: "fixture", code: "BD", water: "باردة", wd: '1/2"', height: "60", install: FIX },
  pl_sink: { label: "حوض مطبخ", group: "fixture", code: "KS", water: "ساخنة وباردة", wd: '1/2"', height: "55", dd: '2" (50mm)', slope: "1.5%", to: "عمود الصرف", install: ["خلاط عادي", "خلاط دفن"] },
  pl_heater: { label: "سخان", group: "fixture", code: "WH", water: "ساخنة وباردة", wd: '1/2"', height: "130", install: ["ظاهر", "دفن"] },
  pl_washer: { label: "غسالة ملابس (احتياطي)", group: "fixture", code: "WM", water: "باردة", wd: '1/2"', height: "80", dd: '2" (50mm)', slope: "1.5%", to: "عمود الصرف", install: FIX },
  pl_dish: { label: "غسالة أطباق (احتياطي)", group: "fixture", code: "DW", water: "باردة", wd: '1/2"', height: "60", dd: '2" (50mm)', slope: "1.5%", to: "عمود الصرف", install: FIX },
  pl_fd_rect: { label: "صفاية مستطيلة", group: "valve", code: "FDL", size: "60×7", dd: '2" (50mm)', slope: "1.5%", to: "عمود الصرف" },
  pl_fd_hidden: { label: "صفاية مخفية", group: "valve", code: "FDH", size: "15×15", dd: '3" (75mm)', slope: "1.5%", to: "عمود الصرف" },
  pl_custom: { label: "عنصر آخر", group: "valve", code: "X" },
  pl_fd: { label: "صفاية أرضية", size: "15×15", group: "valve", code: "FD", dd: '3" (75mm)', slope: "1.5%", to: "عمود الصرف" },
  pl_riser: { label: "عمود / منور", group: "valve", code: "R" },
  pl_main: { label: "محبس عمومي", group: "valve", code: "MV", wd: '1"', install: ["ظاهر", "دفن"] },
  pl_branch: { label: "محبس فرعي", group: "valve", code: "BV", wd: '3/4"', install: ["ظاهر", "دفن"] },
  pl_angle: { label: "محبس زاوية إضافي", group: "valve", code: "AV", wd: '1/2"' },
  pl_cold: { label: "خط مياه باردة", group: "pipe", wd: '1/2"', install: ["دفن", "ظاهر"] },
  pl_hot: { label: "خط مياه ساخنة", group: "pipe", wd: '1/2"', install: ["دفن", "ظاهر"] },
  pl_soil: { label: "خط صرف صحي", group: "pipe", wd: '4"', install: ["دفن", "ظاهر"] },
  pl_waste: { label: "خط صرف أرضي", group: "pipe", wd: '2"', install: ["دفن", "ظاهر"] }
};

export const PIPE_STYLE: Record<string, { color: string; dash: boolean }> = {
  pl_cold: { color: "#2563eb", dash: false }, pl_hot: { color: "#dc2626", dash: false },
  pl_soil: { color: "#78350f", dash: false }, pl_waste: { color: "#15803d", dash: true }
};

export function plumbGlyph(kind: string, r: number): string {
  const sw = r * 0.18;
  const color = kind === "pl_fd" || kind === "pl_riser" ? "#15803d" : PLUMB[kind]?.group === "valve" ? "#1d4ed8" : "#111827";
  const circle = `<circle cx="0" cy="0" r="${r}" fill="#fff" stroke="${color}" stroke-width="${sw}"/>`;
  const word = `<text x="0" y="0" font-size="${r * 0.85}" font-weight="400" text-anchor="middle" dominant-baseline="central" fill="${color}" direction="ltr">${PLUMB[kind]?.code || ""}</text>`;
  const bow = `<path d="M${-r},${-r * 0.6} L${r},${r * 0.6} V${-r * 0.6} L${-r},${r * 0.6} Z" fill="${kind === "pl_angle" ? "#fff" : color}" stroke="${color}" stroke-width="${sw}"/>`;
  if (kind === "pl_fd_rect") return `<rect x="${-r * 1.8}" y="${-r * 0.45}" width="${r * 3.6}" height="${r * 0.9}" fill="#fff" stroke="#15803d" stroke-width="${sw}"/><path d="M${-r * 1.5},0 H${r * 1.5}" stroke="#15803d" stroke-width="${sw}" stroke-dasharray="${r * 0.3} ${r * 0.2}"/>`;
  if (kind === "pl_fd_hidden") return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="#15803d" stroke-width="${sw}"/><rect x="${-r * 0.6}" y="${-r * 0.6}" width="${r * 1.2}" height="${r * 1.2}" fill="none" stroke="#15803d" stroke-width="${sw}" stroke-dasharray="${r * 0.3}"/>`;
  if (kind === "pl_fd") return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="${color}" stroke-width="${sw}"/><circle r="${r * 0.55}" fill="none" stroke="${color}" stroke-width="${sw}"/><path d="M${-r},${-r} L${r},${r} M${r},${-r} L${-r},${r}" stroke="${color}" stroke-width="${sw * 0.6}"/>`;
  if (kind === "pl_main" || kind === "pl_branch" || kind === "pl_angle") return bow;
  return circle + word;
}

export interface Materials { supply: string; drain: string; level?: string } // level: منسوب مسير المواسير (سم)
export const DEFAULT_MATERIALS: Materials = { supply: "PPR PN20", drain: "UPVC" };

// خطوط التغذية لكل جهاز
const connects = (e: CadElement, kind: string) => {
  const water = PLUMB[e.kind]?.water;
  return kind === "pl_cold" ? Boolean(water) : water === "ساخنة وباردة";
};

// الكيعان والتيهات تقديرياً من المسارات المرسومة (scale: متر لكل وحدة x و y)
export function fittings(elements: CadElement[], scale: { x: number; y: number }, kinds: string[]) {
  const segments = elements.filter((e) => kinds.includes(e.kind)).map((e) => e.points.map((p) => ({ x: p.x * scale.x, y: p.y * scale.y })));
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) < 0.15;
  const nodes: { p: { x: number; y: number }; out: { x: number; y: number }[] }[] = [];
  for (const [a, b] of segments) {
    for (const [from, to] of [[a, b], [b, a]]) {
      let node = nodes.find((n) => near(n.p, from));
      if (!node) nodes.push((node = { p: from, out: [] }));
      const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      node.out.push({ x: (to.x - from.x) / len, y: (to.y - from.y) / len });
    }
  }
  let elbows = 0, tees = 0;
  for (const node of nodes) {
    // نقطة على منتصف قطعة أخرى تعني تفريعة
    const inside = segments.some(([a, b]) => {
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      const t = l2 ? ((node.p.x - a.x) * dx + (node.p.y - a.y) * dy) / l2 : 0;
      const foot = { x: a.x + t * dx, y: a.y + t * dy };
      return near(node.p, foot) && !near(node.p, a) && !near(node.p, b) && t > 0 && t < 1;
    });
    const degree = node.out.length + (inside ? 2 : 0);
    if (degree >= 3) tees += degree - 2;
    else if (degree === 2 && node.out.length === 2 && node.out[0].x * node.out[1].x + node.out[0].y * node.out[1].y > -0.94) elbows++;
  }
  return { elbows, tees, used: segments.length > 0 };
}

export function plumbingTables(elements: CadElement[], materials: Materials, scale?: { x: number; y: number }): SheetTable[] {
  const of = (test: (e: CadElement) => boolean) => elements.filter(test);
  const item = (e: CadElement) => PLUMB[e.kind];
  const fixtures = of((e) => item(e)?.group === "fixture");
  const water = fixtures;
  const drains = of((e) => e.type === "symbol" && Boolean(item(e)?.dd));
  const table = (title: string, headers: string[], widths: number[], list: CadElement[], row: (e: CadElement) => string[]): SheetTable => ({
    title, headers, widths, rows: list.map(row), ids: list.map((e) => [e.id])
  });
  const group = (title: string, headers: string[], widths: number[], list: CadElement[], row: (e: CadElement) => string[], total: (g: CadElement[]) => string): SheetTable => {
    const map = new Map<string, CadElement[]>();
    for (const e of list) {
      const key = row(e).join("|");
      map.set(key, [...(map.get(key) || []), e]);
    }
    const all = Array.from(map.values());
    return { title, headers, widths, rows: all.map((g) => [...row(g[0]), total(g)]), ids: all.map((g) => g.map((e) => e.id)) };
  };

  // محابس الزاوية تقديرية: لكل خط تغذية ظاهر (لا تحسب للدش ولا للتأسيس الدفن)
  const angles = fixtures.reduce((n, e) => (e.kind === "pl_shower" || e.spec?.includes("دفن") ? n : n + (item(e).water === "باردة" ? 1 : 2)), 0);
  const valves = group("جدول المحابس", ["النوع", "القطر", "الموقع", "التأسيس", "العدد"], [32, 14, 26, 16, 12],
    of((e) => ["pl_main", "pl_branch", "pl_angle"].includes(e.kind)),
    (e) => [item(e).label, e.data?.wd || "-", e.room || "-", e.spec || "-"], (g) => String(g.length));
  if (angles) {
    valves.rows.push(["محبس زاوية للأجهزة", '1/2"', "خلف / أسفل الأجهزة", "ظاهر", String(angles)]);
    valves.ids!.push([]);
  }

  // الرأسي: من منسوب المسير إلى ارتفاع كل نقطة
  const level = Number(materials.level) || 0;
  const rise = (kind: string) => fixtures.filter((e) => connects(e, kind)).reduce((sum, e) => sum + Math.abs((Number(e.height) || 0) - level) / 100, 0);
  const pipeGroups = group("جدول المواسير", ["الخط", "الخامة", "القطر", "التأسيس", "أفقي م"], [30, 22, 12, 14, 11], of((e) => item(e)?.group === "pipe"),
    (e) => [item(e).label, e.kind === "pl_cold" || e.kind === "pl_hot" ? materials.supply : materials.drain, e.data?.wd || "-", e.spec || "-"],
    (g) => g.reduce((sum, e) => sum + (Number(e.size) || 0), 0).toFixed(2));
  const done = new Set<string>();
  pipeGroups.headers.push("رأسي م");
  pipeGroups.widths = [28, 21, 12, 14, 12, 13];
  pipeGroups.rows = pipeGroups.rows.map((row, i) => {
    const kind = elements.find((e) => e.id === pipeGroups.ids![i][0])!.kind;
    const vertical = (kind === "pl_cold" || kind === "pl_hot") && !done.has(kind) ? rise(kind) : 0;
    done.add(kind);
    return [...row, vertical ? vertical.toFixed(2) : "-"];
  });
  if (pipeGroups.rows.length) {
    const total = pipeGroups.rows.reduce((sum, r) => sum + (Number(r[4]) || 0) + (Number(r[5]) || 0), 0);
    pipeGroups.rows.push(["الإجمالي (أفقي + رأسي)", "", "", "", "", total.toFixed(2)]);
    pipeGroups.ids!.push([]);
  }

  const parts: SheetTable = { title: "الكيعان والتيهات (تقديري)", headers: ["القطعة", "الخط", "العدد"], widths: [45, 35, 20], rows: [], ids: [] };
  const add = (name: string, line: string, count: number) => {
    if (count > 0) { parts.rows.push([name, line, count]); parts.ids!.push([]); }
  };
  if (scale) {
    for (const [kind, line] of [["pl_cold", "بارد"], ["pl_hot", "ساخن"]]) {
      const f = fittings(elements, scale, [kind]);
      if (!f.used) continue;
      const points = fixtures.filter((e) => connects(e, kind)).length;
      add("كوع لحام", line, f.elbows + points); // دوران المسار + طلعة كل نقطة
      add("كوع بسن", line, points);
      add("تيه لحام", line, f.tees);
    }
    for (const [kind, line] of [["pl_soil", "صرف صحي"], ["pl_waste", "صرف أرضي"]]) {
      const f = fittings(elements, scale, [kind]);
      add("كوع صرف", line, f.elbows);
      add("مشترك / تيه صرف", line, f.tees);
    }
  }

  return [
    table("جدول التغذية", ["النقطة", "الجهاز", "المياه", "القطر", "الارتفاع سم", "التأسيس"], [10, 29, 21, 10, 14, 16], water,
      (e) => [e.tag!, item(e).label, item(e).water!, e.data?.wd || "-", e.height || "-", e.spec || "-"]),
    table("جدول الصرف", ["النقطة", "الجهاز", "المقاس سم", "القطر", "الميل", "الربط"], [10, 26, 15, 18, 9, 22], drains,
      (e) => [e.tag!, item(e).label, e.size || "-", e.data?.dd || "-", e.data?.slope || "-", e.data?.to || "-"]),
    group("جدول الأجهزة الصحية", ["الجهاز", "التأسيس", "الموقع", "العدد"], [38, 24, 26, 12], fixtures,
      (e) => [item(e).label, e.spec || "-", e.room || "-"], (g) => String(g.length)),
    valves,
    pipeGroups,
    parts,
    table("عناصر إضافية", ["الرمز", "البند", "الموقع"], [15, 55, 30], of((e) => e.kind === "pl_custom"), (e) => [e.tag!, e.name || "-", e.room || "-"])
  ].filter((t) => t.rows.length);
}

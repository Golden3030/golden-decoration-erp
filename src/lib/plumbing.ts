// عناصر السباكة ورموزها وجداولها. الأقطار والمناسيب والميول قيم مبدئية تُراجع قبل التنفيذ
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

export type PlumbGroup = "fixture" | "valve" | "pipe";
export interface PlumbItem {
  label: string; group: PlumbGroup; code?: string;
  water?: "باردة" | "ساخنة وباردة"; wd?: string; height?: string;
  dd?: string; slope?: string; to?: string;
  install?: [string, string]; // خيارا التأسيس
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
  pl_fd: { label: "صفاية أرضية", group: "valve", code: "FD", dd: '3" (75mm)', slope: "1.5%", to: "عمود الصرف" },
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
  const word = `<text x="0" y="0" font-size="${r * 0.85}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${color}" direction="ltr">${PLUMB[kind]?.code || ""}</text>`;
  const bow = `<path d="M${-r},${-r * 0.6} L${r},${r * 0.6} V${-r * 0.6} L${-r},${r * 0.6} Z" fill="${kind === "pl_angle" ? "#fff" : color}" stroke="${color}" stroke-width="${sw}"/>`;
  if (kind === "pl_fd") return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="${color}" stroke-width="${sw}"/><circle r="${r * 0.55}" fill="none" stroke="${color}" stroke-width="${sw}"/><path d="M${-r},${-r} L${r},${r} M${r},${-r} L${-r},${r}" stroke="${color}" stroke-width="${sw * 0.6}"/>`;
  if (kind === "pl_main" || kind === "pl_branch" || kind === "pl_angle") return bow;
  return circle + word;
}

export interface Materials { supply: string; drain: string }
export const DEFAULT_MATERIALS: Materials = { supply: "PPR PN20", drain: "UPVC" };

export function plumbingTables(elements: CadElement[], materials: Materials): SheetTable[] {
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

  return [
    table("جدول التغذية", ["النقطة", "الجهاز", "المياه", "القطر", "الارتفاع سم", "التأسيس"], [10, 29, 21, 10, 14, 16], water,
      (e) => [e.tag!, item(e).label, item(e).water!, e.data?.wd || "-", e.height || "-", e.spec || "-"]),
    table("جدول الصرف", ["النقطة", "الجهاز", "القطر", "الميل", "الربط"], [11, 31, 21, 10, 27], drains,
      (e) => [e.tag!, item(e).label, e.data?.dd || "-", e.data?.slope || "-", e.data?.to || "-"]),
    group("جدول الأجهزة الصحية", ["الجهاز", "التأسيس", "الموقع", "العدد"], [38, 24, 26, 12], fixtures,
      (e) => [item(e).label, e.spec || "-", e.room || "-"], (g) => String(g.length)),
    valves,
    group("جدول المواسير", ["الخط", "الخامة", "القطر", "التأسيس", "الطول م.ط"], [32, 24, 12, 14, 18], of((e) => item(e)?.group === "pipe"),
      (e) => [item(e).label, e.kind === "pl_cold" || e.kind === "pl_hot" ? materials.supply : materials.drain, e.data?.wd || "-", e.spec || "-"],
      (g) => g.reduce((sum, e) => sum + (Number(e.size) || 0), 0).toFixed(2))
  ].filter((t) => t.rows.length);
}

// ===== حاسبة الخامات (رجعت بعد ما اتمسحت بملف رموز اللوحات) =====
// حاسبة خامات السباكة (تغذية بولي 25 مم = 3/4 بوصة + صرف PVC) لحمام أو أكتر + مطبخ.
// المعادلات من وصف المستخدم، بالدمج المتفق عليه: معادلات كل حمام (بالمساحة ونوع النظام) + ثوابت المطبخ (مرة واحدة للشقة).
//
// لكل حمام (A = مساحة الحمام، L = الطول، P = المحيط):
//   مواسير بولي 25 مم (4 م): عادي 6.5 + (A - 4) × 0.4، دفن 9 + (A - 4) × 0.5  (الزيادة لما A أكبر من 4 م² بس)
//     والدفن بيتقسم 60% بولي عادي + 40% بولي فايبر (للمياه الساخنة)
//   تيهات لحام 25 مم: عادي 8، دفن 9
//   كيعان بسن نحاس (25 × 1/2"): عادي 9، دفن 6
//   كيعان بسن بأذن (25 × 1/2")، دفن بس: 2
//   جلبة/كوع بسن (25 × 3/4")، دفن بس: 3
//   محابس 3/4": 2 (بارد وساخن)
//   مواسير صرف 2 بوصة (3 م): ceil(P × 0.6 ÷ 3)
//   مواسير صرف 4 بوصة (3 م): ceil((L + 1.5) ÷ 3)
//   بيبة أرضية: 1
// المطبخ (مرة واحدة): مواسير بولي +3.5، تيهات +5، كيعان بسن 25×1/2" +5، محبس +1، بيبة +1.
// كيعان لحام 25 مم (90° و45°) = إجمالي مواسير التغذية × 4.
// التقريب لأعلى (للمشتريات) على إجمالي مواسير التغذية، وعلى مواسير الصرف لكل حمام (لأن الماسورة 3 م مش بتتشارك بين حمامين).

export type PlumbingSystem = "normal" | "buried";

export interface BathroomInput {
  name: string;
  lengthM: number;      // الطول (البعد الأكبر)
  widthM: number;
  areaM2?: number;      // لو الطول والعرض مش مكتوبين، بيتقدّر منها
  system: PlumbingSystem;
}

export interface BathroomResult {
  name: string;
  system: PlumbingSystem;
  areaM2: number;
  lengthM: number;
  perimeterM: number;
  estimated: boolean;       // الأبعاد مقدّرة من المساحة
  pipesExact: number;       // مواسير تغذية (قبل التقريب)
  tees: number;
  threadedElbows: number;
  earElbows: number;
  sleeves: number;
  valves: number;
  drain2: number;
  drain4: number;
  floorDrains: number;
}

export interface PlumbingResult {
  bathrooms: BathroomResult[];
  pipesTotal: number;       // مواسير تغذية 25 مم (4 م)
  pipesNormal: number;      // بولي عادي
  pipesFiber: number;       // بولي فايبر (للمياه الساخنة في الدفن)
  tees: number;
  weldedElbows: number;
  threadedElbows: number;   // 25 × 1/2"
  earElbows: number;
  sleeves: number;          // 25 × 3/4"
  valves: number;
  drain2: number;
  drain4: number;
  floorDrains: number;
  kitchen: boolean;
  assumptions: string[];
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);
const ASPECT = 1.3;

export function computePlumbing(bathrooms: BathroomInput[], kitchen: boolean): PlumbingResult {
  const warnings: string[] = [];
  const results: BathroomResult[] = [];

  for (const b of bathrooms) {
    let L = Math.max(b.lengthM, b.widthM);
    let W = Math.min(b.lengthM, b.widthM);
    let estimated = false;
    if (!(L > 0 && W > 0)) {
      if (b.areaM2 && b.areaM2 > 0) {
        // مفيش أبعاد: تقدير من المساحة بنسبة طول/عرض 1.3
        W = Math.sqrt(b.areaM2 / ASPECT);
        L = W * ASPECT;
        estimated = true;
        warnings.push(`${b.name}: الطول والمحيط مقدّرين من المساحة (نسبة ${ASPECT}). اكتب الطول والعرض لأرقام صرف أدق.`);
      } else {
        continue;
      }
    }
    const area = L * W;
    const extra = Math.max(0, area - 4);
    const buried = b.system === "buried";
    const perimeter = 2 * (L + W);
    results.push({
      name: b.name, system: b.system, areaM2: area, lengthM: L, perimeterM: perimeter, estimated,
      pipesExact: buried ? 9 + extra * 0.5 : 6.5 + extra * 0.4,
      tees: buried ? 9 : 8,
      threadedElbows: buried ? 6 : 9,
      earElbows: buried ? 2 : 0,
      sleeves: buried ? 3 : 0,
      valves: 2,
      drain2: ceilN((perimeter * 0.6) / 3),
      drain4: ceilN((L + 1.5) / 3),
      floorDrains: 1
    });
  }

  if (results.length === 0) warnings.push("أضف حمام واحد على الأقل بأبعاده (أو مساحته).");

  const sum = (f: (r: BathroomResult) => number) => results.reduce((s, r) => s + f(r), 0);
  const K = kitchen ? { pipes: 3.5, tees: 5, threaded: 5, valves: 1, drains: 1 } : { pipes: 0, tees: 0, threaded: 0, valves: 0, drains: 0 };

  const pipesTotal = ceilN(sum((r) => r.pipesExact) + K.pipes);
  const buriedExact = results.filter((r) => r.system === "buried").reduce((s, r) => s + r.pipesExact, 0);
  const pipesFiber = Math.min(pipesTotal, ceilN(buriedExact * 0.4));

  const assumptions = [
    "معادلات كل حمام بالمساحة ونوع النظام (عادي أو دفن) + ثوابت المطبخ مرة واحدة للشقة (مواسير 3.5، تيهات 5، كيعان بسن 5، محبس 1، بيبة 1).",
    "مواسير بولي 25 مم (3/4 بوصة) بطول 4 م. زيادة المساحة عن 4 م² بتزود المواسير (0.4 للعادي و0.5 للدفن لكل م²).",
    "التقريب لأعلى على إجمالي مواسير التغذية، وعلى مواسير الصرف لكل حمام.",
    "الدفن: 40% من مواسير الحمام بولي فايبر (للمياه الساخنة) والباقي بولي عادي.",
    "كيعان اللحام = إجمالي مواسير التغذية × 4.",
    "المحابس 2 لكل حمام (بارد وساخن) + 1 للمطبخ. مواسير الصرف 2 بوصة من محيط الحمام، و4 بوصة من طوله + 1.5 م.",
    "عدد القطع الصحية (حوض، قاعدة، دش، شطاف، سخان) مش داخل في المعادلات دي."
  ];

  return {
    bathrooms: results,
    pipesTotal,
    pipesNormal: pipesTotal - pipesFiber,
    pipesFiber,
    tees: sum((r) => r.tees) + K.tees,
    weldedElbows: pipesTotal * 4,
    threadedElbows: sum((r) => r.threadedElbows) + K.threaded,
    earElbows: sum((r) => r.earElbows),
    sleeves: sum((r) => r.sleeves),
    valves: sum((r) => r.valves) + K.valves,
    drain2: sum((r) => r.drain2),
    drain4: sum((r) => r.drain4),
    floorDrains: sum((r) => r.floorDrains) + K.drains,
    kitchen,
    assumptions,
    warnings
  };
}
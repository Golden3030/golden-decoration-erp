// اختبار حسابات حصر المشروع المسجل (بدون قاعدة بيانات). التشغيل: npx tsx scripts/test-project-bom.ts
import { computeProjectBom, deriveProjectAreas, perimeterFromArea, type ProjectBomInput } from "../src/lib/projectBom";
import { computeBom, computeQuickBom, deriveAreas, gypsumAreasFor, tileRatiosFor, TILE_DEFAULTS, bomToEstimateLines, materialPurchaseQty, type BomItem, type BomMaterial, type LaborConfig } from "../src/lib/bomEngine";
import { classifyRoom } from "../src/lib/takeoffEngine";
import { computeMasis, DEFAULT_MASIS } from "../src/lib/masisCalc";
import { computePlaster, DEFAULT_PLASTER } from "../src/lib/plasterCalc";
import { computeInsulation } from "../src/lib/insulation";
import { computeElectrical, DEFAULT_ELECTRICAL } from "../src/lib/electrical";
import { computePlumbing } from "../src/lib/plumbing";
import { computeMasonryMods, DEFAULT_MASONRY_PARAMS } from "../src/lib/masonryMods";
import { computePaint, DEFAULT_PAINT } from "../src/lib/paintCalc";
import { computeFlatGypsumCeiling } from "../src/lib/gypsumCeiling";
import { simulateTiling } from "../src/lib/cuttingEngine";
import { buildQuickRooms } from "../src/lib/takeoffEngine";
import { computeLightPocketCeiling } from "../src/lib/gypsumPocket";
import { computeAc, DEFAULT_AC_OPTIONS } from "../src/lib/acPiping";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 0.011) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

// حساب مستقل للمحيط بطريقة مختلفة (عرض وطول)
const indep = (A: number) => { const w = Math.sqrt(A / 1.3); return 2 * (w + 1.3 * w); };
eq("perimeter 13 m2 (hand: w=3.1623,l=4.1110)", perimeterFromArea(13), 14.5466, 0.001);
eq("perimeter fn equals independent", perimeterFromArea(25), indep(25), 1e-9);

const mk = (key: string, name: string, order: number, cat: string): BomItem =>
  ({ key, name_ar: name, sort_order: order, active_set: "A", golden_notes: null, is_active: true, estimate_category: cat });
const items: BomItem[] = [
  mk("plaster", "المحارة", 1, "plaster"), mk("paint", "الدهانات", 2, "paint"), mk("gypsum", "الجبس بورد", 3, "ceiling"),
  mk("ceramic", "السيراميك", 4, "flooring"), mk("electric", "الكهرباء", 5, "electricity"), mk("plumb", "السباكة", 6, "plumbing"),
  mk("masonry", "المباني", 7, "masonry")
];
let mid = 0;
const mat = (item: string, basis: any, name: string): BomMaterial => ({
  id: "m" + ++mid, item_key: item, set_name: "A", name_ar: name, basis, coefficient: 1, coeff_unit: null,
  purchase_unit: "م²", pack_size: 1, rounding: "none", variant_group: null, variant_label: null, extra_factor_key: null,
  is_active: true, sort_order: 1, notes: null, unit_price: 10
});
const materials: BomMaterial[] = [
  mat("plaster", "plaster_area", "أسمنت"), mat("plaster", "apartment_area", "شبك"), mat("paint", "paint_area", "دهان"), mat("gypsum", "ceiling_area", "جبس سقف"),
  mat("gypsum", "perimeter_ml", "شادو جاب"), mat("ceramic", "floor_area", "سيراميك أرضيات"), mat("ceramic", "wall_tile_area", "سيراميك حوائط"),
  mat("ceramic", "waterproof_area", "عزل"), mat("ceramic", "baseboard_ml", "وزرة"), mat("ceramic", "apartment_area", "مساحة الشقة"),
  mat("masonry", "apartment_area", "مباني")
];
const L = (item_key: string, line_key: string, line_name: string, sort_order: number, kind: any, basis: any, rate: number) =>
  ({ item_key, line_key, line_name, sort_order, kind, basis, rate });
const labor: LaborConfig = {
  rates: [
    L("plaster", "main", "مصنعية المحارة", 0, "per_m2", "plaster_area", 10),
    L("paint", "main", "مصنعية الدهانات", 0, "per_m2", "paint_area", 5),
    L("gypsum", "main", "جبس فلات", 0, "per_m2", "flat_ceiling_area", 20),
    L("gypsum", "light_pocket", "جبس بيت نور", 1, "per_ml", "light_pocket_ml", 35),
    L("ceramic", "main", "سيراميك أرضيات", 0, "per_m2", "floor_area", 30),
    L("ceramic", "wall", "سيراميك حوائط", 1, "per_m2", "wall_tile_area", 25),
    L("electric", "main", "مصنعية الكهرباء", 0, "lump", "apartment_area", 8000),
    L("plumb", "main", "مصنعية السباكة", 0, "plumbing_tiers", "apartment_area", 0),
    L("masonry", "main", "مصنعية المباني (1000 طوبة)", 0, "per_1000_bricks", "apartment_area", 600)
  ],
  plumbing: [
    { bathrooms_tier: 1, install_type: "buried", price: 6000 }, { bathrooms_tier: 1, install_type: "regular", price: 4000 },
    { bathrooms_tier: 2, install_type: "buried", price: 9000 }, { bathrooms_tier: 2, install_type: "regular", price: 6500 },
    { bathrooms_tier: 3, install_type: "buried", price: 12000 }, { bathrooms_tier: 3, install_type: "regular", price: 9000 }
  ]
};

const R = (name: string, area: number) => ({ name, kind: classifyRoom(name), area });
const rooms = [R("الريسبشن", 25), R("غرفة نوم 1", 16), R("غرفة نوم 2", 14), R("المطبخ", 10), R("الحمام", 6), R("الطرقة", 8), R("بلكونة", 5)];
const input: ProjectBomInput = {
  rooms, state: "brick", ceilingHeight: 3, declaredTotalArea: 85,
  ceilingSpaces: [
    { name: "الريسبشن", area: 25, type: "flat_gypsum" },
    { name: "غرفة نوم 1", area: 12, type: "light_pocket", length: 3, width: 4 } // 3+4+3+4 = 14 م.ط
  ],
  plumbingInstall: "buried", bricksCount: 12000
};

const d = deriveProjectAreas(input);
truthy("classify: kinds", rooms.map((r) => r.kind).join() === "reception,bedroom,bedroom,kitchen,bathroom,corridor,balcony");
const A = d.areas!;
// حساب مستقل بالأطوال
const P = (a: number) => indep(a);
const int = [25, 16, 14, 10, 6, 8], h = 3;
eq("floor_area = all rooms incl. balcony", A.floor_area, 25 + 16 + 14 + 10 + 6 + 8 + 5);
eq("wall_area = interior perimeters x h (no openings deducted)", A.wall_area, int.reduce((s, a) => s + P(a), 0) * h);
eq("wall_tile_area = bathroom+kitchen walls to ceiling", A.wall_tile_area, (P(10) + P(6)) * h);
eq("paint_area = walls excl tiled + interior ceilings", A.paint_area, [25, 16, 14, 8].reduce((s, a) => s + P(a), 0) * h + 79);
eq("ceiling_area (all interior)", A.ceiling_area, 79);
eq("baseboard_ml = dry perimeters, no door deduction (hand: 75.5751)", A.baseboard_ml, 75.5751, 0.01);
eq("perimeter_ml = shadow gap of enabled ceilings only (hand: 34.1723)", A.perimeter_ml, 34.1723, 0.01);
truthy("baseboard and shadow gap are separate bases", Math.abs(A.baseboard_ml - A.perimeter_ml) > 1);
eq("waterproof = bathroom+kitchen+balcony floors", A.waterproof_area, 21);
eq("apartment_area = declared", A.apartment_area, 85);
eq("gypsum area = flat + pocket rooms", d.gypsum.area, 37);
eq("flat ceiling area (flat rooms only)", d.gypsum.flatArea, 25);
eq("light pocket length = 3+4+3+4 = 14", d.gypsum.pocketMl, 14);
eq("gypsum shadow-gap perimeter (estimated flat + exact pocket)", d.gypsum.perimeter, P(25) + 14);
eq("areas expose flat_ceiling_area / light_pocket_ml", A.flat_ceiling_area * 1000 + A.light_pocket_ml, 25 * 1000 + 14);
truthy("counts", d.counts.bedrooms === 2 && d.counts.bathrooms === 1 && d.counts.kitchens === 1 && d.counts.receptions === 1);

// نفس المساحات تظهر في الكميات (معامل 1)
const res = computeProjectBom(items, materials, [], labor, input);
const qty = (item: string, name: string) => res.bom!.groups.find((g) => g.item.key === item)!.lines.find((l) => l.name === name)!.rawQuantity;
eq("plaster area = walls only in a registered project", A.plaster_area, A.wall_area);
eq("plaster cement qty = plaster_area x 1.25 (unsaved thickness uses tab default 2.5 cm)", qty("plaster", "أسمنت"), A.plaster_area * 1.25);
eq("plaster mesh (apartment area) is NOT scaled by thickness", qty("plaster", "شبك"), A.apartment_area);
eq("paint qty = paint_area", qty("paint", "دهان"), A.paint_area);
eq("gypsum ceiling qty = enabled spaces only", qty("gypsum", "جبس سقف"), 37);
eq("gypsum shadow-gap perimeter", qty("gypsum", "شادو جاب"), d.gypsum.perimeter);
eq("ceramic floor qty", qty("ceramic", "سيراميك أرضيات"), A.floor_area);
eq("wall tile qty", qty("ceramic", "سيراميك حوائط"), A.wall_tile_area);
eq("baseboard qty follows baseboard_ml", qty("ceramic", "وزرة"), A.baseboard_ml);
eq("baseboard qty (hand: 75.5751)", qty("ceramic", "وزرة"), 75.5751, 0.01);

// المصنعيات
const g = (k: string) => res.bom!.groups.find((x) => x.item.key === k)!;
eq("plaster labor = 10 x plaster_area", g("plaster").laborCost, 10 * A.plaster_area, 0.05);
eq("gypsum labor = flat 20 x 25 + pocket 35 x 14", g("gypsum").laborCost, 20 * 25 + 35 * 14, 0.05);
truthy("gypsum has two labor lines (flat m2, pocket ml)", g("gypsum").laborLines.length === 2 && g("gypsum").laborLines[1].unit === "م.ط" && g("gypsum").laborLines[1].base === 14);
eq("ceramic labor: floors 30 x floor_area + walls 25 x wall_tile_area", g("ceramic").laborCost, 30 * A.floor_area + 25 * A.wall_tile_area, 0.05);
truthy("ceramic has separate floor and wall lines", g("ceramic").laborLines.length === 2);
eq("masonry labor per 1000 bricks: 12000 bricks x 600/1000", g("masonry").laborCost, 7200, 0.05);
const lump = res.bom!.lumpLabor;
eq("lump electricity = 8000", lump.find((l) => l.itemKey === "electric")!.amount, 8000);
eq("lump plumbing 1 bathroom buried = 6000", lump.find((l) => l.itemKey === "plumb")!.amount, 6000);
truthy("lump plumbing basis text mentions burial", lump.find((l) => l.itemKey === "plumb")!.basis.includes("دفن"));
const labTotal = res.bom!.groups.reduce((s, x) => s + x.laborCost, 0) + 14000;
eq("totals.labor = per-m2 labor + lump", res.bom!.totals.labor, labTotal, 0.05);
const est = bomToEstimateLines(res.bom!.groups, lump);
truthy("estimate lines carry lump labor in the right categories",
  est.some((l) => l.category === "electricity" && l.laborCost === 8000) && est.some((l) => l.category === "plumbing" && l.laborCost === 6000));

// تطبيق على المقايسة المبدئية: بنود قسم واحد (التصنيف) تساوي تكلفة القسم في الحصر (مع تقريب الجنيه)
const catCost = (cat: string) => est.filter((l) => l.category === cat).reduce((sum, l) => sum + l.quantity * l.unitPrice + l.laborCost, 0);
eq("apply: plaster-category lines cost = plaster group total", catCost("plaster"), g("plaster").totalCost, 1.5);
eq("apply: paint-category lines cost = paint group total", catCost("paint"), g("paint").totalCost, 1.5);
eq("apply: electricity-category line = lump labor 8000", catCost("electricity"), 8000, 0.5);
truthy("apply: every line has a category and a cost", est.every((l) => !!l.category && l.quantity * l.unitPrice + l.laborCost >= 0));

// السباكة: عدد الحمامات ونوع التأسيس
const two = { ...input, rooms: [...rooms, R("الحمام 2", 4)], plumbingInstall: "regular" as const };
eq("plumbing 2 bathrooms regular = 6500", computeProjectBom(items, materials, [], labor, two).bom!.lumpLabor.find((l) => l.itemKey === "plumb")!.amount, 6500);
const three = { ...input, rooms: [...rooms, R("الحمام 2", 4), R("حمام الضيوف", 3), R("حمام 4", 3)], plumbingInstall: "buried" as const };
eq("plumbing 4 bathrooms -> tier 3+ buried = 12000", computeProjectBom(items, materials, [], labor, three).bom!.lumpLabor.find((l) => l.itemKey === "plumb")!.amount, 12000);
const noInstall = computeProjectBom(items, materials, [], labor, { ...input, plumbingInstall: undefined });
truthy("missing install type: no plumbing labor + warning", !noInstall.bom!.lumpLabor.some((l) => l.itemKey === "plumb") && noInstall.bom!.warnings.some((w) => w.includes("نوع التأسيس")));

// حالة الشقة والمحارة
const pl = computeProjectBom(items, materials, [], labor, { ...input, state: "plastered" });
truthy("plastered apartment removes plaster group", !pl.bom!.groups.some((x) => x.item.key === "plaster"));
truthy("brick apartment keeps plaster group", res.bom!.groups.some((x) => x.item.key === "plaster"));

// هالك: خصم الفراغات 15%
const w = deriveProjectAreas({ ...input, wastePct: 0.1 });
eq("with waste: walls minus 15% openings", w.areas!.wall_area, A.wall_area * 0.85);

// بدون جبس
const ng = computeProjectBom(items, materials, [], labor, { ...input, ceilingSpaces: [] });
truthy("no enabled ceilings: no gypsum group", !ng.bom!.groups.some((x) => x.item.key === "gypsum"));

// بيت نور بدون أبعاد: تحذير ومصنعيته لا تُحسب (لا تخمين)
const noDims = computeProjectBom(items, materials, [], labor, {
  ...input, ceilingSpaces: [{ name: "الريسبشن", area: 25, type: "flat_gypsum" }, { name: "غرفة نوم 1", area: 12, type: "light_pocket" }]
});
truthy("pocket room without dims: warning names the room", noDims.derived.warnings.some((w) => w.includes("غرفة نوم 1") && w.includes("بيت النور")));
eq("pocket room without dims: no pocket labor (only flat 20 x 25)", noDims.bom!.groups.find((x) => x.item.key === "gypsum")!.laborCost, 500, 0.05);

// المباني بالألف طوبة: بدون عدد طوب تحذير ولا تخمين
const noBricks = computeProjectBom(items, materials, [], labor, { ...input, bricksCount: undefined });
truthy("missing bricks count: warning and no masonry labor", noBricks.bom!.warnings.some((w) => w.includes("عدد الطوب")) && noBricks.bom!.groups.find((x) => x.item.key === "masonry")!.laborCost === 0);

// مساحة المحارة: الشقة كلها / بدون الحمام والمطبخ / غرف محددة
const noWet = deriveProjectAreas({ ...input, plasterRoomNames: ["الريسبشن", "غرفة نوم 1", "غرفة نوم 2", "الطرقة"] });
eq("plaster scope: apartment without bathroom and kitchen", noWet.areas!.wall_area, [25, 16, 14, 8].reduce((s, a) => s + P(a), 0) * h);
eq("plaster scope does not change paint area", noWet.areas!.paint_area, A.paint_area);
const onlyBeds = deriveProjectAreas({ ...input, plasterRoomNames: ["غرفة نوم 1", "غرفة نوم 2"] });
eq("plaster scope: specific rooms only", onlyBeds.areas!.wall_area, (P(16) + P(14)) * h);
const noneSel = deriveProjectAreas({ ...input, plasterRoomNames: [] });
truthy("plaster scope: no rooms selected -> zero + warning", noneSel.areas!.wall_area === 0 && noneSel.warnings.some((w) => w.includes("المحارة")));
const scoped = computeProjectBom(items, materials, [], labor, { ...input, plasterRoomNames: ["غرفة نوم 1"] });
eq("plaster labor follows the selected rooms", scoped.bom!.groups.find((x) => x.item.key === "plaster")!.laborCost, 10 * P(16) * h, 0.05);

// التوقف عند نقص البيانات (لا تخمين)
const b1 = deriveProjectAreas({ ...input, rooms: [] });
truthy("no rooms blocks", !b1.ok && b1.blockers.length === 1 && b1.areas === null);
const b2 = deriveProjectAreas({ ...input, state: null });
truthy("no apartment state blocks", !b2.ok && b2.blockers[0].includes("حالة الشقة"));
const b3 = deriveProjectAreas({ ...input, ceilingHeight: null });
truthy("no ceiling height blocks", !b3.ok && b3.blockers[0].includes("ارتفاع السقف"));
const b4 = deriveProjectAreas({ ...input, rooms: [], state: null, ceilingHeight: 0 });
truthy("all three missing -> three blockers", b4.blockers.length === 3);

// تحذيرات
const wd = deriveProjectAreas({ ...input, declaredTotalArea: 150 });
truthy("declared area mismatch warns", wd.warnings.some((x) => x.includes("يختلف")));
const un = deriveProjectAreas({ ...input, rooms: [...rooms, R("غرفة الدريسنج", 6)] });
truthy("unclassified room warns", un.warnings.some((x) => x.includes("الدريسنج")));

// المحاكي والتقدير السريع لسه شغالين بنفس الجداول (تأكد من عدم كسر الواجهة القديمة)
const sim = computeBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, plumbingInstall: "regular" }, labor);
eq("simulator wall_area = 100 x 2.8", sim.areas.wall_area, 280);
eq("simulator plumbing 2 bathrooms regular", sim.lumpLabor.find((l) => l.itemKey === "plumb")!.amount, 6500);
const quick = computeQuickBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 1, kitchens: 1, receptions: 1, state: "plastered", gypsumShare: 0.5, plumbingInstall: "buried" }, labor);
truthy("quick: plastered removes plaster, gypsum present", !quick.groups.some((x) => x.item.key === "plaster") && quick.groups.some((x) => x.item.key === "gypsum"));
eq("quick: lump labor counted once", quick.lumpLabor.filter((l) => l.itemKey === "electric").length, 1);
eq("quick: totals.labor includes lump", quick.totals.labor, quick.groups.reduce((s, x) => s + x.laborCost, 0) + 8000 + 6000, 0.05);
eq("simulator: flat gypsum defaults to whole ceiling, no pocket", sim.areas.flat_ceiling_area * 1000 + sim.areas.light_pocket_ml, 100 * 1000);
const simBricks = computeBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, bricksCount: 5000 }, labor);
eq("simulator: masonry labor per 1000 bricks", simBricks.groups.find((x) => x.item.key === "masonry")!.laborCost, 3000, 0.05);
const simNoBricks = computeBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 }, labor);
truthy("simulator: masonry per-1000 without bricks warns", simNoBricks.warnings.some((w) => w.includes("عدد الطوب")));

// فصل أساس الشادو جاب عن الوزرة في المحاكي (حسابات يدوية: 100 م² وسقف 60%)
const dA = deriveAreas({ totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, ceilingShare: 0.6 });
eq("sim: shadow gap = 100 x 2 x 0.6 = 120", dA.perimeter_ml, 120);
eq("sim: baseboard = 100 x 2 = 200 (not scaled by ceilings)", dA.baseboard_ml, 200);
eq("sim: ceiling = 60", dA.ceiling_area, 60);
const ovr = computeBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, overrides: { perimeter_ml: 50 } }, labor);
const q2 = (item: string, name: string) => ovr.groups.find((x) => x.item.key === item)!.lines.find((l) => l.name === name)!.rawQuantity;
eq("sim override shadow gap = 50 changes gypsum only", q2("gypsum", "شادو جاب"), 50);
eq("sim override shadow gap leaves baseboard at 200", q2("ceramic", "وزرة"), 200);
const ovr2 = computeBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, overrides: { baseboard_ml: 77 } }, labor);
eq("sim override baseboard = 77 leaves shadow gap at 200", ovr2.groups.find((x) => x.item.key === "gypsum")!.lines.find((l) => l.name === "شادو جاب")!.rawQuantity, 200);
const qk = computeQuickBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 1, kitchens: 1, receptions: 1, state: "brick", gypsumShare: 0.5, plumbingInstall: "buried" }, labor);
eq("quick: shadow gap = 100 x 2 x 0.5 = 100", qk.groups.find((x) => x.item.key === "gypsum")!.lines.find((l) => l.name === "شادو جاب")!.rawQuantity, 100);
eq("quick: baseboard = 200", qk.groups.find((x) => x.item.key === "ceramic")!.lines.find((l) => l.name === "وزرة")!.rawQuantity, 200);

// سمك المحارة في حصر المشروع: خامات المحارة × (السمك ÷ 2)، وباقي البنود ما بتتأثرش
const th = (t: number | undefined) => computeProjectBom(items, materials, [], labor, { ...input, plasterThicknessCm: t }).bom!;
const plasterQty = (b: any, name = "أسمنت") => b.groups.find((x: any) => x.item.key === "plaster").lines.find((l: any) => l.name === name).rawQuantity;
eq("project plaster thickness 2 cm = factor 1", plasterQty(th(2)), A.plaster_area);
eq("project plaster thickness 3 cm = factor 1.5", plasterQty(th(3)), A.plaster_area * 1.5);
eq("project plaster thickness 3 cm: mesh unchanged", plasterQty(th(3), "شبك"), A.apartment_area);
eq("project plaster thickness unsaved = tab default 2.5 -> factor 1.25", plasterQty(th(undefined)), A.plaster_area * 1.25);
truthy("thickness assumption is written", th(3) && computeProjectBom(items, materials, [], labor, { ...input, plasterThicknessCm: 3 }).derived.assumptions.some((a) => a.includes("سمك المحارة 3 سم")));
eq("paint unaffected by plaster thickness", th(3).groups.find((x) => x.item.key === "paint")!.lines[0].rawQuantity, A.paint_area);
eq("plaster labor unaffected by thickness", th(3).groups.find((x) => x.item.key === "plaster")!.laborCost, 10 * A.plaster_area, 0.05);

// تاب المحارة: الأسمنت والرمل من معاملات الحصر (0.18 شيكارة/م² و 0.024 م³/م² لسمك 2 سم) × (السمك ÷ 2)
const cementM = { coefficient: 0.18, pack_size: 1, rounding: "ceil" as const };
const sandM = { coefficient: 0.024, pack_size: 1, rounding: "half" as const };
eq("plaster tab cement at 2 cm, 450 m2 = 81 bags", materialPurchaseQty(cementM, 450, 1), 81);
eq("plaster tab cement at 2.5 cm (x1.25): 450 x 0.18 x 1.25 = 101.25 -> 102", materialPurchaseQty(cementM, 450, 1.25), 102);
eq("plaster tab sand at 2.5 cm: 450 x 0.024 x 1.25 = 13.5 m3", materialPurchaseQty(sandM, 450, 1.25), 13.5);
eq("plaster tab zero area = 0", materialPurchaseQty(cementM, 0, 1.25), 0);

// الدهارة (المصيص) كبند اختياري: الكميات من معادلة حاسبة المصيص بنفس سلسلة التقريب (حسابات يدوية قبل التشغيل)
const mm = (name: string, basis: any, coef: number, pack: number, unit: string, active = true): BomMaterial => ({
  id: "ms" + ++mid, item_key: "masis", set_name: "A", name_ar: name, basis, coefficient: coef, coeff_unit: null,
  purchase_unit: unit, pack_size: pack, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
  is_active: active, sort_order: 1, notes: null, unit_price: 10
});
const itemsM: BomItem[] = [...items, mk("masis", "الدهارة", 8, "plaster")];
const materialsM: BomMaterial[] = [
  ...materials,
  mm("مصيص", "masis_bags", 1, 1, "شكارة"), mm("أسمنت أبيض", "masis_bags", 1, 4.5, "شكارة"),
  mm("أديبوند", "masis_area", 0.1, 1, "لتر"), mm("جير", "masis_bags", 1, 10, "شكارة", false)
];
const laborM: LaborConfig = { ...labor, rates: [...labor.rates, L("masis", "main", "مصنعية الدهارة", 0, "per_m2", "masis_area", 50)] };
const simIn = { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 };
const mq = (r: ReturnType<typeof computeBom>, name: string) => r.groups.find((x) => x.item.key === "masis")!.lines.find((l) => l.name === name)?.quantity;

const off = computeBom(itemsM, materialsM, [], simIn, laborM);
truthy("masis off by default: no masis group", !off.groups.some((x) => x.item.key === "masis"));
eq("masis off: areas are zero", off.areas.masis_area + off.areas.masis_bags, 0);
truthy("quick estimate never includes masis", !computeQuickBom(itemsM, materialsM, [], { ...simIn, state: "brick", gypsumShare: 1 }, laborM).groups.some((x) => x.item.key === "masis"));
truthy("registered project never includes masis", !computeProjectBom(itemsM, materialsM, [], laborM, input).bom!.groups.some((x) => x.item.key === "masis"));

// 100 م² مصيص كامل: مساحة 85، شكاير ceil(85/7.5=11.33)=12، أبيض ceil(12/4.5=2.67)=3، أديبوند ceil(8.5)=9
const full = computeBom(itemsM, materialsM, [], { ...simIn, includeOptional: ["masis"] }, laborM);
eq("masis full: area 100 x 0.85", full.areas.masis_area, 85);
eq("masis full: bags = 12", full.areas.masis_bags, 12);
eq("masis full: masis bags", mq(full, "مصيص")!, 12);
eq("masis full: white cement = 3", mq(full, "أسمنت أبيض")!, 3);
eq("masis full: adibond = 9 L", mq(full, "أديبوند")!, 9);
truthy("masis full: lime row inactive -> no lime line", mq(full, "جير") === undefined);
eq("masis labor = 85 x 50", full.groups.find((x) => x.item.key === "masis")!.laborCost, 4250, 0.05);
const ref = computeMasis({ ...DEFAULT_MASIS, areaM2: 85 });
eq("same as masisCalc: bags", ref.masisBags, mq(full, "مصيص")!);
eq("same as masisCalc: white cement", ref.whiteCementBags, mq(full, "أسمنت أبيض")!);
eq("same as masisCalc: adibond", ref.adibondL, mq(full, "أديبوند")!);

// غرف فقط: 55 م²، شكاير ceil(7.33)=8، أبيض ceil(1.78)=2، أديبوند ceil(5.5)=6
const rm = computeBom(itemsM, materialsM, [], { ...simIn, includeOptional: ["masis"], masisKind: "rooms" }, laborM);
eq("masis rooms: area 55", rm.areas.masis_area, 55);
eq("masis rooms: bags 8, white 2, adibond 6", mq(rm, "مصيص")! * 10000 + mq(rm, "أسمنت أبيض")! * 100 + mq(rm, "أديبوند")!, 8 * 10000 + 2 * 100 + 6);
// نسبة مخصصة 0.75 على 90 م²: مساحة 67.5، شكاير بالظبط 9، أبيض 9/4.5 = 2 بالظبط (حد التقريب)، أديبوند ceil(6.75)=7
const cu = computeBom(itemsM, materialsM, [], { ...simIn, totalArea: 90, includeOptional: ["masis"], masisKind: "custom", masisCustomFactor: 0.75 }, laborM);
eq("masis custom boundary: area 67.5", cu.areas.masis_area, 67.5);
eq("masis custom boundary: bags 9, white exactly 2, adibond 7", mq(cu, "مصيص")! * 10000 + mq(cu, "أسمنت أبيض")! * 100 + mq(cu, "أديبوند")!, 9 * 10000 + 2 * 100 + 7);
// تعديل يدوي لمساحة الدهارة 60: شكاير ceil(8)=8 بالظبط، أديبوند 6
const ov60 = computeBom(itemsM, materialsM, [], { ...simIn, includeOptional: ["masis"], overrides: { masis_area: 60 } }, laborM);
eq("masis manual area 60: bags 8 (exact), adibond 6", mq(ov60, "مصيص")! * 100 + mq(ov60, "أديبوند")!, 8 * 100 + 6);
// تفعيل الجير: شكاير 12 -> ceil(1.2) = 2
const limeOn = computeBom(itemsM, materialsM.map((m) => (m.name_ar === "جير" ? { ...m, is_active: true } : m)), [], { ...simIn, includeOptional: ["masis"] }, laborM);
eq("masis lime on: ceil(12/10) = 2", mq(limeOn, "جير")!, 2);
// البند مش موجود في الجداول: تحذير واضح بدل صمت
truthy("masis requested but missing from tables: warning", computeBom(items, materials, [], { ...simIn, includeOptional: ["masis"] }, labor).warnings.some((w) => w.includes("masis")));

// ربط المحارة بالحاسبة (أسقف الشقة مش هتتحارة). معاملات الجدول = معاملات الحاسبة، والقيم المتوقعة اتحسبت بالإيد قبل التشغيل
const pm = (name: string, basis: any, coef: number, pack: number, rounding: any, unit: string): BomMaterial => ({
  id: "pl" + ++mid, item_key: "plaster", set_name: "A", name_ar: name, basis, coefficient: coef, coeff_unit: null,
  purchase_unit: unit, pack_size: pack, rounding, variant_group: null, variant_label: null, extra_factor_key: null,
  is_active: true, sort_order: 1, notes: null, unit_price: 0
});
const plasterRows: BomMaterial[] = [
  pm("أسمنت", "plaster_area", 12, 50, "ceil", "شيكارة"), pm("رمل", "plaster_area", 0.028, 1, "half", "م³"),
  pm("شبك فايبر", "apartment_area", 0.375, 50, "ceil", "لفة"), pm("زوايا", "apartment_area", 0.33, 3, "ceil", "عود"),
  pm("أديبوند", "plaster_area", 0.059, 20, "ceil", "جركن")
];
const plasterOnly = [items[0]];
const pq = (r: ReturnType<typeof computeBom>, name: string) => r.groups.find((x) => x.item.key === "plaster")!.lines.find((l) => l.name === name)!.quantity;
// شقة 100 م²: محارة 250 م²: أسمنت 3000 كجم = 60 شيكارة، رمل 7 م³، شبك 37.5 م = لفة، زوايا 33 م = 11 عود، أديبوند 14.75 لتر = جركن
const p100 = computeBom(plasterOnly, plasterRows, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 }, { rates: [], plumbing: [] });
eq("plaster 100 m2: plaster area 250", p100.areas.plaster_area, 250);
eq("plaster 100 m2: cement 60 bags", pq(p100, "أسمنت"), 60);
eq("plaster 100 m2: sand 7 m3", pq(p100, "رمل"), 7);
eq("plaster 100 m2: mesh 1 roll", pq(p100, "شبك فايبر"), 1);
eq("plaster 100 m2: corners 11", pq(p100, "زوايا"), 11);
eq("plaster 100 m2: adibond 1 jerrycan", pq(p100, "أديبوند"), 1);
// شقة 150 م²: محارة 375 م²: أسمنت 4500 كجم = 90، رمل 10.5، شبك 56.25 م = 2 لفة، زوايا 49.5 م = 17 عود، أديبوند 22.125 لتر = 2 جركن
const p150 = computeBom(plasterOnly, plasterRows, [], { totalArea: 150, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 }, { rates: [], plumbing: [] });
eq("plaster 150 m2: cement 90 bags", pq(p150, "أسمنت"), 90);
eq("plaster 150 m2: sand 10.5 m3", pq(p150, "رمل"), 10.5);
eq("plaster 150 m2: mesh 2 rolls", pq(p150, "شبك فايبر"), 2);
eq("plaster 150 m2: corners 17", pq(p150, "زوايا"), 17);
eq("plaster 150 m2: adibond 2 jerrycans", pq(p150, "أديبوند"), 2);
// نفس الأرقام من حاسبة المحارة (الأسقف مش هتتحارة)
for (const a of [100, 150]) {
  const calc = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: a, includeCeilings: false });
  const t = computeBom(plasterOnly, plasterRows, [], { totalArea: a, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 }, { rates: [], plumbing: [] });
  eq(`same as plasterCalc ${a}: cement bags`, pq(t, "أسمنت"), calc.cementBags);
  eq(`same as plasterCalc ${a}: sand`, pq(t, "رمل"), Math.ceil(calc.sandM3 * 2 - 1e-9) / 2);
  eq(`same as plasterCalc ${a}: mesh rolls`, pq(t, "شبك فايبر"), calc.meshRolls);
  eq(`same as plasterCalc ${a}: corner bars`, pq(t, "زوايا"), calc.frisboBars);
  eq(`same as plasterCalc ${a}: adibond jerrycans`, pq(t, "أديبوند"), calc.adibondJerrycans);
}
// سمك 2.5 سم على 250 م²: أسمنت 3000 x 1.25 = 3750 = 75 شيكارة، رمل 7 x 1.25 = 8.75 -> 9، وباقي الخامات من غير معامل السمك
const th25 = computeBom(plasterOnly, plasterRows, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, itemFactors: { plaster: 1.25 } }, { rates: [], plumbing: [] });
eq("plaster 2.5 cm: cement 75 bags", pq(th25, "أسمنت"), 75);
eq("plaster 2.5 cm: sand 9 m3", pq(th25, "رمل"), 9);
eq("plaster 2.5 cm: mesh unchanged (1)", pq(th25, "شبك فايبر"), 1);
eq("plaster 2.5 cm: corners unchanged (11)", pq(th25, "زوايا"), 11);
eq("plaster 2.5 cm: adibond unchanged (1)", pq(th25, "أديبوند"), 1);

// ربط العزل بالحاسبة: أرضية + رفع 30 سم (من غير خصم أبواب)، مجموعة لكل 10 م²، وشريط فايبر لفة 10 م. القيم اتحسبت بالإيد قبل التشغيل
const im = (name: string, basis: any, coef: number, pack: number, unit: string): BomMaterial => ({
  id: "in" + ++mid, item_key: "waterproofing", set_name: "A", name_ar: name, basis, coefficient: coef, coeff_unit: null,
  purchase_unit: unit, pack_size: pack, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
  is_active: true, sort_order: 1, notes: null, unit_price: 0
});
const wpItem: BomItem = mk("waterproofing", "العزل", 9, "flooring");
const wpRows: BomMaterial[] = [im("مجموعة عزل", "insulation_area", 1, 10, "مجموعة"), im("شريط فايبر", "insulation_ml", 1, 10, "لفة"), im("ممبرين", "waterproof_area", 0.118, 1, "لفة")];
const wq = (r: ReturnType<typeof computeBom>, name: string) => r.groups.find((x) => x.item.key === "waterproofing")!.lines.find((l) => l.name === name)!.quantity;
// المشروع المسجل: مطبخ 10 + حمام 6 + بلكونة 5. المحيط 12.7581 + 9.8824 + 9.0213 = 31.6618، المساحة = 21 + 31.6618 x 0.3 = 30.4985
eq("insulation_ml (project) = 31.6618", A.insulation_ml, 31.6618, 0.01);
eq("insulation_area (project) = 30.4985", A.insulation_area, 30.4985, 0.01);
eq("waterproof_area unchanged = floors only", A.waterproof_area, 21);
const proj = computeProjectBom([wpItem], wpRows, [], { rates: [], plumbing: [] }, input).bom!;
eq("insulation kits (project) = ceil(3.05) = 4", wq(proj, "مجموعة عزل"), 4);
eq("insulation mesh rolls (project) = ceil(3.17) = 4", wq(proj, "شريط فايبر"), 4);
eq("membrane row still on floors: 21 x 0.118 = 2.478 -> 3", wq(proj, "ممبرين"), 3);
// الحصر الفوري: 100 م²، حمامين ومطبخ: عزل أرضية 12 م² موزعة 0.6/0.6/1.0، المحيط 24.0197، المساحة 12 + 24.0197 x 0.3 = 19.2059 -> مجموعتين، شريط 2.4 -> 3 لفات
const qin = { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 };
const wq100 = computeBom([wpItem], wpRows, [], qin, { rates: [], plumbing: [] });
eq("insulation_area (sim 100 m2) = 19.2059", wq100.areas.insulation_area, 19.2059, 0.01);
eq("insulation_ml (sim 100 m2) = 24.0197", wq100.areas.insulation_ml, 24.0197, 0.01);
eq("insulation kits (sim 100 m2) = 2", wq(wq100, "مجموعة عزل"), 2);
eq("insulation mesh rolls (sim 100 m2) = 3", wq(wq100, "شريط فايبر"), 3);
// 200 م²: أرضية 24، المساحة 34.1907 -> 4 مجموعات، المحيط 33.969 -> 4 لفات
const wq200 = computeBom([wpItem], wpRows, [], { ...qin, totalArea: 200 }, { rates: [], plumbing: [] });
eq("insulation_area (sim 200 m2) = 34.1907", wq200.areas.insulation_area, 34.1907, 0.01);
eq("insulation kits (sim 200 m2) = 4", wq(wq200, "مجموعة عزل"), 4);
eq("insulation mesh rolls (sim 200 m2) = 4", wq(wq200, "شريط فايبر"), 4);
// مقارنة بحاسبة العزل بنفس الغرف (عرض x طول بنسبة 1.3، من غير خصم أبواب، رفع 30)
{
  const rm = [10, 6, 5].map((a, i) => { const w = Math.sqrt(a / 1.3); return { name: "r" + i, widthM: w, lengthM: 1.3 * w }; });
  const calc = computeInsulation({ rooms: rm, upturnCm: 30, doorWidthM: 0, coveragePerKitM2: 10, powderKg: 20, liquidKg: 5, shareKits: true, meshRollM: 10, meshExtraM: 0 });
  eq("same as computeInsulation: kits", wq(proj, "مجموعة عزل"), calc.kits);
  eq("same as computeInsulation: mesh rolls", wq(proj, "شريط فايبر"), calc.meshRolls);
  eq("same as computeInsulation: total area", A.insulation_area, calc.totalM2, 0.01);
}
// تعديل يدوي لأرضية العزل 10 م² (حمامين + مطبخ): المساحة والمحيط بيتبعوها
const wqOv = computeBom([wpItem], wpRows, [], { ...qin, overrides: { waterproof_area: 10 } }, { rates: [], plumbing: [] });
truthy("override waterproof_area 10 -> insulation_area follows (10 + ml x 0.3)", Math.abs(wqOv.areas.insulation_area - (10 + wqOv.areas.insulation_ml * 0.3)) < 1e-9 && wqOv.areas.insulation_ml > 0 && wqOv.areas.insulation_area < wq100.areas.insulation_area);
// تعديل يدوي مباشر لمساحة العزل
eq("override insulation_area = 55 -> kits ceil(5.5) = 6", wq(computeBom([wpItem], wpRows, [], { ...qin, overrides: { insulation_area: 55 } }, { rates: [], plumbing: [] }), "مجموعة عزل"), 6);

// مجموعات البدائل: المتبادلة (shadow و insulation_system) بديل واحد بس، وغيرها (thickness في المباني) كل المفعّل بيتحسب
{
  const vm = (m: BomMaterial, g: string | null, label: string | null, order: number, active = true): BomMaterial => ({ ...m, variant_group: g, variant_label: label, sort_order: order, is_active: active });
  const kit = (g: string | null, label: string | null, active = true) => vm(wpRows[0], g, label, 24, active);
  const mem = (g: string | null, label: string | null, active = true) => vm(wpRows[2], g, label, 25, active);
  const run = (rows: BomMaterial[]) => computeBom([wpItem], rows, [], qin, { rates: [], plumbing: [] });
  const has = (r: ReturnType<typeof computeBom>, name: string) => r.groups.find((x) => x.item.key === "waterproofing")!.lines.some((l) => l.name === name);
  const noWarn = (r: ReturnType<typeof computeBom>) => !r.warnings.some((w) => w.includes("بديلين"));
  const both = run([kit("insulation_system", "عزل أسمنتي"), mem("insulation_system", "ممبرين")]);
  truthy("exclusive group, different labels both active: counts the first only", has(both, "مجموعة عزل") && !has(both, "ممبرين"));
  truthy("exclusive group, both active: warns", both.warnings.some((w) => w.includes("بديلين") && w.includes("insulation_system")));
  const swapped = run([kit("insulation_system", "عزل أسمنتي", false), mem("insulation_system", "ممبرين")]);
  truthy("exclusive group: kit off -> membrane counted, no warning", !has(swapped, "مجموعة عزل") && has(swapped, "ممبرين") && noWarn(swapped));
  const shadowNull = run([kit("shadow", null), mem("shadow", null)]);
  truthy("exclusive group without labels: each row is its own variant -> first only + warning", has(shadowNull, "مجموعة عزل") && !has(shadowNull, "ممبرين") && !noWarn(shadowNull));
  const noGroup = run([kit(null, null), mem(null, null)]);
  truthy("no variant group: both counted", has(noGroup, "مجموعة عزل") && has(noGroup, "ممبرين") && noWarn(noGroup));
  // زي المباني: مجموعة thickness مش متبادلة: نص الطوبة (3 خامات) والطوبة الكاملة (3 خامات) مفعّلين مع بعض، كلهم يتحسبوا من غير تحذير
  const brick = (name: string, label: string, order: number) => ({ ...im(name, "waterproof_area", 1, 1, "x"), variant_group: "thickness", variant_label: label, sort_order: order });
  const msn = run([brick("طوب ن", "نص طوبة", 1), brick("أسمنت ن", "نص طوبة", 2), brick("رمل ن", "نص طوبة", 3), brick("طوب ك", "طوبة كاملة", 11), brick("أسمنت ك", "طوبة كاملة", 12), brick("رمل ك", "طوبة كاملة", 13)]);
  truthy("thickness group (not exclusive): all 6 rows counted, no warning", ["طوب ن", "أسمنت ن", "رمل ن", "طوب ك", "أسمنت ك", "رمل ك"].every((n) => has(msn, n)) && noWarn(msn));
}

// ربط الكهرباء بالحاسبة: الحصر الفوري بالشقة النموذجية (لكل 100 م²: 40 إنارة منها 15 جبس، 35 برايز، 4 مطبخ، 3 تكييف، سخان، 12 علبة مفاتيح)، والمشروع المسجل بأعداد تاب الكهرباء. القيم اتحسبت بالإيد قبل التشغيل
const em = (name: string, basis: any, pack: number): BomMaterial => ({
  id: "el" + ++mid, item_key: "electricity", set_name: "A", name_ar: name, basis, coefficient: 1, coeff_unit: null,
  purchase_unit: "لفة", pack_size: pack, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
  is_active: true, sort_order: 1, notes: null, unit_price: 0
});
const elItem: BomItem = mk("electricity", "الكهرباء", 7, "electricity");
const elRows: BomMaterial[] = [
  em("خرطوم 16", "elec_conduit16_m", 40), em("خرطوم 23", "elec_conduit23_m", 25), em("خرطوم 13", "elec_conduit13_m", 50),
  em("سلك 1.5", "elec_wire_l15_m", 90), em("سلك 2 إنارة", "elec_wire_l2_m", 90), em("سلك 3", "elec_wire_3_m", 90), em("سلك 4", "elec_wire_4_m", 90), em("سلك 6", "elec_wire_6_m", 90),
  em("علب", "elec_boxes", 1)
];
const eq2 = (r: ReturnType<typeof computeBom>, name: string) => r.groups.find((x) => x.item.key === "electricity")!.lines.find((l) => l.name === name)?.quantity ?? 0;
const simE = (a: number) => computeBom([elItem], elRows, [], { totalArea: a, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 }, { rates: [], plumbing: [] });
const e100 = simE(100);
eq("elec 100 m2: conduit 16 = 270 m", e100.areas.elec_conduit16_m, 270);
eq("elec 100 m2: conduit 16 rolls = 7", eq2(e100, "خرطوم 16"), 7);
eq("elec 100 m2: conduit 23 rolls = 2 (36 m)", eq2(e100, "خرطوم 23"), 2);
eq("elec 100 m2: conduit 13 rolls = 2 (67.5 m)", eq2(e100, "خرطوم 13"), 2);
eq("elec 100 m2: lighting wire 2 mm = 5 rolls (450 m)", eq2(e100, "سلك 2 إنارة"), 5);
eq("elec 100 m2: wire 1.5 not used (2 mm lighting)", eq2(e100, "سلك 1.5"), 0);
eq("elec 100 m2: wire 3 mm = 7 rolls (543.375 m)", eq2(e100, "سلك 3"), 7);
eq("elec 100 m2: wire 4 mm = 2 rolls (108.675 m)", eq2(e100, "سلك 4"), 2);
eq("elec 100 m2: wire 6 mm = 1 roll (15.525 m)", eq2(e100, "سلك 6"), 1);
eq("elec 100 m2: boxes = 55", eq2(e100, "علب"), 55);
const e200 = simE(200);
eq("elec 200 m2: conduit 16 = 14, 23 = 3, 13 = 3", eq2(e200, "خرطوم 16") * 100 + eq2(e200, "خرطوم 23") * 10 + eq2(e200, "خرطوم 13"), 14 * 100 + 3 * 10 + 3);
eq("elec 200 m2: wires 2/3/4/6 mm = 10/13/3/1", eq2(e200, "سلك 2 إنارة") * 1000 + eq2(e200, "سلك 3") * 100 + eq2(e200, "سلك 4") * 10 + eq2(e200, "سلك 6"), 10 * 1000 + 13 * 100 + 3 * 10 + 1);
eq("elec 200 m2: boxes = 110", eq2(e200, "علب"), 110);
const e150 = simE(150);
eq("elec 150 m2: conduits 11/3/3", eq2(e150, "خرطوم 16") * 100 + eq2(e150, "خرطوم 23") * 10 + eq2(e150, "خرطوم 13"), 11 * 100 + 3 * 10 + 3);
eq("elec 150 m2: wires 8/10/2/1", eq2(e150, "سلك 2 إنارة") * 1000 + eq2(e150, "سلك 3") * 100 + eq2(e150, "سلك 4") * 10 + eq2(e150, "سلك 6"), 8 * 1000 + 10 * 100 + 2 * 10 + 1);
eq("elec 150 m2: boxes = 82.5 -> 83", eq2(e150, "علب"), 83);
// نفس أرقام حاسبة الكهرباء بنفس الأعداد
{
  const ref = computeElectrical({ ...DEFAULT_ELECTRICAL, lightPoints: 40, lightPointsInGypsum: 15, normalSockets: 35, kitchenSockets: 4, acSmall: 3, acLarge: 0, waterHeaters: 1, switchBoxes: 12 });
  eq("same as computeElectrical: conduit 16 rolls", eq2(e100, "خرطوم 16"), ref.conduit16.rolls);
  eq("same as computeElectrical: conduit 23 rolls", eq2(e100, "خرطوم 23"), ref.conduit23.rolls);
  eq("same as computeElectrical: conduit 13 rolls", eq2(e100, "خرطوم 13"), ref.conduit13.rolls);
  eq("same as computeElectrical: boxes", eq2(e100, "علب"), ref.boxes);
  eq("same as computeElectrical: wire rolls", eq2(e100, "سلك 2 إنارة") + eq2(e100, "سلك 3") + eq2(e100, "سلك 4") + eq2(e100, "سلك 6"), ref.wires.reduce((s, w) => s + w.rolls, 0));
}
// المشروع المسجل من غير أعداد في تاب الكهرباء: الشقة النموذجية بمساحة الشقة (خراطيم 16 = 2.7 م لكل م²)
eq("project (no electricity tab data): conduit 16 = 2.7 x apartment area", A.elec_conduit16_m, 2.7 * A.apartment_area, 0.05);
truthy("project fallback assumption is stated", d.assumptions.some((x: string) => x.includes("شقة نموذجية")));
// المشروع المسجل بأعداد التاب: إنارة 40، برايز 50 (منها 3 تكييف و2 سخان فالعادية 45)، 40 علبة مفاتيح
{
  const withTab = computeProjectBom([elItem], elRows, [], { rates: [], plumbing: [] }, { ...input, electrical: { lightPoints: 40, powerPoints: 50, acSwitchCount: 3, heaterSwitchCount: 2, switchCount: 40 } });
  const b = withTab.bom!;
  eq("project tab counts: conduit 16 = 382.5 m / 10 rolls", eq2(b, "خرطوم 16"), 10);
  eq("project tab counts: conduit 23 = 22.5 m / 1 roll", eq2(b, "خرطوم 23"), 1);
  eq("project tab counts: conduit 13 = 0", eq2(b, "خرطوم 13"), 0);
  eq("project tab counts: lighting wire 450 m = 5", eq2(b, "سلك 2 إنارة"), 5);
  eq("project tab counts: wire 3 mm 698.6 m = 8", eq2(b, "سلك 3"), 8);
  eq("project tab counts: wire 4 mm 46.6 m = 1", eq2(b, "سلك 4"), 1);
  eq("project tab counts: wire 6 mm 31.05 m = 1", eq2(b, "سلك 6"), 1);
  eq("project tab counts: boxes 45 + 3 + 2 + 40 = 90", eq2(b, "علب"), 90);
  truthy("project tab counts assumption is stated", withTab.derived.assumptions.some((x: string) => x.includes("بأعداد تاب الكهرباء")));
}
// تعديل يدوي لخرطوم 16 = 80 م: لفتين
eq("elec override conduit 16 = 80 m -> 2 rolls", eq2(computeBom([elItem], elRows, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, overrides: { elec_conduit16_m: 80 } }, { rates: [], plumbing: [] }), "خرطوم 16"), 2);
// الكهرباء مش بتدخل لو البند مش في الجداول (الحصر القديم ما اتأثرش)
truthy("areas still present when the electricity item is absent", simE(100).areas.elec_boxes === 55 && computeBom(items, materials, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 }, labor).areas.elec_boxes === 55);

// ربط السباكة والتكييف بالحاسبات. القيم اتحسبت بالإيد قبل التشغيل (في تعليق كل اختبار)
const rowOf = (itemKey: string, name: string, basis: any): BomMaterial => ({
  id: "px" + ++mid, item_key: itemKey, set_name: "A", name_ar: name, basis, coefficient: 1, coeff_unit: null,
  purchase_unit: "x", pack_size: 1, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
  is_active: true, sort_order: 1, notes: null, unit_price: 0
});
const plItem: BomItem = mk("plumbing", "السباكة", 5, "plumbing");
const acItem: BomItem = mk("ac", "التكييف", 8, "electricity");
const plRows: BomMaterial[] = [
  ["مواسير عادي", "plumb_pipes_normal"], ["مواسير فايبر", "plumb_pipes_fiber"], ["كيعان وتيهات", "plumb_fittings"], ["كوع بسن", "plumb_elbows_threaded"], ["كوع أذن", "plumb_elbows_ear"],
  ["جلبة", "plumb_sleeves"], ["محابس", "plumb_valves"], ["صرف 2", "plumb_drain2"], ["صرف 4", "plumb_drain4"], ["بيبة", "plumb_floor_drains"]
].map(([n, b]) => rowOf("plumbing", n, b));
const acRows: BomMaterial[] = [
  ["نحاس 1/4", "ac_cu_1_4_m"], ["نحاس 3/8", "ac_cu_3_8_m"], ["نحاس 1/2", "ac_cu_1_2_m"], ["نحاس 5/8", "ac_cu_5_8_m"], ["نحاس 3/4", "ac_cu_3_4_m"],
  ["عزل 1/4", "ac_ins_1_4_m"], ["عزل 3/8", "ac_ins_3_8_m"], ["عزل 1/2", "ac_ins_1_2_m"], ["عزل 5/8", "ac_ins_5_8_m"], ["عزل 3/4", "ac_ins_3_4_m"],
  ["شريط", "ac_bandage_rolls"], ["كنترول", "ac_control_m"], ["جراب", "ac_sleeve_m"], ["صرف تكييف", "ac_drain_pipes"]
].map(([n, b]) => rowOf("ac", n, b));
const gq = (r: ReturnType<typeof computeBom>, key: string, name: string) => r.groups.find((x) => x.item.key === key)?.lines.find((l) => l.name === name)?.quantity ?? 0;
const simQ = { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 };
// السباكة، الحصر الفوري 100 م² (حمامين + مطبخ): أرضية العزل 12 م²، الحمام = 12 × 0.6 ÷ 2.2 = 3.2727 م². مواسير 6.5 + 6.5 + 3.5 = 16.5 -> 17، تيهات 8+8+5 = 21، كيعان لحام 17 × 4 = 68 (كيعان وتيهات = 89)، كوع بسن 9+9+5 = 23، محابس 2+2+1 = 5، بيبة 3، صرف 2 = 4 (محيط 7.3 x 0.6 ÷ 3 = 1.46 -> 2 لكل حمام)، صرف 4 = 4 ((2.06 + 1.5) ÷ 3 = 1.19 -> 2 لكل حمام)
const ps = computeBom([plItem], plRows, [], simQ, { rates: [], plumbing: [] });
eq("plumbing sim 100 m2: pipes 17", gq(ps, "plumbing", "مواسير عادي"), 17);
eq("plumbing sim 100 m2: fiber 0", gq(ps, "plumbing", "مواسير فايبر"), 0);
eq("plumbing sim 100 m2: tees + welded elbows 89", gq(ps, "plumbing", "كيعان وتيهات"), 89);
eq("plumbing sim 100 m2: threaded elbows 23", gq(ps, "plumbing", "كوع بسن"), 23);
eq("plumbing sim 100 m2: valves 5", gq(ps, "plumbing", "محابس"), 5);
eq("plumbing sim 100 m2: floor drains 3", gq(ps, "plumbing", "بيبة"), 3);
eq("plumbing sim 100 m2: drain 2 = 4, drain 4 = 4", gq(ps, "plumbing", "صرف 2") * 10 + gq(ps, "plumbing", "صرف 4"), 44);
{
  const ref = computePlumbing([{ name: "a", lengthM: 0, widthM: 0, areaM2: 12 * 0.6 / 2.2, system: "normal" }, { name: "b", lengthM: 0, widthM: 0, areaM2: 12 * 0.6 / 2.2, system: "normal" }], true);
  eq("plumbing sim same as computePlumbing: pipes", gq(ps, "plumbing", "مواسير عادي"), ref.pipesTotal);
  eq("plumbing sim same as computePlumbing: drain 2", gq(ps, "plumbing", "صرف 2"), ref.drain2);
}
// دفن في الحصر الفوري: مواسير 9+9+3.5 = 21.5 -> 22 (فايبر ceil(18 x 0.4 = 7.2) = 8، عادي 14)، أذن 4، جلب 6، تيهات 9+9+5 = 23
const pb = computeBom([plItem], plRows, [], { ...simQ, plumbingInstall: "buried" }, { rates: [], plumbing: [] });
eq("plumbing sim buried: pipes normal 14 + fiber 8", gq(pb, "plumbing", "مواسير عادي") * 100 + gq(pb, "plumbing", "مواسير فايبر"), 14 * 100 + 8);
eq("plumbing sim buried: ear 4, sleeves 6", gq(pb, "plumbing", "كوع أذن") * 10 + gq(pb, "plumbing", "جلبة"), 46);
// السباكة، المشروع المسجل: حمام واحد 6 م² + مطبخ، تأسيس عادي: مواسير 6.5 + 0.8 + 3.5 = 10.8 -> 11، تيهات 13، كيعان لحام 44، كوع بسن 14، محابس 3، بيبة 2، صرف 2 = 2 و4 بوصة = 2
const pr1 = computeProjectBom([plItem], plRows, [], { rates: [], plumbing: [] }, { ...input, plumbingInstall: "regular" }).bom!;
eq("plumbing project regular: pipes 11, fittings 13 + 44 = 57", gq(pr1, "plumbing", "مواسير عادي") * 100 + gq(pr1, "plumbing", "كيعان وتيهات"), 11 * 100 + 57);
eq("plumbing project regular: threaded 14, valves 3, floor drains 2", gq(pr1, "plumbing", "كوع بسن") * 100 + gq(pr1, "plumbing", "محابس") * 10 + gq(pr1, "plumbing", "بيبة"), 14 * 100 + 3 * 10 + 2);
eq("plumbing project regular: drain 2 = 2, drain 4 = 2", gq(pr1, "plumbing", "صرف 2") * 10 + gq(pr1, "plumbing", "صرف 4"), 22);
// دفن: مواسير 9 + 1 + 3.5 = 13.5 -> 14 (فايبر ceil(10 x 0.4) = 4، عادي 10)، تيهات 9+5 = 14 + لحام 56 = 70، بسن 6+5 = 11، أذن 2، جلب 3
const pr2 = computeProjectBom([plItem], plRows, [], { rates: [], plumbing: [] }, { ...input, plumbingInstall: "buried" }).bom!;
eq("plumbing project buried: pipes 10 + fiber 4, fittings 70", gq(pr2, "plumbing", "مواسير عادي") * 1000 + gq(pr2, "plumbing", "مواسير فايبر") * 100 + gq(pr2, "plumbing", "كيعان وتيهات"), 10 * 1000 + 4 * 100 + 70);
eq("plumbing project buried: threaded 11, ear 2, sleeves 3", gq(pr2, "plumbing", "كوع بسن") * 100 + gq(pr2, "plumbing", "كوع أذن") * 10 + gq(pr2, "plumbing", "جلبة"), 11 * 100 + 2 * 10 + 3);
// التكييف، الحصر الفوري 100 م²: 3 وحدات 2.25 حصان (سائل 1/4، سحب 5/8)، كل وحدة نحاس 5 + 1.5 = 6.5 م: كل قطر 19.5 م -> 20، شريط ceil(19.5 ÷ 4.5) = 5، كنترول (5 + 2) x 3 = 21، صرف ceil(5 ÷ 3) = 2 x 3 = 6
const as = computeBom([acItem], acRows, [], simQ, { rates: [], plumbing: [] });
eq("ac sim 100 m2: copper 1/4 and 5/8 = 20 m each", gq(as, "ac", "نحاس 1/4") * 100 + gq(as, "ac", "نحاس 5/8"), 2020);
eq("ac sim 100 m2: no 3/8 or 1/2 or 3/4", gq(as, "ac", "نحاس 3/8") + gq(as, "ac", "نحاس 1/2") + gq(as, "ac", "نحاس 3/4"), 0);
eq("ac sim 100 m2: insulation 1/4 and 5/8 = 20 m each", gq(as, "ac", "عزل 1/4") * 100 + gq(as, "ac", "عزل 5/8"), 2020);
eq("ac sim 100 m2: bandage 5, control 21, drain 6, sleeve 0", gq(as, "ac", "شريط") * 1000 + gq(as, "ac", "كنترول") * 10 + gq(as, "ac", "صرف تكييف") + gq(as, "ac", "جراب"), 5 * 1000 + 21 * 10 + 6);
// 200 م²: 6 وحدات: كل قطر 39 م، شريط ceil(39 ÷ 4.5) = 9، كنترول 42، صرف 12
const as2 = computeBom([acItem], acRows, [], { ...simQ, totalArea: 200 }, { rates: [], plumbing: [] });
eq("ac sim 200 m2: copper 39, bandage 9, control 42, drain 12", gq(as2, "ac", "نحاس 1/4") * 1e6 + gq(as2, "ac", "شريط") * 1e5 + gq(as2, "ac", "كنترول") * 100 + gq(as2, "ac", "صرف تكييف"), 39 * 1e6 + 9 * 1e5 + 42 * 100 + 12);
// المشروع المسجل: مساحات 12 و20 و30 م²: 1.5 حصان (1/4 و1/2)، 2.25 (1/4 و5/8)، 3 (3/8 و5/8): نحاس 1/4 = 13، 3/8 = 6.5، 1/2 = 6.5، 5/8 = 13، شريط ceil(19.5 ÷ 4.5) = 5، كنترول 21، صرف 6
const acp = computeProjectBom([acItem], acRows, [], { rates: [], plumbing: [] }, { ...input, ac: { spaces: [{ name: "نوم", area: 12 }, { name: "معيشة", area: 20 }, { name: "ريسبشن", area: 30 }] } }).bom!;
eq("ac project: copper 1/4 = 13, 3/8 = 7 (6.5), 1/2 = 7 (6.5), 5/8 = 13", gq(acp, "ac", "نحاس 1/4") * 1e6 + gq(acp, "ac", "نحاس 3/8") * 1e4 + gq(acp, "ac", "نحاس 1/2") * 100 + gq(acp, "ac", "نحاس 5/8"), 13 * 1e6 + 7 * 1e4 + 7 * 100 + 13);
eq("ac project: bandage 5, control 21, drain 6", gq(acp, "ac", "شريط") * 1000 + gq(acp, "ac", "كنترول") * 10 + gq(acp, "ac", "صرف تكييف"), 5 * 1000 + 21 * 10 + 6);
{
  const ref = computeAc([{ name: "n", areaM2: 12, pipingM: 5, sunny: false, floorRouted: false }, { name: "l", areaM2: 20, pipingM: 5, sunny: false, floorRouted: false }, { name: "r", areaM2: 30, pipingM: 5, sunny: false, floorRouted: false }], { ...DEFAULT_AC_OPTIONS, includeElectrical: false });
  eq("ac project same as computeAc: bandage", gq(acp, "ac", "شريط"), ref.totals.bandageRolls);
  eq("ac project same as computeAc: drain pipes", gq(acp, "ac", "صرف تكييف"), ref.totals.drainPipes);
}
// تاب التكييف محفوظ من غير مساحات مفعّلة = صفر وحدات (مش شقة نموذجية)
eq("ac project: tab saved with no enabled spaces -> zero", gq(computeProjectBom([acItem], acRows, [], { rates: [], plumbing: [] }, { ...input, ac: { spaces: [] } }).bom!, "ac", "شريط"), 0);
truthy("ac project: model apartment is stated when the tab has no data", d.assumptions.some((x: string) => x.includes("شقة نموذجية") && x.includes("التكييف")));

// المباني: عدد الطوب لمصنعية الألف طوبة بيتحسب من صفوف الطوب لو مش مدخل (القيم اتحسبت بالإيد قبل التشغيل)
{
  const bm = (name: string, coef: number, rounding: any): BomMaterial => ({
    id: "bk" + ++mid, item_key: "masonry", set_name: "A", name_ar: name, basis: "masonry_area", coefficient: coef, coeff_unit: null,
    purchase_unit: "x", pack_size: 1, rounding, variant_group: null, variant_label: null, extra_factor_key: null,
    is_active: true, sort_order: 1, notes: null, unit_price: 0
  });
  const mItem: BomItem = mk("masonry", "المباني", 6, "flooring");
  const mRows = [bm("طوب - نص طوبة", 57.5, "ceil"), bm("أسمنت - نص طوبة", 0.22, "ceil"), bm("رمل - نص طوبة", 0.03, "half")];
  const mLab: LaborConfig = { rates: [L("masonry", "main", "مصنعية المباني (1000 طوبة)", 0, "per_1000_bricks", "apartment_area", 100)], plumbing: [] };
  const q = { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 };
  // 20 م²: طوب 20 x 57.5 = 1150، أسمنت 20 x 0.22 = 4.4 -> 5 شكاير، رمل 0.6 م³ (بيتقرب لنص م³: 1.0). مصنعية = 1.15 ألف x 100 = 115
  const a20 = computeBom([mItem], mRows, [], { ...q, masonryArea: 20 }, mLab);
  const gm = a20.groups.find((x) => x.item.key === "masonry")!;
  eq("masonry 20 m2: bricks 1150", gm.lines.find((l) => l.name === "طوب - نص طوبة")!.rawQuantity, 1150);
  eq("masonry 20 m2: cement 5 bags", gm.lines.find((l) => l.name === "أسمنت - نص طوبة")!.quantity, 5);
  eq("masonry 20 m2: sand raw 0.6", gm.lines.find((l) => l.name === "رمل - نص طوبة")!.rawQuantity, 0.6);
  eq("masonry 20 m2: labor from bricks = 1.15 thousand x 100 = 115", gm.laborCost, 115, 0.01);
  truthy("masonry 20 m2: the auto brick count is stated", a20.warnings.some((w) => w.includes("اتحسب من صفوف الطوب") && w.includes("1,150")));
  // المدخل اليدوي يغلب: 2000 طوبة = 200
  eq("masonry manual bricks 2000 wins: labor 200", computeBom([mItem], mRows, [], { ...q, masonryArea: 20, bricksCount: 2000 }, mLab).groups.find((x) => x.item.key === "masonry")!.laborCost, 200, 0.01);
  // من غير مساحة ولا طوب: المصنعية متحسبتش مع التحذير زي الأول
  const a0 = computeBom([mItem], mRows, [], q, mLab);
  eq("masonry without area or bricks: no labor", a0.groups.find((x) => x.item.key === "masonry")?.laborCost ?? 0, 0);
  // نفس أرقام حاسبة المباني لحيطة 5 × 4 م من غير فتحات: صافي 20 م²
  const calc = computeMasonryMods([{ name: "w", lengthM: 5, heightM: 4, wet: false, doors: 0, doorWM: 0, doorHM: 0, windows: 0, windowWM: 0, windowHM: 0, oldWallJunctions: 0, toCeiling: false }], DEFAULT_MASONRY_PARAMS);
  eq("same as computeMasonryMods: net area", calc.netAreaM2, 20);
  eq("same as computeMasonryMods: total bricks", calc.totalBricks, gm.lines.find((l) => l.name === "طوب - نص طوبة")!.rawQuantity);
  eq("same as computeMasonryMods: cement bags", calc.cementBags, gm.lines.find((l) => l.name === "أسمنت - نص طوبة")!.quantity);
  eq("same as computeMasonryMods: sand m3", calc.sandM3, gm.lines.find((l) => l.name === "رمل - نص طوبة")!.rawQuantity, 0.001);
}

// ربط الدهانات بالحاسبة: كل صفوف الدهان على paint_area (حوائط غير مكسية + أسقف) بتغطية الحاسبة. القيم اتحسبت بالإيد قبل التشغيل
{
  const pnt = (name: string, pack: number): BomMaterial => ({
    id: "pt" + ++mid, item_key: "paint", set_name: "A", name_ar: name, basis: "paint_area", coefficient: 1, coeff_unit: null,
    purchase_unit: "x", pack_size: pack, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
    is_active: true, sort_order: 1, notes: null, unit_price: 0
  });
  const pItem: BomItem = mk("paint", "الدهانات", 2, "paint");
  const pRows = [pnt("سيلر", 105), pnt("معجون", 22), pnt("بطانة", 80), pnt("نهائي", 50)];
  const pq = (r: ReturnType<typeof computeBom>, n: string) => r.groups.find((x) => x.item.key === "paint")!.lines.find((l) => l.name === n)!.quantity;
  const q = { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 };
  // 100 م²: مساحة الدهان 3.3 x 100 = 330: سيلر 330 ÷ 105 = 3.14 -> 4، معجون 330 ÷ 22 = 15، بطانة 330 ÷ 80 = 4.125 -> 5، نهائي 330 ÷ 50 = 6.6 -> 7
  const p100 = computeBom([pItem], pRows, [], q, { rates: [], plumbing: [] });
  eq("paint sim 100 m2: paint area 330", p100.areas.paint_area, 330);
  eq("paint sim 100 m2: sealer 4, putty 15, primer 5, final 7", pq(p100, "سيلر") * 1000 + pq(p100, "معجون") * 100 + pq(p100, "بطانة") * 10 + pq(p100, "نهائي"), 4 * 1000 + 15 * 100 + 5 * 10 + 7 + 0);
  // 200 م²: 660: سيلر 6.29 -> 7، معجون 30، بطانة 8.25 -> 9، نهائي 13.2 -> 14
  const p200 = computeBom([pItem], pRows, [], { ...q, totalArea: 200 }, { rates: [], plumbing: [] });
  eq("paint sim 200 m2: sealer 7, putty 30, primer 9, final 14", pq(p200, "سيلر") * 10000 + pq(p200, "معجون") * 100 + pq(p200, "بطانة") * 10 + pq(p200, "نهائي") * 0 + pq(p200, "نهائي") / 100, 7 * 10000 + 30 * 100 + 9 * 10 + 14 / 100);
  const calc = computePaint({ ...DEFAULT_PAINT, areaM2: 330, puttyCoats: 3, gallonForRemainder: false });
  eq("same as paintCalc: putty bags", pq(p100, "معجون"), calc.puttyBags);
  eq("same as paintCalc: primer buckets", pq(p100, "بطانة"), calc.primer!.buckets);
  eq("same as paintCalc: final buckets", pq(p100, "نهائي"), calc.finalBuckets);
  eq("same as paintCalc: sealer buckets", pq(p100, "سيلر"), calc.sealer!.buckets);
  // تعديل يدوي لمساحة الدهان 105 م²: سيلر لفة بالظبط
  eq("paint override 105 m2 -> sealer exactly 1 bucket", pq(computeBom([pItem], pRows, [], { ...q, overrides: { paint_area: 105 } }, { rates: [], plumbing: [] }), "سيلر"), 1);
  // المشروع المسجل: مساحة الدهان من حوائط غير مكسية + أسقف (مش مساحة المحارة)، فتحديد غرف المحارة ما بيأثرش
  eq("paint project: area excludes tiled walls, not tied to plaster scope", computeProjectBom([pItem], pRows, [], { rates: [], plumbing: [] }, { ...input, plasterRoomNames: ["غرفة نوم 1"] }).bom!.areas.paint_area, A.paint_area);
}

// ربط الجبس بورد بحاسبة الأسقف: ألواح وأعواد أوميجا وسي وتيش وكليبسات ووصلات بالقص الحقيقي لكل سقف بأبعاده. القيم اتحسبت بالإيد قبل التشغيل
{
  const gm = (name: string, basis: any): BomMaterial => ({
    id: "gy" + ++mid, item_key: "gypsum", set_name: "A", name_ar: name, basis, coefficient: 1, coeff_unit: null,
    purchase_unit: "x", pack_size: 1, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
    is_active: true, sort_order: 1, notes: null, unit_price: 0
  });
  const gItem: BomItem = mk("gypsum", "الجبس", 3, "ceiling");
  const gRows = [gm("ألواح", "gyp_boards"), gm("أوميجا", "gyp_omega_bars"), gm("سي", "gyp_c_bars"), gm("تيش", "gyp_hangers"), gm("كليبسات", "gyp_clips"), gm("وصلات", "gyp_connectors")];
  const gq = (r: ReturnType<typeof computeBom>, n: string) => r.groups.find((x) => x.item.key === "gypsum")!.lines.find((l) => l.name === n)!.quantity;
  const flatIn = { widthM: 4, lengthM: 5, boardWidthCm: 120, boardLengthCm: 240, barLengthM: 3, edge: "angle" as const, cSpacingCm: 80, omegaSpacingCm: 60, hangerSpacingCm: 90, cDirection: "along_length" as const, kerfMm: 0 };
  const ref = computeFlatGypsumCeiling({ ...flatIn, skipEdge: true });
  // سقف 4 × 5 فلات: صفوف سي 4 ÷ 0.8 = 5، صفوف أوميجا 5 ÷ 0.6 = 8.33 -> 9، تيش 5 صفوف × ceil(5 ÷ 0.9) = 6 = 30، كليبسات 5 × 9 = 45
  const one = gypsumAreasFor([{ widthM: 4, lengthM: 5, pocket: false }]);
  eq("gypsum 4x5 flat: hangers 30 (hand)", one.gyp_hangers, 30);
  eq("gypsum 4x5 flat: clips 45 (hand)", one.gyp_clips, 45);
  truthy("gypsum 4x5 flat: boards >= ceil(20 / 2.88) = 7, omega bars >= 12, C bars >= 9", one.gyp_boards >= 7 && one.gyp_omega_bars >= 12 && one.gyp_c_bars >= 9);
  eq("gypsum 4x5 flat: same as computeFlatGypsumCeiling (boards, omega, C, connectors)", one.gyp_boards * 1e6 + one.gyp_omega_bars * 1e4 + one.gyp_c_bars * 100 + one.gyp_connectors, ref.boards.totals.totalTiles * 1e6 + ref.omega.result.totals.barsCount * 1e4 + ref.c.result.totals.barsCount * 100 + ref.connectors);
  // الحصر الفوري: 100 م²، سقف 50 م² (ceilingShare 0.5) على 4 غرف (3 نوم + ريسبشن)، كل سقف 12.5 م²: عرض 3.1009 وطول 4.0312. صفوف سي ceil(3.1009 ÷ 0.8) = 4، تيش 4 × ceil(4.0312 ÷ 0.9) = 5 = 20 لكل سقف = 80، أوميجا ceil(4.0312 ÷ 0.6) = 7 صفوف، كليبسات 4 × 7 = 28 لكل سقف = 112
  const gs = computeBom([gItem], gRows, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, ceilingShare: 0.5 }, { rates: [], plumbing: [] });
  eq("gypsum sim: ceiling area 50", gs.areas.ceiling_area, 50);
  eq("gypsum sim: hangers 80 (hand)", gq(gs, "تيش"), 80);
  eq("gypsum sim: clips 112 (hand)", gq(gs, "كليبسات"), 112);
  const w = Math.sqrt(12.5 / 1.3);
  const r4 = computeFlatGypsumCeiling({ ...flatIn, widthM: w, lengthM: 1.3 * w, skipEdge: true });
  eq("gypsum sim: boards = 4 x computeFlat", gq(gs, "ألواح"), 4 * r4.boards.totals.totalTiles);
  eq("gypsum sim: omega bars = 4 x computeFlat", gq(gs, "أوميجا"), 4 * r4.omega.result.totals.barsCount);
  eq("gypsum sim: C bars = 4 x computeFlat", gq(gs, "سي"), 4 * r4.c.result.totals.barsCount);
  eq("gypsum sim: override ceiling area 0 -> no gypsum quantities", computeBom([gItem], gRows, [], { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1, overrides: { ceiling_area: 0 } }, { rates: [], plumbing: [] }).groups.find((x) => x.item.key === "gypsum")?.lines.reduce((a, l) => a + l.quantity, 0) ?? 0, 0);
  // المشروع المسجل: الريسبشن 25 م² فلات (أبعاد مقدّرة) + غرفة نوم بيت نور (طول 3 وعرض 4): مجموع حاسبة الفلات وحاسبة بيت النور
  const dd = (a: number) => { const x = Math.sqrt(a / 1.3); return { widthM: x, lengthM: 1.3 * x }; };
  const rf = computeFlatGypsumCeiling({ ...flatIn, ...dd(25), skipEdge: true });
  const rp = computeLightPocketCeiling({ flat: { ...flatIn, widthM: 4, lengthM: 3 }, // تاب الأسقف: الطول 3 والعرض 4
    shelfCm: 40, dropCm: 15, mirrorCm: 6, crossSpacingCm: 40, studSpacingCm: 60 });
  const proj = computeProjectBom([gItem], gRows, [], { rates: [], plumbing: [] }, input).bom!;
  eq("gypsum project: boards = flat 25 + pocket 3x4 (with pocket boards)", gq(proj, "ألواح"), rf.boards.totals.totalTiles + rp.flat.boards.totals.totalTiles + rp.pocketBoards);
  eq("gypsum project: omega bars", gq(proj, "أوميجا"), rf.omega.result.totals.barsCount + rp.flat.omega.result.totals.barsCount + rp.omega.totals.barsCount);
  eq("gypsum project: C bars (with pocket studs)", gq(proj, "سي"), rf.c.result.totals.barsCount + rp.flat.c.result.totals.barsCount + rp.studs.totals.barsCount);
  eq("gypsum project: hangers + clips + connectors", gq(proj, "تيش") + gq(proj, "كليبسات") + gq(proj, "وصلات"), rf.hangers + rf.clips + rf.connectors + rp.flat.hangers + rp.flat.clips + rp.flat.connectors);
  eq("gypsum project without ceiling spaces: zero", computeProjectBom([gItem], gRows, [], { rates: [], plumbing: [] }, { ...input, ceilingSpaces: [] }).bom!.groups.find((x) => x.item.key === "gypsum")?.lines.reduce((a, l) => a + l.quantity, 0) ?? 0, 0);
}

// ربط السيراميك بمحاكي القص: بلاط مشترى = المساحة × (مشترى ÷ صافي) من قص حقيقي بدل هالك ثابت. القيم اتحسبت بالإيد قبل التشغيل
{
  const exact = { floor: { widthCm: 60, lengthCm: 60, groutMm: 0, minOffcutCm: 10, reuseOffcuts: true, allowRotate: true }, wall: { widthCm: 30, lengthCm: 60, groutMm: 0, minOffcutCm: 10, reuseOffcuts: true, allowRotate: true } };
  // أرضية 3.6 × 3.6 بلاط 60 من غير فوغة = 36 بلاطة بالظبط، وحيطة 3.6 × 2.4 ببلاط 30×60 = 48 بلاطة بالظبط: النسبة 1
  const r1 = tileRatiosFor([{ widthM: 3.6, lengthM: 3.6 }], [{ widthM: 3.6, lengthM: 3.6 }], 2.4, exact);
  eq("tile ratio floor exact fit = 1", r1.floor, 1, 1e-9);
  eq("tile ratio wall exact fit = 1", r1.wall, 1, 1e-9);
  // أرضية 4 × 5 بلاط 60 وفوغة 3 مم: 7 أعمدة × 9 صفوف = 63 بلاطة (22.68 م²) من غير إعادة استخدام، فالنسبة بين 1 و 1.134
  const r2 = tileRatiosFor([{ widthM: 4, lengthM: 5 }], [], 3);
  truthy("tile ratio 4x5: between 1 and 22.68 / 20 = 1.134", r2.floor >= 1 && r2.floor <= 1.134 + 1e-9);
  const ref2 = simulateTiling(TILE_DEFAULTS.floor, [{ name: "f", widthM: 4, lengthM: 5 }], "auto").totals;
  eq("tile ratio 4x5 = simulateTiling purchased / net", r2.floor, ref2.purchasedM2 / ref2.netAreaM2, 1e-9);
  eq("tile ratio with no tiled rooms (walls) = 1", r2.wall, 1);
  const tm = (name: string, basis: any): BomMaterial => ({
    id: "tl" + ++mid, item_key: "ceramic", set_name: "A", name_ar: name, basis, coefficient: 1, coeff_unit: null,
    purchase_unit: "م²", pack_size: 1, rounding: "ceil", variant_group: null, variant_label: null, extra_factor_key: null,
    is_active: true, sort_order: 1, notes: null, unit_price: 0
  });
  const cItem: BomItem = mk("ceramic", "السيراميك", 1, "flooring");
  const cRows = [tm("أرضيات", "tile_floor_m2"), tm("حوائط", "tile_wall_m2")];
  const q = { totalArea: 100, bedrooms: 3, bathrooms: 2, kitchens: 1, receptions: 1 };
  // الحصر الفوري: نفس الغرف (توزيع التقدير السريع + طرقة) بنفس الأبعاد المقدّرة، البلاط = المساحة × نسبة القص
  const qr = buildQuickRooms({ totalArea: 100, bedrooms: 3, bathrooms: 2, receptions: 1, kitchens: 1, corridors: 1 });
  const dm = (r: { area: number }) => { const w = Math.sqrt(r.area / 1.3); return { widthM: w, lengthM: 1.3 * w }; };
  const tr = tileRatiosFor(qr.map(dm), qr.filter((r) => r.kind === "bathroom" || r.kind === "kitchen").map(dm), 3);
  const cs = computeBom([cItem], cRows, [], q, { rates: [], plumbing: [] });
  eq("ceramic sim: floor tile area = floor area (100) x cut ratio", cs.areas.tile_floor_m2, 100 * tr.floor, 1e-6);
  truthy("ceramic sim: floor tile ratio is a real cut (between 1 and 1.2), not a flat 10%", tr.floor >= 1 && tr.floor <= 1.2 && Math.abs(tr.floor - 1.1) > 1e-6);
  eq("ceramic sim: wall tile area = wall tile area x wall cut ratio", cs.areas.tile_wall_m2, cs.areas.wall_tile_area * tr.wall, 1e-6);
  eq("ceramic sim: floor tiles line = ceil(area)", cs.groups.find((x) => x.item.key === "ceramic")!.lines.find((l) => l.name === "أرضيات")!.quantity, Math.ceil(100 * tr.floor - 1e-9));
  // تعديل يدوي لمساحة الأرضيات 50 م²: النسبة نفسها
  const cs50 = computeBom([cItem], cRows, [], { ...q, overrides: { floor_area: 50 } }, { rates: [], plumbing: [] });
  eq("ceramic sim: floor_area override 50 keeps the ratio", cs50.areas.tile_floor_m2, 50 * tr.floor, 1e-6);
  eq("ceramic sim: tile_floor_m2 manual override = 80", computeBom([cItem], cRows, [], { ...q, overrides: { tile_floor_m2: 80 } }, { rates: [], plumbing: [] }).areas.tile_floor_m2, 80);
  // المشروع المسجل: كل الغرف (ما عدا الحديقة) للأرضيات، وحوائط الحمام والمطبخ (ارتفاع 3 م) للحوائط
  const pd = (a: number) => { const w = Math.sqrt(a / 1.3); return { widthM: w, lengthM: 1.3 * w }; };
  const prj = tileRatiosFor(rooms.map((r) => pd(r.area)), rooms.filter((r) => r.kind === "bathroom" || r.kind === "kitchen").map((r) => pd(r.area)), 3);
  eq("ceramic project: floor tile area = 84 x cut ratio", A.tile_floor_m2, 84 * prj.floor, 0.02);
  eq("ceramic project: wall tile area = wall tile area x cut ratio", A.tile_wall_m2, A.wall_tile_area * prj.wall, 0.02);
}

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
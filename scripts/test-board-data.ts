// اختبار بيانات لوحة المودبورد. التشغيل: npx tsx scripts/test-board-data.ts (القيم المتوقعة مكتوبة بالإيد قبل التشغيل)
import { buildBoardData } from "../src/lib/boardData";
import { buildRenderPrompt } from "../src/lib/renderPrompt";
import { defaultBrief, type SpaceBrief } from "../src/lib/spaceBrief";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fails++; console.log(`FAIL  ${name}\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`); }
  else console.log(`PASS  ${name}`);
};

const floorImg = { path: "design/p1/floor.jpg", name: "floor.jpg" };
const proposal = {
  colors: { walls: "#E9E6E2", feature: "#DFDAD2", doors: "#BDB5A8", ceiling: "#F0F0EF", accents: "#8F7856" },
  materials: { walls: { paint_id: "a", brand: "Jotun", product_line: "", color_code: "0552", color_name: "Breeze", hex: "#CFC9BC", delta_e: 2.1 } },
};
const brief: SpaceBrief = {
  ...defaultBrief(),
  floor: { material: "porcelain", color: "رمادي", pattern: "عروق بيضاء", size: "120×60 سم", finish: "glossy", image: floorImg },
  panels: true, hidden_door: true, light_kelvin: 4000,
  tv_unit: { enabled: true, note: "تصميم مودرن مع إضاءة ليد", image: null },
};
const input = { tier: "economic_elegant" as const, space: { name: "الريسبشن", lengthM: 6.5, widthM: 3.8 }, brief, proposal, anchorHex: "#D8C8B0", styleLabel: "مودرن شيك" };

const b = buildBoardData(input);
eq("heading and subtitle", [b.heading, b.subtitle], ["تفاصيل التصميم والفرش", "الريسبشن · اقتصادي أنيق"]);
eq("rows (paint from the real catalog entry, swatches from the palette)", b.rows, [
  { key: "paint", title: "دهانات الحوائط", text: "Jotun - Breeze 0552", swatchHex: "#CFC9BC", image: null },
  { key: "floor", title: "أرضيات", text: "بورسلين رمادي عروق بيضاء · 120×60 سم · لامع", swatchHex: "#D8C8B0", image: floorImg },
  { key: "ceiling", title: "السقف والإضاءة", text: "فلات + بروفايل ليد + بيت نور", swatchHex: "#F0F0EF", image: null },
  { key: "panels", title: "بانوهات", text: "بانوهات على جدار التلفزيون", swatchHex: "#DFDAD2", image: null },
  { key: "door", title: "باب مخفي", text: "باب غرفة مخفي متناسق مع الحائط", swatchHex: "#CFC9BC", image: null },
  { key: "tv", title: "مكتبة التلفزيون", text: "تصميم مودرن مع إضاءة ليد", swatchHex: "#8F7856", image: null },
  { key: "furniture", title: "مقترح الأثاث", text: "انترية مودرن شيك + سفرة", swatchHex: "#8F7856", image: null },
]);
eq("bottom bar", b.cells, [
  { key: "light", title: "درجة الإضاءة", value: "4000K" },
  { key: "colors", title: "الألوان الأساسية", value: "Breeze 0552 - رمادي - بني فاتح" },
  { key: "style", title: "ستايل التصميم", value: "مودرن شيك" },
  { key: "area", title: "المساحة", value: "6.5 × 3.8 م" },
]);

// ---- بنود اختيارية بتختفي، وبدون دهان من الكتالوج ----
const lean = buildBoardData({ ...input, brief: { ...defaultBrief(), floor: { ...brief.floor, image: null } }, proposal: { colors: proposal.colors, materials: {} }, styleLabel: null, space: { name: "", lengthM: null, widthM: null } });
eq("optional rows are hidden when off", lean.rows.map((r) => r.key), ["paint", "floor", "ceiling", "furniture"]);
eq("paint without a catalog choice falls back to the palette color name", [lean.rows[0].text, lean.rows[0].swatchHex], ["أوف وايت", "#E9E6E2"]);
eq("missing values shown as not specified", [lean.cells[0].value, lean.cells[2].value, lean.cells[3].value, lean.subtitle], ["غير محدد", "غير محدد", "غير محدد", "اقتصادي أنيق"]);

// ---- بدون مقترح خالص ----
const bare = buildBoardData({ ...input, proposal: null, anchorHex: null });
eq("no proposal: no invented swatches", bare.rows.map((r) => r.swatchHex), [null, null, null, null, null, null, null]);
eq("no proposal: paint text is not specified", bare.rows[0].text, "غير محدد");

// ---- دهان مخصص بصورة ----
const custom = buildBoardData({ ...input, brief: { ...brief, paint: { source: "custom", custom_text: "Jotun - عينة 123", image: { path: "design/p1/paint.png", name: "p.png" } } } });
eq("custom paint uses its text and image, not the catalog swatch", [custom.rows[0].text, custom.rows[0].swatchHex, custom.rows[0].image?.name], ["Jotun - عينة 123", null, "p.png"]);

// ---- اتساق مع البرومت: «الألوان الأساسية» واحدة في اللوحة وفي برومت اللوحة الكاملة ----
const prompt = buildRenderPrompt({ tier: "economic_elegant", space: input.space, brief, sitePhotos: [], proposal, styleNameAr: "مودرن شيك", mode: "full_board" }).prompt;
eq("main colors identical in the board and in the prompt", prompt.includes(`الألوان الأساسية: ${b.cells[1].value}`), true);
eq("light / style / area identical too", [prompt.includes(`درجة الإضاءة: ${b.cells[0].value}`), prompt.includes(`ستايل التصميم: ${b.cells[2].value}`), prompt.includes(`المساحة: ${b.cells[3].value}`)], [true, true, true]);

// ---- ملحق: سير اللون المخصص للأثاث ----
eq("custom furniture text", buildBoardData({ ...input, brief: { ...brief, furniture: { set: "custom", note: "ركنة L رمادي" } } }).rows.at(-1)?.text, "ركنة L رمادي");

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
// اختبار «تصميم الوحدة». التشغيل: npx tsx scripts/test-unit-design.ts (القيم المتوقعة محسوبة بالإيد)
import { copyFinishes, setResult, clientNeeds, approvalBlockers, buildBoardCards, buildUnitBoard, buildUnitPrompt, readUnitDesign, suggestFromWall, unitStatus, withApprovalRule } from "../src/lib/unitDesign";
import { defaultBrief } from "../src/lib/spaceBrief";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
// #808080: 128+0.75*127=223 (DF)، 128*0.6=77 (4D). #DFD5C7: السقف F7 F5 F1، الأبواب 86 80 77
eq("suggest grey", suggestFromWall("#808080"), { ceiling: "#DFDFDF", doors: "#4D4D4D" });
eq("suggest breeze", suggestFromWall("#DFD5C7"), { ceiling: "#F7F5F1", doors: "#868077" });

const empty = readUnitDesign({ briefs: {}, renders: {} });
eq("new room is todo", [unitStatus(empty), empty.furniture, empty.wall], ["todo", "", null]);

const old = defaultBrief();
old.floor.color = "بيج";
old.paint = { source: "custom", custom_text: "Breeze 0552", image: null };
const image = { path: "design/p/render-1.png", name: "r.png" };
const legacy = readUnitDesign({
  briefs: { luxury_premium: old },
  renders: { modern_balanced: { image, kind: "render", confirmed: true, confirmed_at: "2026-12-01T00:00:00Z", confirmed_by: null } },
});
eq("legacy data carried over", [legacy.brief.floor.color, legacy.brief.extra_notes, unitStatus(legacy), legacy.result?.image.path], ["بيج", "دهان الحوائط: Breeze 0552", "approved", image.path]);

const wall = { paint_id: "1", brand: "Jotun", color_code: "0552", color_name: "بريز", hex: "#DFD5C7" };
const saved = readUnitDesign({ briefs: {}, renders: {}, unit_design: { ...legacy, wall } });
eq("stored design read back", [saved.wall?.color_code, unitStatus(saved)], ["0552", "approved"]);
eq("edit resets approval", unitStatus(withApprovalRule(saved, { ...saved, furniture: "كنبة" })), "review");
eq("approval alone is kept", unitStatus(withApprovalRule({ ...saved, approved_at: null }, saved)), "approved");

const design = { ...saved, furniture: "", brief: { ...defaultBrief(), panels: true }, wallTile: { color: "أبيض", size: "30×60", image: null } };
const space = { name: "حمام", lengthM: 2, widthM: 2.8 };
const bath = buildUnitPrompt({ space: { ...space, type: "bathroom" }, design, sitePhotos: [image], styleNameAr: null }).prompt;
eq("bathroom: tile, paint, suggested doors, panels kept", [bath.includes("سيراميك الحوائط: أبيض، مقاس 30×60"), bath.includes("Jotun بريز 0552"), bath.includes("#868077"), bath.includes("بانوهات: نعم")], [true, true, true, true]);
const living = buildUnitPrompt({ space: { ...space, type: "living" }, design, sitePhotos: [], styleNameAr: null });
eq("living: panels, no tile, warns about site photo", [living.prompt.includes("بانوهات: نعم"), living.prompt.includes("سيراميك الحوائط"), living.warnings.length], [true, false, 1]);

// اللوحة المطبوعة: البانوهات ووحدة التلفزيون والباب المخفي لازم يظهروا، وكل صف بمفتاح مختلف
const full = { ...design, brief: { ...design.brief, hidden_door: true, tv_unit: { enabled: true, note: "خشب", image: null } } };
const keys = buildUnitBoard({ space: { ...space, type: "bathroom" }, design: full, sitePhotos: [], styleNameAr: null }).rows.map((x) => x.key);
eq("board rows", keys, ["paint", "tile", "floor", "ceiling", "door", "panels", "tv", "hidden_door"]);

// المرجع بياخد رقم 2 بعد صورة الموقع، وعينة الدهان 3
const ref = { ...design, reference: image, brief: { ...design.brief, paint: { ...design.brief.paint, image } } };
const p = buildUnitPrompt({ space: { ...space, type: "living" }, design: ref, sitePhotos: [image], styleNameAr: null });
eq("reference and paint sample attached in order", [p.attachments.map((a) => a.n), p.prompt.includes("مماثلاً للصورة رقم 2"), p.prompt.includes("(الصورة رقم 3 تمثّله)")], [[1, 2, 3], true, true]);
// لوحة كاملة: صورة موقع 1، مرجع 2، عينة 3، القالب 4، اللوجو 5
const b = buildUnitPrompt({ space: { ...space, type: "living" }, design: ref, sitePhotos: [image], styleNameAr: null }, "full_board");
eq("template and logo attached last", b.attachments.map((a) => a.path).slice(3), ["/design-board-template.jpg", "/logo.png"]);
eq("board layout text", ["بنفس تخطيط الصورة رقم 4", "الصورة رقم 5", "01065282534 | 01508666792", "تفاصيل التصميم"].map((x) => b.prompt.includes(x)), [true, true, true, true]);
eq("render only has no template", p.attachments.some((a) => a.path === "/design-board-template.jpg"), false);
// حمام: سيراميك، دهان، أرضية، خلاطات، بانوهات، أطقم، خشب، أبواب (مفيش دهان أبواب فمتظهرش) = 7
const cards = buildBoardCards("bathroom", { ...design, fixtures: "أسود مطفي", furniture: "قاعدة معلقة", wood: "بلوط" });
eq("bathroom cards from entered data only", cards.map((c) => c.title.split(" - ")[0]), ["Porcelain Walls", "Wall Paint", "Porcelain Floor", "Fixtures", "Feature Wall", "Sanitary Ware", "Wood Paneling"]);
eq("approval blockers", [approvalBlockers({ ...design, wall: null }, "living", 0), approvalBlockers({ ...design, wall: null }, "bathroom", 1), approvalBlockers(design, "living", 1)], [["صورة موقع", "لون دهان الحوائط"], [], []]);

const needs = clientNeeds({ needs_spacious_feel: true, keep_furniture: true, keep_furniture_notes: " سفرة " });
const withNeeds = buildUnitPrompt({ space: { ...space, type: "living" }, design, sitePhotos: [], styleNameAr: null, client: needs }).prompt;
eq("client needs reach the prompt", [needs.keptFurniture, withNeeds.includes("بمساحة أوسع"), withNeeds.includes(": سفرة")], ["سفرة", true, true]);
eq("unchecked needs add nothing", clientNeeds({ keep_furniture: false, keep_furniture_notes: "x" }), { spacious: false, keptFurniture: null, naturalLight: null });

const img = (n: number) => ({ path: `design/p/render-${n}.png`, name: `${n}` });
let h = setResult(empty, img(1), false);
h = setResult(h, img(2), false);
eq("old result kept", [h.result?.image.name, h.history.map((x) => x.name)], ["2", ["1"]]);
eq("restore swaps", [setResult(h, img(1), false).result?.image.name, setResult(h, img(1), false).history.map((x) => x.name)], ["1", ["2"]]);
for (let i = 3; i <= 9; i++) h = setResult(h, img(i), false);
eq("history capped at 5", h.history.map((x) => x.name), ["8", "7", "6", "5", "4"]);
const copied = copyFinishes(saved, { ...h, furniture: "سرير" });
eq("copy finishes keeps room's own result and furniture, resets approval", [copied.wall?.color_code, copied.furniture, copied.result?.image.name, copied.approved_at], ["0552", "سرير", "9", null]);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
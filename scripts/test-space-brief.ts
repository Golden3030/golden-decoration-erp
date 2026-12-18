// اختبار نموذج تصميم الفراغ ومولّد البرومت. التشغيل: npx tsx scripts/test-space-brief.ts
// النص المتوقع للبرومت اتكتب بالإيد من التعليمات قبل التشغيل. القيم التجريبية (جوتن Breeze 0552) للاختبار فقط.
import { buildRenderPrompt, formatDimensions, type PromptInput } from "../src/lib/renderPrompt";
import {
  KELVIN_MAX, MAX_SITE_PHOTOS, defaultBrief, normalizeBrief, normalizeBriefs, normalizeImageRef, normalizeRenders, normalizeSitePhotos,
  spaceFormToPayload, spaceRowToForm, validateBrief, validateSpaceForm, type SpaceBrief, type SpaceRow,
} from "../src/lib/spaceBrief";
import { SPACE_LABELS } from "../src/lib/designerLabels";
import { IMAGE_MAX_BYTES, buildImagePath, validateImageFile } from "../src/lib/designImages";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fails++; console.log(`FAIL  ${name}\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`); }
  else console.log(`PASS  ${name}`);
};

const site = { path: "design/p1/site.jpg", name: "site.jpg" };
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
const input: PromptInput = {
  tier: "economic_elegant", space: { name: "الريسبشن", lengthM: 6.5, widthM: 3.8 }, brief, sitePhotos: [site], proposal, styleNameAr: "مودرن", mode: "render_only",
};

// ---- البرومت الكامل (وضع الصورة الواقعية فقط) ----
const expected = [
  "أنت مصمم ديكور داخلي محترف.",
  "الصورة رقم 1 المرفقة هي صورة الموقع الفعلية للفراغ (التصميم الإنشائي).",
  "المطلوب: صورة واقعية للفراغ بعد التشطيب والفرش، من نفس زاوية التصوير في الصورة رقم 1.",
  "",
  "بيانات الفراغ:",
  "- الفراغ: الريسبشن",
  "- المساحة: 6.5 × 3.8 م",
  "- الاقتراح: اقتصادي أنيق",
  "- طراز التصميم: مودرن",
  "",
  "تفاصيل التصميم:",
  "- دهانات الحوائط: Jotun - Breeze 0552 (HEX #CFC9BC)",
  "- الأرضيات: بورسلين، اللون: رمادي، الشكل: عروق بيضاء، المقاس: 120×60 سم، التشطيب: لامع (الصورة رقم 2 تمثّله)",
  "- السقف: سقف فلات (جبس بورد مسطح) مع بروفايل ليد وبيت نور، لون السقف: أوف وايت (HEX #F0F0EF)",
  "- البانوهات: نعم (بانوهات على جدار التلفزيون)",
  "- باب غرفة مخفي: باب غرفة مخفي متناسق مع لون الحائط",
  "- مكتبة التلفزيون: مكتبة تلفزيون (تصميم مودرن مع إضاءة ليد)",
  "- درجة الإضاءة: 4000K",
  "- الأثاث: انترية مودرن شيك + سفرة",
  "- ألوان مساندة من المقترح: الأبواب والحلق: بيج (HEX #BDB5A8)، حايط التميّز: بيج فاتح (HEX #DFDAD2)، لمسات الأثاث والستائر والإكسسوارات: بني فاتح (HEX #8F7856)",
  "",
  "الصور المرفقة (ارفقها بالترتيب ده):",
  "- الصورة رقم 1: صورة الموقع (التصميم الإنشائي)",
  "- الصورة رقم 2: شكل بلاطة الأرضية",
  "",
  "تنبيهات هامة:",
  "- لا تغيّر أبداً في التصميم الإنشائي (الحوائط والفتحات والأبواب والنوافذ والأبعاد كما هي في الصورة رقم 1).",
  "- لا تخترع أبداً مساحات من عندك.",
  "- التزم التزاماً تاماً بالتصميم الإنشائي.",
  "- تغيير لون أو خامة أي عنصر لا يغيّر شكل الفراغ ولا أبعاده.",
  "",
  "المخرج: صورة واقعية فقط للفراغ بدون أي نصوص أو كتابة أو شعارات على الصورة.",
].join("\n");
const r1 = buildRenderPrompt(input);
eq("full render-only prompt", r1.prompt, expected);
eq("attachments in order", r1.attachments.map((a) => [a.n, a.name]), [[1, "site.jpg"], [2, "floor.jpg"]]);
eq("no warnings for a complete brief", r1.warnings, []);
eq("deterministic", buildRenderPrompt(input).prompt, r1.prompt);

// ---- نقص بيانات: تحذيرات بالترتيب وصياغة بديلة ----
const r2 = buildRenderPrompt({ ...input, space: { name: "", lengthM: null, widthM: 3 }, sitePhotos: [], proposal: null, brief: { ...defaultBrief() }, styleNameAr: null });
eq("warnings order when data is missing", r2.warnings, [
  SPACE_LABELS.warnings.noSitePhoto, SPACE_LABELS.warnings.noDimensions, SPACE_LABELS.warnings.noProposal, SPACE_LABELS.warnings.noKelvin, SPACE_LABELS.warnings.noPaint,
]);
eq("no-photo intro", r2.prompt.split("\n")[1], "لا توجد صورة موقع مرفقة، ارفقها قبل التنفيذ. المطلوب: صورة واقعية للفراغ بعد التشطيب والفرش.");
eq("missing dimensions / paint shown as not specified", [r2.prompt.includes("- المساحة: غير محدد"), r2.prompt.includes("- دهانات الحوائط: غير محدد")], [true, true]);
eq("tv disabled / ordinary doors / panels off", [r2.prompt.includes("- مكتبة التلفزيون: بدون مكتبة تلفزيون"), r2.prompt.includes("- باب غرفة مخفي: لا، الأبواب عادية كما في التصميم الإنشائي"), r2.prompt.includes("- البانوهات: لا")], [true, true, true]);

// ---- دهان مخصص بصورة + ترقيم الصور ----
const paintImg = { path: "design/p1/paint.png", name: "paint.png" };
const r3 = buildRenderPrompt({ ...input, brief: { ...brief, paint: { source: "custom", custom_text: "Jotun - عينة 123", image: paintImg } } });
eq("custom paint with image reference", r3.prompt.includes("- دهانات الحوائط: Jotun - عينة 123 (الصورة رقم 2 تمثّله)"), true);
eq("custom paint image gets number 2, floor 3", r3.attachments.map((a) => [a.n, a.name]), [[1, "site.jpg"], [2, "paint.png"], [3, "floor.jpg"]]);
const many = buildRenderPrompt({
  ...input,
  sitePhotos: [site, { path: "design/p1/site2.jpg", name: "site2.jpg" }],
  brief: { ...brief, paint: { source: "custom", custom_text: "x", image: paintImg }, ceiling: { type: "cornices", note: "", image: { path: "design/p1/c.jpg", name: "c.jpg" } }, tv_unit: { enabled: true, note: "", image: { path: "design/p1/tv.jpg", name: "tv.jpg" } } },
});
eq("two site photos then paint, floor, ceiling, tv", many.attachments.map((a) => [a.n, a.label]), [
  [1, SPACE_LABELS.attachmentLabels.site], [2, SPACE_LABELS.attachmentLabels.sideSite], [3, SPACE_LABELS.attachmentLabels.paint],
  [4, SPACE_LABELS.attachmentLabels.floor], [5, SPACE_LABELS.attachmentLabels.ceiling], [6, SPACE_LABELS.attachmentLabels.tv],
]);
eq("tv image is ignored when the TV unit is disabled", buildRenderPrompt({ ...input, brief: { ...brief, tv_unit: { enabled: false, note: "", image: { path: "design/p1/tv.jpg", name: "tv.jpg" } } } }).attachments.length, 2);

// ---- وضع اللوحة الكاملة ----
const fb = buildRenderPrompt({ ...input, mode: "full_board" }).prompt.split("\n");
const tail = fb.slice(fb.indexOf("المخرج: لوحة تصميم (مودبورد) بنسبة 16:9:"));
eq("full-board output section", tail, [
  "المخرج: لوحة تصميم (مودبورد) بنسبة 16:9:",
  "- الجزء الأكبر على اليسار: الصورة الواقعية للفراغ.",
  "- على اليمين لوحة بعنوان «تفاصيل التصميم والفرش»، فيها صف لكل عنصر (عينة صغيرة + اسم العنصر + وصفه) بالنصوص التالية كما هي بالحرف:",
  "  1) دهانات الحوائط: Breeze 0552",
  "  2) أرضيات: بورسلين رمادي",
  "  3) السقف والإضاءة: فلات + بروفايل ليد + بيت نور",
  "  4) باب مخفي: باب غرفة مخفي متناسق مع الحائط",
  "  5) مكتبة التلفزيون: تصميم مودرن مع إضاءة ليد",
  "  6) مقترح الأثاث: انترية مودرن شيك + سفرة",
  "- شريط سفلي فيه أربع خانات بالنصوص التالية كما هي بالحرف:",
  "  درجة الإضاءة: 4000K",
  "  الألوان الأساسية: Breeze 0552 - رمادي - بني فاتح",
  "  ستايل التصميم: مودرن",
  "  المساحة: 6.5 × 3.8 م",
]);
eq("render-only has no board section", r1.prompt.includes("تفاصيل التصميم والفرش"), false);

// ---- الأبعاد ----
eq("dimensions", [formatDimensions(6.5, 3.8), formatDimensions(6, 4), formatDimensions(null, 3), formatDimensions(5.5, null)], ["6.5 × 3.8 م", "6 × 4 م", null, null]);

// ---- تنقية ما في القاعدة ----
eq("bad input → default brief", normalizeBrief("x"), defaultBrief());
eq("image refs: only design/ paths, no ..", [normalizeImageRef({ path: "design/a/b.jpg", name: "b" }), normalizeImageRef({ path: "../x.jpg" }), normalizeImageRef({ path: "other/a.jpg" }), normalizeImageRef({ path: "design/../x.jpg" }), normalizeImageRef(null)], [{ path: "design/a/b.jpg", name: "b" }, null, null, null, null]);
const nb = normalizeBrief({ floor: { material: "marble", finish: "matte", color: "  رمادي  " }, ceiling: { type: "cornices" }, light_kelvin: 4000, panels: "yes", hidden_door: true, furniture: { set: "bogus" } });
eq("normalize: invalid enums fall back, valid ones kept, strings trimmed, booleans strict", [nb.floor.material, nb.floor.finish, nb.floor.color, nb.ceiling.type, nb.light_kelvin, nb.panels, nb.hidden_door, nb.furniture.set], ["porcelain", "matte", "رمادي", "cornices", 4000, false, true, "modern_chic_dining"]);
eq("kelvin out of range / non-integer → null", [1500, 7001, 4000.5, "4000", KELVIN_MAX].map((k) => normalizeBrief({ light_kelvin: k }).light_kelvin), [null, null, null, null, 7000]);
eq("three tiers always present", Object.keys(normalizeBriefs({ luxury_premium: { light_kelvin: 3000 } })), ["economic_elegant", "modern_balanced", "luxury_premium"]);
eq("luxury brief kept, others default", [normalizeBriefs({ luxury_premium: { light_kelvin: 3000 } }).luxury_premium.light_kelvin, normalizeBriefs({}).economic_elegant.light_kelvin], [3000, null]);
eq("site photos capped and filtered", normalizeSitePhotos([...Array(8).fill({ path: "design/a/x.jpg", name: "x" }), { path: "bad" }]).length, MAX_SITE_PHOTOS);

// ---- التحقق ----
eq("kelvin validation", [validateBrief(brief, "").light_kelvin, validateBrief(brief, "4000").light_kelvin, validateBrief(brief, "٤٠٠٠").light_kelvin, validateBrief(brief, "abc").light_kelvin === undefined, validateBrief(brief, "1500").light_kelvin === undefined, validateBrief(brief, "7001").light_kelvin === undefined], [undefined, undefined, undefined, false, false, false]);
eq("long text rejected", Object.keys(validateBrief({ ...brief, floor: { ...brief.floor, color: "x".repeat(301) }, extra_notes: "y".repeat(1001) })), ["floor_color", "extra_notes"]);
eq("space form errors", validateSpaceForm({ name: " ", lengthM: "0", widthM: "abc" }), { name: "اسم الفراغ مطلوب (مثال: الريسبشن).", lengthM: "الطول لازم يكون رقم أكبر من صفر وحتى 100 متر.", widthM: "العرض لازم يكون رقم أكبر من صفر وحتى 100 متر." });
eq("space form valid + payload (arabic digits)", [validateSpaceForm({ name: "الريسبشن", lengthM: "٦٫٥", widthM: "3.8" }), spaceFormToPayload({ name: " الريسبشن ", lengthM: "٦٫٥", widthM: "3.8" })], [{}, { name: "الريسبشن", length_m: 6.5, width_m: 3.8 }]);
eq("dimensions optional", [validateSpaceForm({ name: "غرفة", lengthM: "", widthM: "" }), spaceFormToPayload({ name: "غرفة", lengthM: "", widthM: "" })], [{}, { name: "غرفة", length_m: null, width_m: null }]);
const row: SpaceRow = { id: "s1", design_project_id: "p1", name: "الريسبشن", length_m: 6.5, width_m: null, site_photos: [], briefs: {}, renders: {}, created_by: "u", created_at: "", updated_at: "" };
eq("row to form", spaceRowToForm(row), { name: "الريسبشن", lengthM: "6.5", widthM: "" });

// ---- رفع الصور (تحقق ومسارات) ----
eq("image validation", [
  validateImageFile({ type: "image/jpeg", size: 1_000_000 }), validateImageFile({ type: "image/png", size: IMAGE_MAX_BYTES }), validateImageFile({ type: "image/webp", size: 5 }),
  validateImageFile({ type: "image/heic", size: 100 })?.includes("HEIC"), validateImageFile({ type: "application/pdf", size: 100 }) !== null,
  validateImageFile({ type: "image/jpeg", size: 0 }), validateImageFile({ type: "image/jpeg", size: IMAGE_MAX_BYTES + 1 }),
], [null, null, null, true, true, "الملف فاضي.", "الصورة كبيرة (الحد 8 ميجا)."]);
eq("image path", buildImagePath("30000000-0000-0000-0000-0000000000a1", "floor", "image/jpeg", "abc-123"), "design/30000000-0000-0000-0000-0000000000a1/floor-abc-123.jpg");
eq("image path strips unsafe characters", buildImagePath("../evil/x", "site", "image/png", "a/b..c"), "design/evilx/site-abc.png");
eq("image path rejects unsupported type", (() => { try { buildImagePath("p", "site", "image/gif", "1"); return "no error"; } catch (e) { return (e as Error).message; } })(), "unsupported_image_type");
eq("paths built here pass the stored-path check", normalizeImageRef({ path: buildImagePath("p1", "tv", "image/webp", "u1"), name: "n" })?.path, "design/p1/tv-u1.webp");

// ---- نتائج الصور وتأكيد المطابقة ----
const okImg = { path: "design/p1/render-u1.png", name: "r.png" };
eq("renders: valid entry kept, confirmation data only when confirmed", normalizeRenders({
  economic_elegant: { image: okImg, kind: "board", confirmed: true, confirmed_at: "2026-12-16T10:00:00Z", confirmed_by: "u1" },
  modern_balanced: { image: okImg, kind: "weird", confirmed: false, confirmed_at: "2026-12-16T10:00:00Z", confirmed_by: "u1" },
}), {
  economic_elegant: { image: okImg, kind: "board", confirmed: true, confirmed_at: "2026-12-16T10:00:00Z", confirmed_by: "u1" },
  modern_balanced: { image: okImg, kind: "render", confirmed: false, confirmed_at: null, confirmed_by: null },
});
eq("renders: entries without a valid image or unknown tiers are dropped", normalizeRenders({
  economic_elegant: { image: { path: "../x.png" }, confirmed: true }, luxury_premium: "x", other: { image: okImg },
}), {});
eq("renders: confirmed must be strictly true", normalizeRenders({ economic_elegant: { image: okImg, confirmed: "true" } }).economic_elegant?.confirmed, false);
eq("renders: bad input → empty", [normalizeRenders(null), normalizeRenders("x"), normalizeRenders([])], [{}, {}, {}]);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
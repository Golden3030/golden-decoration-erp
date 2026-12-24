// «تصميم الوحدة»: تصميم واحد لكل فراغ (بدل المقترحات الثلاثة): البيانات، الدهان من الكتالوج، البرومت، الصورة، والاعتماد.
// كود بحت. البيانات القديمة (briefs و renders) بتتقرا مرة كبداية وما بتتمسحش من القاعدة.
import { TIER_IDS, normalizeHex } from "./colorAdvisor";
import { normalizeFavoritePaints, type FavoritePaint } from "./favoritePaints";
import { asRoomType, ROOM_TYPE_LABELS, type RoomType } from "./floorPlan";
import { formatDimensions, type PromptAttachment } from "./renderPrompt";
import type { BoardData, BoardRow } from "./boardData";
import { LIGHT_LEVEL_LABELS, SPACE_LABELS } from "./designerLabels";
import {
  defaultBrief, normalizeBriefs, normalizeImageRef, normalizeRenders,
  type ImageRef, type SpaceBrief, type SpaceRow,
} from "./spaceBrief";

export type PromptMode = "render_only" | "full_board";
export interface UnitDesign {
  brief: SpaceBrief;
  wall: FavoritePaint | null;
  ceiling: FavoritePaint | null;
  doors: FavoritePaint | null;
  feature: FavoritePaint | null; // حائط التميّز
  accents: FavoritePaint | null; // الأثاث والستائر والإكسسوارات
  reference: ImageRef | null; // تصميم مرجعي مطلوب عمل مثله
  wallTile: { color: string; size: string; image: ImageRef | null }; // سيراميك حوائط المطبخ والحمام
  furniture: string; // الأثاث، أو الأطقم الصحية في المطبخ والحمام
  fixtures: string; // الخلاطات والإكسسوارات
  wood: string; // التجليد الخشبي
  result: { image: ImageRef; board: boolean } | null;
  approved_at: string | null;
  history: ImageRef[]; // نتائج سابقة (الأحدث الأول)
}
export type UnitStatus = "todo" | "review" | "approved";
export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = { todo: "لم يبدأ", review: "تحت المراجعة", approved: "معتمد" };
export const unitStatus = (d: UnitDesign): UnitStatus => (d.approved_at ? "approved" : d.result ? "review" : "todo");
export const isWet = (type: RoomType) => type === "kitchen" || type === "bathroom";

const text = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const paint = (v: unknown) => normalizeFavoritePaints([v])[0] ?? null;

const emptyDesign = (brief: SpaceBrief): UnitDesign => ({
  brief, wall: null, ceiling: null, doors: null, feature: null, accents: null, reference: null, wallTile: { color: "", size: "", image: null }, furniture: "", fixtures: "", wood: "", result: null, approved_at: null, history: [],
});

// بداية التصميم من البيانات القديمة: أول نموذج اتكتب فيه حاجة، وأول صورة نتيجة (المؤكدة الأول)
function fromLegacy(row: Pick<SpaceRow, "briefs" | "renders">): UnitDesign {
  const briefs = normalizeBriefs(row.briefs);
  const blank = JSON.stringify(defaultBrief());
  const tier = TIER_IDS.find((t) => JSON.stringify(briefs[t]) !== blank);
  const brief = tier ? briefs[tier] : defaultBrief();
  const d = emptyDesign(brief);
  // الأثاث: الاختيار الجاهز المختلف عن الافتراضي والملاحظة المكتوبة بيتنقلوا للنص الحر
  const preset = brief.furniture.set !== "custom" && brief.furniture.set !== defaultBrief().furniture.set ? SPACE_LABELS.furnitureSet[brief.furniture.set as keyof typeof SPACE_LABELS.furnitureSet] : "";
  d.furniture = [preset, brief.furniture.note.trim()].filter(Boolean).join("، ");
  const custom = brief.paint.source === "custom" ? brief.paint.custom_text.trim() : "";
  if (custom) d.brief = { ...brief, extra_notes: [brief.extra_notes.trim(), `دهان الحوائط: ${custom}`].filter(Boolean).join("، ") };
  const renders = Object.values(normalizeRenders(row.renders));
  const r = renders.find((x) => x.confirmed) ?? renders[0];
  if (r) { d.result = { image: r.image, board: r.kind === "board" }; d.approved_at = r.confirmed ? r.confirmed_at : null; }
  return d;
}

export const HISTORY_MAX = 5;

// نتيجة جديدة (أو استرجاع قديمة): الحالية بتنزل في السجل بدل ما تضيع
export function setResult(d: UnitDesign, image: ImageRef, board: boolean): UnitDesign {
  const history = [d.result?.image, ...d.history].filter((x): x is ImageRef => !!x && x.path !== image.path).slice(0, HISTORY_MAX);
  return { ...d, result: { image, board }, history, approved_at: null };
}

// نسخ الأرضية والسقف والدهانات والإضاءة لفراغ تاني. صوره ونتيجته وأثاثه بيفضلوا، والاعتماد بيتلغي
export function copyFinishes(from: UnitDesign, to: UnitDesign): UnitDesign {
  const { floor, ceiling, light_kelvin } = from.brief;
  return { ...to, brief: { ...to.brief, floor, ceiling, light_kelvin }, wall: from.wall, ceiling: from.ceiling, doors: from.doors, approved_at: null };
}

export function readUnitDesign(row: Pick<SpaceRow, "briefs" | "renders"> & { unit_design?: unknown }): UnitDesign {
  if (!row.unit_design || typeof row.unit_design !== "object") return fromLegacy(row);
  const r = obj(row.unit_design);
  const tile = obj(r.wallTile);
  const res = obj(r.result);
  const image = normalizeImageRef(res.image);
  return {
    brief: normalizeBriefs({ economic_elegant: r.brief }).economic_elegant,
    wall: paint(r.wall), ceiling: paint(r.ceiling), doors: paint(r.doors),
    feature: paint(r.feature), accents: paint(r.accents), reference: normalizeImageRef(r.reference),
    wallTile: { color: text(tile.color, 100), size: text(tile.size, 100), image: normalizeImageRef(tile.image) },
    furniture: text(r.furniture), fixtures: text(r.fixtures), wood: text(r.wood),
    result: image ? { image, board: res.board === true } : null,
    approved_at: image ? text(r.approved_at, 40) || null : null,
    history: (Array.isArray(r.history) ? r.history : []).map(normalizeImageRef).filter((x): x is ImageRef => !!x).slice(0, HISTORY_MAX),
  };
}

// أي تعديل في التصميم أو الصورة بيلغي الاعتماد القديم
export function withApprovalRule(saved: UnitDesign, next: UnitDesign): UnitDesign {
  const body = (d: UnitDesign) => JSON.stringify({ ...d, approved_at: null });
  return body(saved) === body(next) ? next : { ...next, approved_at: null };
}

const mix = (hex: string, target: number, amount: number) => {
  const h = normalizeHex(hex) ?? "#FFFFFF";
  const part = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16); return Math.round(c + (target - c) * amount).toString(16).padStart(2, "0"); };
  return ("#" + part(1) + part(3) + part(5)).toUpperCase();
};
// اقتراح محسوب من لون الحوائط: السقف أفتح (75% ناحية الأبيض)، والأبواب أغمق (40% ناحية الأسود)
export const suggestFromWall = (hex: string) => ({ ceiling: mix(hex, 255, 0.75), doors: mix(hex, 0, 0.4) });

export const paintLabel = (p: FavoritePaint) => `${p.brand} ${p.color_name} ${p.color_code}`;
function colorText(p: FavoritePaint | null, fallbackHex: string | null): string | null {
  if (p) return `${paintLabel(p)} (HEX ${p.hex})`;
  return fallbackHex ? `درجة مقترحة HEX ${fallbackHex}` : null;
}

// الاعتماد محتاج صورة موقع ولون حوائط (أو سيراميك الحوائط في المطبخ والحمام) عشان التقرير مايطلعش ناقص
export function approvalBlockers(d: UnitDesign, type: RoomType, sitePhotos: number): string[] {
  const out: string[] = [];
  if (sitePhotos === 0) out.push("صورة موقع");
  const tiled = isWet(type) && (!!d.wallTile.color.trim() || !!d.wallTile.image);
  if (!d.wall && !tiled) out.push(isWet(type) ? "لون الحوائط أو سيراميك الحوائط" : "لون دهان الحوائط");
  return out;
}

export interface UnitInput {
  space: { name: string; type: RoomType; lengthM: number | null; widthM: number | null };
  design: UnitDesign;
  sitePhotos: ImageRef[];
  styleNameAr: string | null;
  client?: ClientNeeds;
}

// احتياجات العميل من «بيانات المشروع» اللي لازم توصل لبرومت كل فراغ
export interface ClientNeeds { spacious: boolean; keptFurniture: string | null; naturalLight: string | null }
export function clientNeeds(p: { needs_spacious_feel?: boolean; keep_furniture?: boolean; keep_furniture_notes?: string | null; light_level?: string | null }): ClientNeeds {
  return {
    spacious: !!p.needs_spacious_feel,
    keptFurniture: p.keep_furniture ? p.keep_furniture_notes?.trim() || "قطع أثاث موجودة" : null,
    naturalLight: p.light_level ? (LIGHT_LEVEL_LABELS as Record<string, string>)[p.light_level] ?? null : null,
  };
}

const dash = "غير محدد";

// أرقام وهوية الشركة في رأس اللوحة (زي اللوحة المرجعية)
export const BOARD_PHONES = "01065282534 | 01508666792";
export const BOARD_TEMPLATE_PATH = "/design-board-template.jpg";
export const BOARD_LOGO_PATH = "/logo.png";

export interface BoardCard { title: string; lines: string[] }

// بطاقات «تفاصيل التصميم» من البيانات المدخلة بس: البند الفاضي مابيظهرش، ومفيش ماركة أو كود بيتألف
export function buildBoardCards(type: RoomType, d: UnitDesign): BoardCard[] {
  const { brief } = d;
  const wet = isWet(type);
  const cards: BoardCard[] = [];
  const card = (title: string, ...lines: (string | null | undefined | false)[]) => {
    const l = lines.filter((x): x is string => !!x && !!x.trim()).map((x) => x.trim());
    if (l.length) cards.push({ title, lines: l });
  };
  const paintLines = (p: FavoritePaint | null) => (p ? [`${p.brand} - ${p.color_name}`, `الكود: ${p.color_code}`] : []);
  const floorTitle = wet ? "Porcelain Floor - أرضيات" : "Flooring - الأرضيات";

  if (wet) card("Porcelain Walls - سيراميك الحوائط", d.wallTile.color, d.wallTile.size && `المقاس: ${d.wallTile.size}`);
  card("Wall Paint - دهان الحوائط", ...paintLines(d.wall));
  card(floorTitle, [SPACE_LABELS.floorMaterial[brief.floor.material], brief.floor.color].filter(Boolean).join(" - "), [brief.floor.size && `المقاس: ${brief.floor.size}`, SPACE_LABELS.floorFinish[brief.floor.finish]].filter(Boolean).join(" - "));
  if (wet) card("Fixtures - الخلاطات والإكسسوارات", d.fixtures);
  card("Feature Wall - حائط التمييز", ...paintLines(d.feature), brief.panels && "بانوهات");
  card(wet ? "Sanitary Ware - الأطقم الصحية" : "Furniture - الأثاث", d.furniture, !wet && d.accents ? `اللون: ${d.accents.color_name}` : null);
  card("Wood Paneling - التجليد الخشبي", d.wood);
  if (!wet) card("Ceiling - السقف", SPACE_LABELS.ceilingType[brief.ceiling.type], brief.ceiling.note);
  if (brief.tv_unit.enabled) card("TV Unit - وحدة التلفزيون", brief.tv_unit.note || "تصميم مودرن");
  if (!wet) card("Fixtures - الإكسسوارات", d.fixtures);
  if (brief.hidden_door) card("Doors - الأبواب", "باب مخفي متناسق مع الحائط");
  else card("Doors - الأبواب", ...paintLines(d.doors));
  return cards.slice(0, 8);
}

export function buildUnitPrompt({ space, design, sitePhotos, styleNameAr, client }: UnitInput, mode: PromptMode = "render_only") {
  const { brief } = design;
  const wet = isWet(space.type);
  const warnings: string[] = [];
  const attachments: PromptAttachment[] = [];
  const add = (label: string, ref: ImageRef | null) => {
    if (!ref) return "";
    const n = attachments.length + 1;
    attachments.push({ n, label, name: ref.name, path: ref.path });
    return ` (الصورة رقم ${n} تمثّله)`;
  };
  sitePhotos.forEach((p, i) => add(i === 0 ? SPACE_LABELS.attachmentLabels.site : SPACE_LABELS.attachmentLabels.sideSite, p));
  const referenceN = design.reference ? attachments.length + 1 : null;
  add("تصميم مرجعي مطلوب عمل تصميم مماثل له", design.reference);
  const paintRef = add(SPACE_LABELS.attachmentLabels.paint, brief.paint.image);
  const floorRef = add(SPACE_LABELS.attachmentLabels.floor, brief.floor.image);
  const ceilingRef = add(SPACE_LABELS.attachmentLabels.ceiling, brief.ceiling.image);
  const tvRef = brief.tv_unit.enabled ? add(SPACE_LABELS.attachmentLabels.tv, brief.tv_unit.image) : "";
  const tileRef = wet ? add("عينة سيراميك الحوائط", design.wallTile.image) : "";

  if (!sitePhotos.length) warnings.push("مفيش صورة موقع للفراغ، فالصورة الناتجة مش هتلتزم بشكله الحقيقي.");
  if (!design.wall) warnings.push("لسه ماخترتش لون الحوائط من الكتالوج.");
  const dims = formatDimensions(space.lengthM, space.widthM);
  if (!dims) warnings.push("مقاسات الفراغ ناقصة.");
  if (mode === "full_board") warnings.push("راجع النصوص والأرقام في اللوحة قبل الاعتماد، الموديل ممكن يغلط فيها.");

  const s = design.wall ? suggestFromWall(design.wall.hex) : null;
  const f = brief.floor;
  const tile = [design.wallTile.color.trim(), design.wallTile.size.trim()].filter(Boolean).join("، مقاس ");
  const paintLong = (colorText(design.wall, null) ?? dash) + paintRef;
  const floorLong = `${SPACE_LABELS.floorMaterial[f.material]}، اللون: ${f.color.trim() || dash}، الشكل: ${f.pattern.trim() || dash}، المقاس: ${f.size.trim() || dash}، التشطيب: ${SPACE_LABELS.floorFinish[f.finish]}` + floorRef;
  const ceilingLong = [SPACE_LABELS.ceilingPrompt[brief.ceiling.type], brief.ceiling.note.trim(), colorText(design.ceiling, s?.ceiling ?? null) && `لون السقف: ${colorText(design.ceiling, s?.ceiling ?? null)}`].filter(Boolean).join("، ") + ceilingRef;
  const tv = brief.tv_unit.enabled ? (brief.tv_unit.note.trim() || "تصميم مودرن") + tvRef : "بدون";
  const kelvin = brief.light_kelvin === null ? dash : `${brief.light_kelvin}K`;

  const lines = ["أنت مصمم ديكور داخلي محترف."];
  if (sitePhotos.length) {
    lines.push("الصورة رقم 1 المرفقة هي صورة الموقع الفعلية للفراغ (التصميم الإنشائي).");
    lines.push("المطلوب: صورة واقعية للفراغ بعد التشطيب والفرش، من نفس زاوية التصوير في الصورة رقم 1.");
  } else {
    lines.push("لا توجد صورة موقع مرفقة، ارفقها قبل التنفيذ. المطلوب: صورة واقعية للفراغ بعد التشطيب والفرش.");
  }
  if (referenceN) lines.push(`اعمل تصميماً مماثلاً للصورة رقم ${referenceN} في الأسلوب وتوزيع العناصر والخامات والإضاءة، مع الالتزام بشكل الفراغ الفعلي وبالألوان المحددة تحت. لا تنقل حوائط أو فتحات الصورة المرجعية.`);
  lines.push("", "بيانات الفراغ:", `- الفراغ: ${space.name} (${ROOM_TYPE_LABELS[space.type]})`, `- المقاسات: ${dims ?? dash}`);
  if (styleNameAr) lines.push(`- طراز التصميم: ${styleNameAr}`);
  lines.push("", "تفاصيل التصميم:", `- دهان الحوائط: ${paintLong}`);
  if (wet) lines.push(`- سيراميك الحوائط: ${(tile || (tileRef ? "حسب العينة" : dash)) + tileRef}`);
  lines.push(`- الأرضيات: ${floorLong}`, `- السقف: ${ceilingLong}`);
  lines.push(`- الأبواب والحلق: ${colorText(design.doors, s?.doors ?? null) ?? dash}`);
  if (design.feature) lines.push(`- حائط التميّز: ${colorText(design.feature, null)}`);
  if (design.accents) lines.push(`- ألوان الأثاث والستائر والإكسسوارات: ${colorText(design.accents, null)}`);
  if (design.fixtures.trim()) lines.push(`- الخلاطات والإكسسوارات: ${design.fixtures.trim()}`);
  if (design.wood.trim()) lines.push(`- التجليد الخشبي: ${design.wood.trim()}`);
  lines.push(`- بانوهات: ${brief.panels ? "نعم" : "لا"}`);
  lines.push(`- باب مخفي: ${brief.hidden_door ? "نعم، متناسق مع لون الحائط" : "لا، الأبواب عادية كما في التصميم الإنشائي"}`);
  lines.push(`- وحدة التلفزيون: ${tv}`, `- درجة الإضاءة: ${kelvin}`);
  lines.push(`- ${wet ? "الأطقم الصحية" : "الأثاث"}: ${design.furniture.trim() || dash}`);
  if (brief.extra_notes.trim()) lines.push(`- ملاحظات إضافية: ${brief.extra_notes.trim()}`);
  if (client?.naturalLight) lines.push(`- الإضاءة الطبيعية: ${client.naturalLight}`);
  if (client?.spacious) lines.push("- استخدم معالجة لونية وإضاءة تعطي إحساساً بمساحة أوسع.");
  if (client?.keptFurniture) lines.push(`- أثاث العميل المطلوب الاحتفاظ به (يظهر في التصميم لو مناسب للفراغ): ${client.keptFurniture}`);
  let templateN = 0, logoN = 0;
  if (mode === "full_board") {
    templateN = attachments.length + 1;
    add("قالب شكل اللوحة المطلوبة (للتخطيط فقط)", { path: BOARD_TEMPLATE_PATH, name: "design-board-template.jpg" });
    logoN = attachments.length + 1;
    add("لوجو الشركة", { path: BOARD_LOGO_PATH, name: "logo.png" });
  }
  if (attachments.length) {
    lines.push("", "الصور المرفقة (ارفقها بالترتيب ده):", ...attachments.map((a) => `- الصورة رقم ${a.n}: ${a.label}`));
  }
  lines.push(
    "", "تنبيهات هامة:",
    "- لا تغيّر أبداً في التصميم الإنشائي (الحوائط والفتحات والأبواب والنوافذ والأبعاد كما هي في صورة الموقع).",
    "- لا تخترع أبداً مساحات من عندك.",
    "- التزم التزاماً تاماً بالتصميم الإنشائي.",
    "- تغيير لون أو خامة أي عنصر لا يغيّر شكل الفراغ ولا أبعاده.",
    "",
  );
  if (mode === "render_only") {
    lines.push("المخرج: صورة واقعية فقط للفراغ بدون أي نصوص أو كتابة أو شعارات على الصورة.");
  } else {
    const cards = buildBoardCards(space.type, design);
    const mainColors = [design.wall?.color_name, design.wallTile.color.trim(), f.color.trim(), design.accents?.color_name]
      .filter((x, i, all): x is string => !!x && all.indexOf(x) === i).join(" - ");
    lines.push(
      `المخرج: لوحة تصميم طولية بنسبة 4:5 بنفس تخطيط الصورة رقم ${templateN} بالظبط.`,
      `الصورة رقم ${templateN} قالب للشكل والتخطيط والخطوط والألوان فقط: ممنوع تنقل منها تصميم الغرفة أو خاماتها أو نصوصها.`,
      "",
      "ترتيب اللوحة من أعلى لأسفل:",
      `1) شريط رأس داكن: لوجو الشركة (الصورة رقم ${logoN}) كما هو، وبجانبه GOLDEN DECORATION وتحتها ART IN EVERY SPACE، وأيقونة تليفون والأرقام: ${BOARD_PHONES}`,
      "2) الصورة الواقعية للفراغ بعرض اللوحة، حوالي نصف ارتفاعها.",
      "3) عنوان على شريط بيج: تفاصيل التصميم",
      `4) شبكة من عمودين فيها ${cards.length} بطاقات، كل بطاقة: عينة صورة صغيرة للخامة + العنوان بالإنجليزي والعربي + سطور الوصف:`,
    );
    cards.forEach((c, i) => lines.push(`   ${i + 1}. ${c.title} | ${c.lines.join(" | ")}`));
    lines.push(
      "5) شريط سفلي من أربع خانات بأيقونة لكل خانة:",
      `   درجة الإضاءة: ${kelvin}`,
      `   الألوان الأساسية: ${mainColors || dash}`,
      `   ستايل التصميم: ${styleNameAr ?? dash}${dims ? ` - ${dims}` : ""}`,
      `   مناسب لـ: ${space.name}`,
      "",
      "اكتب النصوص العربية والإنجليزية والأرقام كما هي بالحرف. ممنوع تضيف ماركات أو أكواد أو خامات أو مقاسات غير المكتوبة هنا.",
    );
  }
  return { prompt: lines.join("\n"), attachments, warnings };
}

export function buildUnitBoard({ space, design, styleNameAr }: UnitInput): BoardData {
  const { brief } = design;
  const s = design.wall ? suggestFromWall(design.wall.hex) : null;
  const rows: BoardRow[] = [];
  const row = (key: BoardRow["key"], title: string, value: string, swatchHex: string | null = null, image: ImageRef | null = null) => {
    if (value) rows.push({ key, title, text: value, swatchHex, image });
  };
  row("paint", "دهان الحوائط", design.wall ? paintLabel(design.wall) : "غير محدد", design.wall?.hex ?? null);
  if (isWet(space.type)) row("tile", "سيراميك الحوائط", [design.wallTile.color, design.wallTile.size].filter(Boolean).join(" · ") || "غير محدد", null, design.wallTile.image);
  row("floor", "الأرضيات", [SPACE_LABELS.floorMaterial[brief.floor.material], brief.floor.color, brief.floor.size].filter(Boolean).join(" · "), null, brief.floor.image);
  row("ceiling", "السقف", [SPACE_LABELS.ceilingType[brief.ceiling.type], design.ceiling ? paintLabel(design.ceiling) : ""].filter(Boolean).join(" · "), design.ceiling?.hex ?? s?.ceiling ?? null, brief.ceiling.image);
  row("door", "الأبواب", design.doors ? paintLabel(design.doors) : s ? "درجة مقترحة" : "غير محدد", design.doors?.hex ?? s?.doors ?? null);
  if (design.fixtures.trim()) row("fixtures", "الخلاطات والإكسسوارات", design.fixtures.trim());
  if (design.wood.trim()) row("wood", "التجليد الخشبي", design.wood.trim());
  if (design.feature) row("feature", "حائط التميّز", paintLabel(design.feature), design.feature.hex);
  if (design.accents) row("accents", "الأثاث والستائر", paintLabel(design.accents), design.accents.hex);
  if (brief.panels) row("panels", "بانوهات", "بانوهات", design.wall?.hex ?? null);
  if (brief.tv_unit.enabled) row("tv", "وحدة التلفزيون", brief.tv_unit.note.trim() || "تصميم مودرن", null, brief.tv_unit.image);
  if (brief.hidden_door) row("hidden_door", "باب مخفي", "باب مخفي متناسق مع الحائط", design.wall?.hex ?? null);
  row("furniture", isWet(space.type) ? "الأطقم الصحية" : "الأثاث", design.furniture.trim());
  return {
    heading: "تفاصيل التصميم",
    subtitle: space.name,
    rows,
    cells: [
      { key: "light", title: "درجة الإضاءة", value: brief.light_kelvin === null ? "غير محدد" : `${brief.light_kelvin}K` },
      { key: "colors", title: "لون الحوائط", value: design.wall?.color_name ?? "غير محدد" },
      { key: "style", title: "الطراز", value: styleNameAr ?? "غير محدد" },
      { key: "area", title: "المقاسات", value: formatDimensions(space.lengthM, space.widthM) ?? "غير محدد" },
    ],
  };
}

export const spaceType = (row: { room_type?: string | null }): RoomType => asRoomType(row.room_type);
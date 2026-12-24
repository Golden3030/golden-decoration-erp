// «تصميم الوحدة»: تصميم واحد لكل فراغ (بدل المقترحات الثلاثة): البيانات، الدهان من الكتالوج، البرومت، الصورة، والاعتماد.
// كود بحت. البيانات القديمة (briefs و renders) بتتقرا مرة كبداية وما بتتمسحش من القاعدة.
import { TIER_IDS, normalizeHex } from "./colorAdvisor";
import { normalizeFavoritePaints, type FavoritePaint } from "./favoritePaints";
import { asRoomType, ROOM_TYPE_LABELS, type RoomType } from "./floorPlan";
import { formatDimensions, type PromptAttachment } from "./renderPrompt";
import type { BoardData, BoardRow } from "./boardData";
import { SPACE_LABELS } from "./designerLabels";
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
  furniture: string;
  result: { image: ImageRef; board: boolean } | null;
  approved_at: string | null;
}
export type UnitStatus = "todo" | "review" | "approved";
export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = { todo: "لسه", review: "تحت المراجعة", approved: "معتمد" };
export const unitStatus = (d: UnitDesign): UnitStatus => (d.approved_at ? "approved" : d.result ? "review" : "todo");
export const isWet = (type: RoomType) => type === "kitchen" || type === "bathroom";

const text = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const paint = (v: unknown) => normalizeFavoritePaints([v])[0] ?? null;

const emptyDesign = (brief: SpaceBrief): UnitDesign => ({
  brief, wall: null, ceiling: null, doors: null, feature: null, accents: null, reference: null, wallTile: { color: "", size: "", image: null }, furniture: "", result: null, approved_at: null,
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
    furniture: text(r.furniture),
    result: image ? { image, board: res.board === true } : null,
    approved_at: image ? text(r.approved_at, 40) || null : null,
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
}

const dash = "غير محدد";

export function buildUnitPrompt({ space, design, sitePhotos, styleNameAr }: UnitInput, mode: PromptMode = "render_only") {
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
  if (mode === "full_board") warnings.push("موديلات الصور كتير بتكتب العربي غلط. لو النص طلع مشوّه استخدم «صورة واقعية فقط».");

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
  lines.push(`- بانوهات: ${brief.panels ? "نعم" : "لا"}`);
  lines.push(`- باب مخفي: ${brief.hidden_door ? "نعم، متناسق مع لون الحائط" : "لا، الأبواب عادية كما في التصميم الإنشائي"}`);
  lines.push(`- وحدة التلفزيون: ${tv}`, `- درجة الإضاءة: ${kelvin}`);
  lines.push(`- ${wet ? "الأدوات والتجهيزات" : "الأثاث"}: ${design.furniture.trim() || dash}`);
  if (brief.extra_notes.trim()) lines.push(`- ملاحظات إضافية: ${brief.extra_notes.trim()}`);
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
    lines.push("المخرج: لوحة تصميم (مودبورد) بنسبة 16:9:", "- الجزء الأكبر على اليسار: الصورة الواقعية للفراغ.",
      "- على اليمين لوحة بعنوان «تفاصيل التصميم والفرش»، فيها صف لكل عنصر (عينة صغيرة + اسم العنصر + وصفه) بالنصوص التالية كما هي بالحرف:");
    const rows = [`دهان الحوائط: ${design.wall?.color_name ?? dash}`, `الأرضيات: ${SPACE_LABELS.floorMaterial[f.material]} ${f.color.trim()}`.trim(), `السقف والإضاءة: ${SPACE_LABELS.ceilingType[brief.ceiling.type]}`];
    if (brief.hidden_door) rows.push("باب مخفي: متناسق مع الحائط");
    if (brief.tv_unit.enabled) rows.push(`وحدة التلفزيون: ${brief.tv_unit.note.trim() || "تصميم مودرن"}`);
    if (design.furniture.trim()) rows.push(`${wet ? "التجهيزات" : "الأثاث"}: ${design.furniture.trim()}`);
    rows.forEach((row, i) => lines.push(`  ${i + 1}) ${row}`));
    lines.push("- شريط سفلي فيه أربع خانات بالنصوص التالية كما هي بالحرف:", `  درجة الإضاءة: ${kelvin}`, `  لون الحوائط: ${design.wall?.color_name ?? dash}`, `  ستايل التصميم: ${styleNameAr ?? dash}`, `  المقاسات: ${dims ?? dash}`);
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
  if (design.feature) row("feature", "حائط التميّز", paintLabel(design.feature), design.feature.hex);
  if (design.accents) row("accents", "الأثاث والستائر", paintLabel(design.accents), design.accents.hex);
  if (brief.panels) row("panels", "بانوهات", "بانوهات", design.wall?.hex ?? null);
  if (brief.tv_unit.enabled) row("tv", "وحدة التلفزيون", brief.tv_unit.note.trim() || "تصميم مودرن", null, brief.tv_unit.image);
  if (brief.hidden_door) row("hidden_door", "باب مخفي", "باب مخفي متناسق مع الحائط", design.wall?.hex ?? null);
  row("furniture", isWet(space.type) ? "التجهيزات" : "الأثاث", design.furniture.trim());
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
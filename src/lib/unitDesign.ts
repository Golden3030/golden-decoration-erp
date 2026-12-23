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

export type PaintSlot = "wall" | "ceiling" | "doors";
export interface UnitDesign {
  brief: SpaceBrief;
  wall: FavoritePaint | null;
  ceiling: FavoritePaint | null;
  doors: FavoritePaint | null;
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
  brief, wall: null, ceiling: null, doors: null, wallTile: { color: "", size: "", image: null }, furniture: "", result: null, approved_at: null,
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

export interface UnitInput {
  space: { name: string; type: RoomType; lengthM: number | null; widthM: number | null };
  design: UnitDesign;
  sitePhotos: ImageRef[];
  styleNameAr: string | null;
}

export function buildUnitPrompt({ space, design, sitePhotos, styleNameAr }: UnitInput) {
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
  if (!sitePhotos.length) warnings.push("مفيش صورة موقع للفراغ، فالصورة الناتجة مش هتلتزم بشكله الحقيقي.");
  if (!design.wall) warnings.push("لسه ماخترتش لون الحوائط من الكتالوج.");
  const dims = formatDimensions(space.lengthM, space.widthM);
  if (!dims) warnings.push("مقاسات الفراغ ناقصة.");

  const s = design.wall ? suggestFromWall(design.wall.hex) : null;
  const f = brief.floor;
  const lines = [
    "أنت مصمم ديكور داخلي محترف.",
    sitePhotos.length
      ? "الصورة رقم 1 هي صورة الموقع الفعلية. المطلوب صورة واقعية للفراغ بعد التشطيب من نفس زاوية التصوير."
      : "المطلوب صورة واقعية للفراغ بعد التشطيب.",
    "",
    `- الفراغ: ${space.name} (${ROOM_TYPE_LABELS[space.type]})`,
    `- المقاسات: ${dims ?? "غير محددة"}`,
  ];
  const line = (title: string, value: string | null) => { if (value) lines.push(`- ${title}: ${value}`); };
  line("الطراز", styleNameAr);
  line("دهان الحوائط", colorText(design.wall, null));
  if (wet) {
    const tile = [design.wallTile.color.trim(), design.wallTile.size.trim()].filter(Boolean).join("، مقاس ");
    const ref = add("عينة سيراميك الحوائط", design.wallTile.image);
    line("سيراميك الحوائط", tile || ref ? (tile || "حسب العينة") + ref : null);
  }
  line("الأرضيات", [SPACE_LABELS.floorMaterial[f.material], f.color.trim() && `اللون ${f.color.trim()}`, f.pattern.trim(), f.size.trim(), SPACE_LABELS.floorFinish[f.finish]].filter(Boolean).join("، ") + add(SPACE_LABELS.attachmentLabels.floor, f.image));
  line("السقف", [SPACE_LABELS.ceilingPrompt[brief.ceiling.type], brief.ceiling.note.trim(), colorText(design.ceiling, s?.ceiling ?? null)].filter(Boolean).join("، ") + add(SPACE_LABELS.attachmentLabels.ceiling, brief.ceiling.image));
  line("الأبواب والحلق", colorText(design.doors, s?.doors ?? null));
  line("بانوهات", brief.panels ? "نعم" : null);
  line("وحدة التلفزيون", brief.tv_unit.enabled ? (brief.tv_unit.note.trim() || "تصميم مودرن") + add(SPACE_LABELS.attachmentLabels.tv, brief.tv_unit.image) : null);
  line("باب مخفي", brief.hidden_door ? "نعم" : null);
  line("درجة الإضاءة", brief.light_kelvin === null ? null : `${brief.light_kelvin}K`);
  line(wet ? "الأدوات والتجهيزات" : "الأثاث", design.furniture.trim() || null);
  line("ملاحظات", brief.extra_notes.trim() || null);
  lines.push("", "تنبيهات هامة:", "- لا تغيّر التصميم الإنشائي (الحوائط والفتحات والأبعاد).", "- المخرج صورة واقعية فقط بدون أي كتابة أو شعارات.");
  return { prompt: lines.join("\n"), attachments, warnings };
}

export function buildUnitBoard({ space, design, styleNameAr }: UnitInput): BoardData {
  const { brief } = design;
  const s = design.wall ? suggestFromWall(design.wall.hex) : null;
  const rows: BoardRow[] = [];
  const row = (key: BoardRow["key"], title: string, value: string, swatchHex: string | null = null, image: ImageRef | null = null) => {
    if (value) rows.push({ key, title, text: value, swatchHex, image });
  };
  row("paint", "دهان الحوائط", design.wall ? paintLabel(design.wall) : "", design.wall?.hex ?? null);
  if (isWet(space.type)) row("tile", "سيراميك الحوائط", [design.wallTile.color, design.wallTile.size].filter(Boolean).join(" · "), null, design.wallTile.image);
  row("floor", "الأرضيات", [SPACE_LABELS.floorMaterial[brief.floor.material], brief.floor.color, brief.floor.size].filter(Boolean).join(" · "), null, brief.floor.image);
  row("ceiling", "السقف", [SPACE_LABELS.ceilingType[brief.ceiling.type], design.ceiling ? paintLabel(design.ceiling) : ""].filter(Boolean).join(" · "), design.ceiling?.hex ?? s?.ceiling ?? null, brief.ceiling.image);
  row("door", "الأبواب", design.doors ? paintLabel(design.doors) : s ? "درجة مقترحة" : "", design.doors?.hex ?? s?.doors ?? null);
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
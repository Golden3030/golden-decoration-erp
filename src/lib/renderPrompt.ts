// مولّد برومت الصورة الواقعية للفراغ (يُلصق في Gemini). بيحوّل نموذج التصميم والمقترح لنص عربي بنفس تركيب برومتك:
// الصورة الإنشائية أولاً، ثم التفاصيل، ثم التنبيهات «لا تغيّر التصميم الإنشائي». كود بحت: نفس المدخلات تدي نفس النص.
import type { PaletteHex, TierId } from "./colorAdvisor";
import { colorNameAr } from "./colorNames";
import type { MaterialsMap } from "./paintCatalog";
import { SPACE_LABELS, TIER_LABELS } from "./designerLabels";
import type { ImageRef, SpaceBrief } from "./spaceBrief";

export type PromptMode = "render_only" | "full_board";

export interface PromptProposal { colors: PaletteHex; materials: MaterialsMap }
export interface PromptInput {
  tier: TierId;
  space: { name: string; lengthM: number | null; widthM: number | null };
  brief: SpaceBrief;
  sitePhotos: ImageRef[];
  proposal: PromptProposal | null;
  styleNameAr: string | null;
  mode: PromptMode;
}
export interface PromptAttachment { n: number; label: string; name: string; path: string }
export interface PromptResult { prompt: string; attachments: PromptAttachment[]; warnings: string[] }

const W = SPACE_LABELS.warnings;
const dash = "غير محدد";

// «6.5 × 3.8 م» (من غير أصفار زيادة)
export function formatDimensions(l: number | null, w: number | null): string | null {
  if (l === null || w === null) return null;
  return `${Number(l)} × ${Number(w)} م`;
}

export function buildRenderPrompt(input: PromptInput): PromptResult {
  const { tier, space, brief, sitePhotos, proposal, styleNameAr, mode } = input;
  const warnings: string[] = [];
  const attachments: PromptAttachment[] = [];
  const add = (label: string, ref: ImageRef): number => {
    const n = attachments.length + 1;
    attachments.push({ n, label, name: ref.name, path: ref.path });
    return n;
  };

  // ---- ترتيب الصور المرفقة: الموقع أولاً ثم المراجع ----
  sitePhotos.forEach((p, i) => add(i === 0 ? SPACE_LABELS.attachmentLabels.site : SPACE_LABELS.attachmentLabels.sideSite, p));
  const paintN = brief.paint.image ? add(SPACE_LABELS.attachmentLabels.paint, brief.paint.image) : null;
  const floorN = brief.floor.image ? add(SPACE_LABELS.attachmentLabels.floor, brief.floor.image) : null;
  const ceilingN = brief.ceiling.image ? add(SPACE_LABELS.attachmentLabels.ceiling, brief.ceiling.image) : null;
  const tvN = brief.tv_unit.enabled && brief.tv_unit.image ? add(SPACE_LABELS.attachmentLabels.tv, brief.tv_unit.image) : null;
  const ref = (n: number | null) => (n === null ? "" : ` (الصورة رقم ${n} تمثّله)`);

  if (sitePhotos.length === 0) warnings.push(W.noSitePhoto);
  const dims = formatDimensions(space.lengthM, space.widthM);
  if (!dims) warnings.push(W.noDimensions);
  if (!proposal) warnings.push(W.noProposal);
  if (brief.light_kelvin === null) warnings.push(W.noKelvin);

  // ---- الدهان ----
  const walls = proposal?.materials.walls;
  let paintShort: string;
  let paintLong: string;
  if (brief.paint.source === "proposal") {
    if (walls) {
      paintShort = `${walls.color_name} ${walls.color_code}`;
      paintLong = `${walls.brand} - ${walls.color_name} ${walls.color_code} (HEX ${walls.hex})`;
    } else if (proposal) {
      paintShort = colorNameAr(proposal.colors.walls);
      paintLong = `${paintShort} (HEX ${proposal.colors.walls})`;
      warnings.push(W.noPaint);
    } else {
      paintShort = paintLong = dash;
      warnings.push(W.noPaint);
    }
  } else {
    paintShort = paintLong = brief.paint.custom_text.trim() || dash;
    if (!brief.paint.custom_text.trim() && !brief.paint.image) warnings.push(W.noPaint);
  }
  paintLong += ref(paintN);

  // ---- الأرضية ----
  const f = brief.floor;
  const floorShort = `${SPACE_LABELS.floorMaterial[f.material]} ${f.color.trim() || dash}`.trim();
  const floorLong =
    `${SPACE_LABELS.floorMaterial[f.material]}، اللون: ${f.color.trim() || dash}، الشكل: ${f.pattern.trim() || dash}، ` +
    `المقاس: ${f.size.trim() || dash}، التشطيب: ${SPACE_LABELS.floorFinish[f.finish]}` + ref(floorN);

  // ---- السقف ----
  const c = brief.ceiling;
  const ceilingColor = proposal ? `، لون السقف: ${colorNameAr(proposal.colors.ceiling)} (HEX ${proposal.colors.ceiling})` : "";
  const ceilingShort = SPACE_LABELS.ceilingType[c.type];
  const ceilingLong = SPACE_LABELS.ceilingPrompt[c.type] + (c.note.trim() ? `، ${c.note.trim()}` : "") + ceilingColor + ref(ceilingN);

  // ---- باقي البنود ----
  const panels = brief.panels ? "نعم (بانوهات على جدار التلفزيون)" : "لا";
  const hiddenDoor = brief.hidden_door ? "باب غرفة مخفي متناسق مع لون الحائط" : "لا، الأبواب عادية كما في التصميم الإنشائي";
  const tv = brief.tv_unit.enabled ? (brief.tv_unit.note.trim() ? `مكتبة تلفزيون (${brief.tv_unit.note.trim()})` : "مكتبة تلفزيون بتصميم مودرن") + ref(tvN) : "بدون مكتبة تلفزيون";
  const kelvin = brief.light_kelvin === null ? dash : `${brief.light_kelvin}K`;
  const furniture = brief.furniture.set === "custom" ? brief.furniture.note.trim() || dash : SPACE_LABELS.furnitureSet[brief.furniture.set] + (brief.furniture.note.trim() ? `، ${brief.furniture.note.trim()}` : "");

  // ---- ألوان مساندة من المقترح ----
  let supporting: string | null = null;
  if (proposal) {
    const p = proposal.colors;
    supporting =
      `الأبواب والحلق: ${colorNameAr(p.doors)} (HEX ${p.doors})، حايط التميّز: ${colorNameAr(p.feature)} (HEX ${p.feature})، ` +
      `لمسات الأثاث والستائر والإكسسوارات: ${colorNameAr(p.accents)} (HEX ${p.accents})`;
  }

  const lines: string[] = [];
  lines.push("أنت مصمم ديكور داخلي محترف.");
  if (sitePhotos.length > 0) {
    lines.push("الصورة رقم 1 المرفقة هي صورة الموقع الفعلية للفراغ (التصميم الإنشائي).");
    lines.push("المطلوب: صورة واقعية للفراغ بعد التشطيب والفرش، من نفس زاوية التصوير في الصورة رقم 1.");
  } else {
    lines.push("لا توجد صورة موقع مرفقة، ارفقها قبل التنفيذ. المطلوب: صورة واقعية للفراغ بعد التشطيب والفرش.");
  }
  lines.push("");
  lines.push("بيانات الفراغ:");
  lines.push(`- الفراغ: ${space.name.trim() || dash}`);
  lines.push(`- المساحة: ${dims ?? dash}`);
  lines.push(`- الاقتراح: ${TIER_LABELS[tier].name}`);
  if (styleNameAr) lines.push(`- طراز التصميم: ${styleNameAr}`);
  lines.push("");
  lines.push("تفاصيل التصميم:");
  lines.push(`- دهانات الحوائط: ${paintLong}`);
  lines.push(`- الأرضيات: ${floorLong}`);
  lines.push(`- السقف: ${ceilingLong}`);
  lines.push(`- البانوهات: ${panels}`);
  lines.push(`- باب غرفة مخفي: ${hiddenDoor}`);
  lines.push(`- مكتبة التلفزيون: ${tv}`);
  lines.push(`- درجة الإضاءة: ${kelvin}`);
  lines.push(`- الأثاث: ${furniture}`);
  if (supporting) lines.push(`- ألوان مساندة من المقترح: ${supporting}`);
  if (brief.extra_notes.trim()) lines.push(`- ملاحظات إضافية: ${brief.extra_notes.trim()}`);

  if (attachments.length > 0) {
    lines.push("");
    lines.push("الصور المرفقة (ارفقها بالترتيب ده):");
    for (const a of attachments) lines.push(`- الصورة رقم ${a.n}: ${a.label}`);
  }

  lines.push("");
  lines.push("تنبيهات هامة:");
  lines.push("- لا تغيّر أبداً في التصميم الإنشائي (الحوائط والفتحات والأبواب والنوافذ والأبعاد كما هي في الصورة رقم 1).");
  lines.push("- لا تخترع أبداً مساحات من عندك.");
  lines.push("- التزم التزاماً تاماً بالتصميم الإنشائي.");
  lines.push("- تغيير لون أو خامة أي عنصر لا يغيّر شكل الفراغ ولا أبعاده.");
  lines.push("");

  if (mode === "render_only") {
    lines.push("المخرج: صورة واقعية فقط للفراغ بدون أي نصوص أو كتابة أو شعارات على الصورة.");
  } else {
    const mainColors = [paintShort, f.color.trim(), proposal ? colorNameAr(proposal.colors.accents) : ""]
      .filter((x, i, a) => x && x !== dash && a.indexOf(x) === i).join(" - ");
    lines.push("المخرج: لوحة تصميم (مودبورد) بنسبة 16:9:");
    lines.push("- الجزء الأكبر على اليسار: الصورة الواقعية للفراغ.");
    lines.push("- على اليمين لوحة بعنوان «تفاصيل التصميم والفرش»، فيها صف لكل عنصر (عينة صغيرة + اسم العنصر + وصفه) بالنصوص التالية كما هي بالحرف:");
    const rows: string[] = [`دهانات الحوائط: ${paintShort}`, `أرضيات: ${floorShort}`, `السقف والإضاءة: ${ceilingShort}`];
    if (brief.hidden_door) rows.push("باب مخفي: باب غرفة مخفي متناسق مع الحائط");
    if (brief.tv_unit.enabled) rows.push(`مكتبة التلفزيون: ${brief.tv_unit.note.trim() || "تصميم مودرن"}`);
    rows.push(`مقترح الأثاث: ${furniture}`);
    rows.forEach((r, i) => lines.push(`  ${i + 1}) ${r}`));
    lines.push("- شريط سفلي فيه أربع خانات بالنصوص التالية كما هي بالحرف:");
    lines.push(`  درجة الإضاءة: ${kelvin}`);
    lines.push(`  الألوان الأساسية: ${mainColors || dash}`);
    lines.push(`  ستايل التصميم: ${styleNameAr ?? dash}`);
    lines.push(`  المساحة: ${dims ?? dash}`);
  }
  return { prompt: lines.join("\n"), attachments, warnings };
}
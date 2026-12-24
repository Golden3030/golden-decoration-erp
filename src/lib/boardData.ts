// بيانات لوحة «تفاصيل التصميم والفرش» (المودبورد) من نموذج التصميم والمقترح. كود بحت: العرض في BoardView.tsx.
// كل حاجة في اللوحة جاية من بيانات المشروع والكتالوج الحقيقي (الدهان من كتالوج الشركة، الباقي مما كتبته)، ومفيش نص مخترع.
import type { PaletteHex, TierId } from "./colorAdvisor";
import { colorNameAr } from "./colorNames";
import type { MaterialsMap } from "./paintCatalog";
import { SPACE_LABELS, TIER_LABELS } from "./designerLabels";
import { formatDimensions } from "./renderPrompt";
import type { ImageRef, SpaceBrief } from "./spaceBrief";

export interface BoardRow { key: "paint" | "floor" | "ceiling" | "panels" | "door" | "tv" | "furniture" | "tile" | "hidden_door" | "feature" | "accents" | "fixtures" | "wood"; title: string; text: string; swatchHex: string | null; image: ImageRef | null }
export interface BoardCell { key: "light" | "colors" | "style" | "area"; title: string; value: string }
export interface BoardData { heading: string; subtitle: string; rows: BoardRow[]; cells: BoardCell[] }

export interface BoardInput {
  tier: TierId;
  space: { name: string; lengthM: number | null; widthM: number | null };
  brief: SpaceBrief;
  proposal: { colors: PaletteHex; materials: MaterialsMap } | null;
  anchorHex: string | null; // لون الأرضية
  styleLabel: string | null;
}

const dash = "غير محدد";

export function buildBoardData(input: BoardInput): BoardData {
  const { tier, space, brief, proposal, anchorHex, styleLabel } = input;
  const walls = proposal?.materials.walls;
  const colors = proposal?.colors;

  // الدهان
  let paintText: string;
  let paintShort: string;
  let paintSwatch: string | null;
  if (brief.paint.source === "proposal") {
    if (walls) {
      paintText = `${walls.brand} - ${walls.color_name} ${walls.color_code}`;
      paintShort = `${walls.color_name} ${walls.color_code}`;
    } else if (colors) {
      paintText = paintShort = colorNameAr(colors.walls);
    } else {
      paintText = paintShort = dash;
    }
    paintSwatch = walls?.hex ?? colors?.walls ?? null;
  } else {
    paintText = paintShort = brief.paint.custom_text.trim() || dash;
    paintSwatch = null;
  }

  // الأرضية
  const f = brief.floor;
  const floorMain = [SPACE_LABELS.floorMaterial[f.material], f.color.trim(), f.pattern.trim()].filter(Boolean).join(" ");
  const floorText = [floorMain, f.size.trim(), SPACE_LABELS.floorFinish[f.finish]].filter(Boolean).join(" · ");

  const ceilingText = [SPACE_LABELS.ceilingType[brief.ceiling.type], brief.ceiling.note.trim()].filter(Boolean).join(" · ");
  const furnitureText = brief.furniture.set === "custom"
    ? brief.furniture.note.trim() || dash
    : [SPACE_LABELS.furnitureSet[brief.furniture.set], brief.furniture.note.trim()].filter(Boolean).join("، ");

  const rows: BoardRow[] = [
    { key: "paint", title: "دهانات الحوائط", text: paintText, swatchHex: paintSwatch, image: brief.paint.source === "custom" ? brief.paint.image : null },
    { key: "floor", title: "أرضيات", text: floorText, swatchHex: anchorHex, image: f.image },
    { key: "ceiling", title: "السقف والإضاءة", text: ceilingText, swatchHex: colors?.ceiling ?? null, image: brief.ceiling.image },
  ];
  if (brief.panels) rows.push({ key: "panels", title: "بانوهات", text: "بانوهات على جدار التلفزيون", swatchHex: colors?.feature ?? null, image: null });
  if (brief.hidden_door) rows.push({ key: "door", title: "باب مخفي", text: "باب غرفة مخفي متناسق مع الحائط", swatchHex: paintSwatch ?? colors?.walls ?? null, image: null });
  if (brief.tv_unit.enabled) rows.push({ key: "tv", title: "مكتبة التلفزيون", text: brief.tv_unit.note.trim() || "تصميم مودرن", swatchHex: colors?.accents ?? null, image: brief.tv_unit.image });
  rows.push({ key: "furniture", title: "مقترح الأثاث", text: furnitureText, swatchHex: colors?.accents ?? null, image: null });

  const mainColors = [paintShort, f.color.trim(), colors ? colorNameAr(colors.accents) : ""]
    .filter((x, i, a) => x && x !== dash && a.indexOf(x) === i).join(" - ");

  return {
    heading: "تفاصيل التصميم والفرش",
    subtitle: [space.name.trim(), TIER_LABELS[tier].name].filter(Boolean).join(" · "),
    rows,
    cells: [
      { key: "light", title: "درجة الإضاءة", value: brief.light_kelvin === null ? dash : `${brief.light_kelvin}K` },
      { key: "colors", title: "الألوان الأساسية", value: mainColors || dash },
      { key: "style", title: "ستايل التصميم", value: styleLabel ?? dash },
      { key: "area", title: "المساحة", value: formatDimensions(space.lengthM, space.widthM) ?? dash },
    ],
  };
}
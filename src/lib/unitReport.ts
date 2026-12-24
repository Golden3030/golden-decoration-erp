// «تقرير الوحدة»: تجميع الفراغات المعتمدة وألوانها للطباعة. كود بحت.
import type { BoardRow } from "./boardData";
import type { DesignProjectRow } from "./designProjectsLogic";
import { resolveStyle } from "./designStyles";
import { ROOM_TYPE_LABELS } from "./floorPlan";
import { formatDimensions } from "./renderPrompt";
import type { SpaceRow } from "./spaceBrief";
import { buildUnitBoard, readUnitDesign, spaceType, unitStatus } from "./unitDesign";

export interface ReportSpace {
  id: string; name: string; typeLabel: string; dims: string | null; imagePath: string; board: boolean; // لوحة كاملة من Gemini بتاخد صفحة لوحدها
  rows: BoardRow[]; notes: string; kelvin: number | null;
}
export interface ReportColor { code: string; name: string; hex: string; usedIn: string[] }
export interface UnitReport {
  info: [string, string][];
  approvalText: string;
  spaces: ReportSpace[];
  pending: string[]; // فراغات لسه ما اتعتمدتش (مش داخلة التقرير)
  palette: ReportColor[];
}

export function buildUnitReport(project: DesignProjectRow, rows: SpaceRow[]): UnitReport {
  const styleNameAr = resolveStyle(project.style_key).labelAr;
  const spaces: ReportSpace[] = [];
  const pending: string[] = [];
  const palette = new Map<string, ReportColor>();

  for (const row of rows) {
    const design = readUnitDesign(row);
    if (unitStatus(design) !== "approved" || !design.result) { pending.push(row.name); continue; }
    const type = spaceType(row);
    const board = buildUnitBoard({
      space: { name: row.name, type, lengthM: row.length_m, widthM: row.width_m },
      design, sitePhotos: [], styleNameAr,
    });
    spaces.push({
      id: row.id, name: row.name, typeLabel: ROOM_TYPE_LABELS[type], dims: formatDimensions(row.length_m, row.width_m),
      imagePath: design.result.image.path, board: design.result.board, rows: board.rows, notes: design.brief.extra_notes.trim(), kelvin: design.brief.light_kelvin,
    });
    for (const p of [design.wall, design.ceiling, design.doors, design.feature, design.accents]) {
      if (!p) continue;
      const c = palette.get(p.paint_id) ?? { code: `${p.brand} ${p.color_code}`, name: p.color_name, hex: p.hex, usedIn: [] };
      if (!c.usedIn.includes(row.name)) c.usedIn.push(row.name);
      palette.set(p.paint_id, c);
    }
  }

  const info: [string, string | null][] = [
    ["المشروع", project.title],
    ["العميل", project.client_name],
    ["الهاتف", project.client_phone],
    ["مساحة الوحدة", project.area_m2 === null ? null : `${project.area_m2} م²`],
    ["ارتفاع السقف", project.ceiling_height_m === null ? null : `${project.ceiling_height_m} م`],
    ["الطراز", styleNameAr],
  ];
  return {
    info: info.filter((x): x is [string, string] => !!x[1]),
    approvalText: rows.length === 0 ? "لا توجد فراغات" : pending.length === 0 ? `كل الفراغات معتمدة (${spaces.length})` : `معتمد ${spaces.length} من ${rows.length}`,
    spaces, pending, palette: [...palette.values()],
  };
}

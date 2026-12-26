// بلاط الحوائط: كل حائط يُرسم خطاً على المسقط، وتخرج له واجهة وكميات من نفس التوزيع
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";
import { layoutFloor } from "@/lib/sheetFloor";

export const WALL_STARTS = ["أسفل اليسار", "أسفل اليمين", "أسفل المنتصف"];
export interface WallScale { x: number; y: number } // متر لكل وحدة إحداثيات
interface Item { at: number; el: CadElement } // at: المسافة من أول الحائط (م)
export interface Wall { el: CadElement; length: number; height: number; openings: Item[]; outlets: Item[] }

const num = (v?: string) => Number((v || "").replace(",", ".")) || 0;

// ارتفاع الكسوة: المكتوب، وإلا منسوب السقف المعتمد فوق الحائط
function heightOf(wall: CadElement, ceilings: CadElement[]): number {
  if (num(wall.data?.height)) return num(wall.data?.height);
  const x = (wall.points[0].x + wall.points[1].x) / 2, y = (wall.points[0].y + wall.points[1].y) / 2;
  const zone = ceilings.find((z) => {
    const [a, b] = z.points;
    return x >= Math.min(a.x, b.x) - 15 && x <= Math.max(a.x, b.x) + 15 && y >= Math.min(a.y, b.y) - 15 && y <= Math.max(a.y, b.y) + 15;
  });
  return num(zone?.data?.level);
}

// كل فتحة أو مخرج يتبع أقرب حائط على بعد لا يزيد عن 0.4 م
export function buildWalls(elements: CadElement[], fixtures: CadElement[], ceilings: CadElement[], scale: WallScale): Wall[] {
  const walls: Wall[] = elements.filter((e) => e.kind === "wl_wall").map((el) => ({ el, length: num(el.size), height: heightOf(el, ceilings), openings: [], outlets: [] }));
  for (const item of [...elements.filter((e) => e.kind === "wl_open"), ...fixtures]) {
    let best: { wall: Wall; dist: number; at: number } | undefined;
    for (const wall of walls) {
      const [a, b] = wall.el.points;
      const dx = (b.x - a.x) * scale.x, dy = (b.y - a.y) * scale.y;
      const px = (item.points[0].x - a.x) * scale.x, py = (item.points[0].y - a.y) * scale.y;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.min(1, Math.max(0, (px * dx + py * dy) / l2));
      const dist = Math.hypot(px - t * dx, py - t * dy);
      if (dist <= 0.4 && (!best || dist < best.dist)) best = { wall, dist, at: t * Math.sqrt(l2) };
    }
    if (best) (item.kind === "wl_open" ? best.wall.openings : best.wall.outlets).push({ at: best.at, el: item });
  }
  return walls;
}

function solve(wall: Wall) {
  const layout = layoutFloor({ ...wall.el.data, wm: String(wall.length), hm: String(wall.height) });
  const holes = wall.openings.map(({ at, el }) => {
    const w = num(el.data?.width), h = num(el.data?.height), sill = num(el.data?.sill);
    return { x0: Math.max(0, at - w / 2), x1: Math.min(wall.length, at + w / 2), y0: Math.max(0, wall.height - sill - h), y1: wall.height - sill };
  });
  let removed = 0, around = 0;
  for (const tile of layout.tiles) {
    const xs = tile.pts.map((p) => p[0]), ys = tile.pts.map((p) => p[1]);
    for (const o of holes) {
      const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (l >= o.x0 - 0.005 && r <= o.x1 + 0.005 && t >= o.y0 - 0.005 && b <= o.y1 + 0.005) { removed++; break; }
      if (l < o.x1 && r > o.x0 && t < o.y1 && b > o.y0) { around++; break; }
    }
  }
  const area = Math.max(0, wall.length * wall.height - holes.reduce((s, o) => s + Math.max(0, o.x1 - o.x0) * Math.max(0, o.y1 - o.y0), 0));
  const spare = 1 + num(wall.el.data?.spare) / 100;
  const order = Math.max(0, layout.order - Math.floor(removed * spare));
  const tile = (num(wall.el.data?.tw) / 1000) * (num(wall.el.data?.th) / 1000);
  return { layout, holes, around, area, order, net: tile ? area / tile : 0 };
}

export function wallTables(walls: Wall[], elements: CadElement[]): SheetTable[] {
  const d = (w: Wall, k: string) => w.el.data?.[k] || "[REV]";
  const ids = walls.map((w) => [w.el.id]);
  const name = (w: Wall) => w.el.tag!;
  const solved = walls.map((w) => (w.height ? solve(w) : undefined));
  const rooms = Array.from(new Set(walls.map((w) => w.el.room || "-")));
  const cuts = walls.flatMap((w, i) => [
    ...(solved[i]?.layout.cuts || []).map((c) => ({ id: w.el.id, row: [name(w), c.side, `${c.mm} مم`, c.count] })),
    ...(solved[i]?.around ? [{ id: w.el.id, row: [name(w), "حول الفتحات", "حسب الموقع", solved[i]!.around] }] : [])
  ]);
  const custom = elements.filter((e) => e.kind === "wl_custom");
  const tables: SheetTable[] = [
    { title: "جدول خامات الحوائط", headers: ["الحائط", "الفراغ", "النوع", "المقاس مم", "التشطيب", "الفاصل"], widths: [11, 22, 23, 21, 14, 9], ids,
      rows: walls.map((w) => [name(w), w.el.room || "-", d(w, "type"), `\u2066${d(w, "tw")} × ${d(w, "th")}\u2069`, d(w, "finish"), d(w, "grout")]) },
    { title: "جدول الارتفاعات", headers: ["الحائط", "الطول م", "منسوب البداية", "ارتفاع الكسوة م"], widths: [18, 22, 28, 32], ids,
      rows: walls.map((w) => [name(w), w.length.toFixed(2), "0.00", w.height ? w.height.toFixed(2) : "[REV]"]) },
    { title: "جدول التوزيع", headers: ["النقطة", "الحائط", "البداية", "النمط", "الاتجاه"], widths: [16, 14, 30, 24, 16], ids,
      rows: walls.map((w, i) => [`SP-${i + 1}`, name(w), d(w, "start"), d(w, "pattern"), d(w, "direction")]) },
    { title: "جدول القصّات", headers: ["الحائط", "الموقع", "مقاس القصة", "العدد"], widths: [16, 40, 28, 16], rows: cuts.map((c) => c.row), ids: cuts.map((c) => [c.id]) },
    { title: "جدول الكميات", headers: ["الفراغ", "المساحة م²", "الهالك %", "المطلوب بلاطة"], widths: [36, 22, 18, 24], ids: rooms.map(() => []),
      rows: rooms.map((room) => {
        const list = solved.filter((s, i) => s && (walls[i].el.room || "-") === room) as NonNullable<(typeof solved)[number]>[];
        const order = list.reduce((s, x) => s + x.order, 0), net = list.reduce((s, x) => s + x.net, 0);
        return [room, list.reduce((s, x) => s + x.area, 0).toFixed(2), net ? Math.max(0, ((order - net) / net) * 100).toFixed(1) : "-", order];
      }) },
    { title: "عناصر إضافية", headers: ["الرمز", "البند", "الموقع"], widths: [15, 55, 30], rows: custom.map((e) => [e.tag!, e.name || "-", e.room || "-"]), ids: custom.map((e) => [e.id]) }
  ];
  return tables.filter((t) => t.rows.length);
}

const esc = (v: string) => v.replace(/[<>&]/g, "");
const text = (x: number, y: number, v: string, size = 3, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" direction="${/[\u0600-\u06FF]/.test(v) ? "rtl" : "ltr"}" ${extra}>${esc(v)}</text>`;

// واجهة حائط داخل خانة 137×118 (منظوراً من داخل الفراغ، وأول نقرة على اليسار)
function elevation(wall: Wall, cx: number, cy: number): string {
  const title = text(cx + 68, cy + 110, `واجهة ${wall.el.tag} - ${wall.el.room || ""}`, 4.2);
  if (!wall.height || !wall.length) return title + text(cx + 68, cy + 60, "ارتفاع الكسوة [REV]", 4);
  const { layout, holes } = solve(wall);
  const k = Math.min(112 / wall.length, 88 / wall.height);
  const w = wall.length * k, h = wall.height * k, x = cx + (137 - w) / 2, y = cy + 10 + (88 - h) / 2;
  const clip = `wall-${wall.el.id}`;
  const tiles = layout.tiles.map((t) => `<path d="M${t.pts.map(([a, b]) => `${x + a * k},${y + b * k}`).join(" L")} Z" fill="${t.full ? "none" : "#e5e7eb"}"/>`).join("");
  const open = holes.map((o) => {
    const [l, r, t, b] = [x + o.x0 * k, x + o.x1 * k, y + o.y0 * k, y + o.y1 * k];
    return `<rect x="${l}" y="${t}" width="${r - l}" height="${b - t}" fill="#fff" stroke="#111" stroke-width="0.5"/><path d="M${l},${t} L${r},${b} M${r},${t} L${l},${b}" stroke="#9ca3af" stroke-width="0.25"/>`;
  }).join("");
  const outlets = wall.outlets.map(({ at, el }) => {
    const level = num(el.height) / 100, px = x + at * k, py = y + h - level * k;
    if (!level || level > wall.height) return "";
    const label = el.tag || (el.kind.startsWith("el_sw") || el.kind === "el_2way" ? "SW" : "S");
    return `<circle cx="${px}" cy="${py}" r="2.4" fill="#fff" stroke="#1d4ed8" stroke-width="0.4"/>${text(px, py + 0.8, label.split("-")[0], 2)}${text(px, py + 5.5, `+${level.toFixed(2)}`, 2.2)}`;
  }).join("");
  const spx = wall.el.data?.start === WALL_STARTS[1] ? x + w : wall.el.data?.start === WALL_STARTS[2] ? x + w / 2 : x;
  return `<clipPath id="${clip}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` +
    `<g clip-path="url(#${clip})" stroke="#6b7280" stroke-width="0.25">${tiles}</g>${open}` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="0.6"/>` +
    `<line x1="${x - 4}" y1="${y}" x2="${x + w + 4}" y2="${y}" stroke="#111" stroke-width="1"/>${text(x + w / 2, y - 2, `CH = ${wall.height.toFixed(2)} m AFF`, 3)}` +
    outlets + `<circle cx="${spx}" cy="${y + h}" r="2" fill="#111"/>` + text(spx, y + h + 6, "SP", 3) +
    text(x + w / 2, y + h + 6, `${wall.length.toFixed(2)} m`, 3) + title;
}

// أربع واجهات في كل صفحة
export function elevationPages(walls: Wall[]): string[] {
  const pages: string[] = [];
  for (let i = 0; i < walls.length; i += 4) {
    const cells = walls.slice(i, i + 4).map((wall, n) => elevation(wall, (n % 2) * 137, Math.floor(n / 2) * 118)).join("");
    pages.push(`<svg viewBox="0 0 274 236" font-family="Arial, Tahoma, sans-serif" fill="#111">${cells}</svg>`);
  }
  return pages;
}

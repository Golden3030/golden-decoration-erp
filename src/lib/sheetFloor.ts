// توزيع البلاط بالمقاس الحقيقي: الرسم والكميات والقصّات من نفس التوزيع
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

type P = [number, number];
export interface FloorLayout {
  tiles: { pts: P[]; full: boolean }[]; // بالمتر من ركن الفراغ الأعلى الأيسر
  start: P;
  full: number; cut: number;
  order: number; waste: number; area: number;
  cuts: { side: string; mm: number; count: number }[];
}

const num = (v: string | undefined, fallback: number) => Number((v || "").replace(",", ".")) || fallback;
export const START_OPTIONS = ["المنتصف", "أعلى اليمين", "أعلى اليسار", "أسفل اليمين", "أسفل اليسار"];
export const PATTERNS = ["مستقيم", "متخالف 1/2", "مائل 45°"];

// خطوط الفواصل على محور واحد: من الركن، أو متمركزة مع تجنب القصة الأصغر من نصف بلاطة
function axisStart(length: number, step: number, mode: "low" | "high" | "center"): number {
  if (mode === "low") return 0;
  const rest = length - Math.floor(length / step + 1e-6) * step;
  if (mode === "high") return rest < 1e-4 ? 0 : rest - step;
  if (rest < 1e-4) return 0;
  const edge = rest / 2 < step / 2 ? (rest + step) / 2 : rest / 2;
  return edge - step;
}

export function layoutFloor(data: Record<string, string>): FloorLayout {
  const W = num(data.wm, 0), H = num(data.hm, 0);
  let tw = num(data.tw, 600) / 1000, th = num(data.th, 600) / 1000;
  if (data.direction === "رأسي") [tw, th] = [th, tw];
  const grout = num(data.grout, 0) / 1000;
  const sx = tw + grout, sy = th + grout;
  const startName = data.start || START_OPTIONS[0];
  const xMode = startName.includes("اليمين") ? "high" : startName.includes("اليسار") ? "low" : "center";
  const yMode = startName.includes("أعلى") ? "low" : startName.includes("أسفل") ? "high" : "center";
  const pattern = data.pattern || PATTERNS[0];
  const x0 = axisStart(W, sx, xMode), y0 = axisStart(H, sy, yMode);
  const start: P = [xMode === "low" ? 0 : xMode === "high" ? W : W / 2, yMode === "low" ? 0 : yMode === "high" ? H : H / 2];
  const tiles: FloorLayout["tiles"] = [];
  const inside = ([x, y]: P) => x > -1e-3 && y > -1e-3 && x < W + 1e-3 && y < H + 1e-3;
  const eps = 0.005;

  if (W > 0 && H > 0 && sx > 0.05 && sy > 0.05 && (W * H) / (sx * sy) < 4000) {
    if (pattern === PATTERNS[2]) {
      const c = Math.SQRT1_2, reach = Math.ceil((W + H) / Math.min(sx, sy)) + 2;
      const turn = (u: number, v: number): P => [start[0] + (u - v) * c, start[1] + (u + v) * c];
      for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) {
        const pts = [turn(i * sx, j * sy), turn(i * sx + tw, j * sy), turn(i * sx + tw, j * sy + th), turn(i * sx, j * sy + th)];
        // تقاطع مربع مائل مع الفراغ (فصل المحاور)
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const corners: P[] = [[0, 0], [W, 0], [W, H], [0, H]];
        const apart = Math.max(...xs) <= eps || Math.min(...xs) >= W - eps || Math.max(...ys) <= eps || Math.min(...ys) >= H - eps ||
          [(p: P) => p[0] + p[1], (p: P) => p[0] - p[1]].some((f) => Math.max(...pts.map(f)) <= Math.min(...corners.map(f)) + eps || Math.min(...pts.map(f)) >= Math.max(...corners.map(f)) - eps);
        if (!apart) tiles.push({ pts, full: pts.every(inside) });
      }
    } else {
      let row = 0;
      for (let y = y0; y < H - eps; y += sy, row++) {
        let x = x0 - (pattern === PATTERNS[1] && row % 2 ? sx / 2 : 0);
        if (x + tw <= eps) x += sx;
        for (; x < W - eps; x += sx) {
          const pts: P[] = [[x, y], [x + tw, y], [x + tw, y + th], [x, y + th]];
          if (x + tw > eps && y + th > eps) tiles.push({ pts, full: pts.every(inside) });
        }
      }
    }
  }

  const full = tiles.filter((t) => t.full).length;
  // قصّات الحواف: كل قصة لا تزيد عن نصف البلاطة يمكن أخذ اثنتين من بلاطة واحدة
  let need = full;
  const groups = new Map<string, number>();
  for (const t of tiles.filter((x) => !x.full)) {
    const xs = t.pts.map((p) => p[0]), ys = t.pts.map((p) => p[1]);
    const w = Math.min(W, Math.max(...xs)) - Math.max(0, Math.min(...xs));
    const h = Math.min(H, Math.max(...ys)) - Math.max(0, Math.min(...ys));
    if (pattern === PATTERNS[2]) { need += 1; continue; }
    const cutX = w < tw - eps, cutY = h < th - eps;
    need += (cutX && w <= tw / 2) || (cutY && h <= th / 2) ? 0.5 : 1;
    const add = (key: string) => groups.set(key, (groups.get(key) || 0) + 1);
    if (cutX) add(`${Math.min(...xs) < 0 ? "حافة يسار" : "حافة يمين"}|${Math.round(w * 1000)}`);
    if (cutY) add(`${Math.min(...ys) < 0 ? "حافة علوية" : "حافة سفلية"}|${Math.round(h * 1000)}`);
  }
  const area = W * H;
  const order = Math.ceil(Math.ceil(need) * (1 + num(data.spare, 0) / 100));
  const net = area / (tw * th);
  const cuts = Array.from(groups, ([key, count]) => ({ side: key.split("|")[0], mm: Number(key.split("|")[1]), count }));
  return { tiles, start, full, cut: tiles.length - full, order, area, waste: net ? Math.max(0, ((order - net) / net) * 100) : 0, cuts };
}

export function floorTables(elements: CadElement[]): SheetTable[] {
  const zones = elements.filter((e) => e.kind === "fl_zone");
  const d = (e: CadElement, k: string) => e.data?.[k] || "[REV]";
  const size = (e: CadElement) => `\u2066${d(e, "tw")} × ${d(e, "th")}\u2069`;
  const layouts = zones.map((e) => layoutFloor(e.data || {}));
  const table = (title: string, headers: string[], widths: number[], rows: (string | number)[][], ids: string[][]): SheetTable => ({ title, headers, widths, rows, ids });
  const own = zones.map((e) => [e.id]);
  const strips = elements.filter((e) => e.kind === "fl_strip");
  const totalOrder = layouts.reduce((s, l) => s + l.order, 0);
  const totalArea = layouts.reduce((s, l) => s + l.area, 0);
  const cuts = zones.flatMap((e, i) => layouts[i].cuts.map((c) => ({ row: [`${e.room || e.tag} - ${c.side}`, `${c.mm} مم`, c.count], id: e.id })));

  return [
    table("جدول البلاط", ["الرمز", "الفراغ", "النوع", "المقاس مم", "التشطيب", "الفاصل"], [11, 25, 21, 20, 14, 9],
      zones.map((e) => [e.tag!, e.room || "-", d(e, "type"), size(e), d(e, "finish"), d(e, "grout")]), own),
    table("جدول الكميات", ["الفراغ", "المساحة م²", "بلاطة", "الهالك %", "المطلوب"], [36, 20, 14, 14, 16],
      [...zones.map((e, i) => [e.room || e.tag!, layouts[i].area.toFixed(2), layouts[i].full + layouts[i].cut, layouts[i].waste.toFixed(1), layouts[i].order]),
        ...(zones.length ? [["الإجمالي", totalArea.toFixed(2), "", "", totalOrder]] : [])],
      [...own, ...(zones.length ? [[]] : [])]),
    table("جدول التوقيع", ["النقطة", "الفراغ", "البداية", "الاتجاه", "النمط"], [13, 29, 22, 15, 21],
      zones.map((e, i) => [`SP-${i + 1}`, e.room || "-", d(e, "start"), d(e, "direction"), d(e, "pattern")]), own),
    table("جدول القصّات", ["الموقع", "مقاس القصة", "العدد"], [58, 27, 15], cuts.map((c) => c.row), cuts.map((c) => [c.id])),
    table("جدول الانتقالات", ["الرمز", "الموقع", "الخامتان", "النوع", "التفصيلة"], [11, 23, 27, 24, 15],
      strips.map((e) => [e.tag!, e.room || "-", d(e, "materials"), d(e, "type"), d(e, "detail")]), strips.map((e) => [e.id])),
    table("عناصر إضافية", ["الرمز", "البند", "الموقع"], [15, 55, 30],
      elements.filter((e) => e.kind === "fl_custom").map((e) => [e.tag!, e.name || "-", e.room || "-"]), elements.filter((e) => e.kind === "fl_custom").map((e) => [e.id]))
  ].filter((t) => t.rows.length);
}

// رسم فراغ البلاط: a و b ركناه بالبكسل
export function floorSvg(el: CadElement, a: { x: number; y: number }, b: { x: number; y: number }, u: number, clip: string): string {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  const layout = layoutFloor(el.data || {});
  const k = w / (num(el.data?.wm, 1) || 1), ky = h / (num(el.data?.hm, 1) || 1);
  const tiles = layout.tiles.map((t) => `<path d="M${t.pts.map(([px, py]) => `${x + px * k},${y + py * ky}`).join(" L")} Z" fill="${t.full ? "none" : "#d1d5db"}" fill-opacity="0.55"/>`).join("");
  const sx = x + layout.start[0] * k, sy = y + layout.start[1] * ky, r = 9 * u;
  const word = (px: number, py: number, v: string, size = 9) =>
    `<text x="${px}" y="${py}" font-size="${size * u}" text-anchor="middle" dominant-baseline="central" fill="#111827" stroke="#fff" stroke-width="${3 * u}" paint-order="stroke">${v.replace(/[<>&]/g, "")}</text>`;
  const arrow = el.data?.direction === "رأسي"
    ? `M${sx},${sy} V${sy + 45 * u} m${-4 * u},${-7 * u} l${4 * u},${7 * u} l${4 * u},${-7 * u}`
    : `M${sx},${sy} H${sx + 45 * u} m${-7 * u},${-4 * u} l${7 * u},${4 * u} l${-7 * u},${4 * u}`;
  return `<clipPath id="${clip}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` +
    `<g clip-path="url(#${clip})" stroke="#6b7280" stroke-width="${0.7 * u}">${tiles}` +
    `<path d="M${x},${sy} H${x + w} M${sx},${y} V${y + h}" fill="none" stroke="#b91c1c" stroke-width="${u}" stroke-dasharray="${12 * u} ${4 * u} ${2 * u} ${4 * u}"/></g>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#111827" stroke-width="${1.2 * u}"/>` +
    `<path d="${arrow}" fill="none" stroke="#111827" stroke-width="${1.5 * u}"/>` +
    `<circle cx="${sx}" cy="${sy}" r="${r}" fill="#fff" stroke="#111827" stroke-width="${u}"/><path d="M${sx},${sy} v${-r} a${r},${r} 0 0 1 ${r},${r} Z M${sx},${sy} v${r} a${r},${r} 0 0 1 ${-r},${-r} Z" fill="#111827"/>` +
    word(x + w / 2, y + h / 2 + 18 * u, `${el.tag} · ${el.data?.tw}×${el.data?.th}`, 10);
}

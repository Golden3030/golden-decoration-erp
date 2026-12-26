// الديكورات والنجارة: كل وحدة قطع بمقاسات (سم)، ومنها الواجهة والمنظور وتفريد القطع
import type { CadElement } from "@/lib/cadTypes";
import type { SheetTable } from "@/lib/sheetData";

export const PART_KINDS: Record<string, string> = { panel: "لوح / تجليد", slats: "شرائح WPC", marble: "رخام / بديل", cabinet: "وحدة تخزين", shelf: "رف", tv: "تلفزيون", led: "إضاءة LED", frame: "برواز بانوه" };
export interface Part { kind: string; name: string; x: number; y: number; w: number; h: number; d: number; material: string; doors: number; shelves: number }

const num = (v?: string | number) => Number(String(v ?? "").replace(",", ".")) || 0;
export const readParts = (el: CadElement): Part[] => {
  try { return JSON.parse(el.data?.parts || "[]"); } catch { return []; }
};
const part = (kind: string, name: string, x: number, y: number, w: number, h: number, d: number, material = "[REV]", doors = 0, shelves = 0): Part =>
  ({ kind, name, x: Math.round(x), y, w: Math.round(w), h, d, material, doors, shelves });

// نقطة بداية مقترحة حسب عرض وارتفاع الحائط، وكل القيم تُعدل
export function presetParts(W: number, H: number): Part[] {
  return [
    part("slats", "تجليد جانبي", 0, 0, W * 0.22, H, 3, "WPC خشبي [REV]"),
    part("marble", "خلفية التلفزيون", W * 0.22, 0, W * 0.56, H, 2, "بديل رخام [REV]"),
    part("panel", "تجليد جانبي", W * 0.78, 0, W * 0.22, H, 2, "قشرة أرو [REV]"),
    part("cabinet", "وحدة سفلية", W * 0.1, 20, W * 0.8, 40, 40, "MDF 18مم [REV]", 4, 0),
    part("tv", "شاشة", W / 2 - 73, 90, 145, 83, 5, "-"),
    part("shelf", "رف", W * 0.8, 110, W * 0.16, 4, 25, "MDF قشرة [REV]"),
    part("led", "إضاءة مخفية", W * 0.22, H - 8, W * 0.56, 2, 2, "3000K [REV]")
  ];
}

// تفريد مبدئي: الجانبان والقرصة والقاعدة والظهر والدرف والأرفف
export function cutList(parts: Part[], t: number): [string, string, number, number, number][] {
  const rows: [string, string, number, number, number][] = [];
  const add = (n: number, name: string, piece: string, a: number, b: number) => { if (n > 0 && a > 0 && b > 0) rows.push([`${n}. ${name}`, piece, +a.toFixed(1), +b.toFixed(1), 1]); };
  const many = (i: number, p: Part, piece: string, a: number, b: number, qty: number) => { if (qty > 0 && a > 0 && b > 0) rows.push([`${i}. ${p.name}`, piece, +a.toFixed(1), +b.toFixed(1), qty]); };
  parts.forEach((p, index) => {
    const i = index + 1;
    if (p.kind === "cabinet") {
      many(i, p, "جانب", p.d, p.h, 2);
      many(i, p, "قرصة / قاعدة", p.w - 2 * t, p.d, 2);
      add(i, p.name, "ظهر", p.w, p.h);
      if (p.doors) many(i, p, "درفة", p.w / p.doors - 0.3, p.h - 0.3, p.doors);
      many(i, p, "رف داخلي", p.w - 2 * t, p.d - 2, p.shelves);
    } else if (p.kind === "slats") many(i, p, "شريحة", 12, p.h, Math.ceil(p.w / 12));
    else if (p.kind !== "tv" && p.kind !== "led") add(i, p.name, p.kind === "shelf" ? "رف" : p.kind === "frame" ? "برواز (محيط)" : "لوح", p.w, p.kind === "shelf" ? p.d : p.h);
  });
  return rows;
}

export function decorTables(units: CadElement[]): SheetTable[] {
  return [{
    title: "جدول وحدات الديكور", headers: ["الرمز", "الفراغ", "العرض سم", "الارتفاع سم", "القطع"], widths: [15, 37, 18, 18, 12],
    rows: units.map((u) => [u.tag!, u.room || "-", Math.round(num(u.size) * 100), num(u.data?.height) || "[REV]", readParts(u).length]), ids: units.map((u) => [u.id])
  }].filter((t) => t.rows.length);
}

const esc = (v: string) => v.replace(/[<>&"]/g, "");
const text = (x: number, y: number, v: string | number, size = 3, fill = "#111") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" direction="${/[\u0600-\u06FF]/.test(String(v)) ? "rtl" : "ltr"}">${esc(String(v))}</text>`;
const FILL: Record<string, string> = { panel: "#d9b98c", slats: "#b7834f", marble: "#e7e5e4", cabinet: "#c9a26b", shelf: "#a8743f", tv: "#1f2937", led: "#fbbf24", frame: "none" };

export interface Outlet { at: number; height: number; label: string }

// الواجهة بالأبعاد + منظور خطي مائل (ليس رندر)
export function decorDrawing(unit: CadElement, outlets: Outlet[]): string {
  const parts = readParts(unit);
  const W = Math.round(num(unit.size) * 100), H = num(unit.data?.height) || 280;
  const k = Math.min(150 / W, 150 / H), ox = 16, oy = 40 + 150;
  const X = (x: number) => ox + x * k, Y = (y: number) => oy - y * k;
  const slats = (p: Part, dx = 0, dy = 0) => p.kind !== "slats" ? "" : Array.from({ length: Math.ceil(p.w / 12) - 1 }, (_, i) => `<line x1="${X(p.x + (i + 1) * 12) + dx}" y1="${Y(p.y) + dy}" x2="${X(p.x + (i + 1) * 12) + dx}" y2="${Y(p.y + p.h) + dy}" stroke="#7c4a21" stroke-width="0.3"/>`).join("");
  const front = parts.map((p, i) => `<rect x="${X(p.x)}" y="${Y(p.y + p.h)}" width="${p.w * k}" height="${p.h * k}" fill="${FILL[p.kind]}" stroke="#111" stroke-width="0.35"/>${slats(p)}` +
    (p.kind === "cabinet" ? Array.from({ length: Math.max(0, p.doors - 1) }, (_, d) => `<line x1="${X(p.x + ((d + 1) * p.w) / p.doors)}" y1="${Y(p.y)}" x2="${X(p.x + ((d + 1) * p.w) / p.doors)}" y2="${Y(p.y + p.h)}" stroke="#111" stroke-width="0.3"/>`).join("") : "") +
    `<circle cx="${X(p.x) + 3}" cy="${Y(p.y + p.h) + 3}" r="2.4" fill="#fff" stroke="#111" stroke-width="0.25"/>${text(X(p.x) + 3, Y(p.y + p.h) + 4, i + 1, 2.6)}`).join("");
  const marks = outlets.map((o) => `<circle cx="${X(o.at * 100)}" cy="${Y(o.height)}" r="2" fill="#fff" stroke="#1d4ed8" stroke-width="0.5"/>${text(X(o.at * 100), Y(o.height) + 5, `${o.label} +${o.height}`, 2.4, "#1d4ed8")}`).join("");
  const dims = `<path d="M${X(0)},${oy + 7} H${X(W)} M${X(0)},${oy + 4} v6 M${X(W)},${oy + 4} v6 M${X(W) + 7},${oy} V${Y(H)} m-3,0 h6 M${X(W) + 4},${oy} h6" stroke="#111" stroke-width="0.3" fill="none"/>` +
    text(X(W / 2), oy + 13, `${W} cm`, 4) + text(X(W) + 14, Y(H / 2), `${H} cm`, 4);
  // المنظور: الأقل عمقاً أولاً
  const k2 = Math.min(78 / W, 100 / H), bx = 196, by = 170;
  const iso = [...parts].sort((a, b) => a.d - b.d).map((p) => {
    const dx = p.d * k2 * 0.6, dy = -p.d * k2 * 0.35;
    const x = bx + p.x * k2 - dx, y = by - (p.y + p.h) * k2 - dy, w = p.w * k2, h = p.h * k2, c = p.kind === "frame" ? "#fff" : FILL[p.kind];
    return `<path d="M${x},${y} l${dx},${dy} h${w} l${-dx},${-dy} Z" fill="${c}" stroke="#111" stroke-width="0.25"/><path d="M${x + w},${y} l${dx},${dy} v${h} l${-dx},${-dy} Z" fill="${c}" stroke="#111" stroke-width="0.25"/><path d="M${x + w},${y} l${dx},${dy} v${h} l${-dx},${-dy} Z" fill="#000" fill-opacity="0.22"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#111" stroke-width="0.25"/>`;
  }).join("");
  return `<svg viewBox="0 0 290 236" font-family="Arial, Tahoma, sans-serif" fill="#111">${front}${marks}${dims}${iso}` +
    text(X(W / 2), 26, `واجهة أمامية ${unit.tag}`, 5) + text(236, 190, "منظور توضيحي (ليس رندر)", 4) + "</svg>";
}

export function decorImages(unit: CadElement): string | null {
  const box = (src: string | undefined, x: number, title: string) => (src ? `<image href="${src}" x="${x}" y="10" width="140" height="200"/>${text(x + 70, 222, title, 5)}` : "");
  if (!unit.data?.ref && !unit.data?.render) return null;
  return `<svg viewBox="0 0 290 236" font-family="Arial, Tahoma, sans-serif">${box(unit.data.ref, 0, "الصورة المرجعية")}${box(unit.data.render, 150, "التصور ثلاثي الأبعاد")}</svg>`;
}

export function renderPrompt(unit: CadElement): string {
  const W = Math.round(num(unit.size) * 100), H = num(unit.data?.height) || 280;
  const lines = readParts(unit).map((p, i) => `${i + 1}. ${p.name} (${p.kind}): ${p.w}x${p.h}x${p.d} cm, ${p.x} cm from left, ${p.y} cm from floor, material: ${p.material}`);
  return `Photorealistic interior 3D render of a wall unit. Match the attached reference image style, materials and colors exactly. Do not add or remove elements.\nWall: ${W} cm wide x ${H} cm high.\nComponents:\n${lines.join("\n")}\nStraight front view, soft warm lighting, realistic shadows.`;
}

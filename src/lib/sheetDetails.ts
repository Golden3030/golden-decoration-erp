// قطاعات نموذجية للجبس بورد (كروكي بدون مقياس). المقاسات من بيانات المشروع، والناقص [REV]
import type { CadElement } from "@/lib/cadTypes";

const esc = (v: string) => v.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

export function ceilingDetailsSvg(elements: CadElement[], materials: Record<string, string>): string {
  const data = (kind: string, key: string) => elements.find((e) => e.kind === kind && e.data?.[key])?.data?.[key] || "[REV]";
  const level = elements.find((e) => e.type === "zone" && e.data?.level)?.data?.level || "[REV]";
  const text = (x: number, y: number, v: string, size = 6, anchor = "middle") => {
    const rtl = /[\u0600-\u06FF]/.test(v);
    return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${rtl && anchor === "start" ? "end" : anchor}" direction="${rtl ? "rtl" : "ltr"}">${esc(v)}</text>`;
  };
  const line = (d: string, w = 1.2, color = "#111") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
  const leader = (x1: number, y1: number, x2: number, y2: number, label: string) => line(`M${x1},${y1} L${x2},${y2} h4`, 0.4) + text(x2 + 6, y2 + 2, label, 5.5, "start");
  // السقف الخرساني وعلاقات التعليق
  const slab = `<rect x="0" y="0" width="120" height="12" fill="url(#slab)" stroke="#111" stroke-width="0.8"/>` + line("M35,12 V60 M80,12 V60", 0.6) + line("M20,60 H95", 0.8, "#6b7280");
  const board = materials.board || "[REV]";
  const frame = materials.frame || "[REV]";

  const detail = (x: number, title: string, body: string) =>
    `<g transform="translate(${x} 20)">${slab}${line("M0,12 V150", 2.5)}${body}${text(70, 170, title, 8)}</g>`;

  const cove = detail(10, "تفصيلة 1: بيت نور / كوف",
    line("M0,95 H45 V75 H52", 3) + line("M45,95 H70", 3) + line("M70,95 H120", 3) +
    `<circle cx="50" cy="90" r="3" fill="#ca8a04"/>` +
    leader(50, 90, 100, 115, "LED") + leader(100, 95, 112, 80, `لوح: ${board}`) + leader(80, 60, 112, 48, `هيكل: ${frame}`) +
    text(35, 110, `العرض: ${data("gy_cove", "width")} مم`) + text(35, 121, `العمق: ${data("gy_cove", "depth")} مم`) + text(35, 138, `CH = ${level}`));

  const pocket = detail(230, "تفصيلة 2: بيت ستارة غاطس",
    line("M0,60 H38 V95 H120", 3) + line("M18,62 v14", 1) + `<circle cx="18" cy="62" r="2.5" fill="#111"/>` +
    line("M16,76 q6,18 0,36 q-6,18 0,30", 0.8, "#6b7280") +
    leader(18, 62, 52, 42, "مجرى الستارة") + leader(90, 95, 104, 115, `لوح: ${board}`) +
    text(60, 135, `العرض: ${data("gy_pocket", "width")} مم`) + text(60, 146, `العمق: ${data("gy_pocket", "depth")} مم`));

  return `<svg viewBox="0 0 440 200" font-family="Arial, Tahoma, sans-serif" fill="#111"><defs><pattern id="slab" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 V5" stroke="#111" stroke-width="0.6"/></pattern></defs>${cove}${pocket}</svg>`;
}

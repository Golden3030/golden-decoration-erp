// تفاصيل الجبس بورد (كروكي بدون مقياس). المقاسات من بيانات المشروع، والناقص [REV]
import type { CadElement } from "@/lib/cadTypes";

export const CEILING_DETAILS = [
  ["DT-1", "قطاع نموذجي للسقف المعلق", "عموم الأسقف"], ["DT-2", "التقاء السقف بالحائط", "محيط الغرف"],
  ["DT-3", "بيت النور Light Cove", "بيوت النور"], ["DT-4", "الكوف / التخفيض", "تغير المنسوب"],
  ["DT-5", "تدعيم الفتحات", "فتحات الصيانة والسبوت"], ["DT-6", "إزاحة الفواصل والمسامير", "تركيب الألواح"],
  ["DT-7", "بيت ستارة غاطس", "أمام الشبابيك"]
];

const esc = (v: string) => v.replace(/[<>&"]/g, "");

export function ceilingDetailsSvg(elements: CadElement[], materials: Record<string, string>): string {
  const data = (kind: string, key: string) => elements.find((e) => e.kind === kind && e.data?.[key])?.data?.[key] || "[REV]";
  const level = elements.find((e) => e.type === "zone" && e.data?.level)?.data?.level || "[REV]";
  const spacing = elements.find((e) => e.type === "zone")?.data?.spacing || "600";
  const t = (x: number, y: number, v: string, size = 2.5) =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" direction="${/[\u0600-\u06FF]/.test(v) ? "rtl" : "ltr"}">${esc(v)}</text>`;
  const p = (d: string, w = 0.35, extra = "") => `<path d="${d}" fill="none" stroke="#111" stroke-width="${w}" ${extra}/>`;
  const slab = `<rect x="6" y="8" width="56" height="7" fill="url(#slab)" stroke="#111" stroke-width="0.3"/>`;
  const board = (d: string) => p(d, 1.4);
  const screw = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="0.7" fill="#111"/>`;
  const wall = `<rect x="4" y="8" width="6" height="62" fill="url(#slab)" stroke="#111" stroke-width="0.3"/>`;

  const bodies: [string, string[]][] = [
    [slab + p("M18,15 V52 M50,15 V52") + p("M8,52 H62", 0.8) + `<rect x="15" y="52" width="6" height="4" fill="#fff" stroke="#111" stroke-width="0.3"/><rect x="47" y="52" width="6" height="4" fill="#fff" stroke="#111" stroke-width="0.3"/>` + board("M8,58 H62") + screw(18, 58) + screw(34, 58) + screw(50, 58),
      [`تعليقة: ${materials.mf4 || "[REV]"}`, `قطاع رئيسي: ${materials.mf2 || "[REV]"}`, `قطاع فرعي كل ${spacing} مم`, `لوح: ${materials.g1 || "[REV]"}`]],
    [wall + p("M10,50 h9 v5 h-9", 0.6) + screw(10, 52.5) + p("M12,50 H62", 0.8) + board("M10,57 H62") + p("M10,56 l3,2", 0.3),
      [`زاوية محيطية: ${materials.mf1 || "[REV]"}`, "تثبيت بفيشر ومسمار", "شريط ومعجون عند الالتقاء"]],
    [slab + wall + p("M30,15 V48 M50,15 V55") + board("M10,62 H24 V52 H28") + board("M36,62 H62") + board("M36,62 V44") + `<circle cx="32" cy="59" r="1.6" fill="#f59e0b"/>`,
      [`عرض ${data("gy_cove", "width")} مم · عمق ${data("gy_cove", "depth")} مم`, "شريط LED مع إمكانية الصيانة", `CH = ${level}`]],
    [slab + p("M20,15 V36 M46,15 V58") + board("M8,38 H34 V60 H62") + p("M34,38 V60", 0.6, 'stroke-dasharray="1.5 1"'),
      ["منسوب أعلى / منسوب أسفل", `CH = ${level}`, "زاوية معدنية عند الحرف"]],
    [p("M8,14 H62 M8,30 H62 M8,52 H62 M8,68 H62", 0.5, 'stroke="#888"') + p("M22,14 V68 M48,14 V68", 0.9) + p("M22,30 H48 M22,52 H48", 0.9) + `<rect x="27" y="33" width="16" height="16" fill="#fff" stroke="#111" stroke-width="0.8"/>` + t(35, 42, "AP"),
      ["تدعيم إضافي حول الفتحة", "لا يعلق حمل ثقيل على اللوح"]],
    [p("M8,14 H62 V68 H8 Z") + p("M8,32 H62 M8,50 H62") + p("M35,14 V32 M22,32 V50 M48,32 V50 M35,50 V68") + [18, 26, 38, 46, 56, 64].map((y) => screw(10, y) + screw(33, y)).join(""),
      ["فواصل متخالفة دون 4 أركان", "مسامير كل 200 مم [REV]", "بعد المسمار عن الحافة [REV]"]],
    [slab + p("M22,15 V34 M52,15 V56") + board("M6,36 H30 V58 H62") + screw(16, 38) + p("M16,39 v8 q5,8 0,16", 0.5),
      [`عرض ${data("gy_pocket", "width")} مم · عمق ${data("gy_pocket", "depth")} مم`, "مجرى الستارة"]]
  ];

  const cells = bodies.map(([body, notes], i) => {
    const x = (i % 4) * 68.5, y = Math.floor(i / 4) * 116;
    return `<g transform="translate(${x} ${y})">${t(34, 4, `${CEILING_DETAILS[i][0]} - ${CEILING_DETAILS[i][1]}`, 3)}${body}${notes.map((n, j) => t(34, 78 + j * 5, n)).join("")}</g>`;
  }).join("");
  return `<svg viewBox="0 0 274 236" font-family="Arial, Tahoma, sans-serif" fill="#111"><defs><pattern id="slab" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2.4" stroke="#555" stroke-width="0.3"/></pattern></defs>${cells}</svg>`;
}

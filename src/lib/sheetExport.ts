// لوحة A3: المسقط يساراً، الجداول ومفتاح الرموز يميناً، والخرطوشة أسفل اللوحة
import type { SheetTable } from "@/lib/sheetData";

export interface LegendItem { label: string; code?: string; glyph?: string; color?: string; dashed?: boolean }

export interface SheetData {
  planSvg: string; // رسم المسقط (CadSheet) بصيغة نص
  logo: string | null;
  heading: string;
  drawingNo: string;
  project: string;
  block: string;
  model: string;
  owner: string;
  revision: string;
  tables: SheetTable[];
  notes: string[];
  legend: LegendItem[];
  metersPerWidth?: number; // عرض صورة المسقط بالمتر
  planW: number;
  planH: number;
  approved: boolean;
  noNorth?: boolean;
  scaleText?: string;
  sections?: { title: string; lines: string[] }[];
}

const INK = "#111";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
const cut = (v: unknown, max: number) => (String(v).length > max ? `${String(v).slice(0, Math.max(1, max - 1))}…` : String(v));

// اتجاه النص حسب محتواه حتى لا تنعكس المقاسات الإنجليزية
const text = (x: number, y: number, v: unknown, size = 3, extra = "", anchor = "middle") => {
  const rtl = /[\u0600-\u06FF]/.test(String(v));
  const a = rtl && anchor === "start" ? "end" : anchor;
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${a}" direction="${rtl ? "rtl" : "ltr"}" ${extra}>${esc(v)}</text>`;
};
const rect = (x: number, y: number, w: number, h: number, fill = "none", sw = 0.2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${INK}" stroke-width="${sw}"/>`;

export function buildSheetSvg(d: SheetData): string {
  const sx = 292, sw = 118; // عمود الجداول
  let out = `<rect width="420" height="297" fill="#fff"/>` + rect(7, 7, 406, 283, "none", 0.6);

  // الجداول: ارتفاع الصف يتقلص حتى يتسع العمود لكل المحتوى
  const blocks = [...(d.sections || []), ...(d.notes.length ? [{ title: "ملاحظات", lines: d.notes }] : [])];
  const rowCount = d.tables.reduce((n, t) => n + t.rows.length + 1, 0);
  const fixed = d.tables.length * 9 + blocks.length * 8 + (d.legend.length ? 8 : 0);
  const units = rowCount + blocks.reduce((n, b) => n + b.lines.length, 0) * 0.8 + Math.ceil(d.legend.length / 2) * 1.05;
  const h = Math.min(5.6, (250 - fixed) / Math.max(1, units));
  const font = Math.min(2.7, h * 0.58);
  let y = 12;
  const title = (value: string) => {
    out += `<text x="${sx + sw}" y="${y + 3.5}" font-size="3.4" font-weight="bold" direction="rtl" text-anchor="start">${esc(value)}</text>`;
    y += 5.5;
  };

  d.tables.forEach((t, i) => {
    title(`${i + 1}. ${t.title}`);
    const widths = t.widths || t.headers.map(() => 100 / t.headers.length);
    [t.headers, ...t.rows].forEach((row, r) => {
      let x = sx + sw; // أول عمود على اليمين
      row.forEach((cell, c) => {
        const w = (widths[c] / 100) * sw;
        x -= w;
        out += rect(x, y, w, h, r === 0 ? "#f1f1f1" : "none", 0.15);
        out += text(x + w / 2, y + h / 2 + font * 0.35, cut(cell, Math.floor(w / (font * 0.52))), font, r === 0 ? 'font-weight="bold"' : "");
      });
      y += h;
    });
    y += 3.5;
  });

  for (const block of blocks) {
    title(block.title);
    block.lines.forEach((note, i) => {
      out += `<text x="${sx + sw}" y="${y + 3}" font-size="${font}" direction="rtl" text-anchor="start">${esc(`${i + 1}. ${cut(note, 85)}`)}</text>`;
      y += h * 0.8;
    });
    y += 2.5;
  }

  if (d.legend.length) {
    title("مفتاح الرموز");
    d.legend.forEach((item, n) => {
      // عمودان لتوفير المساحة
      const right = sx + sw - (n % 2) * (sw / 2);
      const cy = y + h * 0.5 + Math.floor(n / 2) * h * 1.05;
      if (item.glyph) out += `<g transform="translate(${right - 6} ${cy})">${item.glyph}</g>`;
      else if (item.code) out += rect(right - 11, cy - 1.8, 10, 3.6) + text(right - 6, cy + 0.9, item.code, 2.4);
      else out += `<line x1="${right - 11}" y1="${cy}" x2="${right - 1}" y2="${cy}" stroke="${item.color}" stroke-width="1.4" ${item.dashed ? 'stroke-dasharray="2 1.2"' : ""}/>`;
      out += `<text x="${right - 14}" y="${cy + 1}" font-size="${font}" direction="rtl" text-anchor="start">${esc(item.label)}</text>`;
    });
  }

  // المسقط
  const box = { x: 12, y: 12, w: 274, h: 236 };
  let k = Math.min(box.w / d.planW, box.h / d.planH);
  // مع ضبط المقياس نرسم على أقرب مقياس قياسي يتسع في الورقة
  let scale = d.scaleText || "NTS";
  if (d.metersPerWidth) {
    const needed = (d.metersPerWidth * 1000) / (d.planW * k);
    const standard = [20, 25, 50, 60, 75, 100, 125, 150, 200, 250, 500].find((n) => n >= needed * 0.995) || Math.ceil(needed);
    k = (d.metersPerWidth * 1000) / standard / d.planW;
    scale = `1:${standard}`;
  }
  const pw = d.planW * k, ph = d.planH * k;
  const px = box.x + (box.w - pw) / 2, py = box.y + (box.h - ph) / 2;
  out += d.planSvg.replace(/^<svg([^>]*?) class="[^"]*"/, "<svg$1").replace("<svg", `<svg x="${px}" y="${py}" width="${pw}" height="${ph}"`);

  // مقياس الرسم ومقياس خطي وسهم الشمال
  if (d.metersPerWidth) {
    const mm = pw / d.metersPerWidth; // مليمتر على الورق لكل متر
    const meters = Math.min(5, Math.max(1, Math.floor(70 / mm)));
    const bx = 190, by = 254;
    for (let i = 0; i < meters; i++) out += rect(bx + i * mm, by, mm, 1.8, i % 2 ? "#fff" : INK);
    for (let i = 0; i <= meters; i++) out += text(bx + i * mm, by - 1, i === meters ? `${i} m` : i, 2.6);
  }
  if (!d.noNorth) out += `<circle cx="277" cy="252" r="6" fill="none" stroke="${INK}" stroke-width="0.3"/><path d="M277 246.5 L280 256 L277 254 L274 256 Z" fill="${INK}"/>` + text(277, 244.5, "N", 3.2, 'font-weight="bold"');

  // الخرطوشة
  const ty = 264, th = 26;
  out += `<line x1="7" y1="${ty}" x2="413" y2="${ty}" stroke="${INK}" stroke-width="0.6"/>`;
  const cells: [number, string, string, number][] = [
    [72, "Office:", "GOLDEN DECORATION", 4],
    [80, "Project:", d.project, 4],
    [48, "Owner:", d.owner, 3.6],
    [100, "Drawing Title:", d.heading, 3.6],
    [46, "Drawing No.:", d.drawingNo, 4.2],
    [30, "Scale:", scale, 4.2],
    [30, "Sheet:", "A3 Landscape", 3.2]
  ];
  let x = 7;
  cells.forEach(([w, label, value, size], i) => {
    out += rect(x, ty, w, th);
    out += text(x + 2.5, ty + 4.5, label, 2.8, "", "start");
    const shift = i === 0 && d.logo ? 9 : 0;
    if (i === 0) out += `<text x="${x + w / 2 + shift}" y="${ty + 21}" font-size="3" text-anchor="middle" direction="ltr">Tel: 01065282534</text>`;
    out += text(x + w / 2 + shift, ty + 14, cut(value || "-", Math.floor((w - shift) / (size * 0.55))), size, i === 0 || i === 3 ? 'font-weight="bold"' : "");
    if (i === 0 && d.logo) out += `<image href="${d.logo}" x="${x + 3}" y="${ty + 7}" width="16" height="16"/>`;
    if (i === 1) out += `<line x1="${x}" y1="${ty + 18}" x2="${x + w}" y2="${ty + 18}" stroke="${INK}" stroke-width="0.2"/>` + `<text x="${x + w / 2}" y="${ty + 23.5}" font-size="2.8" text-anchor="middle" direction="ltr">Block: ${esc(d.block || "-")} | Model: \u2068${esc(d.model || "-")}\u2069</text>`;
    if (i === 5) out += text(x + w / 2, ty + 21, "(to be verified)", 2.3);
    if (i === 6) out += text(x + w / 2, ty + 21, `Rev. ${d.revision} · ${d.approved ? "APPROVED" : "DRAFT"}`, 2.6, `fill="${d.approved ? "#15803d" : "#b45309"}"`);
    x += w;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" font-family="Arial, Tahoma, sans-serif" fill="${INK}">${out}</svg>`;
}

export async function toDataUrl(src: string): Promise<string> {
  if (src.startsWith("data:")) return src;
  const res = await fetch(src);
  if (!res.ok) throw new Error("تعذر تحميل الصورة.");
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// PNG بعرض 6000 بكسل (حوالي 360 نقطة/بوصة على A3)، مع بديل أصغر للأجهزة المحدودة
export async function renderPng(svg: string, widths = [6000, 4000]): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg.replace("<svg", '<svg width="420mm" height="297mm"')], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    for (const width of widths) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round((width * 297) / 420);
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) return blob;
    }
    throw new Error("المتصفح لم يستطع إنشاء الصورة.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadPng(svg: string, filename: string): Promise<void> {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await renderPng(svg));
  link.download = `${filename}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

// PDF متجهي: كل لوحة صفحة A3 في إطار مستقل (بعيداً عن تنسيقات البرنامج)
export function printSheets(svgs: string[], title: string): void {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return;
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(() => frame.remove(), 60000);
    }, 600);
  };
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:420mm 297mm;margin:0}html,body{margin:0;padding:0}body>svg{display:block;width:420mm;height:296.5mm;break-after:page;-webkit-print-color-adjust:exact;print-color-adjust:exact}body>svg:last-of-type{break-after:auto}</style>${svgs.join("")}`;
  document.body.appendChild(frame);
}

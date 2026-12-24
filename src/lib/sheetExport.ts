// تصميم لوحة A3 احترافية كملف SVG واحد، ومنه تخرج الصورة عالية الدقة والـ PDF
export interface SheetData {
  planSvg: string; // رسم المسقط (CadSheet) بصيغة نص
  logo: string | null;
  heading: string;
  drawingNo: string;
  info: [string, string][];
  table?: { title: string; headers: string[]; rows: (string | number)[][] };
  totals: string[];
  legend: { label: string; color: string; dashed?: boolean }[];
  scaleBar?: number; // عرض صورة المسقط بالمتر
  planW: number;
  planH: number;
  approved: boolean;
}

const NAVY = "#0b1f3a";
const GOLD = "#b8912f";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
const cut = (v: unknown, max: number) => (String(v).length > max ? `${String(v).slice(0, max - 1)}…` : String(v));

const text = (x: number, y: number, v: unknown, size = 3, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" direction="rtl" ${extra}>${esc(v)}</text>`;
const rect = (x: number, y: number, w: number, h: number, fill = "none", stroke = NAVY, sw = 0.25) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;

export function buildSheetSvg(d: SheetData): string {
  // العمود الأيمن: الخرطوشة والجداول
  const sx = 302, sw = 110, mid = sx + sw / 2;
  let out = rect(0, 0, 420, 297, "#fff", "none") + rect(5, 5, 410, 287, "none", NAVY, 0.9) + rect(8, 8, 404, 281);
  out += rect(sx, 8, sw, 281);

  // الشعار واسم المكتب
  out += rect(sx, 8, sw, 34, NAVY);
  if (d.logo) out += `<rect x="${sx + sw - 31}" y="11" width="28" height="28" rx="2" fill="#fff"/><image href="${d.logo}" x="${sx + sw - 30}" y="12" width="26" height="26"/>`;
  out += text(sx + 40, 23, "GOLDEN DECORATION", 6, `fill="${GOLD}" font-weight="bold" style="direction:ltr"`);
  out += text(sx + 40, 31, "المكتب الفني للتصميم والتنفيذ", 3.6, 'fill="#fff"');

  let y = 42;
  for (const [label, value] of d.info) {
    out += rect(sx + sw - 30, y, 30, 7, "#eef1f6") + rect(sx, y, sw - 30, 7);
    out += text(sx + sw - 15, y + 4.8, label, 3, `fill="${NAVY}" font-weight="bold"`) + text(sx + (sw - 30) / 2, y + 4.8, cut(value || "-", 46), 3);
    y += 7;
  }

  // جدول البنود: ارتفاع الصف يتقلص مع كثرة البنود
  const bottom = 236; // بداية المفتاح
  if (d.table?.rows.length) {
    y += 4;
    out += rect(sx, y, sw, 7, NAVY) + text(mid, y + 4.8, d.table.title, 3.4, 'fill="#fff" font-weight="bold"');
    y += 7;
    const widths = d.table.headers.length === 3 ? [55, 35, 20] : [20, 45, 17, 14, 14];
    const rows = [d.table.headers, ...d.table.rows];
    const h = Math.min(6.5, (bottom - y - d.totals.length * 5 - 2) / rows.length);
    const font = Math.min(2.8, h * 0.55);
    rows.forEach((row, r) => {
      let x = sx + sw;
      row.forEach((cell, c) => {
        const w = widths[c] ?? 14;
        x -= w;
        out += rect(x, y, w, h, r === 0 ? "#eef1f6" : "none", NAVY, 0.15) + text(x + w / 2, y + h / 2 + font * 0.35, cut(cell, Math.floor((widths[c] ?? 14) / 1.4)), font, r === 0 ? 'font-weight="bold"' : "");
      });
      y += h;
    });
    for (const total of d.totals) {
      y += 5;
      out += text(mid, y, total, 3.2, `fill="${NAVY}" font-weight="bold"`);
    }
  }

  // مفتاح الرموز
  const ly = bottom;
  if (d.legend.length) out += rect(sx, ly, sw, 6, "#eef1f6") + text(mid, ly + 4.2, "مفتاح الرموز", 3.2, 'font-weight="bold"');
  d.legend.forEach((l, i) => {
    const x = sx + sw - 4 - (i % 2) * 54;
    const yy = ly + 11 + Math.floor(i / 2) * 6;
    out += `<line x1="${x - 12}" y1="${yy}" x2="${x}" y2="${yy}" stroke="${l.color}" stroke-width="2.4" ${l.dashed ? 'stroke-dasharray="2.5 1.5"' : ""}/>`;
    out += `<text x="${x - 14}" y="${yy + 1}" font-size="2.8" direction="rtl" text-anchor="start">${esc(l.label)}</text>`;
  });

  // التوقيعات ورقم اللوحة
  ["إعداد", "مراجعة", "اعتماد العميل"].forEach((label, i) => {
    const x = sx + sw - (i + 1) * (sw / 3);
    out += rect(x, 258, sw / 3, 16) + text(x + sw / 6, 262.5, label, 3, `fill="${NAVY}" font-weight="bold"`);
  });
  out += rect(sx, 274, sw, 15, NAVY) + text(mid, 284, d.drawingNo, 7, `fill="${GOLD}" font-weight="bold" style="direction:ltr"`);

  // عنوان اللوحة ومساحة المسقط
  out += rect(8, 274, sx - 8, 15, "#eef1f6") + text(155, 283.5, d.heading, 6, `fill="${NAVY}" font-weight="bold"`);
  out += text(35, 283, d.approved ? "معتمد للتنفيذ" : "مسودة للمراجعة", 3.6, `fill="${d.approved ? "#15803d" : "#b45309"}" font-weight="bold"`);
  const box = { x: 14, y: 14, w: sx - 26, h: 250 };
  const k = Math.min(box.w / d.planW, box.h / d.planH);
  const pw = d.planW * k, ph = d.planH * k;
  const px = box.x + (box.w - pw) / 2, py = box.y + (box.h - ph) / 2;
  out += d.planSvg.replace(/^<svg([^>]*?) class="[^"]*"/, "<svg$1").replace("<svg", `<svg x="${px}" y="${py}" width="${pw}" height="${ph}"`);

  // مقياس رسم خطي (صحيح مهما كان حجم الطباعة)
  if (d.scaleBar) {
    const mm = pw / d.scaleBar; // مليمتر على الورق لكل متر
    const meters = [5, 2, 1, 0.5].find((m) => m * mm <= 60) || 0.5;
    const bx = 14, by = 268;
    out += rect(bx, by, (meters * mm) / 2, 2, NAVY) + rect(bx + (meters * mm) / 2, by, (meters * mm) / 2, 2);
    out += text(bx, by - 1, "0", 2.8) + text(bx + meters * mm, by - 1, `${meters} م`, 2.8);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" font-family="Tahoma, Arial, sans-serif" fill="#111">${out}</svg>`;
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
export async function downloadPng(svg: string, filename: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([svg.replace("<svg", '<svg width="420mm" height="297mm"')], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    for (const width of [6000, 4000]) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round((width * 297) / 420);
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) continue;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${filename}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      return;
    }
    throw new Error("المتصفح لم يستطع إنشاء الصورة.");
  } finally {
    URL.revokeObjectURL(url);
  }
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

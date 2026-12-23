// بنود التعديل المعماري: برومت Gemini، قراءة الرد، وكشف التعارضات (بدون أي API)
export type ArcKind = "demolition" | "new" | "door" | "window";

export interface ArcItem {
  id: string;
  tag: string;
  kind: ArcKind;
  location: string;
  written?: number; // الطول المذكور في الملاحظات (م)
}

export const ARC_KINDS: Record<ArcKind, { label: string; prefix: string }> = {
  demolition: { label: "هدم", prefix: "هـ" },
  new: { label: "بناء", prefix: "ب" },
  door: { label: "باب", prefix: "ف" },
  window: { label: "شباك", prefix: "ف" }
};

export function addItem(items: ArcItem[], kind: ArcKind, location = "", written?: number): ArcItem[] {
  const { prefix } = ARC_KINDS[kind];
  const last = Math.max(0, ...items.filter((i) => i.tag.startsWith(prefix)).map((i) => Number(i.tag.slice(prefix.length))));
  const id = `${Date.now()}-${items.length}`;
  return [...items, { id, tag: `${prefix}${last + 1}`, kind, location, written }];
}

export function buildGeminiPrompt(notes: string): string {
  return `أنت مهندس مكتب فني. من ملاحظات التعديل التالية (ومن صورة المسقط المرفقة لفهم أسماء الفراغات فقط) استخرج بنود الهدم والبناء والأبواب والشبابيك.
لا تضف أي تعديل غير مكتوب، ولا تخمن أي طول: اكتب null لو الطول غير مذكور.
أعد JSON فقط:
{"items":[{"type":"demolition | new | door | window","location":"وصف مكان قصير","length_m":1.2}],"unclear":["أي ملاحظة غير واضحة"]}

ملاحظات التعديل:
${notes || "(اكتب الملاحظات هنا)"}`;
}

const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".");

function lineKind(line: string): ArcKind | null {
  const demolish = /هدم|[إا]زال[ةه]|شيل/.test(line);
  const build = /بناء|[إا]نشاء|قاطوع|حا[ئي]ط جديد/.test(line);
  const opening: ArcKind | null = /باب/.test(line) ? "door" : /شباك|نافذ[ةه]/.test(line) ? "window" : null;
  if ((demolish && build) || (opening && (demolish || build))) return null; // سطر يحتمل أكثر من بند
  return opening || (demolish ? "demolition" : build ? "new" : null);
}

// يقبل JSON من Gemini، أو نصاً عادياً سطراً لكل بند
export function parseItems(text: string, existing: ArcItem[]): { items: ArcItem[]; skipped: string[] } {
  let items = existing;
  const skipped: string[] = [];
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  try {
    const data = JSON.parse(json);
    if (!Array.isArray(data.items)) throw new Error("no items");
    for (const row of data.items) {
      if (row?.type in ARC_KINDS) {
        const length = Number(row.length_m);
        items = addItem(items, row.type, String(row.location || ""), length > 0 ? length : undefined);
      } else skipped.push(JSON.stringify(row));
    }
    if (Array.isArray(data.unclear)) skipped.push(...data.unclear.map(String));
  } catch {
    for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const kind = lineKind(line);
      if (!kind) {
        skipped.push(line);
        continue;
      }
      const match = toLatin(line).match(/(\d+(?:[.,]\d+)?)\s*(سم|متر|m(?![a-z²2])|م(?![\u0600-\u06FF²2]))/i);
      const value = match ? Number(match[1].replace(",", ".")) / (match[2] === "سم" ? 100 : 1) : undefined;
      items = addItem(items, kind, line, value);
    }
  }
  return { items, skipped };
}

export function findConflicts(items: ArcItem[], measured: (item: ArcItem) => number | null | undefined): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const length = measured(item); // undefined = لم يُرسم، null = لا يوجد مقياس
    if (length === undefined) issues.push(`${item.tag}: لم يُرسم على المسقط بعد.`);
    else if (length !== null && item.written && Math.abs(length - item.written) > Math.max(0.1, item.written * 0.07)) {
      issues.push(`${item.tag}: المرسوم ${length.toFixed(2)} م والمكتوب ${item.written} م.`);
    }
    const key = `${item.kind}|${item.location.trim()}`;
    if (item.location.trim() && seen.has(key)) issues.push(`${item.tag}: بند مكرر.`);
    seen.add(key);
  }
  return issues;
}

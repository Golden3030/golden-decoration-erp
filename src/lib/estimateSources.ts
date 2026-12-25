// المقايسة بمصدر واحد لكل قسم، عشان نفس الشغل مايتحسبش مرتين. البنود اليدوية بتدخل دايماً.
export type EstimateSource = "tabs" | "takeoff" | "design";
export const SOURCE_LABELS: Record<EstimateSource, string> = { tabs: "تابات التشطيب", takeoff: "حصر الكميات", design: "تصميم الوحدة" };
const ORDER: EstimateSource[] = ["tabs", "takeoff", "design"]; // الافتراضي: أول مصدر موجود بالترتيب ده

interface Item { id: string; category: string; quantity: number; unitPrice: number; laborCost: number }

export const sourceOf = (id: string): EstimateSource | null =>
  id.startsWith("gen-quickbom-") ? "takeoff" : id.startsWith("gen-unitdesign-") ? "design" : id.startsWith("gen-") ? "tabs" : null;

export interface CategorySources { category: string; chosen: EstimateSource; totals: Partial<Record<EstimateSource, number>> }

export function applySources<T extends Item>(items: T[], choice: Record<string, string> = {}): { items: T[]; categories: CategorySources[] } {
  const totals = new Map<string, Partial<Record<EstimateSource, number>>>();
  for (const i of items) {
    const s = sourceOf(i.id);
    if (!s) continue;
    const t = totals.get(i.category) ?? {};
    t[s] = (t[s] ?? 0) + Number(i.quantity || 0) * Number(i.unitPrice || 0) + Number(i.laborCost || 0);
    totals.set(i.category, t);
  }
  const categories = [...totals].map(([category, t]) => {
    const picked = choice[category] as EstimateSource;
    return { category, totals: t, chosen: t[picked] !== undefined ? picked : ORDER.find((s) => t[s] !== undefined)! };
  });
  const chosen = new Map(categories.map((c) => [c.category, c.chosen]));
  return {
    items: items.filter((i) => { const s = sourceOf(i.id); return !s || chosen.get(i.category) === s; }),
    categories: categories.filter((c) => Object.keys(c.totals).length > 1),
  };
}

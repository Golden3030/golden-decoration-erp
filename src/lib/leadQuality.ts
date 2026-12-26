// الدرجة من 100: سعر المتر (لحد 40) + الشقة جاهزة (35) + عميل جاد (25)
export const PRICE_TIERS = [
  { min: 8000, label: "ألترا سوبر لوكس", points: 40 },
  { min: 7000, label: "فوق المتوسط", points: 35 },
  { min: 5000, label: "متوسط", points: 30 },
  { min: 4000, label: "اقتصادي", points: 20 },
  { min: 0, label: "أقل من سعرنا", points: 0 },
];

export interface QualityInput { area_m2?: number | string | null; budget?: number | string | null; unit_received?: boolean | null; qualified?: boolean | null }

// من غير مساحة وميزانية العميل "لسه متقيمش"، مش ضعيف
export function leadQuality(l: QualityInput): { score: number; tier: string; perMeter: number } | null {
  const area = Number(l.area_m2), budget = Number(l.budget);
  if (!(area > 0 && budget > 0)) return null;
  const perMeter = budget / area;
  const tier = PRICE_TIERS.find((t) => perMeter >= t.min)!;
  return { score: tier.points + (l.unit_received ? 35 : 0) + (l.qualified ? 25 : 0), tier: tier.label, perMeter };
}

export const qualityLabel = (score: number) => (score >= 70 ? "عالية" : score >= 40 ? "متوسطة" : "ضعيفة");

export function averageQuality(leads: QualityInput[]): { score: number; rated: number } | null {
  const scores = leads.flatMap((l) => leadQuality(l)?.score ?? []);
  return scores.length ? { score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), rated: scores.length } : null;
}

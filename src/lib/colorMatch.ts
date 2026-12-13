// مطابقة لون المقترح بأقرب ألوان حقيقية في كتالوج الدهانات (فرق اللون في فراغ CIELAB، معيار CIE76).
// كود بحت بدون اتصال بقاعدة بيانات. الترتيب ثابت: لنفس المدخلات نفس النتيجة.
import { hexToRgb } from "./colorAdvisor";

export interface Lab { l: number; a: number; b: number }

// sRGB → XYZ (D65) → Lab
export function hexToLab(hex: string): Lab {
  const { r, g, b } = hexToRgb(hex);
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
  const y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
  const z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function deltaE76(p: Lab, q: Lab): number {
  return Math.sqrt((p.l - q.l) ** 2 + (p.a - q.a) ** 2 + (p.b - q.b) ** 2);
}

export type MatchQuality = "exact" | "very_close" | "close" | "far";

// حدود الفرق المحسوس: أقل من 2.3 بالكاد يتفرّق، وبعد 12 فرق واضح
export function matchQuality(de: number): MatchQuality {
  if (de <= 2.3) return "exact";
  if (de <= 6) return "very_close";
  if (de <= 12) return "close";
  return "far";
}

export interface ColorMatch<T> { item: T; deltaE: number; quality: MatchQuality }

// أقرب عناصر الكتالوج للون المطلوب (الأقرب أولاً). التعادل بيتحسم بترتيب العناصر الأصلي
export function findNearestColors<T extends { hex: string }>(targetHex: string, items: T[], limit = 3): ColorMatch<T>[] {
  const target = hexToLab(targetHex);
  return items
    .map((item, index) => ({ item, index, deltaE: deltaE76(target, hexToLab(item.hex)) }))
    .sort((p, q) => p.deltaE - q.deltaE || p.index - q.index)
    .slice(0, Math.max(0, limit))
    .map(({ item, deltaE }) => ({ item, deltaE, quality: matchQuality(deltaE) }));
}
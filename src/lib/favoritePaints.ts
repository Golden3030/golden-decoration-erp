// الألوان المفضلة للعميل من كتالوج الدهانات: بنحفظ هوية اللون (الكود والاسم) مع الـ HEX.
// favoriteColors (نص HEX) هو المصدر اللي محرك الألوان بيقراه، و favoritePaints بيوصف الألوان المسجلة منه. كود بحت.
import { normalizeHex } from "./colorAdvisor";

export const FAVORITES_MAX = 10;

export interface FavoritePaint {
  paint_id: string;
  brand: string;
  color_code: string;
  color_name: string;
  hex: string;
}

export interface FavoriteSelection { hexes: string[]; paints: FavoritePaint[] }

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

// تنقية القيمة المخزنة في القاعدة (jsonb)
export function normalizeFavoritePaints(raw: unknown): FavoritePaint[] {
  if (!Array.isArray(raw)) return [];
  const out: FavoritePaint[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const hex = typeof r.hex === "string" ? normalizeHex(r.hex) : null;
    const id = str(r.paint_id, 60);
    if (!hex || !id || out.some((p) => p.paint_id === id)) continue;
    out.push({ paint_id: id, brand: str(r.brand, 100), color_code: str(r.color_code, 60), color_name: str(r.color_name, 100), hex });
    if (out.length >= FAVORITES_MAX) break;
  }
  return out;
}

export function addFavoritePaint(sel: FavoriteSelection, paint: FavoritePaint): FavoriteSelection {
  if (sel.paints.some((p) => p.paint_id === paint.paint_id)) return sel;
  const known = sel.hexes.includes(paint.hex);
  if (!known && sel.hexes.length >= FAVORITES_MAX) return sel;
  if (sel.paints.length >= FAVORITES_MAX) return sel;
  return { hexes: known ? sel.hexes : [...sel.hexes, paint.hex], paints: [...sel.paints, paint] };
}

export function removeFavoritePaint(sel: FavoriteSelection, paintId: string): FavoriteSelection {
  const gone = sel.paints.find((p) => p.paint_id === paintId);
  if (!gone) return sel;
  const paints = sel.paints.filter((p) => p.paint_id !== paintId);
  const stillUsed = paints.some((p) => p.hex === gone.hex);
  return { hexes: stillUsed ? sel.hexes : sel.hexes.filter((h) => h !== gone.hex), paints };
}

// ألوان HEX محفوظة ومش من الكتالوج (بيانات قديمة أو اقتراح الذكاء الاصطناعي)
export function unregisteredHexes(sel: FavoriteSelection): string[] {
  return sel.hexes.filter((h) => !sel.paints.some((p) => p.hex === h));
}
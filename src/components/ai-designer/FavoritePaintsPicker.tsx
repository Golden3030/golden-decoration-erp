"use client";

// قايمة اختيار الألوان المفضلة من كتالوج الدهانات (بحث بالاسم أو الكود، واختيار أكتر من لون).
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { INPUT_CLASS, Swatch } from "./fields";
import { listPaintColors } from "@/lib/paintCatalogApi";
import { paintDisplayName, type PaintColorRow } from "@/lib/paintCatalog";
import { DesignApiError } from "@/lib/designProjectsApi";
import { ERRORS } from "@/lib/designerLabels";
import {
  FAVORITES_MAX, addFavoritePaint, removeFavoritePaint, unregisteredHexes, type FavoriteSelection,
} from "@/lib/favoritePaints";

interface Props {
  value: FavoriteSelection;
  onChange: (next: FavoriteSelection) => void;
  error?: string;
}

export default function FavoritePaintsPicker({ value, onChange, error }: Props) {
  const [catalog, setCatalog] = useState<PaintColorRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listPaintColors()
      .then((rows) => { if (!cancelled) setCatalog(rows); })
      .catch((e) => {
        if (cancelled) return;
        setCatalog([]);
        setLoadError(e instanceof DesignApiError ? e.message : ERRORS.generic);
      });
    return () => { cancelled = true; };
  }, []);

  const q = query.trim().toLowerCase();
  const options = (catalog ?? [])
    .filter((p) => !value.paints.some((s) => s.paint_id === p.id))
    .filter((p) => !q || [p.color_code, p.color_name_ar ?? "", p.color_name_en ?? "", p.color_family ?? "", p.brand].some((v) => v.toLowerCase().includes(q)))
    .slice(0, 60);
  const full = value.hexes.length >= FAVORITES_MAX;
  const others = unregisteredHexes(value);

  return (
    <div className="col-span-2 space-y-2">
      <span className="block text-[11px] font-bold text-[#F0E6D2]/80">ألوان يفضلها العميل</span>

      {(value.paints.length > 0 || others.length > 0) && (
        <ul className="flex flex-wrap gap-2">
          {value.paints.map((p) => (
            <li key={p.paint_id} className="inline-flex items-center gap-2 rounded-xl border border-[#243556] bg-[#020B1C] py-1.5 px-2 text-[11px] font-bold text-[#F0E6D2]">
              <Swatch hex={p.hex} size={18} />
              <span>{p.color_name} <span dir="ltr">{p.color_code}</span></span>
              <button type="button" aria-label={`إزالة ${p.color_name}`} onClick={() => onChange(removeFavoritePaint(value, p.paint_id))} className="cursor-pointer text-gray-400 hover:text-rose-400"><X size={13} /></button>
            </li>
          ))}
          {others.map((h) => (
            <li key={h} className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#243556] py-1.5 px-2 text-[11px] text-gray-300">
              <Swatch hex={h} size={18} />
              <span>غير مسجل <span dir="ltr">{h}</span></span>
              <button type="button" aria-label={`إزالة ${h}`} onClick={() => onChange({ ...value, hexes: value.hexes.filter((x) => x !== h) })} className="cursor-pointer text-gray-400 hover:text-rose-400"><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}

      <div
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
      >
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="favorite-paints-list"
          aria-label="ابحث عن لون بالاسم أو الكود"
          value={query}
          disabled={full}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          placeholder={full ? `الحد الأقصى ${FAVORITES_MAX} ألوان` : "ابحث بالاسم أو الكود واختار"}
          className={INPUT_CLASS + " cursor-pointer"}
        />
        {open && !full && (
          <ul id="favorite-paints-list" role="listbox" className="mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#D4AF37]/40 bg-[#020B1C]">
            {catalog === null && <li className="p-3 text-[11px] text-gray-400">جاري التحميل...</li>}
            {catalog !== null && options.length === 0 && (
              <li className="p-3 text-[11px] text-gray-400">{catalog.length === 0 ? "كتالوج الدهانات فاضي. استورد الشيت من تاب الخامات." : "مفيش لون بالاسم أو الكود ده."}</li>
            )}
            {options.map((p) => (
              <li key={p.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(addFavoritePaint(value, { paint_id: p.id, brand: p.brand, color_code: p.color_code, color_name: paintDisplayName(p), hex: p.hex }));
                    setQuery("");
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-right text-[11px] text-[#F0E6D2] cursor-pointer hover:bg-[#D4AF37]/10 focus:bg-[#D4AF37]/10"
                >
                  <Swatch hex={p.hex} size={22} />
                  <span className="font-bold">{paintDisplayName(p)}</span>
                  <span dir="ltr" className="text-gray-400">{p.color_code}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {loadError && <p className="text-[11px] font-bold text-rose-400">{loadError}</p>}
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}
    </div>
  );
}
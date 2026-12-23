"use client";

// اختيار دهان واحد من كتالوج الشركة (ألوان العميل المفضلة بتظهر الأول).
import { useState } from "react";
import { X } from "lucide-react";
import { INPUT_CLASS, Swatch } from "./fields";
import { paintDisplayName, type PaintColorRow } from "@/lib/paintCatalog";
import type { FavoritePaint } from "@/lib/favoritePaints";
import { paintLabel } from "@/lib/unitDesign";

interface Props {
  label: string;
  value: FavoritePaint | null;
  catalog: PaintColorRow[];
  favorites: FavoritePaint[];
  suggestionHex?: string | null;
  onChange: (p: FavoritePaint | null) => void;
}

export default function PaintPick({ label, value, catalog, favorites, suggestionHex, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const favIds = new Set(favorites.map((f) => f.paint_id));
  const options = catalog
    .filter((p) => !q || [p.color_code, p.color_name_ar ?? "", p.color_name_en ?? "", p.color_family ?? ""].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => Number(favIds.has(b.id)) - Number(favIds.has(a.id)))
    .slice(0, 60);

  return (
    <div className="col-span-2 space-y-1.5"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <span className="block text-[11px] font-bold text-[#F0E6D2]/80">{label}</span>
      {value ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#243556] bg-[#020B1C] p-2 text-[11px] font-bold text-[#F0E6D2]">
          <Swatch hex={value.hex} size={24} />
          <span className="flex-1">{paintLabel(value)}</span>
          <button type="button" aria-label="إزالة اللون" onClick={() => onChange(null)} className="cursor-pointer text-rose-400 p-1"><X size={14} /></button>
        </div>
      ) : suggestionHex ? (
        <div className="flex items-center gap-2 text-[11px] text-gray-400"><Swatch hex={suggestionHex} size={24} /> درجة مقترحة من لون الحوائط <span dir="ltr">{suggestionHex}</span></div>
      ) : null}
      <input type="text" aria-label={label} value={query} className={INPUT_CLASS + " cursor-pointer"}
        placeholder="ابحث بالاسم أو الكود" onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} />
      {open && (
        <ul className="max-h-52 overflow-y-auto rounded-xl border border-[#D4AF37]/40 bg-[#020B1C]">
          {options.length === 0 && <li className="p-3 text-[11px] text-gray-400">مفيش لون. استورد الكتالوج من تبويب «الخامات».</li>}
          {options.map((p) => (
            <li key={p.id}>
              <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-right text-[11px] text-[#F0E6D2] cursor-pointer hover:bg-[#D4AF37]/10"
                onClick={() => { onChange({ paint_id: p.id, brand: p.brand, color_code: p.color_code, color_name: paintDisplayName(p), hex: p.hex }); setOpen(false); setQuery(""); }}>
                <Swatch hex={p.hex} size={20} />
                <span className="font-bold">{paintDisplayName(p)}</span>
                <span dir="ltr" className="text-gray-400">{p.color_code}</span>
                {favIds.has(p.id) && <span className="text-[#D4AF37] mr-auto">مفضل</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
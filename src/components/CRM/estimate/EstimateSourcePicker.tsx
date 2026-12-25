"use client";

// بيظهر للأقسام اللي ليها أكتر من مصدر: اللي تختاره بس هو اللي يدخل إجمالي المقايسة.
import { SOURCE_LABELS, type CategorySources, type EstimateSource } from "@/lib/estimateSources";

const CATEGORY_LABELS: Record<string, string> = { ceiling: "الأسقف", flooring: "الأرضيات", doors: "الأبواب", electricity: "الكهرباء", decorations: "الديكورات", painting: "الدهانات" };

export default function EstimateSourcePicker({ categories, onChoose }: { categories: CategorySources[]; onChoose: (category: string, source: string) => void }) {
  if (categories.length === 0) return null;
  return (
    <div className="space-y-3 rounded-2xl border border-[#D4AF37]/50 bg-[#07132a] p-4">
      <p className="text-sm font-black text-[#D4AF37]">مصدر كل قسم</p>
      <p className="text-[11px] text-gray-400">الأقسام دي محسوبة في أكتر من مكان. المختار بس هو اللي بيدخل الإجمالي.</p>
      {categories.map((c) => (
        <label key={c.category} className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#F0E6D2]">
          <span>{CATEGORY_LABELS[c.category] ?? c.category}</span>
          <select value={c.chosen} onChange={(e) => onChoose(c.category, e.target.value)} className="cursor-pointer rounded-lg border border-[#243556] bg-[#020B1C] px-2 py-2 text-[11px] text-[#F0E6D2]">
            {(Object.keys(c.totals) as EstimateSource[]).map((s) => (
              <option key={s} value={s}>{SOURCE_LABELS[s]}: {Math.round(c.totals[s]!).toLocaleString("en-US")} ج</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

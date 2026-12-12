"use client";

// تبويب «الطراز»: مكتبة الطرازات. الطراز بيضبط التشبّع والإضاءة بس، وعلاقات الألوان بتفضل من لون الأرضية.
import { Check } from "lucide-react";
import { Card, Swatch } from "./fields";
import { DESIGN_STYLES, findStyle } from "@/lib/designStyles";

interface Props {
  styleKey: string;
  onChange: (key: string) => void;
}

export default function StyleTab({ styleKey, onChange }: Props) {
  const selected = findStyle(styleKey);
  return (
    <div className="space-y-4">
      <Card
        title="اختيار الطراز"
        hint="الطراز بيضبط درجات الألوان (تشبّع وإضاءة) بس، أما العلاقات بين الألوان فبتتبني على لون الأرضية. لو ماخترتش طراز بيتستخدم مودرن."
      >
        <div className="grid grid-cols-2 gap-3">
          {DESIGN_STYLES.map((s) => {
            const active = s.key === styleKey;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => onChange(active ? "" : s.key)}
                aria-pressed={active}
                className={`relative text-right rounded-xl border-2 p-3 space-y-2 cursor-pointer transition-all ${
                  active
                    ? "bg-gradient-to-b from-[#0c1e3d] to-[#040e20] border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.3)]"
                    : "bg-[#020B1C] border-[#243556] hover:border-[#D4AF37]/60"
                }`}
              >
                {active && <Check size={14} className="absolute top-2 left-2 text-[#D4AF37]" />}
                <div className="text-xs font-black text-[#D4AF37]">{s.nameAr}</div>
                <div className="text-[10px] text-gray-500" dir="ltr">{s.nameEn}</div>
                <div className="flex gap-1">
                  {s.typicalColors.map((c) => <Swatch key={c} hex={c} size={18} />)}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {selected && (
        <Card title={`${selected.nameAr} (${selected.nameEn})`}>
          <p className="text-xs text-[#F0E6D2] leading-relaxed">{selected.description}</p>
          <dl className="space-y-3 text-xs">
            <div>
              <dt className="font-black text-[#D4AF37] mb-1">الخصائص</dt>
              <dd className="flex flex-wrap gap-1.5">
                {selected.traits.map((t) => (
                  <span key={t} className="px-2 py-1 rounded-lg bg-[#020B1C] border border-[#243556] text-[#F0E6D2]">{t}</span>
                ))}
              </dd>
            </div>
            <div>
              <dt className="font-black text-[#D4AF37] mb-1">الألوان الشائعة</dt>
              <dd className="flex flex-wrap gap-2">
                {selected.typicalColors.map((c) => (
                  <span key={c} className="inline-flex items-center gap-1 font-mono text-[10px] text-gray-300" dir="ltr"><Swatch hex={c} size={20} /> {c}</span>
                ))}
              </dd>
            </div>
            <div>
              <dt className="font-black text-[#D4AF37] mb-1">الخامات المناسبة</dt>
              <dd className="text-gray-300 leading-relaxed">{selected.materials.join("، ")}</dd>
            </div>
            <div>
              <dt className="font-black text-[#D4AF37] mb-1">الأثاث المناسب</dt>
              <dd className="text-gray-300 leading-relaxed">{selected.furniture.join("، ")}</dd>
            </div>
            <div>
              <dt className="font-black text-[#D4AF37] mb-1">الإضاءة</dt>
              <dd className="text-gray-300 leading-relaxed">{selected.lighting}</dd>
            </div>
          </dl>
          <p className="text-[10px] text-gray-500">الصور المرجعية للطرازات وإضافة طرازات جديدة من لوحة الإدارة هتتضاف في مرحلة لاحقة.</p>
        </Card>
      )}
    </div>
  );
}
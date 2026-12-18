"use client";

// تبويب «بيانات المشروع»: بيانات الوحدة، لون الأرضية (نقطة البداية)، الإضاءة، وتفضيلات العميل.
import { useState } from "react";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import AiPreferencesCard from "./AiPreferencesCard";
import { Card, ColorField, Field, NumberInput, SelectInput, SwatchRow, TextInput, INPUT_CLASS } from "./fields";
import { parseColorList, type DesignProjectForm, type FormErrors } from "@/lib/designProjectsLogic";
import type { CustomerOption } from "@/lib/designProjectsApi";
import type { LinkedProject } from "@/lib/designAutofill";
import { DESIGN_STYLES, STYLE_LABEL_MAX } from "@/lib/designStyles";
import {
  LIGHT_LEVEL_LABELS, LUXURY_LEVEL_LABELS, ORIENTATION_OPTIONS, UNIT_CONDITION_LABELS, UNIT_TYPE_LABELS, WINDOW_SIZE_LABELS,
} from "@/lib/designerLabels";

const toOptions = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));
const STYLE_CUSTOM = "__custom__";
const STYLE_OPTIONS = [...DESIGN_STYLES.map((s) => ({ value: s.key as string, label: `${s.nameAr} (${s.nameEn})` })), { value: STYLE_CUSTOM, label: "طراز آخر (اكتب اسمه)" }];
const ORIENTATIONS = ORIENTATION_OPTIONS.map((o) => ({ value: o, label: o }));

interface Props {
  form: DesignProjectForm;
  errors: FormErrors;
  customers: CustomerOption[];
  customersError: string | null;
  customerProjects: LinkedProject[]; // مشاريع العميل المختار في النظام
  projectsError: string | null;
  autoFillNote: string | null; // رسالة بعد التعبئة التلقائية
  designProjectId: string | null; // رقم مشروع التصميم المحفوظ (لتسجيل استخدام الذكاء الاصطناعي)
  onCustomerChange: (customerId: string) => void;
  onProjectChange: (projectId: string) => void;
  onChange: (patch: Partial<DesignProjectForm>) => void;
}

export default function ProjectDataTab({
  form, errors, customers, customersError, customerProjects, projectsError, autoFillNote, designProjectId,
  onCustomerChange, onProjectChange, onChange,
}: Props) {
  // الطراز: مفتاح من المكتبة أو اسم حر (زي «مودرن شيك»). الاسم الحر بيظهر في البرومت واللوحة
  const isLibraryStyle = DESIGN_STYLES.some((s) => s.key === form.styleKey);
  const [customStyle, setCustomStyle] = useState(() => form.styleKey.trim() !== "" && !isLibraryStyle);
  const styleIsCustom = customStyle && !isLibraryStyle;
  const styleSelectValue = styleIsCustom ? STYLE_CUSTOM : isLibraryStyle ? form.styleKey : "";

  return (
    <div className="space-y-4">
      <Card title="بيانات المشروع" hint="الاسم مطلوب. باقي الحقول اختيارية ويمكن استكمالها لاحقاً.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="اسم المشروع *" error={errors.title} wide>
            <TextInput value={form.title} onChange={(v) => onChange({ title: v })} placeholder="مثال: شقة التجمع الخامس" />
          </Field>
          <Field label="ربط بعميل مسجل (اختياري)" error={customersError ?? undefined} wide>
            <select value={form.customerId} onChange={(e) => onCustomerChange(e.target.value)} className={INPUT_CLASS + " cursor-pointer"}>
              <option value="">بدون ربط (عميل محتمل)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} - {c.mobile}</option>
              ))}
            </select>
          </Field>
          {form.customerId && (
            <Field label="مشروع العميل في النظام (لتعبئة بيانات الوحدة تلقائياً)" error={projectsError ?? undefined} wide>
              {customerProjects.length === 0 ? (
                <p className="text-[11px] text-gray-400">{projectsError ? "" : "العميل ده مالوش مشاريع مسجلة، اكتب بيانات الوحدة يدوي."}</p>
              ) : (
                <select value={form.projectId} onChange={(e) => onProjectChange(e.target.value)} className={INPUT_CLASS + " cursor-pointer"}>
                  <option value="">بدون ربط بمشروع</option>
                  {customerProjects.map((p) => (
                    <option key={p.id} value={p.id}>{p.project_name || "مشروع بدون اسم"}</option>
                  ))}
                </select>
              )}
              {autoFillNote && <span className="block text-[11px] font-bold text-emerald-400">{autoFillNote}</span>}
            </Field>
          )}
          <Field label="اسم العميل" error={errors.clientName}>
            <TextInput value={form.clientName} onChange={(v) => onChange({ clientName: v })} />
          </Field>
          <Field label="رقم الهاتف" error={errors.clientPhone}>
            <TextInput value={form.clientPhone} onChange={(v) => onChange({ clientPhone: v })} inputMode="tel" dir="ltr" />
          </Field>
          <Field label="نوع الوحدة" error={errors.unitType}>
            <SelectInput value={form.unitType} onChange={(v) => onChange({ unitType: v })} options={toOptions(UNIT_TYPE_LABELS)} />
          </Field>
          <Field label="حالة الوحدة" error={errors.unitCondition}>
            <SelectInput value={form.unitCondition} onChange={(v) => onChange({ unitCondition: v })} options={toOptions(UNIT_CONDITION_LABELS)} />
          </Field>
          <Field label="المساحة (م²)" error={errors.areaM2}>
            <NumberInput value={form.areaM2} onChange={(v) => onChange({ areaM2: v })} allowDecimals group placeholder="120" />
          </Field>
          <Field label="ارتفاع السقف (م)" error={errors.ceilingHeightM}>
            <NumberInput value={form.ceilingHeightM} onChange={(v) => onChange({ ceilingHeightM: v })} allowDecimals placeholder="3.2" />
          </Field>
          <Field label="عدد الغرف" error={errors.roomsCount}>
            <NumberInput value={form.roomsCount} onChange={(v) => onChange({ roomsCount: v })} />
          </Field>
          <Field label="عدد الحمامات" error={errors.bathroomsCount}>
            <NumberInput value={form.bathroomsCount} onChange={(v) => onChange({ bathroomsCount: v })} />
          </Field>
          <Field label="عدد المطابخ" error={errors.kitchensCount}>
            <NumberInput value={form.kitchensCount} onChange={(v) => onChange({ kitchensCount: v })} />
          </Field>
          <Field label="عدد الريسبشن" error={errors.receptionsCount}>
            <NumberInput value={form.receptionsCount} onChange={(v) => onChange({ receptionsCount: v })} />
          </Field>
        </div>
      </Card>

      <Card
        title="لون الأرضية (نقطة البداية)"
        hint="أدخل لون الأرضية (سيراميك أو رخام أو باركيه) والمحرك يبني حواليه ألوان الحوائط والأبواب والسقف. اختار اللون بالمنتقي أو اكتب الكود."
      >
        <Field label="لون الأرضية" error={errors.anchorHex}>
          <ColorField value={form.anchorHex} onChange={(v) => onChange({ anchorHex: v })} />
        </Field>
      </Card>

      <Card title="الإضاءة" hint="بتأثر على درجة إضاءة الحوائط: الغرفة الخافتة محتاجة ألوان أفتح.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="اتجاه الشقة" error={errors.unitOrientation}>
            <SelectInput value={form.unitOrientation} onChange={(v) => onChange({ unitOrientation: v })} options={ORIENTATIONS} />
          </Field>
          <Field label="اتجاه النوافذ" error={errors.windowsDirection}>
            <SelectInput value={form.windowsDirection} onChange={(v) => onChange({ windowsDirection: v })} options={ORIENTATIONS} />
          </Field>
          <Field label="كمية الإضاءة الطبيعية">
            <SelectInput value={form.lightLevel} onChange={(v) => onChange({ lightLevel: v })} options={toOptions(LIGHT_LEVEL_LABELS)} emptyLabel="عادية (افتراضي)" />
          </Field>
          <Field label="حجم النوافذ">
            <SelectInput value={form.windowSize} onChange={(v) => onChange({ windowSize: v })} options={toOptions(WINDOW_SIZE_LABELS)} />
          </Field>
          <div className="col-span-2">
            <ToggleSwitch
              checked={form.needsSpaciousFeel}
              onChange={(v) => onChange({ needsSpaciousFeel: v })}
              label="الغرف محتاجة معالجة لونية لزيادة الإحساس بالاتساع"
            />
          </div>
        </div>
      </Card>

      <Card title="تفضيلات العميل">
        <div className="grid grid-cols-2 gap-3">
          <Field label="مستوى الفخامة">
            <SelectInput value={form.luxuryLevel} onChange={(v) => onChange({ luxuryLevel: v })} options={toOptions(LUXURY_LEVEL_LABELS)} />
          </Field>
          <Field label="الميزانية / قيمة التعاقد (ج.م)" error={errors.budget}>
            <NumberInput value={form.budget} onChange={(v) => onChange({ budget: v })} allowDecimals group placeholder="1,500,000" />
          </Field>
          <Field label="الطراز" error={errors.styleKey} wide>
            <SelectInput
              value={styleSelectValue}
              options={STYLE_OPTIONS}
              emptyLabel="غير محدد (مودرن)"
              onChange={(v) => {
                if (v === STYLE_CUSTOM) { setCustomStyle(true); if (isLibraryStyle) onChange({ styleKey: "" }); }
                else { setCustomStyle(false); onChange({ styleKey: v }); }
              }}
            />
            {styleIsCustom && (
              <TextInput value={isLibraryStyle ? "" : form.styleKey} onChange={(v) => onChange({ styleKey: v })} maxLength={STYLE_LABEL_MAX} placeholder="مثال: مودرن شيك" />
            )}
          </Field>
          <Field label="ألوان يفضلها العميل (أكواد مفصولة بمسافة)" error={errors.favoriteColors} wide>
            <TextInput value={form.favoriteColors} onChange={(v) => onChange({ favoriteColors: v })} dir="ltr" placeholder="#C9A24B #2B2B2E" />
            <SwatchRow hexes={parseColorList(form.favoriteColors).hexes} />
          </Field>
          <Field label="ألوان العميل مش عايزها (أكواد مفصولة بمسافة)" error={errors.unwantedColors} wide>
            <TextInput value={form.unwantedColors} onChange={(v) => onChange({ unwantedColors: v })} dir="ltr" placeholder="#8B4513" />
            <SwatchRow hexes={parseColorList(form.unwantedColors).hexes} />
          </Field>
          <div className="col-span-2">
            <ToggleSwitch checked={form.keepFurniture} onChange={(v) => onChange({ keepFurniture: v })} label="العميل عايز يحتفظ بقطع أثاث موجودة" />
          </div>
          {form.keepFurniture && (
            <Field label="القطع اللي هيحتفظ بيها" error={errors.keepFurnitureNotes} wide>
              <textarea
                value={form.keepFurnitureNotes}
                onChange={(e) => onChange({ keepFurnitureNotes: e.target.value })}
                rows={3}
                className={INPUT_CLASS.replace("h-11", "min-h-20") + " py-2"}
              />
            </Field>
          )}
        </div>
      </Card>

      <AiPreferencesCard form={form} designProjectId={designProjectId} errorText={errors.clientNotes} onApply={onChange} />
    </div>
  );
}
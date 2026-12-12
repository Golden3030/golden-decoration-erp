"use client";

// تبويب «بيانات المشروع»: بيانات الوحدة، لون الأرضية (نقطة البداية)، الإضاءة، وتفضيلات العميل.
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import AiPreferencesCard from "./AiPreferencesCard";
import { Card, ColorField, Field, SelectInput, SwatchRow, TextInput, INPUT_CLASS } from "./fields";
import { parseColorList, type DesignProjectForm, type FormErrors } from "@/lib/designProjectsLogic";
import type { CustomerOption } from "@/lib/designProjectsApi";
import {
  LIGHT_LEVEL_LABELS, LUXURY_LEVEL_LABELS, ORIENTATION_OPTIONS, UNIT_CONDITION_LABELS, UNIT_TYPE_LABELS, WINDOW_SIZE_LABELS,
} from "@/lib/designerLabels";

const toOptions = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));
const ORIENTATIONS = ORIENTATION_OPTIONS.map((o) => ({ value: o, label: o }));

interface Props {
  form: DesignProjectForm;
  errors: FormErrors;
  customers: CustomerOption[];
  customersError: string | null;
  projectId: string | null;
  onChange: (patch: Partial<DesignProjectForm>) => void;
}

export default function ProjectDataTab({ form, errors, customers, customersError, projectId, onChange }: Props) {
  function pickCustomer(id: string) {
    const c = customers.find((x) => x.id === id);
    const patch: Partial<DesignProjectForm> = { customerId: id };
    if (c) {
      if (!form.clientName.trim()) patch.clientName = c.name;
      if (!form.clientPhone.trim()) patch.clientPhone = c.mobile;
    }
    onChange(patch);
  }

  return (
    <div className="space-y-4">
      <Card title="بيانات المشروع" hint="الاسم مطلوب. باقي الحقول اختيارية ويمكن استكمالها لاحقاً.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="اسم المشروع *" error={errors.title} wide>
            <TextInput value={form.title} onChange={(v) => onChange({ title: v })} placeholder="مثال: شقة التجمع الخامس" />
          </Field>
          <Field label="ربط بعميل مسجل (اختياري)" error={customersError ?? undefined} wide>
            <select value={form.customerId} onChange={(e) => pickCustomer(e.target.value)} className={INPUT_CLASS + " cursor-pointer"}>
              <option value="">بدون ربط (عميل محتمل)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} - {c.mobile}</option>
              ))}
            </select>
          </Field>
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
            <TextInput value={form.areaM2} onChange={(v) => onChange({ areaM2: v })} inputMode="decimal" placeholder="120" />
          </Field>
          <Field label="ارتفاع السقف (م)" error={errors.ceilingHeightM}>
            <TextInput value={form.ceilingHeightM} onChange={(v) => onChange({ ceilingHeightM: v })} inputMode="decimal" placeholder="3.2" />
          </Field>
          <Field label="عدد الغرف" error={errors.roomsCount}>
            <TextInput value={form.roomsCount} onChange={(v) => onChange({ roomsCount: v })} inputMode="numeric" />
          </Field>
          <Field label="عدد الحمامات" error={errors.bathroomsCount}>
            <TextInput value={form.bathroomsCount} onChange={(v) => onChange({ bathroomsCount: v })} inputMode="numeric" />
          </Field>
          <Field label="عدد المطابخ" error={errors.kitchensCount}>
            <TextInput value={form.kitchensCount} onChange={(v) => onChange({ kitchensCount: v })} inputMode="numeric" />
          </Field>
          <Field label="عدد الريسبشن" error={errors.receptionsCount}>
            <TextInput value={form.receptionsCount} onChange={(v) => onChange({ receptionsCount: v })} inputMode="numeric" />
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
          <Field label="الميزانية المتوقعة (ج.م)" error={errors.budget}>
            <TextInput value={form.budget} onChange={(v) => onChange({ budget: v })} inputMode="decimal" />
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

      <AiPreferencesCard form={form} projectId={projectId} onApply={onChange} />
    </div>
  );
}
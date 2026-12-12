// تعبئة بيانات مشروع التصميم تلقائياً من العميل المسجل ومن مشروعه في النظام (جدول projects).
// القاعدة: الحقل بيتعبّى لو كان فاضي، أو لو لسه فيه القيمة اللي اتعبّت تلقائياً قبل كده (يعني المستخدم ماغيّرهوش).
// أي حقل المستخدم كتب فيه بنفسه ماتتكتبش عليه. والقيم الفاضية في المصدر ماتمسحش حاجة.
import type { DesignProjectForm } from "./designProjectsLogic";

export interface LinkedProject {
  id: string;
  project_name: string | null;
  unit_type: string | null;
  area: number | null;
  rooms_count: number | null;
  bathrooms_count: number | null;
  kitchens_count: number | null;
  receptions_count: number | null;
  finishing_level: string | null;
  contract_value: number | string | null;
}

export interface LinkedCustomer { id: string; name: string; mobile: string }

export type AutoFillMap = Partial<Record<keyof DesignProjectForm, string>>;
export interface AutoFillResult { patch: Partial<DesignProjectForm>; auto: AutoFillMap }

// أنواع الوحدات في النظام (شقة / فيلا / دوبلكس / محل تجاري / مكتب إداري). المحل والمكتب مالهمش مقابل في التصميم الداخلي السكني
export function mapUnitType(v: string | null | undefined): string {
  const t = String(v ?? "").trim();
  if (t.includes("شقة") || /apartment/i.test(t)) return "apartment";
  if (t.includes("فيلا") || /villa/i.test(t)) return "villa";
  if (t.includes("دوبلكس") || /duplex/i.test(t)) return "duplex";
  return "";
}

// مستويات التشطيب في النظام: اقتصادى (لوكس) / متوسط (سوبر لوكس ) / فاخر (الترا لوكس)
export function mapFinishingLevel(v: string | null | undefined): string {
  const t = String(v ?? "");
  if (t.includes("اقتصاد")) return "economic";
  if (t.includes("متوسط")) return "balanced";
  if (t.includes("فاخر")) return "luxury";
  return "";
}

const numText = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? String(n) : "";
};

function apply(form: DesignProjectForm, candidates: AutoFillMap, last: AutoFillMap): AutoFillResult {
  const patch: Partial<DesignProjectForm> = {};
  const auto: AutoFillMap = { ...last };
  for (const key of Object.keys(candidates) as (keyof DesignProjectForm)[]) {
    const value = candidates[key];
    if (!value) continue; // مفيش قيمة في المصدر: ماننسخش حاجة
    const current = form[key];
    if (typeof current !== "string") continue;
    if (current === "" || current === last[key]) {
      (patch as Record<string, string>)[key] = value;
      auto[key] = value;
    }
  }
  return { patch, auto };
}

export function customerToFormPatch(c: LinkedCustomer, form: DesignProjectForm, last: AutoFillMap): AutoFillResult {
  return apply(form, { clientName: c.name, clientPhone: c.mobile }, last);
}

export function projectToFormPatch(p: LinkedProject, form: DesignProjectForm, last: AutoFillMap): AutoFillResult {
  return apply(
    form,
    {
      title: String(p.project_name ?? "").trim(),
      unitType: mapUnitType(p.unit_type),
      areaM2: numText(p.area),
      roomsCount: numText(p.rooms_count),
      bathroomsCount: numText(p.bathrooms_count),
      kitchensCount: numText(p.kitchens_count),
      receptionsCount: numText(p.receptions_count),
      luxuryLevel: mapFinishingLevel(p.finishing_level),
      budget: numText(p.contract_value),
    },
    last
  );
}
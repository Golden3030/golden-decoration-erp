import type { CampaignInput } from "./campaignStats";
import { groupLeads, type GroupRow } from "./reportStats";

// الأماكن على الخريطة التقريبية (عمود، صف): الغرب شمال الشاشة والشمال فوق. الكلمات بتتقرا من الكمبوند أو عنوان الوحدة
export const REGIONS = [
  { name: "الساحل الشمالي", col: 1, row: 1, words: ["الساحل", "العلمين", "مراسي", "مارينا"] },
  { name: "الإسكندرية", col: 2, row: 1, words: ["اسكندريه", "سموحه"] },
  { name: "المنصورة", col: 3, row: 1, words: ["المنصوره"] },
  { name: "العبور", col: 4, row: 2, words: ["العبور"] },
  { name: "الشيخ زايد", col: 1, row: 3, words: ["زايد"] },
  { name: "القاهرة", col: 3, row: 3, words: ["القاهره", "مدينه نصر", "المعادي", "مصر الجديده", "مايو", "المقطم", "حلوان"] },
  { name: "الشروق والمستقبل", col: 4, row: 3, words: ["الشروق", "المستقبل"] },
  { name: "مدينتي", col: 5, row: 3, words: ["مدينتي"] },
  { name: "6 أكتوبر", col: 1, row: 4, words: ["اكتوبر"] },
  { name: "الجيزة", col: 2, row: 4, words: ["الجيزه", "الهرم", "الاهرام", "الاهرامات", "فيصل", "الدقي", "المهندسين"] },
  { name: "التجمع", col: 4, row: 4, words: ["التجمع", "الرحاب", "اللوتس", "بيت الوطن"] },
  { name: "العاصمة الإدارية", col: 5, row: 4, words: ["العاصمه", "الاداريه"] },
];

const norm = (s: string) => s.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
// "مدينة نصر" و"القاهرة الجديدة" (التجمع) بيتميزوا قبل الكلمات العامة
export function regionOf(address: string | null | undefined): string {
  const a = norm(address ?? "");
  if (!a.trim()) return "غير محدد";
  if (a.includes("القاهره الجديده")) return "التجمع";
  return REGIONS.find((r) => r.words.some((w) => a.includes(w)))?.name ?? "غير محدد";
}

export const regionRows = (i: CampaignInput): GroupRow[] => groupLeads({ ...i, leads: i.leads.map((l) => ({ ...l, area: regionOf(l.area) })) }, "area");

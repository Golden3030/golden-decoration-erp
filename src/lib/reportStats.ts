import type { CampaignInput } from "./campaignStats";
import { companyFee } from "./contractPath";
import { adStats, funnel } from "./adStats";

// الفترة على تاريخ دخول الليد ويوم الصرف (العقد بيتنسب لتاريخ الليد)
export function inPeriod(i: CampaignInput, from: string | null): CampaignInput {
  if (!from) return i;
  return { ...i, spend: i.spend.filter((s) => s.day >= from), leads: i.leads.filter((l) => (l.lead_at ?? "").slice(0, 10) >= from) };
}

const valueOf = (i: CampaignInput, customer: string) => i.projects.filter((p) => p.customer_id === customer).reduce((t, p) => t + p.value, 0);
const adLeads = (i: CampaignInput) => { const ads = new Set(i.ads.map((a) => a.id)); return i.leads.filter((l) => l.ad_id && ads.has(l.ad_id)); };

export function daily(i: CampaignInput) {
  const days = new Map<string, { day: string; spend: number; revenue: number }>();
  const at = (day: string) => days.get(day) ?? days.set(day, { day, spend: 0, revenue: 0 }).get(day)!;
  i.spend.forEach((s) => { at(s.day).spend += Number(s.spend); });
  const won = new Set(i.contracted);
  adLeads(i).filter((l) => won.has(l.customer_id) && l.lead_at).forEach((l) => { at(l.lead_at!.slice(0, 10)).revenue += valueOf(i, l.customer_id); });
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export interface GroupRow { name: string; leads: number; visits: number; contracts: number; revenue: number }

// تجميع ليدز الإعلانات حسب السيلز أو المنطقة
export function groupLeads(i: CampaignInput, key: "sales" | "area"): GroupRow[] {
  const won = new Set(i.contracted);
  const rows = new Map<string, GroupRow>();
  for (const l of adLeads(i)) {
    const name = (key === "sales" ? l.sales : l.area)?.trim() || "غير محدد";
    const r = rows.get(name) ?? rows.set(name, { name, leads: 0, visits: 0, contracts: 0, revenue: 0 }).get(name)!;
    r.leads++;
    if (l.visit_done_at || l.quoted_at || won.has(l.customer_id)) r.visits++;
    if (won.has(l.customer_id)) { r.contracts++; r.revenue += valueOf(i, l.customer_id); }
  }
  return [...rows.values()].sort((a, b) => b.revenue - a.revenue || b.leads - a.leads);
}

// نصايح محسوبة بالكود من نفس الأرقام
export function insights(i: CampaignInput): string[] {
  const out: string[] = [];
  const ads = adStats(i);
  const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
  const best = ads.find((a) => a.state === "win");
  if (best) out.push(`إعلان "${best.name}" جاب ${best.contracts} تعاقد بـ ROAS ${best.roas!.toFixed(1)}، فكر تزود ميزانيته.`);
  const waste = ads.filter((a) => a.spend > 0 && !a.contracts).sort((a, b) => b.spend - a.spend)[0];
  if (waste) out.push(`إعلان "${waste.name}" صرف ${fmt(waste.spend)} من غير تعاقد (${waste.leads} ليد)، راجعه.`);
  const worst = funnel(i).find((s) => s.worst);
  if (worst) out.push(`أكبر خسارة عند مرحلة "${worst.label}": فقدنا ${Math.round(worst.lost!)}%.`);
  const mins = adLeads(i).filter((l) => l.first_response_at && l.lead_at).map((l) => (Date.parse(l.first_response_at!) - Date.parse(l.lead_at!)) / 60000).filter((m) => m >= 0);
  if (mins.length) out.push(`متوسط أول رد على الليد ${fmt(mins.reduce((a, b) => a + b, 0) / mins.length)} دقيقة (${mins.length} ليد مسجل لهم رد).`);
  return out;
}

export interface SourceRow extends GroupRow { fees: number }

// كل العملاء المسجل لهم مصدر أو متابعة، مش عملاء الإعلانات بس
export function sourceRows(i: CampaignInput): SourceRow[] {
  const won = new Set(i.contracted);
  const rows = new Map<string, SourceRow>();
  for (const l of i.leads) {
    const name = l.ad_id ? "إعلان ممول" : l.source?.trim() || "غير محدد";
    const r = rows.get(name) ?? rows.set(name, { name, leads: 0, visits: 0, contracts: 0, revenue: 0, fees: 0 }).get(name)!;
    r.leads++;
    if (l.visit_done_at || l.quoted_at || won.has(l.customer_id)) r.visits++;
    if (won.has(l.customer_id)) {
      r.contracts++;
      i.projects.filter((p) => p.customer_id === l.customer_id).forEach((p) => { r.revenue += p.value; r.fees += p.fee ?? companyFee({ value: p.value }); });
    }
  }
  return [...rows.values()].sort((a, b) => b.fees - a.fees || b.leads - a.leads);
}

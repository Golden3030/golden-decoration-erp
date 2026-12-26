import { campaignStats, type CampaignInput, type CampaignRow } from "./campaignStats";

export interface AdRow extends CampaignRow { id: string; campaign: string; costPerLead: number | null; costPerVisit: number | null }

// كل إعلان بيتحسب بنفس معادلات الحملة
export function adStats(i: CampaignInput): AdRow[] {
  return i.ads.map((ad) => {
    const [row] = campaignStats({ ...i, ads: [{ id: ad.id, campaign: ad.name ?? "—" }] });
    return { ...row, id: ad.id, campaign: ad.campaign, costPerLead: row.leads ? row.spend / row.leads : null, costPerVisit: row.visits ? row.spend / row.visits : null };
  }).sort((a, b) => (b.roas ?? -1) - (a.roas ?? -1) || b.spend - a.spend);
}

export interface Stage { label: string; count: number; lost: number | null; worst: boolean }

// اللي وصل لمرحلة متقدمة بيتحسب في كل المراحل اللي قبلها، حتى لو ماتسجلتش
export function funnel(i: CampaignInput): Stage[] {
  const ads = new Set(i.ads.map((a) => a.id));
  const contracted = new Set(i.contracted);
  const reached = i.leads.filter((l) => l.ad_id && ads.has(l.ad_id)).map((l) =>
    contracted.has(l.customer_id) ? 5 : l.quoted_at ? 4 : l.visit_done_at ? 3 : l.visit_booked_at ? 2 : l.qualified ? 1 : 0);
  const stages: Stage[] = ["ليدز", "مؤهلين", "حجز معاينة", "تمت المعاينة", "عرض سعر", "تعاقد"].map((label, n) => ({ label, count: reached.filter((r) => r >= n).length, lost: null, worst: false }));
  stages.forEach((s, n) => { const prev = stages[n - 1]?.count; if (prev) s.lost = ((prev - s.count) / prev) * 100; });
  const max = Math.max(0, ...stages.map((s) => s.lost ?? 0));
  const worst = stages.find((s) => max > 0 && s.lost === max);
  if (worst) worst.worst = true;
  return stages;
}

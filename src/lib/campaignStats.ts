import { companyFee } from "./contractPath";

export const SUPERVISION_PERCENT = 20; // نسبة الإشراف المضافة فوق التكلفة
export const WATCH_DAYS = 60;          // الحملة الأحدث من كده ماتتحكمش عليها بالخسارة

// الإشراف فوق التكلفة: من كل (100 + النسبة) في العقد، ربح الشركة = النسبة
export const breakevenRoas = (percent = SUPERVISION_PERCENT) => (100 + percent) / percent;

export type CampaignState = "win" | "watch" | "lose" | "nospend";
export interface CampaignRow { name: string; spend: number; leads: number; visits: number; contracts: number; revenue: number; profit: number; collected: number; roas: number | null; state: CampaignState }

export interface CampaignInput {
  ads: { id: string; campaign: string; name?: string }[];
  spend: { ad_id: string; day: string; spend: number | string; impressions?: number; clicks?: number }[];
  leads: { ad_id: string | null; customer_id: string; visit_done_at: string | null; visit_booked_at?: string | null; quoted_at?: string | null; qualified?: boolean; visit_pending?: boolean; source?: string | null; lead_at?: string | null; first_response_at?: string | null; sales?: string | null; area?: string | null; area_m2?: number | string | null; budget?: number | string | null; unit_received?: boolean | null }[];
  contracted: string[];
  projects: { id: string; customer_id: string; value: number; fee?: number }[];
  payments: { project_id: string | null; amount: number | string }[];
  today: string; // YYYY-MM-DD
}

export function campaignStats(i: CampaignInput): CampaignRow[] {
  const contracted = new Set(i.contracted);
  const names = [...new Set(i.ads.map((a) => a.campaign))];
  return names.map((name) => {
    const ads = new Set(i.ads.filter((a) => a.campaign === name).map((a) => a.id));
    const days = i.spend.filter((s) => ads.has(s.ad_id));
    const spend = days.reduce((t, s) => t + Number(s.spend), 0);
    const leads = i.leads.filter((l) => l.ad_id && ads.has(l.ad_id));
    const won = new Set(leads.filter((l) => contracted.has(l.customer_id)).map((l) => l.customer_id));
    const projects = i.projects.filter((p) => won.has(p.customer_id));
    // كسبان لما ربحك من العقود يغطي صرف الإعلان
    const profit = Math.round(projects.reduce((t, p) => t + (p.fee ?? companyFee({ value: p.value })), 0));
    const ids = new Set(projects.map((p) => p.id));
    const revenue = projects.reduce((t, p) => t + p.value, 0);
    const collected = i.payments.filter((p) => p.project_id && ids.has(p.project_id)).reduce((t, p) => t + Number(p.amount), 0);
    const roas = spend > 0 ? revenue / spend : null;
    const first = days.filter((s) => Number(s.spend) > 0).map((s) => s.day).sort()[0];
    const age = first ? (Date.parse(i.today) - Date.parse(first)) / 86400000 : 0;
    const state: CampaignState = roas === null ? "nospend" : profit >= spend ? "win" : age <= WATCH_DAYS ? "watch" : "lose";
    return { name, spend, leads: leads.length, visits: leads.filter((l) => l.visit_done_at || l.quoted_at || won.has(l.customer_id)).length, contracts: won.size, revenue, profit, collected, roas, state };
  }).sort((a, b) => b.spend - a.spend);
}

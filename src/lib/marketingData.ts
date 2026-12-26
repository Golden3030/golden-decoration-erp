import { supabase } from "@/lib/supabaseClient";
import { pickEstimateHeader } from "@/lib/estimateHeader";
import { requestLeads } from "@/lib/requestLeads";
import type { CampaignInput } from "@/lib/campaignStats";

// Supabase بيرجّع 1000 صف بحد أقصى في المرة
async function all(table: string, columns: string, order: string[]) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select(columns);
    for (const o of order) q = q.order(o);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

// مصدر واحد لبيانات الكارت وشاشة التقييم، علشان الأرقام ماتختلفش
export async function loadMarketing(): Promise<CampaignInput> {
  const [ads, spend, leads, customers, projects, payments, requests] = await Promise.all([
    all("mkt_ads", "id,name,mkt_campaigns(name)", ["id"]),
    all("mkt_ad_spend", "ad_id,day,spend,impressions,clicks", ["ad_id", "day"]),
    all("mkt_lead_profiles", "ad_id,customer_id,qualified,visit_booked_at,visit_done_at,quoted_at,lead_at,first_response_at,compound,area_m2,budget,unit_received", ["customer_id"]),
    all("customers", "id,status,assigned_to", ["id"]),
    all("projects", "id,customer_id,contract_value,estimate_headers(grand_total,status,created_at)", ["id"]),
    all("transactions", "id,project_id,amount,type", ["id"]),
    all("customer_requests", "id,ad_id,phone,status,created_at,region", ["id"]),
  ]);
  const users = await all("users", "id,name", ["id"]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const salesOf = new Map(customers.map((c) => [c.id, userName.get(c.assigned_to) ?? null]));
  return {
    ads: ads.map((a) => ({ id: a.id, name: a.name, campaign: a.mkt_campaigns?.name ?? "—" })),
    spend, leads: [...leads.map((l) => ({ ...l, sales: salesOf.get(l.customer_id), area: l.compound })), ...requestLeads(requests)],
    contracted: customers.filter((c) => c.status === "تم التعاقد").map((c) => c.id),
    projects: projects.map((p) => ({ id: p.id, customer_id: p.customer_id, value: Number(pickEstimateHeader<any>(p.estimate_headers)?.grand_total || p.contract_value || 0) })),
    payments: payments.filter((t) => t.type === "inflow"),
    today: new Date().toLocaleDateString("en-CA"),
  };
}

import { supabase } from "@/lib/supabaseClient";
import { companyFee } from "@/lib/contractPath";
import { pickEstimateHeader } from "@/lib/estimateHeader";
import { fromCrm, type CrmActivity } from "@/lib/crmDerived";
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
    all("mkt_lead_profiles", "ad_id,customer_id,qualified,visit_booked_at,visit_done_at,quoted_at,lead_at,first_response_at,compound,area_m2,budget,unit_received,source", ["customer_id"]),
    all("customers", "id,status,assigned_to", ["id"]),
    all("projects", "id,customer_id,area,unit_address,contract_value,estimate_headers(grand_total,status,created_at)", ["id"]),
    all("transactions", "id,project_id,amount,type", ["id"]),
    all("customer_requests", "id,ad_id,source,phone,status,created_at,region", ["id"]),
  ]);
  const users = await all("users", "id,name", ["id"]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const salesOf = new Map(customers.map((c) => [c.id, userName.get(c.assigned_to) ?? null]));
  const [logs, appointments, terms] = await Promise.all([
    all("customer_logs", "id,customer_id,created_at", ["id"]),
    all("appointments", "id,participant_id,appointment_type,status,start_time,created_at", ["id"]),
    all("crm_contract_terms", "customer_id,path,manual_value", ["customer_id"]),
  ]);
  const activity: CrmActivity = {
    logs, appointments, areas: projects,
    headers: projects.flatMap((p) => (p.estimate_headers ?? []).map((h: any) => ({ customer_id: p.customer_id, created_at: h.created_at }))),
  };
  const now = new Date().toISOString();
  return {
    ads: ads.map((a) => ({ id: a.id, name: a.name, campaign: a.mkt_campaigns?.name ?? "—" })),
    spend, leads: [...leads.map((l) => {
      const crm = fromCrm(l.customer_id, activity, now);
      return {
        ...l, sales: salesOf.get(l.customer_id), area: l.compound || projects.find((p) => p.customer_id === l.customer_id && p.unit_address)?.unit_address,
        visit_pending: crm.visit_pending,
        first_response_at: crm.first_response_at ?? l.first_response_at, visit_booked_at: crm.visit_booked_at ?? l.visit_booked_at,
        visit_done_at: crm.visit_done_at ?? l.visit_done_at, quoted_at: crm.quoted_at ?? l.quoted_at, area_m2: crm.area_m2 ?? l.area_m2,
        budget: projects.find((p) => p.customer_id === l.customer_id && Number(p.contract_value) > 0)?.contract_value ?? l.budget, // من الإجمالي حسب مسار التعاقد
      };
    }), ...requestLeads(requests)],
    contracted: customers.filter((c) => c.status === "تم التعاقد").map((c) => c.id),
    projects: projects.map((p) => {
      const t = terms.find((x) => x.customer_id === p.customer_id);
      const estimate = Number(pickEstimateHeader<any>(p.estimate_headers)?.grand_total || 0);
      // في الباقة قيمة العقد هي سعر الباقة، مش مقايسة البنود
      const value = t?.path === "package" ? Number(p.contract_value || estimate) : Number(estimate || p.contract_value || 0);
      return { id: p.id, customer_id: p.customer_id, value, fee: companyFee({ value, path: t?.path, area: p.area, manual: t?.manual_value }) };
    }),
    payments: payments.filter((t) => t.type === "inflow"),
    today: new Date().toLocaleDateString("en-CA"),
  };
}

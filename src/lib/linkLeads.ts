import { supabase } from "@/lib/supabaseClient";

export interface NewLead { customer_id: string; campaign: string; ad: string }

// يربط العملاء المستوردين بإعلاناتهم، وينشئ الحملة أو الإعلان لو مش موجودين
export async function linkLeads(leads: NewLead[]): Promise<number> {
  const ids = new Map<string, string>();
  for (const l of leads) {
    const key = JSON.stringify([l.campaign, l.ad]);
    if (ids.has(key)) continue;
    const c = await supabase.from("mkt_campaigns").upsert({ name: l.campaign }, { onConflict: "name" }).select("id").single();
    if (c.error) throw c.error;
    const a = await supabase.from("mkt_ads").upsert({ campaign_id: c.data.id, name: l.ad }, { onConflict: "campaign_id,name" }).select("id").single();
    if (a.error) throw a.error;
    ids.set(key, a.data.id);
  }
  if (!leads.length) return 0;
  const { error } = await supabase.from("mkt_lead_profiles").upsert(
    leads.map((l) => ({ customer_id: l.customer_id, ad_id: ids.get(JSON.stringify([l.campaign, l.ad])), lead_at: new Date().toISOString() })),
    { onConflict: "customer_id" });
  if (error) throw error;
  return leads.length;
}

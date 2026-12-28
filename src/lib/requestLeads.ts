export interface AdRequest { id: string | number; ad_id: string | null; source?: string | null; phone: string | null; status: string | null; created_at?: string | null; region?: string | null }

export const isConverted = (status: string | null) => String(status ?? "").includes("تم تحويل") || status === "تم التحويل لعميل";

// الطلبات اللي لسه ماتحولتش لعملاء بتتحسب ليدز (المتحولة محسوبة من ملف العميل). نفس الرقم على نفس الإعلان مرة واحدة
export function requestLeads(requests: AdRequest[]) {
  const seen = new Set<string>();
  return requests.filter((r) => {
    if ((!r.ad_id && !r.source) || isConverted(r.status)) return false;
    const key = `${r.ad_id || r.source}|${r.phone || r.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((r) => ({ ad_id: r.ad_id, source: r.source ?? null, customer_id: `request:${r.id}`, visit_done_at: null, lead_at: r.created_at ?? null, area: r.region ?? null }));
}

// رابط الإعلان: ?ad=<id> ، وأي قيمة مش معرّف صحيح بتتجاهل
export const adFromUrl = (search: string) => {
  const id = new URLSearchParams(search).get("ad") ?? "";
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
};

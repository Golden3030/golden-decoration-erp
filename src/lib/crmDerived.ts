export interface CrmActivity {
  logs: { customer_id: string; created_at: string }[];
  appointments: { participant_id: string | null; appointment_type: string; status: string; start_time: string; created_at: string }[];
  headers: { customer_id: string; created_at: string }[];
  areas: { customer_id: string; area: number | string | null }[];
}

const first = (dates: string[]) => dates.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

// مواعيد ومساحة العميل من الـ CRM نفسه، من غير إدخال تاني
export function fromCrm(customerId: string, a: CrmActivity, now: string) {
  const visits = a.appointments.filter((v) => v.participant_id === customerId && v.appointment_type === "site_visit" && v.status !== "cancelled");
  const done = first(visits.filter((v) => v.status === "completed" || Date.parse(v.start_time) <= Date.parse(now)).map((v) => v.start_time));
  return {
    visit_pending: !done && visits.length > 0,
    first_response_at: first(a.logs.filter((l) => l.customer_id === customerId).map((l) => l.created_at)),
    visit_booked_at: first(visits.map((v) => v.created_at)),
    visit_done_at: done,
    quoted_at: first(a.headers.filter((h) => h.customer_id === customerId).map((h) => h.created_at)),
    area_m2: a.areas.find((p) => p.customer_id === customerId && Number(p.area) > 0)?.area ?? null,
  };
}

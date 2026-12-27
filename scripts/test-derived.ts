import assert from "node:assert/strict";
import { fromCrm } from "../src/lib/crmDerived";

const v = (start_time: string, status = "scheduled", type = "site_visit") => ({ participant_id: "c", appointment_type: type, status, start_time, created_at: "2026-12-02T00:00:00Z" });
const out = fromCrm("c", {
  logs: [{ customer_id: "c", created_at: "2026-12-03T00:00:00Z" }, { customer_id: "c", created_at: "2026-12-01T00:00:00Z" }],
  appointments: [v("2026-12-05T00:00:00Z", "cancelled"), v("2026-12-06T00:00:00Z", "scheduled", "client_meeting"), v("2026-12-30T00:00:00Z")],
  headers: [{ customer_id: "x", created_at: "2026-12-01T00:00:00Z" }],
  areas: [{ customer_id: "c", area: 90 }],
}, "2026-12-27T00:00:00Z");
// باليد: أول متابعة 1/12 ، المعاينة محجوزة ولسه ماجتش، الملغية والمقابلة مش محسوبين
assert.deepEqual(out, { visit_pending: true, first_response_at: "2026-12-01T00:00:00Z", visit_booked_at: "2026-12-02T00:00:00Z", visit_done_at: null, quoted_at: null, area_m2: 90 });
console.log("OK");

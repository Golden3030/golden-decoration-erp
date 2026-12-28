import assert from "node:assert/strict";
import { adFromUrl, requestLeads } from "../src/lib/requestLeads";

const r = (id: number, ad_id: string | null, phone: string, status: string | null = null) => ({ id, ad_id, phone, status });
// باليد: 1 و 2 نفس الرقم = 1 ، 3 على إعلان تاني = 1 ، 4 متحول و 5 من غير إعلان = 0
const out = requestLeads([r(1, "a", "010"), r(2, "a", "010"), r(3, "b", "010"), r(4, "a", "011", "تم تحويل العميل لـ س"), r(5, null, "012")]);
assert.deepEqual(out.map((x) => x.customer_id), ["request:1", "request:3"]);
assert.equal(adFromUrl("?ad=12345678-1234-1234-1234-1234567890ab"), "12345678-1234-1234-1234-1234567890ab");
assert.equal(adFromUrl("?ad=abc"), null);
assert.equal(adFromUrl(""), null);
console.log("OK");

// طلب من مصدر غير إعلاني بيتحسب ليد بمصدره
assert.deepEqual(requestLeads([{ ...r(9, null, "015"), source: "ترشيح" }]).map((x) => [x.ad_id, x.source]), [[null, "ترشيح"]]);
console.log("OK request source");

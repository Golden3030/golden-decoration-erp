import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { parseSpendRows, responseMinutes } from "../src/lib/marketing";

// محسوبة باليد: 1250.50+749.50=2000 ، 10000+5000=15000 ، 200+100=300
const csv = `\uFEFFCampaign name,Ad name,Day,Amount spent (EGP),Impressions,Link clicks
حملة الشروق,فيديو 1,2026-12-01,"1,250.50",10000,200
حملة الشروق,فيديو 1,2026-12-01,749.50,5000,100
حملة الشروق,فيديو 1,2026-02-30,10,1,1
,,,9999,0,0`;
const wb = XLSX.read(csv, { type: "string", raw: true });
const res = parseSpendRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" }));
assert.deepEqual(res.rows, [{ campaign: "حملة الشروق", ad: "فيديو 1", day: "2026-12-01", spend: 2000, impressions: 15000, clicks: 300 }]);
assert.equal(res.errors.length, 1); // 30 فبراير
assert.equal(parseSpendRows([{ "Campaign name": "a", "Ad name": "b", Day: "2026-12-01", "Amount spent (USD)": "5" }]).errors.length, 1);
assert.equal(responseMinutes("2026-12-01T10:00:00Z", "2026-12-01T10:45:00Z"), 45);
assert.equal(responseMinutes("2026-12-01T10:00:00Z", "2026-12-01T09:00:00Z"), null);
console.log("OK");

import { groupDigits } from "../src/lib/marketing";
assert.equal(groupDigits("10000"), "10,000");
assert.equal(groupDigits("1250.5"), "1,250.5");
assert.equal(groupDigits("١٢٣٤٥٦٧"), "1,234,567");
assert.equal(groupDigits("12."), "12.");
assert.equal(groupDigits(""), "");
console.log("OK digits");

import assert from "node:assert/strict";
import { regionOf, REGIONS } from "../src/lib/regions";

const cases: [string, string][] = [["التجمع الخامس - الأندلس", "التجمع"], ["القاهرة الجديدة", "التجمع"], ["حدائق أكتوبر", "6 أكتوبر"], ["حدائق الاهرام", "الجيزة"],
  ["دجلة بالمز 6 أكتوبر", "6 أكتوبر"], ["مايو", "القاهرة"], ["الإسكندرية سموحة", "الإسكندرية"], ["", "غير محدد"], ["طنطا", "غير محدد"]];
for (const [input, want] of cases) assert.equal(regionOf(input), want, input);
assert.equal(new Set(REGIONS.map((r) => `${r.col}-${r.row}`)).size, REGIONS.length); // مفيش مربعين فوق بعض
console.log("OK");

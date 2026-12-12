// اختبار تنسيق الأرقام. التشغيل: npx tsx scripts/test-number-format.ts (النتائج المتوقعة اتحسبت بالإيد)
import { formatGrouped, normalizeNumberTyping } from "../src/lib/numberFormat";
let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = got === want;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
eq("arabic digits + arabic thousands sep", normalizeNumberTyping("١٬٥٠٠٬٠٠٠", false), "1500000");
eq("commas and spaces removed", normalizeNumberTyping("1,500 000", false), "1500000");
eq("decimal kept when allowed", normalizeNumberTyping("1,500.5", true), "1500.5");
eq("arabic decimal sep", normalizeNumberTyping("٣٫٢", true), "3.2");
eq("second dot dropped", normalizeNumberTyping("1.2.3", true), "1.23");
eq("dot removed when decimals not allowed", normalizeNumberTyping("12.5", false), "125");
eq("letters removed", normalizeNumberTyping("abc12م", true), "12");
eq("empty", normalizeNumberTyping("", true), "");
eq("group 1500000", formatGrouped("1500000"), "1,500,000");
eq("group 999", formatGrouped("999"), "999");
eq("group 1000", formatGrouped("1000"), "1,000");
eq("group with decimals", formatGrouped("1234.5"), "1,234.5");
eq("group keeps trailing dot while typing", formatGrouped("1000."), "1,000.");
eq("group empty", formatGrouped(""), "");
eq("group zero", formatGrouped("0"), "0");
eq("group 12 digits", formatGrouped("123456789012"), "123,456,789,012");
console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
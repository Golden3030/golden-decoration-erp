// اختبار مطابقة الألوان. التشغيل: npx tsx scripts/test-color-match.ts
// قيم Lab المرجعية (D65) لألوان sRGB الأساسية معروفة ومنشورة، والباقي محسوب بالإيد.
import { deltaE76, findNearestColors, hexToLab, matchQuality } from "../src/lib/colorMatch";

let fails = 0;
const near = (name: string, got: number, want: number, tol: number) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got.toFixed(4)} want ${want} (±${tol})`);
};
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};

// ---- Lab مرجعي ----
const white = hexToLab("#FFFFFF"), black = hexToLab("#000000"), red = hexToLab("#FF0000");
near("white L", white.l, 100, 0.01); near("white a", white.a, 0, 0.02); near("white b", white.b, 0, 0.02);
near("black L", black.l, 0, 0.001);
near("red L", red.l, 53.2408, 0.02); near("red a", red.a, 80.0925, 0.05); near("red b", red.b, 67.2032, 0.05);
const green = hexToLab("#00FF00"), blue = hexToLab("#0000FF"), gray = hexToLab("#808080");
near("green L", green.l, 87.7347, 0.02); near("green a", green.a, -86.1827, 0.05); near("green b", green.b, 83.1793, 0.05);
near("blue L", blue.l, 32.297, 0.02); near("blue a", blue.a, 79.1875, 0.05); near("blue b", blue.b, -107.8602, 0.05);
near("gray #808080 L", gray.l, 53.585, 0.02); near("gray a", gray.a, 0, 0.02);

// ---- الفرق ----
near("white vs black", deltaE76(white, black), 100, 0.02);
near("same color", deltaE76(red, red), 0, 1e-9);
near("symmetry", deltaE76(red, green) - deltaE76(green, red), 0, 1e-9);

// ---- درجات الجودة (حدود 2.3 / 6 / 12) ----
eq("quality bands", [0, 2.3, 2.31, 6, 6.01, 12, 12.01].map(matchQuality), ["exact", "exact", "very_close", "very_close", "close", "close", "far"]);

// ---- الأقرب: القائمة مرتبة بالأقرب، والتعادل بالترتيب الأصلي، والحد الأقصى ----
const items = [
  { id: "far-blue", hex: "#0000FF" },
  { id: "near-offwhite", hex: "#EFEEEB" },
  { id: "exact", hex: "#E9E6E2" },
  { id: "tie-a", hex: "#E9E6E2" },
  { id: "gray", hex: "#808080" },
];
const res = findNearestColors("#E9E6E2", items, 3);
eq("nearest order (exact, its identical twin, then next closest)", res.map((r) => r.item.id), ["exact", "tie-a", "near-offwhite"]);
near("exact deltaE is 0", res[0].deltaE, 0, 1e-9);
eq("qualities", res.map((r) => r.quality), ["exact", "exact", "very_close"]);
eq("limit 0 and empty catalog", [findNearestColors("#E9E6E2", items, 0).length, findNearestColors("#E9E6E2", [], 3).length], [0, 0]);
eq("far target flagged as far", findNearestColors("#FF0000", [{ id: "x", hex: "#E9E6E2" }], 1)[0].quality, "far");

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
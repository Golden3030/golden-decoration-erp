// اختبار قراءة واستيراد كتالوج الدهانات. التشغيل: npx tsx scripts/test-paint-catalog.ts (القيم المتوقعة محسوبة بالإيد)
import {
  PAINT_IMPORT_MAX_ROWS, PAINT_IMPORT_TEMPLATE_HEADER, paintDisplayName, parseDelimited, parsePaintImport, toPaintSelection, type PaintColorRow,
} from "../src/lib/paintCatalog";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const H = "brand,product_line,color_code,color_name_ar,color_name_en,hex,finish,notes"; // الشكل القديم لازم يفضل شغال

// ---- CSV بالفاصلة ----
const csv = `${H}\nبراند أ,خط 1,1001,بيج هادي,Calm Beige,#e9e6e2,مطفي,\nبراند أ,خط 1,1002,,Soft White,efeeeb,,ملاحظة`;
const r1 = parsePaintImport(csv);
eq("csv rows", r1.rows.map((r) => [r.brand, r.product_line, r.color_code, r.color_name_ar, r.color_name_en, r.hex, r.finish, r.notes]), [
  ["براند أ", "خط 1", "1001", "بيج هادي", "Calm Beige", "#E9E6E2", "مطفي", null],
  ["براند أ", "خط 1", "1002", null, "Soft White", "#EFEEEB", null, "ملاحظة"],
]);
eq("csv no errors", [r1.errors, r1.duplicates], [[], 0]);

// ---- نص منسوخ من Excel (Tab) بعناوين عربي ----
const tsv = "الشركة\tالمنتج\tكود اللون\tاسم اللون\tكود HEX\nبراند ب\t\t2002\tذهبي\t#C9A24B\n\n";
eq("tab separated with Arabic headers (empty line ignored)", parsePaintImport(tsv).rows.map((r) => [r.brand, r.product_line, r.color_code, r.color_name_ar, r.hex]), [["براند ب", "", "2002", "ذهبي", "#C9A24B"]]);

// ---- فاصلة منقوطة + BOM ----
eq("semicolon + BOM", parsePaintImport("\uFEFFbrand;color_code;hex\nX;7;#111111").rows.map((r) => [r.brand, r.color_code, r.hex]), [["X", "7", "#111111"]]);

// ---- علامات اقتباس: فاصلة داخل النص وعلامة اقتباس مزدوجة ----
const q = parsePaintImport(`brand,color_code,hex,notes\n"براند, ج",3,#222222,"قال ""مطفي"" فقط"`);
eq("quoted comma and escaped quote", q.rows.map((r) => [r.brand, r.notes]), [["براند, ج", 'قال "مطفي" فقط']]);
eq("parseDelimited basic", parseDelimited("a,b\n1,2"), [["a", "b"], ["1", "2"]]);

// ---- أخطاء الصفوف ----
const bad = parsePaintImport(`${H}\n,خط,1001,,,#111111,,\nX,,,,,#111111,,\nY,,5,,,red,,\nZ,,6,,,#333333,,`);
eq("errors by file line", bad.errors.map((e) => e.line), [2, 3, 4]);
eq("good row survives bad ones", bad.rows.map((r) => r.brand), ["Z"]);
truthy(bad.errors[2].message.includes("red"));
function truthy(v: boolean) { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  bad hex message mentions the value`); }

// ---- مكرر داخل الملف: آخر صف بيفضل ----
const dup = parsePaintImport(`${H}\nA,L,1,,First,#111111,,\nA,L,1,,Second,#222222,,\nA,L,2,,Other,#333333,,`);
eq("duplicates keep the last row", [dup.rows.length, dup.duplicates, dup.rows[0].color_name_en, dup.rows[0].hex], [2, 1, "Second", "#222222"]);

// ---- عناوين ناقصة / ملف فاضي / حد الصفوف / طول الحقول ----
eq("missing header columns", parsePaintImport("brand,name\nA,B").errors[0].message.includes("color_code") && parsePaintImport("brand,name\nA,B").rows.length === 0, true);
eq("empty file", parsePaintImport("  \n ").errors.length, 1);
const many = [H, ...Array.from({ length: PAINT_IMPORT_MAX_ROWS + 1 }, (_, i) => `A,L,${i},,,#111111,,`)].join("\n");
eq("row limit enforced", parsePaintImport(many).errors[0].message.includes(String(PAINT_IMPORT_MAX_ROWS)), true);
eq("2000 rows accepted", parsePaintImport([H, ...Array.from({ length: PAINT_IMPORT_MAX_ROWS }, (_, i) => `A,L,${i},,,#111111,,`)].join("\n")).rows.length, PAINT_IMPORT_MAX_ROWS);
eq("too long code rejected", parsePaintImport(`${H}\nA,L,${"9".repeat(61)},,,#111111,,`).errors.length, 1);

// ---- الاسم المعروض ولقطة الاختيار ----
const p: PaintColorRow = { id: "id1", brand: "براند أ", product_line: "خط 1", color_code: "1001", color_name_ar: null, color_name_en: "Calm Beige", hex: "#E9E6E2", finish: null, notes: null, is_active: true };
eq("display name: Arabic → English → code", [paintDisplayName({ ...p, color_name_ar: "هادئ" }), paintDisplayName(p), paintDisplayName({ ...p, color_name_en: null })], ["هادئ", "Calm Beige", "1001"]);
eq("selection snapshot (deltaE rounded to 1 decimal)", toPaintSelection(p, 3.456), { paint_id: "id1", brand: "براند أ", product_line: "خط 1", color_code: "1001", color_name: "Calm Beige", hex: "#E9E6E2", delta_e: 3.5 });

// ---- شيت جوتن (من غير عمود شركة) ----
const jotun = `${PAINT_IMPORT_TEMPLATE_HEADER}\n0552,Breeze,بريز,بيج,#DFD5C7,ريسبشن وممرات\n1001,Egg White,إيج وايت,أوف وايت,#F2EDE1,كامل الشقة`;
const j = parsePaintImport(jotun, "Jotun");
eq("jotun sheet rows (leading zero kept)", j.rows.map((r) => [r.brand, r.product_line, r.color_code, r.color_name_ar, r.color_name_en, r.color_family, r.hex, r.common_usage]), [
  ["Jotun", "", "0552", "بريز", "Breeze", "بيج", "#DFD5C7", "ريسبشن وممرات"],
  ["Jotun", "", "1001", "إيج وايت", "Egg White", "أوف وايت", "#F2EDE1", "كامل الشقة"],
]);
eq("columns absent from the file are not sent (saved values survive)", ["finish" in j.rows[0], "notes" in j.rows[0]], [false, false]);
eq("no brand column and no default brand → rejected", parsePaintImport(jotun).rows.length, 0);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
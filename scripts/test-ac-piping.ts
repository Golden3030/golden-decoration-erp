// اختبار حاسبة تأسيس التكييف (مواسير الفريون). التشغيل: npx tsx scripts/test-ac-piping.ts
// كل النتايج محسوبة بالإيد، وبتطابق مثالك (ريسبشن 4×8 م، مسار 6 م).
import { computeAc, suggestHp, DEFAULT_AC_OPTIONS, AC_SPECS, type AcUnitInput } from "../src/lib/acPiping";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 0.0005) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };
const O = DEFAULT_AC_OPTIONS;

// مثالك: ريسبشن 4 × 8 = 32 م²، مسار 6 م، بدون أرضية
const living: AcUnitInput = { name: "ريسبشن", areaM2: 32, pipingM: 6, sunny: false, floorRouted: false };
const r = computeAc([living], O);
const u = r.units[0];
eq("living: 3 hp suggested for 32 m2", u.hp, 3);
truthy("living: pipes 3/8 x 5/8", u.spec.liquidInch === "3/8" && u.spec.gasInch === "5/8");
eq("living: copper 7.5 m each (6 + 1.5)", u.copperEachM, 7.5);
eq("living: insulation 15 m (7.5 x 2)", u.insulationTotalM, 15);
eq("living: bandage 2 rolls (7.5 / 4.5 = 1.67)", u.bandageRolls, 2);
eq("living: control cable 8 m (6 + 2)", u.controlCableM, 8);
eq("living: no sleeve hose (not floor routed)", u.sleeveM, 0);
// صرف: طول الخط الافتراضي = المسار 6 م: ceil(6 ÷ 3) = 2 ماسورة (المواصفات: 1 إلى 2)
eq("living: drain pipes 2", u.drainPipes, 2);
eq("living: breaker 32 A", u.spec.breakerA, 32);
eq("living: wire 6 mm", u.spec.wireMm, 6);
// تحقق القدرة: 32 م² × 800 = 25,600 BTU أكبر من 3 حصان (24,000): تحذير
eq("living: needs 25,600 BTU at 800", u.needBtuLow ?? 0, 25600);
eq("living: needs 32,000 BTU at 1000", u.needBtuHigh ?? 0, 32000);
truthy("living: capacity warning (3 hp = 24,000 < 25,600)", u.warnings.some((w) => w.includes("أقل من الاحتياج")));

// حدود القدرة التلقائية: 15 = 1.5، 15.1 = 2.25، 22 = 2.25، 22.1 = 3، 32 = 3، 32.1 = 4، 42 = 4، 42.1 = 5
eq("15 m2 -> 1.5 hp", suggestHp(15), 1.5);
eq("15.1 m2 -> 2.25 hp", suggestHp(15.1), 2.25);
eq("22 m2 -> 2.25 hp", suggestHp(22), 2.25);
eq("22.1 m2 -> 3 hp", suggestHp(22.1), 3);
eq("32 m2 -> 3 hp", suggestHp(32), 3);
eq("32.1 m2 -> 4 hp", suggestHp(32.1), 4);
eq("42 m2 -> 4 hp", suggestHp(42), 4);
eq("42.1 m2 -> 5 hp", suggestHp(42.1), 5);
// دور أخير أو مشمس: 18 × 1.25 = 22.5 = 3 حصان بدل 2.25
eq("18 m2 normal -> 2.25 hp", computeAc([{ ...living, areaM2: 18 }], O).units[0].hp, 2.25);
eq("18 m2 sunny (x1.25 = 22.5) -> 3 hp", computeAc([{ ...living, areaM2: 18, sunny: true }], O).units[0].hp, 3);
// قدرة يدوية بتغلب الاقتراح: 4 حصان = 3/8 × 3/4
const man = computeAc([{ ...living, manualHp: 4 }], O).units[0];
truthy("manual 4 hp: 3/8 x 3/4 and not auto", man.hp === 4 && !man.hpAuto && man.spec.gasInch === "3/4");

// غرفة نوم 14 م² (1.5 حصان) بمسار 4 م وفي الأرضية: نحاس 5.5 م، عزل 11، شريط ceil(5.5 ÷ 4.5) = 2، كنترول 6، جراب 4، صرف ceil(4 ÷ 3) = 2
const bed: AcUnitInput = { name: "غرفة نوم", areaM2: 14, pipingM: 4, sunny: false, floorRouted: true };
const two = computeAc([living, bed], O);
const b = two.units[1];
eq("bedroom: 1.5 hp", b.hp, 1.5);
eq("bedroom: copper 5.5 m", b.copperEachM, 5.5);
eq("bedroom: insulation 11 m", b.insulationTotalM, 11);
eq("bedroom: sleeve hose 4 m (floor routed)", b.sleeveM, 4);
eq("bedroom: drain pipes 2", b.drainPipes, 2);
// الإجماليات: نحاس 3/8 سائل 7.5، 5/8 سحب 7.5، 1/4 سائل 5.5، 1/2 سحب 5.5. شريط ceil(13 ÷ 4.5 = 2.89) = 3 (مش 4: جمع الأجهزة ceil لكل واحد)
const cu = (inch: string, role: string) => two.totals.copper.find((c) => c.inch === inch && c.role === role)!.lengthM;
eq("totals: 3/8 liquid 7.5 m", cu("3/8", "سائل"), 7.5);
eq("totals: 5/8 gas 7.5 m", cu("5/8", "سحب"), 7.5);
eq("totals: 1/4 liquid 5.5 m", cu("1/4", "سائل"), 5.5);
eq("totals: 1/2 gas 5.5 m", cu("1/2", "سحب"), 5.5);
eq("totals: bandage 3 rolls (13 / 4.5)", two.totals.bandageRolls, 3);
eq("totals: control cable 8 + 6 = 14 m", two.totals.controlCableM, 14);
eq("totals: sleeve hose 4 m", two.totals.sleeveM, 4);
eq("totals: drain pipes 2 + 2 = 4", two.totals.drainPipes, 4);
const ins = (inch: string) => two.totals.insulation.find((i) => i.inch === inch)!.lengthM;
eq("totals: insulation 3/8 7.5 m", ins("3/8"), 7.5);

// جهازين من نفس النوع بيتجمعوا: جهازين 3 حصان 6 م = نحاس 3/8 سائل 15 م
const same = computeAc([living, { ...living, name: "ريسبشن 2" }], O);
eq("same type units add up: 3/8 liquid 15 m", same.totals.copper.find((c) => c.inch === "3/8" && c.role === "سائل")!.lengthM, 15);
eq("same type units: 2 breakers of 32 A", same.totals.breakers.find((x) => x.amp === 32)!.count, 2);

// الكهرباء اختيارية: بدون التفعيل مفيش سلك. مع التفعيل وبعد لوحة 12 م: 12 × 3 × 1.15 = 41.4 م سلك 6 مم
truthy("electrical off by default: no wire length", u.wireM === null && r.totals.wireM.length === 0);
const el = computeAc([{ ...living, panelDistM: 12 }], { ...O, includeElectrical: true });
eq("electrical on: wire 6 mm = 41.4 m", el.totals.wireM.find((w) => w.mm === 6)!.lengthM, 41.4);

// حدود المسار وفرق الارتفاع
truthy("path 18 m warns (over 15)", computeAc([{ ...living, pipingM: 18 }], O).warnings.some((w) => w.includes("أكبر من 15")));
truthy("path 22 m warns (over the 20 m maximum)", computeAc([{ ...living, pipingM: 22 }], O).warnings.some((w) => w.includes("الحد الأقصى (15 إلى 20")));
truthy("vertical diff 8 m warns", computeAc([{ ...living, verticalDiffM: 8 }], O).warnings.some((w) => w.includes("أكبر من 7")));
truthy("vertical diff 11 m warns (max)", computeAc([{ ...living, verticalDiffM: 11 }], O).warnings.some((w) => w.includes("الحد الأقصى (7 إلى 10")));
// صرف بطول مخصوص 9 م = 3 مواسير
eq("custom drain 9 m = 3 pipes", computeAc([{ ...living, drainM: 9 }], O).units[0].drainPipes, 3);
// بدون مساحة ولا قدرة: 3 حصان مع تحذير
const noArea = computeAc([{ name: "؟", pipingM: 5, sunny: false, floorRouted: false }], O);
truthy("no area and no hp: assumes 3 hp and warns", noArea.units[0].hp === 3 && noArea.units[0].warnings.length > 0);
truthy("spec table: 4 and 5 hp share 3/8 x 3/4", AC_SPECS[4].gasInch === "3/4" && AC_SPECS[5].gasInch === "3/4");
truthy("no units warns", computeAc([], O).warnings.length === 1);

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
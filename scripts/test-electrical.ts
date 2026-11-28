// اختبار حاسبة خامات الكهرباء. التشغيل: npx tsx scripts/test-electrical.ts
// كل النتايج محسوبة بالإيد.
import { computeElectrical, DEFAULT_ELECTRICAL, type ElectricalInput } from "../src/lib/electrical";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 0.0005) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

const base: ElectricalInput = {
  ...DEFAULT_ELECTRICAL, lightPoints: 20, normalSockets: 10, kitchenSockets: 2, acSmall: 2, acLarge: 0, waterHeaters: 1,
  switchBoxes: 12, panelLines: 16
};
const r = computeElectrical(base);

// خراطيم 16 مم: إنارة 20 × 4.5 = 90 + برايز 10 × 4.5 = 45 = 135 م = 4 لفات (40 م). 23 مم: خطوط ثقيلة (مطبخ 2 + تكييف 2 + سخان 1 = 5) × 4.5 = 22.5 م = لفة (25 م)
eq("conduit 16 mm = 135 m", r.conduit16.lengthM, 135);
eq("conduit 16 mm = 4 rolls", r.conduit16.rolls, 4);
eq("conduit 23 mm = 22.5 m", r.conduit23.lengthM, 22.5);
eq("conduit 23 mm = 1 roll", r.conduit23.rolls, 1);
eq("conduit 13 mm = none", r.conduit13.rolls, 0);

// أسلاك: إنارة 90 × 2.5 = 225 م = 3 لفات (90 م). برايز 45 × 3 × 1.15 = 155.25 م = 2 لفة.
// 4 مم: (مطبخ 2 + تكييف 2) × 4.5 × 3 × 1.15 = 62.1 م = لفة. 6 مم: سخان 4.5 × 3 × 1.15 = 15.525 م = لفة
const w = (mm: number) => r.wires.find((x) => x.mm === mm)!;
eq("lighting wire 225 m", w(2).lengthM, 225);
eq("lighting wire 3 rolls", w(2).rolls, 3);
eq("socket wire 155.25 m", w(3).lengthM, 155.25);
eq("socket wire 2 rolls", w(3).rolls, 2);
eq("4 mm wire 62.1 m", w(4).lengthM, 62.1, 0.001);
eq("4 mm wire 1 roll", w(4).rolls, 1);
eq("6 mm wire 15.525 m", w(6).lengthM, 15.525, 0.001);

// علب: برايز 10 + مطبخ 2 + تكييف 2 + سخان 1 + مفاتيح 12 = 27
eq("boxes = 27", r.boxes, 27);

// الدوائر: برايز ceil(10 ÷ 5) = 2، ثقيلة 5، الثابت 7. لوحة 16: إنارة 1 نقطة = 20 (27 > 16)، 2 نقطة = 10 (17 > 16)، 3 نقط = 7 (14 ≤ 16)
eq("lighting points per breaker = 3 (16-line panel)", r.circuits.lightPerBreaker, 3);
eq("lighting circuits = ceil(20/3) = 7", r.circuits.lighting, 7);
eq("socket circuits = 2", r.circuits.sockets, 2);
eq("heavy circuits = 5", r.circuits.heavy, 5);
eq("total circuits = 14, spare 2", r.circuits.total, 14);
eq("spare lines = 2", r.circuits.spare, 2);
// لوحة 24: 2 نقطة على القاطع (7 + 10 = 17 ≤ 24)
const p24 = computeElectrical({ ...base, panelLines: 24 });
eq("24-line panel: 2 lighting points per breaker", p24.circuits.lightPerBreaker, 2);
eq("24-line panel: 10 lighting circuits", p24.circuits.lighting, 10);
// إنارة 8 نقاط على لوحة 16: 7 + 8 = 15 ≤ 16 = نقطة على القاطع
const few = computeElectrical({ ...base, lightPoints: 8 });
eq("8 lights on 16 lines: 1 per breaker", few.circuits.lightPerBreaker, 1);
// إنارة 100 على لوحة 16: لا تكفي حتى بـ 3 نقاط: 7 + 34 = 41 > 16
const over = computeElectrical({ ...base, lightPoints: 100 });
truthy("panel overflow warns", over.panelOverflow && over.warnings.some((x) => x.includes("لوحة أكبر")));
eq("overflow total = 7 + ceil(100/3) = 41", over.circuits.total, 41);
// احتياطي 3 خطوط على لوحة 16: الثابت 10، 3 نقاط = 7 → 17 > 16 فتحذير
const res = computeElectrical({ ...base, reserveLines: 3 });
truthy("reserve lines can overflow the 16-line panel", res.panelOverflow);

// القواطع
const brk = (rating: string) => r.breakers.find((b) => b.rating === rating)!;
eq("10 A breakers = 7", brk("10 أمبير").count, 7);
eq("16 A breakers = 2", brk("16 أمبير").count, 2);
eq("20-25 A breakers = 4 (kitchen 2 + small AC 2)", brk("20 إلى 25 أمبير").count, 4);
eq("32 A breakers = 1 (heater)", brk("32 أمبير").count, 1);

// إنارة جبس بورد: 5 من 20 نقطة بخرطوم 13 مم: 5 × 4.5 = 22.5 م = لفة (50 م). 16 مم: 15 × 4.5 + 45 = 112.5 م = 3 لفات
const gyp = computeElectrical({ ...base, lightPointsInGypsum: 5 });
eq("gypsum lights: 13 mm = 22.5 m", gyp.conduit13.lengthM, 22.5);
eq("gypsum lights: 13 mm = 1 roll", gyp.conduit13.rolls, 1);
eq("gypsum lights: 16 mm = 112.5 m", gyp.conduit16.lengthM, 112.5);
eq("gypsum lights: 16 mm = 3 rolls", gyp.conduit16.rolls, 3);
eq("gypsum lights: wires unchanged", w(2).lengthM, 225);

// مقارنة بالمساحة: 30 م² يتوقع خراطيم 105 إلى 135 م. اللي طلع 157.5 م = أكتر من المعتاد
const cmp = computeElectrical({ ...base, areaM2: 30 });
truthy("area check flags conduit above the usual range", !!cmp.areaCheck && cmp.areaCheck.conduit.includes("أكتر من المعتاد"));
truthy("area check exists only with an area", r.areaCheck === null);

// مثال شقة 100 م² من الجدول بنفس القواعد: إنارة 40 نقطة × 4.5 × 2.5 = 450 م = 5 لفات (زي الجدول)
const flat100 = computeElectrical({ ...DEFAULT_ELECTRICAL, lightPoints: 40, normalSockets: 50 });
eq("100 m2 flat: lighting wire = 450 m = 5 rolls (matches the table)", flat100.wires.find((x) => x.use === "إنارة")!.rolls, 5);
// خراطيم 16: (40 + 50) × 4.5 = 405 م، قريبة من تقدير المساحة (400 م)
eq("100 m2 flat: conduit = 405 m (the area estimate says ~400)", flat100.conduit16.lengthM, 405);
truthy("empty input warns", computeElectrical({ ...DEFAULT_ELECTRICAL }).warnings.length > 0);

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
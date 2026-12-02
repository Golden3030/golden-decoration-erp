// اختبار حاسبة الدهانات والمعجون. التشغيل: npx tsx scripts/test-paint-calc.ts
// كل النتايج محسوبة بالإيد وبتقارن بجدولك الاسترشادي (شقة 100 و150 م²).
import { computePaint, paintAreasFromRooms, DEFAULT_PAINT, PAINT_QUICK_FACTOR, type PaintRoom } from "../src/lib/paintCalc";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 0.0005) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

// شقة 100 م²: 100 × 3.3 = 330 م²
const A100 = 100 * PAINT_QUICK_FACTOR;
eq("100 m2 x 3.3 = 330", A100, 330);
const p3 = computePaint({ ...DEFAULT_PAINT, areaM2: A100 });
// بالمعادلات البرمجية: سيلر ceil(330 ÷ 105 = 3.14) = 4. معجون 3 سكاكين 330 ÷ 22 = 15 بالظبط. بطانة ceil(4.125) = 5. نهائي ceil(6.6) = 7. صنفرة 33
eq("100 m2: sealer buckets 4 (formula)", p3.sealer!.buckets, 4);
eq("100 m2, 3 coats: putty 15 bags (table: 15)", p3.puttyBags, 15);
eq("100 m2, 3 coats: putty weight 225 kg", p3.puttyKg, 225);
eq("100 m2: primer buckets 5 (formula)", p3.primer!.buckets, 5);
eq("100 m2: final paint 7 buckets (table: 7)", p3.finalBuckets, 7);
eq("100 m2: sandpaper 33 sheets", p3.sandpaperSheets, 33);
// أدوات (مستنتجة من الجدول): رولات 330 ÷ 125 = 2.64 = 3، فرش 330 ÷ 165 = 2، تيب 330 ÷ 82.5 = 4
eq("100 m2: 3 rollers (table: 3)", p3.rollers, 3);
eq("100 m2: 2 brushes (table: 2)", p3.brushes, 2);
eq("100 m2: 4 tapes (table: 4)", p3.tapeRolls, 4);
// 2 سكينة: 330 ÷ 32 = 10.3 = 11 (الجدول 11)
eq("100 m2, 2 coats: putty 11 bags (table: 11)", computePaint({ ...DEFAULT_PAINT, areaM2: A100, puttyCoats: 2 }).puttyBags, 11);
// الباقي في جالون (زي جدولك): سيلر 3 بستلات + جالون (الباقي 15 م² أقل من 40). بطانة 4 بستلات + جالون (الباقي 10 م² أقل من 31)
const g100 = computePaint({ ...DEFAULT_PAINT, areaM2: A100, gallonForRemainder: true });
eq("100 m2 with gallons: sealer 3 buckets (table: 3 + gallon)", g100.sealer!.buckets, 3);
eq("100 m2 with gallons: sealer 1 gallon", g100.sealer!.gallons, 1);
eq("100 m2 with gallons: primer 4 buckets (table: 4)", g100.primer!.buckets, 4);
eq("100 m2 with gallons: primer 1 gallon (the table skips it)", g100.primer!.gallons, 1);

// شقة 150 م²: 495 م². معجون 495 ÷ 22 = 22.5 = 23 (الجدول 23). نهائي 9.9 = 10 (10). صنفرة 49.5 = 50 (50)
const A150 = 150 * PAINT_QUICK_FACTOR;
eq("150 m2 x 3.3 = 495", A150, 495);
const p150 = computePaint({ ...DEFAULT_PAINT, areaM2: A150 });
eq("150 m2: putty 23 bags (table: 23)", p150.puttyBags, 23);
eq("150 m2: final 10 buckets (table: 10)", p150.finalBuckets, 10);
eq("150 m2: sandpaper 50 (table: 50)", p150.sandpaperSheets, 50);
eq("150 m2: sealer 5 buckets (495 ÷ 105 = 4.71, table: 5)", p150.sealer!.buckets, 5);
eq("150 m2: 4 rollers (table: 4)", p150.rollers, 4);
eq("150 m2: 3 brushes (table: 3)", p150.brushes, 3);
eq("150 m2: 6 tapes (table: 6)", p150.tapeRolls, 6);
// جالون: السيلر 4 بستلات (420) والباقي 75 أكبر من 40 فبستلة خامسة = 5 + 0 (الجدول 5). البطانة 6 بستلات (480) والباقي 15 = جالون (الجدول: 6 + جالون)
const g150 = computePaint({ ...DEFAULT_PAINT, areaM2: A150, gallonForRemainder: true });
eq("150 m2 with gallons: sealer 5 buckets", g150.sealer!.buckets, 5);
eq("150 m2 with gallons: sealer 0 gallons", g150.sealer!.gallons, 0);
eq("150 m2 with gallons: primer 6 buckets + gallon (table)", g150.primer!.buckets, 6);
eq("150 m2 with gallons: primer 1 gallon", g150.primer!.gallons, 1);
// بدون سيلر وبدون بطانة
const noSP = computePaint({ ...DEFAULT_PAINT, areaM2: A100, includeSealer: false, includePrimer: false });
truthy("sealer and primer can be excluded", noSP.sealer === null && noSP.primer === null);

// قياس دقيق: صالة 5×4 (باب 0.9×2.1، شباك 1.5×1.2، حوائط وسقف)، غرفة 4×3 (باب وشباك 1.5×1.2)، حمام 3×2 (حوائط متكسية: سقف بس)
const room = (name: string, l: number, w: number, doors: number, windows: number, paintWalls: boolean): PaintRoom => ({
  name, lengthM: l, widthM: w, doors, doorWM: 0.9, doorHM: 2.1, windows, windowWM: 1.5, windowHM: 1.2, paintWalls, paintCeiling: true
});
const prec = paintAreasFromRooms([room("صالة", 5, 4, 1, 1, true), room("غرفة", 4, 3, 1, 1, true), room("حمام", 3, 2, 1, 0, false)]);
// صالة: 18 × 2.8 = 50.4 - 1.89 - 1.8 = 46.71. غرفة: 14 × 2.8 = 39.2 - 3.69 = 35.51. حمام: حوائط 0. حوائط 82.22. أسقف 20 + 12 + 6 = 38
eq("precise: walls 82.22", prec.wallsM2, 82.22);
eq("precise: ceilings 38", prec.ceilingsM2, 38);
const pp = computePaint({ ...DEFAULT_PAINT, areaM2: prec.wallsM2 + prec.ceilingsM2 });
// المساحة 120.22: سيلر ceil(1.145) = 2، معجون 3 سكاكين ceil(5.46) = 6، بطانة ceil(1.50) = 2، نهائي ceil(2.40) = 3، صنفرة ceil(12.02) = 13
eq("precise: total 120.22", pp.areaM2, 120.22);
eq("precise: sealer 2", pp.sealer!.buckets, 2);
eq("precise: putty 6", pp.puttyBags, 6);
eq("precise: primer 2", pp.primer!.buckets, 2);
eq("precise: final 3", pp.finalBuckets, 3);
eq("precise: sandpaper 13", pp.sandpaperSheets, 13);
// ارتفاع 3.2 للصالة: 18 × 3.2 = 57.6 - 3.69 = 53.91
eq("precise: room height 3.2", paintAreasFromRooms([{ ...room("ص", 5, 4, 1, 1, true), heightM: 3.2 }]).wallsM2, 53.91);
truthy("openings bigger than the walls warn", paintAreasFromRooms([room("ص", 5, 4, 30, 0, true)]).warnings.length === 1);
truthy("no area warns", computePaint({ ...DEFAULT_PAINT }).warnings.length > 0);

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
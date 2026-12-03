// اختبار حاسبة الإضاءة. القيم المتوقعة اتحسبت بالإيد قبل التشغيل.
import { computeRoomLighting, gridLayout, spacingBasedCount } from "../src/lib/spotLighting";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 1e-6) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got}, expected ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

// ريسبشن 4 × 5 ألوان فاتحة: 20 × 180 × 1.15 = 4140 لومن
const a = computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4 });
eq("living 4x5 lumens", a.requiredLumens, 4140);
// سبوتات فقط: 4140 ÷ 630 = 6.57 -> 7 -> زوجي 8
eq("living 4x5 spots only (raw 7)", a.spots.rawCount, 7);
eq("living 4x5 spots only -> even 8", a.spots.count, 8);
eq("living 4x5 watts 8 x 7", a.totalWatts, 56);
// مع بيت نور 65%: 2691 ÷ 630 = 4.27 -> 5 -> 6
eq("living 4x5 with pocket -> 6", computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, source: "with_pocket" }).spots.count, 6);
// مع نجفة 70%: 2898 ÷ 630 = 4.6 -> 5 -> 6
eq("living 4x5 with chandelier -> 6", computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, source: "with_chandelier" }).spots.count, 6);
// نسبة مخصصة 50%: 2070 ÷ 630 = 3.29 -> 4 (زوجي أصلاً)
eq("living 4x5 custom 50% -> 4", computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, source: "custom", customShare: 0.5 }).spots.count, 4);
// سبوت 10 وات = 900 لومن: 4140 ÷ 900 = 4.6 -> 5 -> 6. و12 وات = 1080: 3.83 -> 4
eq("living 4x5 10W -> 6", computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, spotWatts: 10 }).spots.count, 6);
eq("living 4x5 12W -> 4", computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, spotWatts: 12 }).spots.count, 4);
// ألوان غامقة: 20 × 180 × 1.25 = 4500، 4500 ÷ 630 = 7.14 -> 8
const dark = computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, darkWalls: true });
eq("living dark walls lumens", dark.requiredLumens, 4500);
eq("living dark walls spots 8", dark.spots.count, 8);
// غرفة نوم 3 × 4: 12 × 130 × 1.15 = 1794، ÷ 630 = 2.85 -> 3 -> زوجي 4
const bed = computeRoomLighting({ roomType: "bedroom", lengthM: 4, widthM: 3 });
eq("bedroom lumens", bed.requiredLumens, 1794);
eq("bedroom spots 3 -> 4", bed.spots.count, 4);
// طرقة 1 × 4: 4 × 100 × 1.15 = 460، ÷ 630 = 0.73 -> 1 -> زوجي 2
const cor = computeRoomLighting({ roomType: "corridor", lengthM: 4, widthM: 1 });
eq("corridor lumens", cor.requiredLumens, 460);
eq("corridor spots 1 -> 2", cor.spots.count, 2);
// مطبخ 3 × 3: 9 × 350 × 1.15 = 3622.5 (3622 أو 3623 حسب تقريب الكسور)، بانلات 3622.5 ÷ 1550 = 2.34 -> 3
const k = computeRoomLighting({ roomType: "kitchen", lengthM: 3, widthM: 3 });
eq("kitchen lumens (3622.5)", k.requiredLumens, 3622.5, 1);
eq("kitchen panels 3", k.panels.count, 3);
eq("kitchen no spots", k.spots.count, 0);
eq("kitchen watts 3 x 18", k.totalWatts, 54);
// حمام 2 × 2.5: 5 × 220 × 1.15 = 1265، ÷ 1550 = 0.82 -> 1 بانل
const b = computeRoomLighting({ roomType: "bathroom", lengthM: 2.5, widthM: 2 });
eq("bathroom lumens", b.requiredLumens, 1265);
eq("bathroom panels 1", b.panels.count, 1);

// التوزيع: 8 سبوتات في 4 × 5: صفين × 4 أعمدة، تباعد 200 و125، هامش 100 و62.5
const g8 = gridLayout(8, 4, 5)!;
eq("grid 8: rows 2", g8.rows, 2); eq("grid 8: cols 4", g8.cols, 4);
eq("grid 8: gap width 200", g8.gapWidthCm, 200); eq("grid 8: gap length 125", g8.gapLengthCm, 125);
eq("grid 8: margin width 100", g8.marginWidthCm, 100); eq("grid 8: margin length 62.5", g8.marginLengthCm, 62.5);
eq("grid 8: points", g8.points.length, 8);
// 6 سبوتات: صفين × 3 أعمدة، تباعد 200 و166.67، هامش 100 و83.33
const g6 = gridLayout(6, 4, 5)!;
eq("grid 6: rows 2 cols 3", g6.rows * 10 + g6.cols, 23);
eq("grid 6: gap length 166.67", g6.gapLengthCm, 166.6667, 0.01);
eq("grid 6: margin length 83.33", g6.marginLengthCm, 83.3333, 0.01);
// طرقة: سبوتين في 1 × 4: صف واحد × عمودين، تباعد 100 (عرض) و200 (طول)، هامش 50 و100
const gc = gridLayout(2, 1, 4)!;
eq("grid corridor: rows 1 cols 2", gc.rows * 10 + gc.cols, 12);
eq("grid corridor: margin width 50", gc.marginWidthCm, 50);
// العدد بالمسافات: 4 م -> ceil((400-120)/150)=2 فجوة -> 3 سبوت، 5 م -> ceil(380/150)=3 -> 4 سبوت، 3 × 4 = 12
eq("spacing based count 4x5 = 12", spacingBasedCount(4, 5), 12);

// التحذيرات: 8 سبوتات في 4 × 5 (تباعد العرض 200 وهامشه 100 برّه المعتمد، والطول سليم 125 / 62.5) وعدد المسافات 12
const w = a.warnings.join(" | ");
truthy("4x5 / 8 spots warns spacing 200 on width", w.includes("التباعد على العرض 200"));
truthy("4x5 / 8 spots warns margin 100 on width", w.includes("الهامش من الحيط على العرض 100"));
truthy("4x5 / 8 spots does NOT warn on length (125 gap, 62.5 margin ok)", !w.includes("على الطول"));
truthy("4x5 warns spacing-based count 12", w.includes("هيطلع 12 سبوت"));
// 6 سبوتات: الطول 166.7 تباعد و83.3 هامش خارج المعتمد
const w6 = computeRoomLighting({ roomType: "living", lengthM: 5, widthM: 4, source: "with_pocket" }).warnings.join(" | ");
truthy("6 spots warns length gap 166.7", w6.includes("التباعد على الطول 166.7"));
truthy("6 spots warns length margin 83.3", w6.includes("الهامش من الحيط على الطول 83.3"));

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
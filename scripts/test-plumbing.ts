// اختبار حاسبة السباكة. التشغيل: npx tsx scripts/test-plumbing.ts
// كل النتايج محسوبة بالإيد.
import { computePlumbing, type BathroomInput } from "../src/lib/plumbing";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 0.0005) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

// حمام عادي 2 × 3 (6 م²، محيط 10، طول 3) + حمام دفن 2 × 2 (4 م²، محيط 8، طول 2) + مطبخ
const normal: BathroomInput = { name: "حمام عادي", lengthM: 3, widthM: 2, system: "normal" };
const buried: BathroomInput = { name: "حمام دفن", lengthM: 2, widthM: 2, system: "buried" };
const r = computePlumbing([normal, buried], true);

// مواسير: عادي 6.5 + (6 - 4) × 0.4 = 7.3. دفن 9 + 0 = 9. مطبخ 3.5. المجموع 19.8 = 20 ماسورة
eq("normal bathroom pipes 7.3", r.bathrooms[0].pipesExact, 7.3);
eq("buried 4 m2 bathroom pipes 9", r.bathrooms[1].pipesExact, 9);
eq("pipes total = ceil(7.3 + 9 + 3.5) = 20", r.pipesTotal, 20);
// الدفن: 40% من 9 = 3.6 = 4 بولي فايبر، والباقي 16 بولي عادي
eq("fiber pipes = ceil(0.4 x 9) = 4", r.pipesFiber, 4);
eq("normal poly pipes = 16", r.pipesNormal, 16);
// تيهات: 8 + 9 + 5 مطبخ = 22. كيعان لحام 20 × 4 = 80
eq("tees = 8 + 9 + 5", r.tees, 22);
eq("welded elbows = 20 x 4", r.weldedElbows, 80);
// كيعان بسن 25×1/2: 9 + 6 + 5 = 20. بأذن 2، جلبة 3
eq("threaded elbows = 9 + 6 + 5", r.threadedElbows, 20);
eq("ear elbows (buried only) 2", r.earElbows, 2);
eq("3/4 sleeves (buried only) 3", r.sleeves, 3);
// محابس 2 + 2 + 1 مطبخ = 5
eq("valves = 2 + 2 + 1", r.valves, 5);
// صرف 2": عادي محيط 10 × 0.6 ÷ 3 = 2، دفن محيط 8 × 0.6 ÷ 3 = 1.6 = 2. المجموع 4
eq("drain 2 inch normal = 2", r.bathrooms[0].drain2, 2);
eq("drain 2 inch buried = ceil(1.6) = 2", r.bathrooms[1].drain2, 2);
eq("drain 2 inch total 4", r.drain2, 4);
// صرف 4": عادي (3 + 1.5) ÷ 3 = 1.5 = 2، دفن (2 + 1.5) ÷ 3 = 1.17 = 2. المجموع 4
eq("drain 4 inch total 4", r.drain4, 4);
// بيبات: 1 + 1 + 1 مطبخ = 3
eq("floor drains = 1 + 1 + 1", r.floorDrains, 3);

// بدون مطبخ: مواسير 16.3 = 17، تيهات 17، كيعان بسن 15، محابس 4، بيبات 2
const noK = computePlumbing([normal, buried], false);
eq("no kitchen: pipes ceil(16.3) = 17", noK.pipesTotal, 17);
eq("no kitchen: tees 17", noK.tees, 17);
eq("no kitchen: threaded elbows 15", noK.threadedElbows, 15);
eq("no kitchen: valves 4", noK.valves, 4);
eq("no kitchen: floor drains 2", noK.floorDrains, 2);

// حمامين عاديين 2 × 2 (4 م²): مواسير 6.5 × 2 + 3.5 = 16.5 = 17، تيهات 16 + 5 = 21، كيعان بسن 18 + 5 = 23، كيعان لحام 68
const twoNormal = computePlumbing([{ name: "1", lengthM: 2, widthM: 2, system: "normal" }, { name: "2", lengthM: 2, widthM: 2, system: "normal" }], true);
eq("2 normal baths + kitchen: pipes 17", twoNormal.pipesTotal, 17);
eq("2 normal baths + kitchen: tees 21", twoNormal.tees, 21);
eq("2 normal baths + kitchen: threaded 23", twoNormal.threadedElbows, 23);
eq("2 normal baths + kitchen: welded 68", twoNormal.weldedElbows, 68);
eq("2 normal baths: no fiber pipes", twoNormal.pipesFiber, 0);

// المعادلة الأولى (N حمام + مطبخ) للتحقق: N = 2 عادي: مواسير 2 × 6.5 + 3.5 = 16.5، تيهات 2 × 8 + 5 = 21، كيعان بسن 2 × 9 + 5 = 23
// نفس نتايج الحاسبة بالظبط لحمامين مساحة 4 م²
eq("first formula check: pipes 2 x 6.5 + 3.5 = 16.5", twoNormal.bathrooms[0].pipesExact + twoNormal.bathrooms[1].pipesExact + 3.5, 16.5);

// حمام دفن كبير 3 × 3 (9 م²): 9 + (9 - 4) × 0.5 = 11.5. عادي كبير 3 × 3: 6.5 + 5 × 0.4 = 8.5
eq("buried 9 m2: pipes 11.5", computePlumbing([{ name: "د", lengthM: 3, widthM: 3, system: "buried" }], false).bathrooms[0].pipesExact, 11.5);
eq("normal 9 m2: pipes 8.5", computePlumbing([{ name: "ع", lengthM: 3, widthM: 3, system: "normal" }], false).bathrooms[0].pipesExact, 8.5);
// حمام صغير أقل من 4 م²: مفيش نقص (3 م²: 6.5 للعادي)
eq("small bathroom (3 m2) has no negative extra", computePlumbing([{ name: "ص", lengthM: 2, widthM: 1.5, system: "normal" }], false).bathrooms[0].pipesExact, 6.5);

// مساحة بدون أبعاد: 6 م² بنسبة 1.3: عرض 2.148، طول 2.793: تحذير + تقدير
const est = computePlumbing([{ name: "تقدير", lengthM: 0, widthM: 0, areaM2: 6, system: "normal" }], false);
truthy("area-only bathroom is estimated and warns", est.bathrooms[0].estimated && est.warnings.some((w) => w.includes("مقدّرين")));
eq("area-only bathroom keeps the area 6", est.bathrooms[0].areaM2, 6, 1e-6);
truthy("empty list warns", computePlumbing([], true).warnings.length === 1);

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
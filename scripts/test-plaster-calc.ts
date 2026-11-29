// اختبار حاسبة المحارة. التشغيل: npx tsx scripts/test-plaster-calc.ts
// كل النتايج محسوبة بالإيد وبتقارن بالجدول الاسترشادي (شقة 100 و150 م²).
import { computePlaster, computePlasterPrecise, DEFAULT_PLASTER, type PlasterRoom } from "../src/lib/plasterCalc";

let fails = 0;
const eq = (name: string, got: number, want: number, tol = 0.0005) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

// شقة 100 م²: حوائط 250، أسقف 85، محارة 335 م²
const a = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100 });
eq("100 m2: walls 250", a.wallAreaM2, 250);
eq("100 m2: ceilings 85", a.ceilingAreaM2, 85);
eq("100 m2: plaster 335 (the table says ~335)", a.plasterAreaM2, 335);
// أسمنت 335 × 12 = 4020 كجم = 80.4 = 81 شكارة (الجدول: 4 طن = 80 شكارة)
eq("100 m2: cement 4020 kg", a.cementKg, 4020);
eq("100 m2: cement bags 81 (table: 80)", a.cementBags, 81);
// رمل 335 × 0.028 = 9.38 م³ (الجدول: 9 إلى 10)
eq("100 m2: sand 9.38 m3 (table: 9-10)", a.sandM3, 9.38, 0.001);
// فريسبو 100 × 0.44 = 44 م = 15 عود (الجدول: 15). فايبر 100 × 0.5 = 50 م = لفة
eq("100 m2: frisbo 44 m", a.frisboM, 44);
eq("100 m2: frisbo 15 bars (table: 15)", a.frisboBars, 15);
eq("100 m2: mesh 50 m = 1 roll (table: 1)", a.meshRolls, 1);
// أديبوند 335 × 0.059 = 19.77 لتر = جركن واحد (الجدول: 1)
eq("100 m2: adibond 19.765 L", a.adibondL, 19.765, 0.001);
eq("100 m2: adibond 1 jerrycan (table: 1)", a.adibondJerrycans, 1);

// شقة 150 م²: حوائط 375، أسقف 127.5، محارة 502.5 (الجدول ~500)
const b = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 150 });
eq("150 m2: plaster 502.5", b.plasterAreaM2, 502.5);
eq("150 m2: cement 6030 kg = 121 bags (table: 120)", b.cementBags, 121);
eq("150 m2: sand 14.07 m3 (table: 14-15)", b.sandM3, 14.07, 0.001);
eq("150 m2: frisbo 66 m = 22 bars (table: 22)", b.frisboBars, 22);
eq("150 m2: mesh 75 m = 2 rolls (table: 2)", b.meshRolls, 2);
eq("150 m2: adibond 29.65 L (table: 30 L)", b.adibondL, 29.6475, 0.001);
eq("150 m2: adibond jerrycans (20 L each) = 2", b.adibondJerrycans, 2);

// بدون محارة أسقف (100 م²): محارة 250 م². أسمنت 3000 كجم = 60 شكارة. رمل 7 م³.
// فريسبو 44 × 0.75 = 33 م = 11 عود. فايبر 50 × 0.75 = 37.5 م = لفة
const nc = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, includeCeilings: false });
eq("no ceilings: plaster 250", nc.plasterAreaM2, 250);
eq("no ceilings: cement 60 bags", nc.cementBags, 60);
eq("no ceilings: sand 7 m3", nc.sandM3, 7);
eq("no ceilings: frisbo 33 m = 11 bars", nc.frisboBars, 11);
eq("no ceilings: mesh 37.5 m = 1 roll", nc.meshRolls, 1);
// قاعدة × 0.75 للجدول: 250 ÷ 335 = 0.746
eq("no ceilings: plaster area ratio ~0.75 (0.746)", nc.plasterAreaM2 / a.plasterAreaM2, 0.746, 0.001);

// سمك 2.5 سم: أسمنت ورمل × 1.25 فقط: 5025 كجم = 101 شكارة، رمل 11.725 م³. الفريسبو والفايبر نفسهم
const th = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, thicknessCm: 2.5 });
eq("thickness 2.5: cement 5025 kg", th.cementKg, 5025);
eq("thickness 2.5: cement 101 bags", th.cementBags, 101);
eq("thickness 2.5: sand 11.725 m3", th.sandM3, 11.725, 0.001);
eq("thickness 2.5: frisbo unchanged", th.frisboBars, 15);

// مساحات فعلية: حوائط 280 وأسقف 90 (مساحة الشقة 100 للإكسسوارات): محارة 370، أسمنت 4440 كجم = 89 شكارة
const ov = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, wallAreaOverrideM2: 280, ceilingAreaOverrideM2: 90 });
eq("actual areas: plaster 370", ov.plasterAreaM2, 370);
eq("actual areas: cement 4440 kg = 89 bags", ov.cementBags, 89);
eq("actual areas: frisbo still from the apartment area (15 bars)", ov.frisboBars, 15);

// أديبوند من مساحة الخرسانة: 60 م² × 0.125 = 7.5 لتر
const cc = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, concreteAreaM2: 60 });
eq("adibond from concrete area: 7.5 L", cc.adibondL, 7.5);

// تحذيرات
truthy("no area warns", computePlaster({ ...DEFAULT_PLASTER }).warnings.length > 0);
truthy("wall factor outside the range warns", computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, wallFactor: 3 }).warnings.some((w) => w.includes("2.4")));
truthy("cement rate outside the range warns", computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, cementKgPerM2: 9 }).warnings.some((w) => w.includes("الأسمنت")));
truthy("walls-and-actual areas without apartment area warns about accessories", computePlaster({ ...DEFAULT_PLASTER, wallAreaOverrideM2: 100 }).warnings.some((w) => w.includes("فريسبو")));

// ارتفاع السقف في التقدير السريع: 3.0 م = معامل الحوائط × 3.0 ÷ 2.8 = 2.5 × 1.0714 = 2.6786: حوائط 267.86 م² لشقة 100 م²
const tall = computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, ceilingHeightM: 3 });
eq("quick mode, ceiling height 3.0 m: walls 267.86", tall.wallAreaM2, 267.857, 0.001);
eq("quick mode, ceiling height 2.8 m (default): walls 250", computePlaster({ ...DEFAULT_PLASTER, apartmentAreaM2: 100, ceilingHeightM: 2.8 }).wallAreaM2, 250);

// القياس الدقيق: صالة 4 × 5 (ارتفاع 2.8، باب 0.9 × 2.1، شباك 1.5 × 1.2، سقف بمحارة) + حمام 2 × 3 (باب 0.8 × 2.1، سقف جبس بدون محارة)
const living: PlasterRoom = { name: "صالة", lengthM: 5, widthM: 4, doors: 1, doorWM: 0.9, doorHM: 2.1, windows: 1, windowWM: 1.5, windowHM: 1.2, plasterCeiling: true };
const bath: PlasterRoom = { name: "حمام", lengthM: 3, widthM: 2, doors: 1, doorWM: 0.8, doorHM: 2.1, windows: 0, windowWM: 0, windowHM: 0, plasterCeiling: false };
// صالة: محيط 18 × 2.8 = 50.4، فتحات 1.89 + 1.8 = 3.69، صافي 46.71. حمام: محيط 10 × 2.8 = 28، فتحات 1.68، صافي 26.32
const pr = computePlasterPrecise([living, bath], DEFAULT_PLASTER);
eq("precise: living walls 46.71", pr.rooms[0].wallsM2, 46.71);
eq("precise: bath walls 26.32", pr.rooms[1].wallsM2, 26.32);
eq("precise: ceilings = living only (20)", pr.ceilingAreaM2, 20);
eq("precise: plaster 46.71 + 26.32 + 20 = 93.03", pr.plasterAreaM2, 93.03);
// أسمنت 93.03 × 12 = 1116.36 كجم = 23 شكارة. رمل 93.03 × 0.028 = 2.605 م³
eq("precise: cement 23 bags", pr.cementBags, 23);
eq("precise: sand 2.605 m3", pr.sandM3, 2.605, 0.001);
// مساحة الشقة مش مكتوبة: مجموع الأرضيات 20 + 6 = 26. فريسبو 26 × 0.44 = 11.44 م = 4 أعواد. فايبر 13 م = لفة. وفي تحذير
eq("precise: apartment area from the rooms = 26", pr.apartmentAreaUsedM2, 26);
eq("precise: frisbo 4 bars", pr.frisboBars, 4);
eq("precise: mesh 1 roll", pr.meshRolls, 1);
truthy("precise: warns that the apartment area came from the rooms", pr.warnings.some((w) => w.includes("مجموع أرضيات")));
// مساحة الشقة 100 مكتوبة: فريسبو 15 عود وبدون التحذير
const pr100 = computePlasterPrecise([living, bath], DEFAULT_PLASTER, 100);
eq("precise with apartment area 100: frisbo 15 bars", pr100.frisboBars, 15);
truthy("precise with apartment area: no fallback warning", !pr100.warnings.some((w) => w.includes("مجموع أرضيات")));
// ارتفاع الغرفة 3.2 بدل 2.8: صالة 18 × 3.2 = 57.6 - 3.69 = 53.91
eq("precise: room height 3.2 m", computePlasterPrecise([{ ...living, heightM: 3.2 }], DEFAULT_PLASTER).rooms[0].wallsM2, 53.91);
// كل الأسقف مقفولة: ما فيش أسقف، وإكسسوارات × 0.75
const noCeil = computePlasterPrecise([{ ...living, plasterCeiling: false }, bath], DEFAULT_PLASTER, 100);
eq("precise, no ceilings at all: ceilings 0", noCeil.ceilingAreaM2, 0);
eq("precise, no ceilings: frisbo 44 x 0.75 = 33 m = 11 bars", noCeil.frisboBars, 11);
// فتحات أكبر من الحيطة: تحذير
// 30 باب × 1.89 + شباك 1.8 = 58.5 م² أكبر من حوائط الصالة (50.4)
truthy("openings bigger than the walls warn", computePlasterPrecise([{ ...living, doors: 30 }], DEFAULT_PLASTER).warnings.some((w) => w.includes("أكبر من مساحة")));
truthy("no rooms warns", computePlasterPrecise([], DEFAULT_PLASTER).warnings.length > 0);

console.log(fails === 0 ? "\nALL TESTS PASSED" : `\n${fails} TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
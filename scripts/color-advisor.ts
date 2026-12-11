
// اختبار محرك مستشار الألوان. التشغيل: npx tsx scripts/test-color-advisor.ts
// كل قيم HEX المتوقعة اتحسبت بالإيد (HSL → RGB → تقريب) قبل التشغيل.
// الأرضية التجريبية: #D8C8B0 = (216,200,176) → H=36 ، S=80÷236=0.338983 ، L=392÷510=0.768627
import {
  generateProposals, validatePalette, hexToHsl, hslToHex, normalizeHex, classifyUndertone, classifyLightness,
  TIER_IDS, ELEMENTS, type StyleId, type LightLevel, type PaletteHex,
} from "../src/lib/colorAdvisor";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = got === want;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${String(got)} want ${String(want)}`);
};
const near = (name: string, got: number, want: number, tol = 0.0005) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got.toFixed(6)} want ${want}`);
};
const truthy = (name: string, v: boolean) => { if (!v) fails++; console.log(`${v ? "PASS" : "FAIL"}  ${name}`); };

const ANCHOR = "#D8C8B0";

// ---- أدوات الألوان ----
const a = hexToHsl(ANCHOR);
near("anchor H = 36", a.h, 36);
near("anchor S = 80/236", a.s, 0.338983);
near("anchor L = 392/510", a.l, 0.768627);
const red = hexToHsl("#FF0000");
near("red H", red.h, 0); near("red S", red.s, 1); near("red L", red.l, 0.5);
near("gray S = 0", hexToHsl("#808080").s, 0);
near("gray L = 128/255", hexToHsl("#808080").l, 0.501961);
eq("normalize #abc", normalizeHex("abc"), "#AABBCC");
eq("normalize bad", normalizeHex("#12345"), null);
eq("hsl→hex (36, .12, .90)", hslToHex(36, 0.12, 0.9), "#E9E6E2");
eq("undertone beige = warm", classifyUndertone(ANCHOR), "warm");
eq("undertone blue-gray #8090A0 = cool (H=210)", classifyUndertone("#8090A0"), "cool");
eq("undertone #909090 = neutral", classifyUndertone("#909090"), "neutral");
eq("lightness beige = light", classifyLightness(ANCHOR), "light");
eq("lightness #3A2A20 = dark", classifyLightness("#3A2A20"), "dark");

// ---- الحالة الأساسية: طراز modern، إضاءة عادية ----
const base = generateProposals({ anchorHex: ANCHOR });
const [eco, bal, lux] = base.proposals;
eq("tiers order", base.proposals.map((p) => p.tier).join(","), TIER_IDS.join(","));

// اقتصادي: الحوائط S=.12 L=.90 → #E9E6E2 (الفرق عن الأرضية .131 فمفيش تصليح)
eq("eco walls", eco.colors.walls, "#E9E6E2");
// حايط التميّز: S=.16 L=.80 → الفرق .031 < .08 → يترفع لـ L=.768627+.08=.848627 → #DFDAD2
eq("eco feature (pushed to L=.8486)", eco.colors.feature, "#DFDAD2");
eq("eco doors", eco.colors.doors, "#BDB5A8");
eq("eco accents", eco.colors.accents, "#8F7856");
eq("eco ceiling (L=.94,S=.05)", eco.colors.ceiling, "#F0F0EF");
eq("eco adjustments = 1 (feature only)", eco.adjustments.length, 1);
eq("eco harmony", eco.harmony, "monochromatic");

// متوازن
eq("bal walls", bal.colors.walls, "#E0DCD6");
// حايط التميّز H=56 S=.20 L=.72 → أقل من الأرضية بـ .0486 → ينزل لـ L=.768627-.08=.688627 → #BFBDA0
eq("bal feature (pushed down to L=.6886)", bal.colors.feature, "#BFBDA0");
eq("bal doors", bal.colors.doors, "#A19078");
eq("bal accents (H=16)", bal.colors.accents, "#895643");
eq("bal ceiling", bal.colors.ceiling, "#F0F0EF");

// فاخر
// الحوائط L=.84 → الفرق .0714 < .08 → ترتفع لـ L=.848627 → #DCD9D5
eq("lux walls (pushed to L=.8486)", lux.colors.walls, "#DCD9D5");
eq("lux feature (H=21)", lux.colors.feature, "#C2A08E");
eq("lux doors (complement H=216, L=.25)", lux.colors.doors, "#303D50");
eq("lux accents gold", lux.colors.accents, "#C9A24B");
eq("lux ceiling", lux.colors.ceiling, "#F0F0EF");

for (const p of base.proposals) eq(`no leftover violations: ${p.tier}`, p.violations.length, 0);

// ---- إضاءة خافتة: الحوائط +.03 → L=.93 → #EFEEEB، والسقف L=.97 → #F8F7F7 ----
const dim = generateProposals({ anchorHex: ANCHOR, light: "dim" }).proposals[0];
eq("dim eco walls", dim.colors.walls, "#EFEEEB");
eq("dim eco ceiling", dim.colors.ceiling, "#F8F7F7");

// ---- طراز scandinavian: تشبّع ×0.7 وإضاءة +.03 → التفاصيل S=.237288 L=.48 → #97805D ----
const sc = generateProposals({ anchorHex: ANCHOR, style: "scandinavian" }).proposals[0];
eq("scandinavian eco accents", sc.colors.accents, "#97805D");
eq("scandinavian eco walls (L=.93)", sc.colors.walls, "#EFEEEB");

// ---- لون غير مرغوب: بني #8B4513 (H=25) ----
// التفاصيل الاقتصادية H=36 L=.45 → قريبة منه (فرق 11° وإضاءة .14) → تتحرك +25° → H=61 → #8E8F56
const un = generateProposals({ anchorHex: ANCHOR, unwantedHexes: ["#8B4513"] }).proposals[0];
eq("unwanted: eco accents shifted to H=61", un.colors.accents, "#8E8F56");
eq("unwanted: only accents changed (walls)", un.colors.walls, "#E9E6E2");
truthy("unwanted: adjustment recorded", un.adjustments.some((x) => x.code === "unwanted_color" && x.element === "accents"));
eq("unwanted: no leftover violations", un.violations.length, 0);

// ---- التحقق بعد تعديل المستخدم ----
const edited: PaletteHex = { ...eco.colors, walls: "#D8C8B0" }; // الحايط نفس لون الأرضية
const v1 = validatePalette(edited, { floorHex: ANCHOR });
truthy("edit: wall = floor → wall_floor_separation", v1.some((x) => x.code === "wall_floor_separation" && x.element === "walls"));
// حايط أفتح تقريباً من السقف: #F2F0EC → L=(242+236)/510=.9373 والسقف L≈.939 (الفرق أقل من .03)
const v1b = validatePalette({ ...eco.colors, walls: "#F2F0EC" }, { floorHex: ANCHOR });
truthy("edit: wall almost as light as ceiling → ceiling_lighter", v1b.some((x) => x.code === "ceiling_lighter"));
const v2 = validatePalette({ ...eco.colors, doors: "#E3D9CC" }, { floorHex: ANCHOR }); // باب قريب جداً من الحايط
truthy("edit: door too close to wall → door_contrast", v2.some((x) => x.code === "door_contrast"));
const v3 = validatePalette({ ...eco.colors, feature: "#2E8B57" }, { floorHex: ANCHOR }); // أخضر بعيد عن الأرضية
truthy("edit: green feature → hue_harmony", v3.some((x) => x.code === "hue_harmony" && x.element === "feature"));
eq("valid palette stays valid", validatePalette(eco.colors, { floorHex: ANCHOR }).length, 0);

// ---- خطأ مدخلات ----
let threw = false;
try { generateProposals({ anchorHex: "zzz" }); } catch (e) { threw = (e as Error).message === "invalid_anchor_hex"; }
truthy("invalid anchor throws invalid_anchor_hex", threw);

// ---- اختبار خصائص: 400 أرضية عشوائية (ثابتة بالبذرة) × كل الطرز × كل الإضاءات × الاتساع ----
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const styles: StyleId[] = ["modern", "modern_luxury", "minimalist", "scandinavian", "modern_classic", "contemporary", "industrial", "japandi"];
const lights: LightLevel[] = ["bright", "normal", "dim"];
let combos = 0, bad = 0, badHex = 0, sameInSameOut = true;
const firstBad: string[] = [];
for (let i = 0; i < 400; i++) {
  const hex = "#" + [0, 0, 0].map(() => Math.floor(rnd() * 256).toString(16).padStart(2, "0")).join("").toUpperCase();
  const style = styles[i % styles.length];
  for (const light of lights) {
    for (const spacious of [false, true]) {
      const r1 = generateProposals({ anchorHex: hex, style, light, needsSpaciousFeel: spacious });
      const r2 = generateProposals({ anchorHex: hex, style, light, needsSpaciousFeel: spacious });
      if (JSON.stringify(r1) !== JSON.stringify(r2)) sameInSameOut = false;
      for (const p of r1.proposals) {
        combos++;
        if (p.violations.length) { bad++; if (firstBad.length < 5) firstBad.push(`${hex} ${style} ${light} ${spacious} ${p.tier} ${JSON.stringify(p.violations)}`); }
        for (const el of ELEMENTS) if (!/^#[0-9A-F]{6}$/.test(p.colors[el])) badHex++;
      }
    }
  }
}
console.log(`combos tested: ${combos}`);
if (firstBad.length) console.log("first failures:\n" + firstBad.join("\n"));
eq("property: zero leftover violations", bad, 0);
eq("property: all outputs valid HEX", badHex, 0);
truthy("property: deterministic (same input → same output)", sameInSameOut);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
// محرك قواعد مستشار الألوان (Golden AI Designer - المرحلة الأولى).
// كود بحت: بدون AI وبدون اتصال بقاعدة بيانات. نفس المدخلات تدي نفس النتيجة دايماً (مفيش عشوائية).
// المبدأ: لون العنصر الثابت (مثلاً سيراميك الأرضية) هو نقطة البداية، والمحرك يبني الباقي حواليه،
// والطراز بيضبط الدرجات بس (تشبّع وإضاءة). بعد التوليد القواعد بتتحقق وبتصلّح، والمتبقي يتبلّغ عنه.
// الدالة validatePalette مصدّرة عشان تُستخدم بعد ما المستخدم يغيّر لون عنصر واحد.

export type Hsl = { h: number; s: number; l: number }; // h بالدرجات 0-360، s و l من 0 لـ 1

export type ElementId = "walls" | "feature" | "doors" | "ceiling" | "accents";
export type RoleId = "primary" | "secondary" | "auxiliary" | "detail";
export type TierId = "economic_elegant" | "modern_balanced" | "luxury_premium";
export type HarmonyId = "monochromatic" | "analogous" | "complementary_accent";
export type LightLevel = "bright" | "normal" | "dim";
export type Undertone = "warm" | "cool" | "neutral";
export type AnchorLightness = "light" | "medium" | "dark";
export type StyleId =
  | "modern"
  | "modern_luxury"
  | "minimalist"
  | "scandinavian"
  | "modern_classic"
  | "contemporary"
  | "industrial"
  | "japandi";

export type RuleCode =
  | "wall_floor_separation"
  | "ceiling_lighter"
  | "door_contrast"
  | "hue_harmony"
  | "saturation_cap"
  | "unwanted_color";

export const ELEMENTS: ElementId[] = ["walls", "feature", "doors", "ceiling", "accents"];
export const TIER_IDS: TierId[] = ["economic_elegant", "modern_balanced", "luxury_premium"];

// الدور اللوني لكل عنصر: أساسي (الحوائط) / ثانوي (حايط تميّز) / مساعد (الأبواب والسقف) / تفاصيل (إكسسوارات)
export const ELEMENT_ROLE: Record<ElementId, RoleId> = {
  walls: "primary",
  feature: "secondary",
  doors: "auxiliary",
  ceiling: "auxiliary",
  accents: "detail",
};

export const GOLD_ACCENT = "#C9A24B"; // لون ذهبي ثابت لتفاصيل الفخامة (معدن، مستثنى من قاعدة تناسق الدرجة)

// ثوابت القواعد
const EPS = 0.005; // سماحية تقريب الألوان لـ 8 بت
const MIN_WALL_FLOOR_DL = 0.08; // أقل فرق إضاءة بين الحايط والأرضية
const MIN_CEILING_DL = 0.03; // السقف أفتح من الحايط بالفرق ده على الأقل
const MIN_DOOR_WALL_DL = 0.12; // أقل فرق إضاءة بين الباب والحايط
const MAX_HUE_DIFF = 40; // أقصى فرق درجة عن لون الأرضية (تناسق متجاور)
const COMPLEMENT_TOL = 15; // سماحية اللون المكمّل (180 ± 15)
const COMPLEMENT_MAX_SAT = 0.35;
const MIN_CHROMA_FOR_HUE = 0.05; // تحت الحد ده الدرجة مش مؤثرة (ألوان قريبة من الرمادي)
const WALL_L_MAX = 0.93; // الحايط ما يزيدش عن كده عشان يفضل مكان للسقف الأفتح
const L_MIN = 0.05;
const L_MAX_OTHER = 0.95;
const NEUTRAL_ANCHOR_SAT = 0.06; // الأرضية تحت التشبع ده تتعامل كمحايدة
const NEUTRAL_REF_HUE = 40; // درجة مرجعية دافئة خفيفة لو الأرضية رمادية
const UNWANTED_HUE_DIFF = 20;
const UNWANTED_L_DIFF = 0.3;
const UNWANTED_MIN_SAT = 0.1;
const SAT_CAP: Record<ElementId, number> = {
  walls: 0.2,
  feature: 0.45,
  doors: 0.45,
  ceiling: 0.1,
  accents: 0.45,
};

// ---------- أدوات الألوان ----------

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const normHue = (h: number) => ((h % 360) + 360) % 360;
export const hueDiff = (a: number, b: number) => {
  const d = Math.abs(normHue(a) - normHue(b));
  return Math.min(d, 360 - d);
};

// يقبل #RGB أو #RRGGBB (بدون # كمان) ويرجّع #RRGGBB بحروف كبيرة، أو null لو غلط
export function normalizeHex(input: string): string | null {
  if (typeof input !== "string") return null;
  let t = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(t)) t = t.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(t)) return null;
  return "#" + t.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const n = normalizeHex(hex);
  if (!n) throw new Error("invalid_hex");
  return { r: parseInt(n.slice(1, 3), 16), g: parseInt(n.slice(3, 5), 16), b: parseInt(n.slice(5, 7), 16) };
}

export function hexToHsl(hex: string): Hsl {
  const { r: R, g: G, b: B } = hexToRgb(hex);
  const r = R / 255, g = G / 255, b = B / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = 60 * (((g - b) / d) % 6);
  else if (max === g) h = 60 * ((b - r) / d + 2);
  else h = 60 * ((r - g) / d + 4);
  return { h: normHue(h), s, l };
}

export function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = normHue(h) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;
  const sector = Math.floor(hp);
  const table: [number, number, number][] = [
    [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x],
  ];
  const [r1, g1, b1] = table[Math.min(sector, 5)];
  const to = (v: number) => clamp(Math.round((v + m) * 255), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + to(r1) + to(g1) + to(b1);
}

const chromaOf = (c: Hsl) => (1 - Math.abs(2 * c.l - 1)) * c.s;

export function classifyUndertone(hex: string): Undertone {
  const { h, s } = hexToHsl(hex);
  if (s < NEUTRAL_ANCHOR_SAT) return "neutral";
  if (h < 70 || h >= 330) return "warm";
  if (h >= 150 && h <= 270) return "cool";
  return "neutral";
}

export function classifyLightness(hex: string): AnchorLightness {
  const { l } = hexToHsl(hex);
  if (l < 0.35) return "dark";
  if (l > 0.65) return "light";
  return "medium";
}

const refHueOf = (floor: Hsl) => (floor.s < NEUTRAL_ANCHOR_SAT ? NEUTRAL_REF_HUE : floor.h);

// ---------- ضبط الطراز ----------
// الطراز بيضبط التشبّع (ضرب) والإضاءة (إزاحة) بس. مفيش تغيير في العلاقات اللونية.
export const STYLE_TUNING: Record<StyleId, { satMul: number; lightShift: number }> = {
  modern: { satMul: 1.0, lightShift: 0 },
  modern_luxury: { satMul: 1.0, lightShift: -0.02 },
  minimalist: { satMul: 0.6, lightShift: 0.02 },
  scandinavian: { satMul: 0.7, lightShift: 0.03 },
  modern_classic: { satMul: 1.1, lightShift: -0.01 },
  contemporary: { satMul: 1.0, lightShift: 0 },
  industrial: { satMul: 0.5, lightShift: -0.04 },
  japandi: { satMul: 0.8, lightShift: -0.01 },
};

// تعديل إضاءة الحوائط حسب الإضاءة الطبيعية والإحساس بالاتساع
const LIGHT_WALL_ADJ: Record<LightLevel, number> = { bright: -0.02, normal: 0, dim: 0.03 };
const SPACIOUS_WALL_ADJ = 0.02;

// ---------- تعريف المقترحات الثلاثة ----------
type Spec = { hueOffset: number; sMin: number; sMax: number; l: number };
type TierDef = {
  harmony: HarmonyId;
  specs: Record<"walls" | "feature" | "doors", Spec>;
  accents: Spec | { fixedHex: string };
};

export const TIERS: Record<TierId, TierDef> = {
  // اقتصادي أنيق: درجات من نفس لون الأرضية (أحادي اللون)
  economic_elegant: {
    harmony: "monochromatic",
    specs: {
      walls: { hueOffset: 0, sMin: 0.04, sMax: 0.12, l: 0.9 },
      feature: { hueOffset: 0, sMin: 0.08, sMax: 0.16, l: 0.8 },
      doors: { hueOffset: 0, sMin: 0.06, sMax: 0.14, l: 0.7 },
    },
    accents: { hueOffset: 0, sMin: 0.1, sMax: 0.25, l: 0.45 },
  },
  // مودرن متوازن: ألوان متجاورة (± 20 درجة)
  modern_balanced: {
    harmony: "analogous",
    specs: {
      walls: { hueOffset: 0, sMin: 0.05, sMax: 0.14, l: 0.86 },
      feature: { hueOffset: 20, sMin: 0.1, sMax: 0.2, l: 0.72 },
      doors: { hueOffset: 0, sMin: 0.08, sMax: 0.18, l: 0.55 },
    },
    accents: { hueOffset: -20, sMin: 0.2, sMax: 0.4, l: 0.4 },
  },
  // فاخر: حوائط هادية + أبواب بلون مكمّل غامق + تفاصيل ذهبية
  luxury_premium: {
    harmony: "complementary_accent",
    specs: {
      walls: { hueOffset: 0, sMin: 0.04, sMax: 0.1, l: 0.84 },
      feature: { hueOffset: -15, sMin: 0.12, sMax: 0.3, l: 0.66 },
      doors: { hueOffset: 180, sMin: 0.08, sMax: 0.25, l: 0.25 },
    },
    accents: { fixedHex: GOLD_ACCENT },
  },
};

// ---------- الأنواع العامة ----------
export type PaletteHex = Record<ElementId, string>;

export type AdvisorInput = {
  anchorHex: string; // لون العنصر الثابت (الأرضية في المرحلة الأولى)
  style?: StyleId;
  light?: LightLevel;
  needsSpaciousFeel?: boolean;
  unwantedHexes?: string[]; // ألوان العميل مش عايزها
};

export type ValidationContext = { floorHex: string; unwantedHexes?: string[] };

export type Violation = { code: RuleCode; element: ElementId };
export type Adjustment = { code: RuleCode; element: ElementId; fromHex: string; toHex: string };

export type Proposal = {
  tier: TierId;
  harmony: HarmonyId;
  colors: PaletteHex;
  adjustments: Adjustment[]; // اللي المحرك صلّحه تلقائياً
  violations: Violation[]; // اللي فضل مخالف بعد التصليح (المفروض فاضي)
};

export type AdvisorResult = {
  anchor: { hex: string; hsl: Hsl; undertone: Undertone; lightness: AnchorLightness };
  proposals: Proposal[];
};

// ---------- التحقق من القواعد (بيشتغل على أكواد HEX عشان يصلح بعد تعديل المستخدم) ----------

function parseUnwanted(list: string[] | undefined): Hsl[] {
  const out: Hsl[] = [];
  for (const x of list ?? []) {
    const n = normalizeHex(x);
    if (n) out.push(hexToHsl(n));
  }
  return out;
}

function unwantedHit(c: Hsl, unwanted: Hsl[]): boolean {
  if (chromaOf(c) < MIN_CHROMA_FOR_HUE) return false;
  return unwanted.some(
    (u) => u.s > UNWANTED_MIN_SAT && hueDiff(c.h, u.h) < UNWANTED_HUE_DIFF && Math.abs(c.l - u.l) < UNWANTED_L_DIFF
  );
}

function hueRelationOk(c: Hsl, refHue: number): boolean {
  if (chromaOf(c) < MIN_CHROMA_FOR_HUE) return true;
  const d = hueDiff(c.h, refHue);
  if (d <= MAX_HUE_DIFF) return true;
  return Math.abs(d - 180) <= COMPLEMENT_TOL && c.s <= COMPLEMENT_MAX_SAT;
}

export function validatePalette(colors: PaletteHex, ctx: ValidationContext): Violation[] {
  const floor = hexToHsl(ctx.floorHex);
  const refHue = refHueOf(floor);
  const unwanted = parseUnwanted(ctx.unwantedHexes);
  const hsl = {} as Record<ElementId, Hsl>;
  for (const el of ELEMENTS) hsl[el] = hexToHsl(colors[el]);
  const out: Violation[] = [];

  for (const el of ["walls", "feature"] as const) {
    if (Math.abs(hsl[el].l - floor.l) < MIN_WALL_FLOOR_DL - EPS) out.push({ code: "wall_floor_separation", element: el });
  }
  if (hsl.ceiling.l < hsl.walls.l + MIN_CEILING_DL - EPS) out.push({ code: "ceiling_lighter", element: "ceiling" });
  if (Math.abs(hsl.doors.l - hsl.walls.l) < MIN_DOOR_WALL_DL - EPS) out.push({ code: "door_contrast", element: "doors" });

  for (const el of ELEMENTS) {
    const isGold = el === "accents" && colors.accents.toUpperCase() === GOLD_ACCENT;
    // الذهب لون معدني ثابت: مستثنى من قاعدتي الدرجة والتشبّع (تشبّعه 0.538 أعلى من حد التفاصيل)
    if (!isGold && !hueRelationOk(hsl[el], refHue)) out.push({ code: "hue_harmony", element: el });
    if (!isGold && hsl[el].s > SAT_CAP[el] + EPS) out.push({ code: "saturation_cap", element: el });
    if (unwantedHit(hsl[el], unwanted)) out.push({ code: "unwanted_color", element: el });
  }
  return out;
}

// ---------- التوليد ----------

function buildProposal(tier: TierId, input: AdvisorInput, anchorHex: string, unwanted: Hsl[]): Proposal {
  const def = TIERS[tier];
  const tune = STYLE_TUNING[input.style ?? "modern"];
  const floor = hexToHsl(anchorHex);
  const refHue = refHueOf(floor);
  const effSat = floor.s * tune.satMul;
  const wallAdj = LIGHT_WALL_ADJ[input.light ?? "normal"] + (input.needsSpaciousFeel ? SPACIOUS_WALL_ADJ : 0);
  const adjustments: Adjustment[] = [];

  const make = (spec: Spec, el: ElementId): Hsl => {
    const lCap = el === "walls" || el === "feature" ? WALL_L_MAX : L_MAX_OTHER;
    const l = clamp(spec.l + tune.lightShift + (el === "walls" ? wallAdj : 0), L_MIN, lCap);
    return { h: normHue(refHue + spec.hueOffset), s: clamp(effSat, spec.sMin, spec.sMax), l };
  };
  const hex = (c: Hsl) => hslToHex(c.h, c.s, c.l);
  const record = (code: RuleCode, element: ElementId, from: Hsl, to: Hsl) =>
    adjustments.push({ code, element, fromHex: hex(from), toHex: hex(to) });

  const c = {} as Record<ElementId, Hsl>;
  c.walls = make(def.specs.walls, "walls");
  c.feature = make(def.specs.feature, "feature");
  c.doors = make(def.specs.doors, "doors");
  const goldFixed = "fixedHex" in def.accents;
  c.accents = goldFixed ? hexToHsl((def.accents as { fixedHex: string }).fixedHex) : make(def.accents as Spec, "accents");

  // 1) فصل الحوائط عن الأرضية: لو الفرق في الإضاءة أقل من الحد، ندفع بعيد عن الأرضية
  for (const el of ["walls", "feature"] as const) {
    const d = c[el].l - floor.l;
    if (Math.abs(d) < MIN_WALL_FLOOR_DL) {
      const up = floor.l + MIN_WALL_FLOOR_DL;
      const down = floor.l - MIN_WALL_FLOOR_DL;
      const target = d >= 0 && up <= WALL_L_MAX ? up : down >= L_MIN ? down : clamp(up, L_MIN, WALL_L_MAX);
      const before = c[el];
      c[el] = { ...before, l: target };
      record("wall_floor_separation", el, before, c[el]);
    }
  }

  // 2) السقف: أفتح من الحايط (محسوب بعد تصليح الحايط)، ودرجته قريبة من المحايد
  c.ceiling = {
    h: refHue,
    s: Math.min(effSat, 0.05),
    l: clamp(Math.max(c.walls.l + 0.04, 0.94), 0, 0.97),
  };

  // 3) تباين الباب مع الحايط
  if (Math.abs(c.doors.l - c.walls.l) < MIN_DOOR_WALL_DL) {
    const down = c.walls.l - MIN_DOOR_WALL_DL;
    const target = down >= L_MIN ? down : c.walls.l + MIN_DOOR_WALL_DL;
    const before = c.doors;
    c.doors = { ...before, l: target };
    record("door_contrast", "doors", before, c.doors);
  }

  // 4) الألوان غير المرغوبة: نزحزح الدرجة 25 درجة لأي اتجاه، بشرط تفضل في حدود تناسق الدرجة
  for (const el of ELEMENTS) {
    if (el === "accents" && goldFixed) continue;
    const before = c[el];
    if (!unwantedHit(hexToHsl(hex(before)), unwanted)) continue;
    for (const shift of [25, -25]) {
      const cand: Hsl = { ...before, h: normHue(before.h + shift) };
      const candHsl = hexToHsl(hex(cand));
      if (!unwantedHit(candHsl, unwanted) && hueRelationOk(candHsl, refHue)) {
        c[el] = cand;
        record("unwanted_color", el, before, cand);
        break;
      }
    }
  }

  const colors = {} as PaletteHex;
  for (const el of ELEMENTS) colors[el] = hex(c[el]);
  const violations = validatePalette(colors, { floorHex: anchorHex, unwantedHexes: input.unwantedHexes });
  return { tier, harmony: def.harmony, colors, adjustments, violations };
}

export function generateProposals(input: AdvisorInput): AdvisorResult {
  const anchorHex = normalizeHex(input.anchorHex);
  if (!anchorHex) throw new Error("invalid_anchor_hex");
  const unwanted = parseUnwanted(input.unwantedHexes);
  return {
    anchor: {
      hex: anchorHex,
      hsl: hexToHsl(anchorHex),
      undertone: classifyUndertone(anchorHex),
      lightness: classifyLightness(anchorHex),
    },
    proposals: TIER_IDS.map((tier) => buildProposal(tier, input, anchorHex, unwanted)),
  };
}
// ---------- بدائل مقترحة بعد تعديل المستخدم ----------
// لو اللون المعدّل بيخالف قاعدة، بنجرّب شبكة ألوان مرتبطة بالقواعد ونرجّع أقرب بدائل سليمة للون اللي اختاره المستخدم.
// الشبكة: إضاءة على كل المدى (خطوة 0.01) × درجات حوالين اللون نفسه، وحوالين درجة الأرضية، وحوالين المكمّل.
// (القواعد نفسها نسبةً للأرضية والحايط، فلازم البدائل ماتتقيّدش بقرب اللون المعدّل بس.)
// البديل السليم = مفيهوش مخالفة على العنصر نفسه، ومفيهوش مخالفة جديدة على عناصر تانية بسبب التغيير.
// لو العنصر سليم أصلاً بترجع قائمة فاضية (مفيش داعي لبدائل).
const ALT_HUE_OWN = [0, 10, -10, 20, -20, 30, -30];
const ALT_HUE_REF = [0, 15, -15, 30, -30];
const ALT_HUE_COMPLEMENT = [180, 170, 190];
const ALT_SAT_MARGIN = 0.02; // هامش أمان من حد التشبّع عشان تقريب 8 بت

export function suggestAlternatives(
  colors: PaletteHex,
  element: ElementId,
  ctx: ValidationContext,
  max = 3
): string[] {
  const key = (v: Violation) => v.code + ":" + v.element;
  const before = validatePalette(colors, ctx);
  if (!before.some((v) => v.element === element)) return [];
  const allowed = new Set(before.filter((v) => v.element !== element).map(key));

  const base = hexToHsl(colors[element]);
  const ref = refHueOf(hexToHsl(ctx.floorHex));
  const sat = Math.min(base.s, SAT_CAP[element] - ALT_SAT_MARGIN);
  const hues = new Set<number>();
  for (const d of ALT_HUE_OWN) hues.add(Math.round(normHue(base.h + d)));
  for (const d of ALT_HUE_REF) hues.add(Math.round(normHue(ref + d)));
  for (const d of ALT_HUE_COMPLEMENT) hues.add(Math.round(normHue(ref + d)));

  const seen = new Set<string>([colors[element].toUpperCase()]);
  const found: { hex: string; score: number }[] = [];
  for (let step = 5; step <= 97; step++) {
    const l = step / 100;
    for (const h of hues) {
      const hex = hslToHex(h, sat, l);
      if (seen.has(hex)) continue;
      seen.add(hex);
      const after = validatePalette({ ...colors, [element]: hex }, ctx);
      if (after.every((v) => v.element !== element && allowed.has(key(v)))) {
        // البدائل اللي بتخلّي اللوحة كلها سليمة ليها الأولوية، وبعدها الأقرب للون اللي اختاره المستخدم
        found.push({ hex, score: after.length + Math.abs(l - base.l) + hueDiff(h, base.h) / 200 });
      }
    }
  }
  found.sort((a, b) => a.score - b.score);
  return found.slice(0, max).map((f) => f.hex);
}
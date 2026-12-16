// كل نصوص وحدة Golden AI Designer القابلة للترجمة مستقبلاً في مكان واحد.
import type { ElementId, RoleId, TierId, HarmonyId, RuleCode, LightLevel, Undertone, AnchorLightness } from "./colorAdvisor";

export const UNIT_TYPE_LABELS = { apartment: "شقة", villa: "فيلا", duplex: "دوبلكس" } as const;
export const UNIT_CONDITION_LABELS = {
  red_brick: "طوب أحمر",
  plastered: "محارة",
  half_finished: "نصف تشطيب",
  finished: "تشطيب قائم",
  full_renovation: "تجديد كامل",
} as const;
export const LIGHT_LEVEL_LABELS: Record<LightLevel, string> = { bright: "مضيئة", normal: "عادية", dim: "خافتة" };
export const WINDOW_SIZE_LABELS = { small: "صغيرة", medium: "متوسطة", large: "كبيرة" } as const;
export const LUXURY_LEVEL_LABELS = { economic: "اقتصادي", balanced: "متوازن", luxury: "فاخر" } as const;
export const ORIENTATION_OPTIONS = ["شمالي", "جنوبي", "شرقي", "غربي", "بحري", "قبلي", "شمال شرقي", "شمال غربي", "جنوب شرقي", "جنوب غربي"] as const;

export const STATUS_LABELS = {
  draft: "مسودة",
  proposals_ready: "المقترحات جاهزة",
  approved: "معتمد",
  archived: "مؤرشف",
} as const;

export const ELEMENT_LABELS: Record<ElementId, string> = {
  walls: "الحوائط",
  feature: "حايط التميّز",
  doors: "الأبواب والحلق",
  ceiling: "السقف",
  accents: "التفاصيل والإكسسوارات",
};
export const ROLE_LABELS: Record<RoleId, string> = {
  primary: "اللون الأساسي",
  secondary: "اللون الثانوي",
  auxiliary: "اللون المساعد",
  detail: "لون التفاصيل",
};

export const TIER_LABELS: Record<TierId, { name: string; en: string; summary: string }> = {
  economic_elegant: { name: "اقتصادي أنيق", en: "Economic Elegant", summary: "درجات هادئة من نفس لون الأرضية، تكلفة أقل وإحساس نظيف." },
  modern_balanced: { name: "مودرن متوازن", en: "Modern Balanced", summary: "ألوان متجاورة مع حايط تميّز، توازن بين الدفء والحداثة." },
  luxury_premium: { name: "فاخر", en: "Luxury Premium", summary: "حوائط هادية مع أبواب غامقة بلون مكمّل وتفاصيل ذهبية." },
};
export const HARMONY_LABELS: Record<HarmonyId, string> = {
  monochromatic: "تناسق أحادي (درجات من لون واحد)",
  analogous: "تناسق متجاور (ألوان متقاربة)",
  complementary_accent: "تناسق مكمّل (لون مقابل في التفاصيل)",
};

export const RULE_MESSAGES: Record<RuleCode, string> = {
  wall_floor_separation: "لون قريب جداً من الأرضية في الإضاءة، فهيختفي عنها بصرياً.",
  ceiling_lighter: "السقف لازم يكون أفتح من الحوائط بفرق واضح.",
  door_contrast: "الباب قريب جداً من الحايط في الإضاءة، فالتباين ضعيف.",
  hue_harmony: "درجة اللون بعيدة عن درجة الأرضية ومش متناسقة معاها.",
  saturation_cap: "اللون مشبّع أكتر من اللازم للعنصر ده.",
  unwanted_color: "اللون قريب من لون العميل مش عايزه.",
};
export const ADJUSTMENT_MESSAGES: Record<RuleCode, string> = {
  wall_floor_separation: "اتعدّلت الإضاءة عشان العنصر يتميّز عن الأرضية.",
  ceiling_lighter: "اتعدّل السقف ليكون أفتح من الحوائط.",
  door_contrast: "اتعدّلت إضاءة الباب لتباين أوضح مع الحايط.",
  hue_harmony: "اتعدّلت الدرجة لتناسق أفضل.",
  saturation_cap: "اتخفّض التشبّع.",
  unwanted_color: "اتحرّكت الدرجة بعيد عن لون العميل مش عايزه.",
};

export const UNDERTONE_LABELS: Record<Undertone, string> = { warm: "دافئ", cool: "بارد", neutral: "محايد" };
export const ANCHOR_LIGHTNESS_LABELS: Record<AnchorLightness, string> = { light: "فاتح", medium: "متوسط", dark: "غامق" };

export const ERRORS = {
  tablesMissing: "جداول مستشار التصميم لسه ماتنشأتش في قاعدة البيانات. نفّذ ملف SQL الدفعة 45 الأول.",
  columnMissing: "قاعدة البيانات محتاجة تحديث (جدول أو عمود جديد). نفّذ ملفات SQL الدفعتين 48 و49 الأول.",
  forbidden: "مفيش صلاحية للعملية دي.",
  invalidValue: "قيمة غير صالحة في البيانات المدخلة.",
  duplicate: "العنصر ده موجود بالفعل.",
  generic: "حصل خطأ غير متوقع، حاول مرة تانية.",
};

// مساعد فهم تفضيلات العميل بالذكاء الاصطناعي
export const AI_PREFS = {
  title: "ملاحظات العميل وفهم تفضيلاته بالذكاء الاصطناعي",
  hint: "اكتب ملاحظات العميل زي ما قالها، وهتتحفظ مع المشروع لما تضغط حفظ. ولو ضغطت «حلّل الملاحظات» المساعد يقترح ألوان مفضلة وغير مرغوبة وطراز ومستوى فخامة. الاقتراحات مابتتطبقش إلا بعد ما تراجعها وتختارها بإيدك، والتحليل بيشتغل بضغطة زرار بس (مش مع كل تغيير).",
  placeholder: "مثال: عايزين جو هادي ومريح، بنحب البيج والذهبي ومش بنحب البني الغامق، والشقة صغيرة ومحتاجة تبان أوسع.",
  button: "حلّل الملاحظات",
  busy: "جاري التحليل...",
  understood: "فهمت من الملاحظات",
  apply: "تطبيق المحدد على بيانات المشروع",
  applied: "اتطبق على بيانات المشروع. احفظ المشروع عشان التعديل يثبت.",
  unclearTitle: "اسأل العميل عن",
  nothing: "ماطلعش من الملاحظات تفضيلات واضحة.",
  yes: "نعم",
  no: "لا",
  fields: {
    favoriteColors: "ألوان مفضلة",
    unwantedColors: "ألوان غير مرغوبة",
    styleKey: "الطراز",
    luxuryLevel: "مستوى الفخامة",
    needsSpaciousFeel: "معالجة لونية للاتساع",
    keepFurniture: "الاحتفاظ بالأثاث الحالي",
  },
  remaining: (n: number) => `متبقي لك ${n} طلب النهارده.`,
  counter: (n: number, max: number) => `${n} / ${max}`,
} as const;

// خامات الدهانات (تبويب الخامات)
export const PAINT_LABELS = {
  matchQuality: { exact: "مطابق تقريباً", very_close: "قريب جداً", close: "قريب", far: "بعيد" },
  elements: { walls: "دهان الحوائط", feature: "دهان حايط التميّز", ceiling: "دهان السقف" },
  screenDisclaimer: "لون الدهان على الشاشة تقريبي. راجع كرت الألوان الفعلي من الشركة قبل الاعتماد.",
  needProposals: "ولّد المقترحات من تبويب «الألوان» الأول، وبعدها يظهر هنا أقرب دهانات من الكتالوج.",
  emptyCatalog: "كتالوج الدهانات فاضي. لازم الإدارة تستورد ألوان الدهانات الحقيقية الأول.",
  emptyCatalogManage: "استورد ألوان الدهانات من القسم اللي تحت (من Excel أو CSV).",
  farWarning: "مفيش لون قريب في الكتالوج، ده أقرب لون متاح وبيختلف بوضوح.",
  notInCatalog: "غير متوفر في الكتالوج",
  chosen: "الدهان المختار",
  choose: "اختيار",
  chosenMark: "مختار",
  clear: "إلغاء الاختيار",
  staleWarning: "لون العنصر اتغيّر بعد الاختيار، راجع الاختيار.",
  importTitle: "استيراد ألوان الدهانات (للإدارة)",
  importHint: "الصق الصفوف المنسوخة من Excel أو اختار ملف CSV. الأعمدة المطلوبة: brand (الشركة) و color_code (كود اللون) و hex (اللون على الشاشة). الباقي اختياري. الصف المكرر (نفس الشركة والمنتج والكود) بيتحدّث بدل ما يتكرر.",
  templateTitle: "عناوين الأعمدة المقترحة",
  chooseFile: "اختيار ملف CSV من الجهاز",
  fileChosen: (name: string) => `الملف المختار: ${name}`,
  fileTooBig: "الملف كبير (الحد 3 ميجا). قسّمه لأجزاء.",
  fileReadError: "تعذّر قراءة الملف. جرّب تنسخ محتواه وتلصقه في الخانة.",
  excelHint: "لو الملف Excel (xlsx) احفظه كـ CSV من Excel، أو انسخ الصفوف والصقها في الخانة.",
  check: "فحص الملف",
  doImport: (n: number) => `استيراد ${n} لون`,
  importing: "جاري الاستيراد...",
  imported: (n: number) => `تم استيراد ${n} لون.`,
  catalogTitle: "كتالوج الدهانات",
  count: (n: number) => `${n} لون`,
  search: "ابحث بالشركة أو الكود أو الاسم",
  delete: "حذف",
  confirmDelete: "تأكيد الحذف",
  cancel: "إلغاء",
} as const;

// تبويب «الغرف»: نموذج تصميم الفراغ ومولّد البرومت
export const SPACE_LABELS = {
  floorMaterial: { porcelain: "بورسلين", ceramic: "سيراميك" },
  floorFinish: { glossy: "لامع", matte: "مط" },
  ceilingType: {
    flat_led_trough: "فلات + بروفايل ليد + بيت نور",
    flat_only: "فلات فقط",
    trough_only: "بيت نور فقط",
    cornices: "كرانيش",
    paint_only: "دهان فقط",
  },
  // وصف نوع السقف جوه البرومت
  ceilingPrompt: {
    flat_led_trough: "سقف فلات (جبس بورد مسطح) مع بروفايل ليد وبيت نور",
    flat_only: "سقف فلات (جبس بورد مسطح) فقط بدون بيت نور",
    trough_only: "بيت نور فقط بدون بروفايل ليد",
    cornices: "كرانيش جبسية",
    paint_only: "دهان فقط بدون جبس بورد",
  },
  furnitureSet: { modern_chic_dining: "انترية مودرن شيك + سفرة", corner_tv_unit: "ركنة + مكتبة تلفزيون", custom: "أخرى (اكتب الوصف)" },
  paintSource: { proposal: "من مقترح الألوان والخامات", custom: "دهان تاني (اكتبه أو ارفع صورته)" },
  attachmentLabels: { site: "صورة الموقع (التصميم الإنشائي)", sideSite: "صورة موقع إضافية للفراغ نفسه من زاوية تانية", paint: "عينة لون الدهان", floor: "شكل بلاطة الأرضية", ceiling: "تصميم السقف المطلوب", tv: "تصميم مكتبة التلفزيون" },
  warnings: {
    noSitePhoto: "ارفع صورة الموقع (التصميم الإنشائي) الأول، من غيرها الموديل هيخترع الفراغ.",
    noDimensions: "اكتب طول وعرض الفراغ.",
    noProposal: "مقترح الألوان لسه ماتولّدش، فألوان الأبواب والسقف والدهان من المقترح مش هتظهر. ولّده من تبويب «الألوان».",
    noPaint: "الدهان مش محدد (اختار دهان من تبويب «الخامات» أو اكتبه هنا).",
    noKelvin: "درجة الإضاءة مش محددة.",
  },
} as const;
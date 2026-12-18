// مكتبة الطرازات الداخلية (المرحلة الأولى: ثابتة في الكود).
// الإضافة من لوحة الإدارة والصور المرجعية في مرحلة لاحقة. key هو نفس مفتاح الطراز في محرك الألوان (StyleId).
import type { StyleId } from "./colorAdvisor";

export interface DesignStyle {
  key: StyleId;
  nameAr: string;
  nameEn: string;
  description: string;
  traits: string[];
  typicalColors: string[]; // ألوان شائعة في الطراز (HEX)
  materials: string[];
  furniture: string[];
  lighting: string;
}

export const DESIGN_STYLES: DesignStyle[] = [
  {
    key: "modern",
    nameAr: "مودرن",
    nameEn: "Modern",
    description: "خطوط نظيفة وأسطح بسيطة ومساحات مفتوحة بدون زخارف زائدة.",
    traits: ["خطوط مستقيمة", "أسطح ملساء", "زخارف قليلة"],
    typicalColors: ["#F2F0EC", "#BFB8AE", "#5E6670", "#1F2933"],
    materials: ["بورسلين", "دهانات مطفية", "زجاج", "معدن مطفي"],
    furniture: ["كنب بخطوط مستقيمة", "طاولات بسيطة", "وحدات تخزين مخفية"],
    lighting: "إضاءة مخفية وسبوتات بدرجة محايدة (3500 إلى 4000 كلفن).",
  },
  {
    key: "modern_luxury",
    nameAr: "مودرن لاكشري",
    nameEn: "Modern Luxury",
    description: "حداثة مع لمسات فخامة: رخام وتفاصيل معدنية وإضاءة درامية.",
    traits: ["تفاصيل ذهبية", "رخام وأسطح لامعة", "إضاءة درامية"],
    typicalColors: ["#EAE4DA", "#B79B6A", "#2B2B2E", "#8C6F4E"],
    materials: ["رخام", "جرانيت", "خشب بقشرة", "نحاس أو ذهبي مطفي", "أقمشة مخملية"],
    furniture: ["كنب مخمل", "طاولات رخام", "مرايا بإطارات معدنية"],
    lighting: "إضاءة دافئة (2700 إلى 3000 كلفن) مع نجف وإضاءة مخفية بالجبس بورد.",
  },
  {
    key: "minimalist",
    nameAr: "مينيمال",
    nameEn: "Minimalist",
    description: "أقل عدد من العناصر، ألوان هادية وتخزين مخفي ومساحات فاضية مقصودة.",
    traits: ["ألوان محدودة", "تخزين مخفي", "مساحات فاضية"],
    typicalColors: ["#F5F4F1", "#D9D6D0", "#9A9690", "#3B3B3B"],
    materials: ["دهانات مطفية", "بورسلين ناعم", "خشب فاتح", "HPL"],
    furniture: ["قطع قليلة بخطوط بسيطة", "وحدات حائط معلقة"],
    lighting: "إضاءة ناعمة مخفية، درجة محايدة (3000 إلى 3500 كلفن).",
  },
  {
    key: "scandinavian",
    nameAr: "اسكندنافي",
    nameEn: "Scandinavian",
    description: "إضاءة وبساطة ودفء: خشب فاتح وألوان فاتحة ونسيج طبيعي.",
    traits: ["خشب فاتح", "ألوان فاتحة", "نسيج طبيعي"],
    typicalColors: ["#F7F5F0", "#DCD7CC", "#B7C4C9", "#7A8B73"],
    materials: ["خشب أبيض أو بلوط فاتح", "قماش كتان", "سيراميك فاتح", "ورق حائط خفيف"],
    furniture: ["كنب قماش فاتح", "طاولات خشب", "رفوف مفتوحة"],
    lighting: "استغلال الإضاءة الطبيعية مع إضاءة دافئة خفيفة (2700 إلى 3000 كلفن).",
  },
  {
    key: "modern_classic",
    nameAr: "مودرن كلاسيك",
    nameEn: "Modern Classic",
    description: "روح كلاسيكية بخطوط مبسطة: برواز وتفاصيل جبسية وتناسق متماثل.",
    traits: ["براويز جبس", "تماثل", "تفاصيل ناعمة"],
    typicalColors: ["#F0EBE1", "#CBB89A", "#7B6A58", "#3E3A36"],
    materials: ["جبس وبراويز", "خشب مدهون", "رخام", "ستائر قماش ثقيلة"],
    furniture: ["كنب بتفاصيل مبسطة", "كراسي بظهر مبطن", "كونسول"],
    lighting: "نجف وإضاءة جانبية دافئة (2700 إلى 3000 كلفن).",
  },
  {
    key: "contemporary",
    nameAr: "كونتمبوراري",
    nameEn: "Contemporary",
    description: "طراز عصري متجدد يمزج الخامات والألوان حسب الاتجاهات الحالية.",
    traits: ["مزج خامات", "لمسات لون جريئة", "مرونة"],
    typicalColors: ["#EFECE6", "#A9B2A5", "#C47E5A", "#2F3640"],
    materials: ["بورسلين", "خشب", "معدن", "أسطح مزدوجة الملمس"],
    furniture: ["قطع بتصميم نحتي", "تخزين مدمج"],
    lighting: "طبقات إضاءة متعددة، درجة محايدة (3000 إلى 4000 كلفن).",
  },
  {
    key: "industrial",
    nameAr: "إندستريال",
    nameEn: "Industrial",
    description: "خامات خام: خرسانة وحديد وخشب بني مع ألوان داكنة.",
    traits: ["خرسانة ظاهرة", "حديد أسود", "خشب خام"],
    typicalColors: ["#D3D3D0", "#8B8B88", "#4A4A4A", "#8A5A3B"],
    materials: ["خرسانة أو ما يشابهها", "حديد", "خشب قديم", "طوب ظاهر"],
    furniture: ["جلد بني", "طاولات حديد وخشب", "رفوف معدنية"],
    lighting: "كشافات معدنية وإضاءة موجهة (3000 إلى 3500 كلفن).",
  },
  {
    key: "japandi",
    nameAr: "جاباندي",
    nameEn: "Japandi",
    description: "دمج بساطة اليابان ودفء الاسكندنافي: خشب طبيعي وألوان ترابية هادية.",
    traits: ["خشب طبيعي", "ألوان ترابية", "حِرفية"],
    typicalColors: ["#EEE9DF", "#C9B79C", "#8C7B65", "#3F3A33"],
    materials: ["خشب طبيعي", "خيزران", "كتان", "سيراميك حِرفي"],
    furniture: ["قطع منخفضة", "خشب غامق مع قماش فاتح"],
    lighting: "إضاءة دافئة ناعمة (2700 إلى 3000 كلفن) مع مصابيح ورقية.",
  },
];

export function findStyle(key: string | null | undefined): DesignStyle | undefined {
  return DESIGN_STYLES.find((s) => s.key === key);
}

export const STYLE_LABEL_MAX = 60; // أقصى طول لاسم طراز مكتوب بإيدك (نفس قيد القاعدة)

// الطراز في المشروع بيتخزن كمفتاح من المكتبة (modern ...) أو كاسم حر تكتبه (مثل «مودرن شيك»).
// engineKey: اللي بيستخدمه محرك الألوان (الاسم الحر بيرجع للمودرن)، labelAr: الاسم اللي بيظهر في البرومت واللوحة.
export function resolveStyle(styleKey: string | null | undefined): { engineKey: StyleId; labelAr: string | null; isCustom: boolean } {
  const t = String(styleKey ?? "").trim();
  if (!t) return { engineKey: "modern", labelAr: null, isCustom: false };
  const lib = DESIGN_STYLES.find((st) => st.key === t);
  if (lib) return { engineKey: lib.key, labelAr: lib.nameAr, isCustom: false };
  return { engineKey: "modern", labelAr: t.slice(0, STYLE_LABEL_MAX), isCustom: true };
}
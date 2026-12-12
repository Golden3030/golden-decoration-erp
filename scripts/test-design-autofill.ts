// اختبار التعبئة التلقائية من العميل ومشروعه. التشغيل: npx tsx scripts/test-design-autofill.ts (القيم المتوقعة محسوبة بالإيد)
import { customerToFormPatch, mapFinishingLevel, mapUnitType, projectToFormPatch, type LinkedProject } from "../src/lib/designAutofill";
import { emptyForm } from "../src/lib/designProjectsLogic";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};

const p1: LinkedProject = {
  id: "p1", project_name: "شقة التجمع", unit_type: "شقة", area: 120, rooms_count: 3, bathrooms_count: 2, kitchens_count: 1,
  receptions_count: 1, finishing_level: "متوسط (سوبر لوكس )", contract_value: 1500000,
};
const p2: LinkedProject = {
  id: "p2", project_name: "فيلا الشيخ زايد", unit_type: "فيلا", area: 400, rooms_count: 5, bathrooms_count: 4, kitchens_count: 1,
  receptions_count: 2, finishing_level: "فاخر (الترا لوكس)", contract_value: "4200000.50",
};

// ---- التحويلات ----
eq("unit types", ["شقة", "شقة سكنية", "فيلا", "دوبلكس", "محل تجاري", "مكتب إداري", "", null].map(mapUnitType), ["apartment", "apartment", "villa", "duplex", "", "", "", ""]);
eq("finishing levels", ["اقتصادى (لوكس)", "متوسط (سوبر لوكس )", "فاخر (الترا لوكس)", "xyz", null].map(mapFinishingLevel), ["economic", "balanced", "luxury", "", ""]);

// ---- أول اختيار (فورم فاضي): كل حاجة تتعبّى ----
const r1 = projectToFormPatch(p1, emptyForm(), {});
eq("first project fills everything", r1.patch, {
  title: "شقة التجمع", unitType: "apartment", areaM2: "120", roomsCount: "3", bathroomsCount: "2", kitchensCount: "1",
  receptionsCount: "1", luxuryLevel: "balanced", budget: "1500000",
});

// ---- تغيير المشروع: القيم المتعبّاة تلقائياً بتتبدل، وقيمة كتبها المستخدم بنفسه تفضل ----
const edited = { ...emptyForm(), ...r1.patch, title: "اسمي أنا" };
const r2 = projectToFormPatch(p2, edited, r1.auto);
eq("second project replaces auto-filled values but keeps the user's title", r2.patch, {
  unitType: "villa", areaM2: "400", roomsCount: "5", bathroomsCount: "4", kitchensCount: "1", receptionsCount: "2",
  luxuryLevel: "luxury", budget: "4200000.5",
});
eq("title was not touched", "title" in r2.patch, false);

// ---- مصدر ناقص: مفيش مسح ----
const sparse: LinkedProject = { id: "p3", project_name: "  ", unit_type: "محل تجاري", area: null, rooms_count: 0, bathrooms_count: null, kitchens_count: null, receptions_count: null, finishing_level: null, contract_value: 0 };
eq("empty/zero/unsupported source values copy nothing", projectToFormPatch(sparse, { ...emptyForm(), areaM2: "90" }, {}).patch, {});

// ---- العميل: الاسم والموبايل، وبنفس القاعدة ----
const c = { id: "c1", name: "أحمد علي", mobile: "01000000001" };
const rc = customerToFormPatch(c, emptyForm(), {});
eq("customer fills name and phone", rc.patch, { clientName: "أحمد علي", clientPhone: "01000000001" });
const c2 = { id: "c2", name: "منى سعيد", mobile: "01200000002" };
eq("switching customer replaces auto-filled name/phone", customerToFormPatch(c2, { ...emptyForm(), ...rc.patch }, rc.auto).patch, { clientName: "منى سعيد", clientPhone: "01200000002" });
eq("typed name is kept when switching customer", customerToFormPatch(c2, { ...emptyForm(), ...rc.patch, clientName: "اسم كتبته" }, rc.auto).patch, { clientPhone: "01200000002" });

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
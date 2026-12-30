"use client";

import { PACKAGES, MIN_AREA } from "@/lib/contractPath";

// بوابة عميل الباقة: بياناته وباقته، وخطة العمل قبل التعاقد، والمرحلة الجارية بعده. من غير مقايسة أسعار
const CARD = "bg-[#07132a] border-2 border-[#D4AF37]/20 rounded-3xl p-5 md:p-6 space-y-3 text-right";
const TITLE = "text-[#D4AF37] text-base font-black border-b border-[#1f2d4d] pb-2";

function Row({ label, value }: { label: string; value?: string | number | null }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-gray-400 font-bold">{label}</span>
      <span className="text-[#D4AF37] font-black">{value}</span>
    </div>
  );
}

// خطة عمل الباقات (من ملف "خطة العمل" المعتمد) — مختلفة عن مراحل المقايسات
function packagePlan(pack?: string): [string, string][] {
  return [
    ["تأسيس السباكة", "تأسيس شبكات التغذية والصرف واختبار الضغط والعزل"],
    ["تأسيس الكهرباء", "تمديد الخراطيم وتوزيع العلب واللوحة الرئيسية"],
    ["أعمال الأسقف", pack === "Economic" ? "مصيص للأسقف وكرانيش" : "تركيب الجبس بورد وأماكن الإضاءة المخفية"],
    ["أعمال السيراميك", "تركيب أرضيات وحوائط السيراميك والبورسلين بدقة"],
    ["أعمال الأبواب والنوافذ", "تركيب الحلوق والأبواب وقطاعات الألوميتال والـ UPVC"],
    ["أعمال الدهانات", "تجهيز المعجون والبطانة والدهانات النهائية"],
    ["تشطيب الكهرباء والسباكة", "تركيب الأطقم الصحية والخلاطات ووحدات الإضاءة والمفاتيح"],
    ["أعمال النظافة والتسليم النهائي", "تنظيف شامل للموقع وإزالة آثار التشطيب وتسليم الوحدة جاهزة"],
  ];
}

export default function PackagePortal({ data }: { data: any }) {
  const customer = data.customer || {};
  const project = data.project || {};
  const pack = PACKAGES.find((p) => p.name === data.package);
  const area = Number(project.area) || 0;
  // أقل من 80 م² سعرها يدوي: الإجمالي بيظهر من المقايسة المحفوظة بس
  const total = Number(data.header?.package_total) || (pack && area >= MIN_AREA ? pack.price * area : 0);
  const contracted = !!data.contracted;
  const progress = Math.min(100, Math.max(0, Number(project.progress_percentage) || 0));

  return (
    <div className="w-full max-w-3xl space-y-5">
      <div className={CARD}>
        <h3 className={TITLE}>👤 بيانات العميل</h3>
        <Row label="الاسم" value={customer.name} />
        <Row label="المشروع" value={project.project_name} />
        <Row label="العنوان" value={project.location} />
        <Row label="نوع الوحدة" value={project.unit_type} />
        <Row label="المساحة" value={area ? `${area} م²` : null} />
      </div>

      <div className={CARD}>
        <h3 className={TITLE}>📦 باقتك: {data.package}</h3>
        <Row label="سعر المتر" value={pack && area >= MIN_AREA ? `${pack.price.toLocaleString("en-US")} ج.م` : null} />
        <Row label="إجمالي الباقة" value={total ? `${total.toLocaleString("en-US")} ج.م` : null} />
        <p className="text-gray-400 text-xs leading-relaxed">الباقة لا تشمل المحارة، وتشمل مطبخ وحمام واحد، والديكورات بمقايسة منفصلة.</p>
        {pack && (
          <a href={`/packages/${pack.name.toLowerCase()}.pdf`} target="_blank" rel="noopener noreferrer"
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[#D4AF37] text-[#D4AF37] text-sm font-black">
            📄 تفاصيل ومواصفات الباقة
          </a>
        )}
      </div>

      {contracted ? (
        <div className={CARD}>
          <h3 className={TITLE}>🚧 المرحلة الجارية في الموقع</h3>
          <p className="text-white text-lg font-black">{project.current_stage}</p>
          <div className="h-3 rounded-full bg-[#020B1C] overflow-hidden">
            <div className="h-full bg-[#D4AF37]" style={{ width: `${progress}%` }} />
          </div>
          <Row label="نسبة الإنجاز" value={`${progress}%`} />
        </div>
      ) : (
        <div className={CARD}>
          <h3 className={TITLE}>🗓️ خطة العمل عند التعاقد</h3>
          <ol className="space-y-3 list-decimal list-inside text-sm font-black text-[#D4AF37]">
            {packagePlan(data.package).map(([title, details]) => (
              <li key={title}>
                {title}
                <p className="text-gray-400 text-xs font-bold mt-0.5">{details}</p>
              </li>
            ))}
          </ol>
          <Row label="مدة التسليم" value="خلال 4 شهور من التعاقد" />
          <Row label="الدفعات" value="40% مقدم، ثم 35%، ثم 15%، و10% عند التسليم" />
        </div>
      )}
    </div>
  );
}

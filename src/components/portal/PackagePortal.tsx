"use client";

import { PACKAGES, MIN_AREA } from "@/lib/contractPath";
import ScheduleTracker from "@/components/portal/ScheduleTracker";
import ProjectExtras from "@/components/portal/ProjectExtras";

// بوابة عميل الباقة: بياناته وباقته، وخطة العمل قبل التعاقد، والمرحلة الجارية بعده. من غير مقايسة أسعار
const CARD = "bg-[#07132a] border-2 border-[#D4AF37]/20 rounded-3xl p-5 md:p-6 space-y-3 text-right";
// تصميم خطة العمل المعتمد للباقات
const PLAN_IMAGE = "/packages/work-plan.jpg";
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

export default function PackagePortal({ data }: { data: any }) {
  const customer = data.customer || {};
  const project = data.project || {};
  const pack = PACKAGES.find((p) => p.name === data.package);
  const area = Number(project.area) || 0;
  // أقل من 80 م² سعرها يدوي: الإجمالي بيظهر من المقايسة المحفوظة بس
  const total = Number(data.header?.package_total) || (pack && area >= MIN_AREA ? pack.price * area : 0);
  const contracted = !!data.contracted;
  const schedule: any[] = data.schedule || [];
  return (
    <div className="w-full max-w-3xl space-y-5">
      {contracted && (schedule.length > 0 ? (
        <ScheduleTracker projectId={String(project.id)} phases={schedule as any} title={`${project.project_name} · باقة ${data.package}`} />
      ) : (
        <div className={CARD}>
          <h3 className={TITLE}>متابعة مشروعك</h3>
          <p className="text-4xl text-center">⏳</p>
          <p className="text-white font-black text-center">الجدول الزمني لمشروعك بيتجهز</p>
          <p className="text-gray-400 text-xs font-bold text-center">هتظهر هنا نسبة الإنجاز والبنود ومواعيدها أول ما يتحدد تاريخ بداية الشغل.</p>
        </div>
      ))}

      {contracted && project.id && <ProjectExtras projectId={String(project.id)} />}

      {/* بعد التعاقد المتابعة هي الأساس، والبيانات والباقة بتتفتح عند الطلب */}
      <details open={!contracted} className="space-y-5">
        <summary className={contracted ? "cursor-pointer rounded-2xl border border-[#1f2d4d] p-3 text-center text-sm font-black text-[#D4AF37]" : "hidden"}>بياناتي وباقتي</summary>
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

      </details>

      {!contracted && (
        <div className={CARD}>
          <h3 className={TITLE}>🗓️ خطة العمل عند التعاقد</h3>
          <a href={PLAN_IMAGE} target="_blank" rel="noopener noreferrer" title="اضغط للتكبير">
            <img src={PLAN_IMAGE} alt="خطة العمل ومراحل التنفيذ: السباكة، الكهرباء، الأسقف، السيراميك، الأبواب والنوافذ، الدهانات، التشطيب، التسليم" className="w-full max-w-md mx-auto rounded-2xl border border-[#D4AF37]/30" />
          </a>
          {data.package === "Economic" && <p className="text-amber-400 text-xs font-bold">ملحوظة: أسقف باقة Economic مصيص وكرانيش (من غير جبس بورد).</p>}
          <Row label="مدة التسليم" value="خلال 4 شهور من التعاقد" />
          <Row label="الدفعات" value="40% مقدم، ثم 35%، ثم 15%، و10% عند التسليم" />
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useCRM } from "@/components/CRM/context/CRMContext";
import { supabase } from "@/lib/supabaseClient"; 
import PrintableEstimate from "@/components/CRM/estimate/PrintableEstimate";
import { generateDetailedBOQ } from "@/components/CRM/estimate/InitialEstimate";
import { 
  Loader2, 
  Home, 
  ArrowRightLeft, 
  Send, 
  FileText, 
  Check, 
  FileEdit,
  Sparkles,
  Printer,
  Share2
} from "lucide-react";
import { groupDigits } from "@/lib/marketing";
import { DateField } from "@/components/marketing/Fields";
import { PACKAGES } from "@/lib/contractPath";

// تعريف الخصائص الصارمة المطلوبة لضمان توافق تجميع التايب سكريبت والربط المتزامن
interface ProjectInfoProps {
  customerProjects: any[];
  handleSwitchActiveProject: (projectId: string) => Promise<void>;
  handleSaveProject: () => Promise<void>;
  saving: boolean;
  advanceWorkflowStage: (projectId: string, stage: string, role: string, msg: string) => Promise<void>;
  userRole: string;
  totalFromPath?: boolean; // الإجمالي محسوب من الباقة فمايتكتبش باليد
}

export default function ProjectInfo({
  customerProjects,
  handleSwitchActiveProject,
  handleSaveProject,
  saving,
  advanceWorkflowStage,
  userRole,
  totalFromPath = false
}: ProjectInfoProps) {
  const { crmData, setCRMData, isLocked } = useCRM();
  // ✅ إصلاح: مرحلة "تجهيز وإصدار المقايسة" كانت متاحة لأي حد يدوس عليها (حتى سيلز)
  // من غير ما المهندس يعمل التسعير الفعلي فعلاً. دلوقتي مقفولة على المهندس والإدارة بس.
  const canActAsEngineer = ["admin", "owner", "manager", "engineer"].includes(String(userRole || "").toLowerCase());

  // ✅ إصلاح: إرسال المقايسة للعميل واتساب كان متاح لأي حد شايف الصفحة (حتى المهندس نفسه لحظة
  // ما يصدر المقايسة)، رغم إن التواصل المباشر مع العميل من مسؤولية المبيعات مش المهندس.
  const canSendToClient = ["admin", "owner", "manager", "sales", "sales_manager"].includes(String(userRole || "").toLowerCase());

  // ✅ إصلاح: تصدير الـ PDF كان بيطبع الشاشة الحالية بتصميمها الغامق الداخلي (اللي بيطلع فاضي
  // تماماً على الورق)، بدل المكون المخصص للطباعة PrintableEstimate. دلوقتي بنجهز نسخة حقيقية
  // من بنود المقايسة (BOQ) عشان تتحط جوه عنصر #printable-estimate المخصص للطباعة فقط.
  const [dbMaterials, setDbMaterials] = useState<any[]>([]);
  const [dbSpecs, setDbSpecs] = useState<any[]>([]);

  useEffect(() => {
    const fetchLibrariesForPrint = async () => {
      try {
        const [mRes, sRes] = await Promise.all([
          supabase.from("products_library").select("*"),
          supabase.from("specifications_library").select("*")
        ]);
        if (mRes.data) setDbMaterials(mRes.data);
        if (sRes.data) setDbSpecs(sRes.data);
      } catch (err) {
        console.error("خطأ جلب بيانات مكتبات الطباعة:", err);
      }
    };
    fetchLibrariesForPrint();
  }, []);

  const printableItems = (dbMaterials.length > 0 && dbSpecs.length > 0)
    ? generateDetailedBOQ(crmData, dbMaterials, dbSpecs)
    : [];

  const project = crmData.project || {};

  // ✅ إصلاح: "رقم المقايسة" كان بيتقرا من عمود منفصل تمامًا (projects.estimate_number)
  // بيتولد مرة واحدة بس وقت إنشاء المشروع، وممكن يختلف كليًا عن الكود الحقيقي المستخدم
  // فعليًا في الطباعة وبوابة العميل (estimate_headers.estimate_number). دلوقتي بنجيبه لايف
  // من نفس المصدر الحقيقي الوحيد عشان الرقم اللي شايفه هنا يبقى مطابق 100% لأي مكان تاني.
  //
  // ✅ إصلاح إضافي: كان بيجيب آخر صف مسجل بأي حالة (status)، بينما بوابة العميل (client/page.tsx)
  // بتفضّل آخر مقايسة "نهائية" تحديدًا. لو اتعملت نسخة "مبدئية" جديدة بعد النهائية (لمراجعة تعديل
  // مثلاً)، كان الرقم هنا هيختلف عن اللي شايفه العميل فعليًا. دلوقتي بنفس منطق بوابة العميل بالظبط:
  // نفضّل آخر "نهائية"، ولو مفيش نرجع لآخر مقايسة بأي حالة.
  const [liveEstimateNumber, setLiveEstimateNumber] = useState<string>("");

  useEffect(() => {
    const fetchRealEstimateNumber = async () => {
      if (!project.id) { setLiveEstimateNumber(""); return; }
      try {
        let { data, error } = await supabase
          .from("estimate_headers")
          .select("estimate_number, status")
          .eq("project_id", project.id)
          .eq("status", "نهائية")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;

        if (!data) {
          const fallback = await supabase
            .from("estimate_headers")
            .select("estimate_number, status")
            .eq("project_id", project.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (fallback.error) throw fallback.error;
          data = fallback.data;
        }

        setLiveEstimateNumber(data?.estimate_number || "");
      } catch (err) {
        console.error("خطأ جلب رقم المقايسة الحقيقي:", err);
      }
    };
    fetchRealEstimateNumber();
  }, [project.id]);

  // حالات الشاشة المنبثقة لتسجيل تعديلات العميل
  const [isAmendmentsOpen, setIsAmendmentsOpen] = useState(false);
  const [amendmentsText, setAmendmentsText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(field: string, value: any) {
    setCRMData((prev: any) => ({
      ...prev,
      project: {
        ...(prev.project || {}),
        [field]: value
      }
    }));
  }

  // دالة تعريب مراحل سير العمل سحابياً
  const getWorkflowStageLabel = (stage: string) => {
    const s = String(stage || "").trim().toLowerCase();
    if (pkg && s === "initial_ready") return "تم إرسال الباقة للعميل 📦";
    if (pkg && s === "amendments_requested") return "تعديلات على الباقة 🛠️";
    if (pkg && s !== "final") return "تجهيز وإرسال الباقة 📦";
    if (s === "needs_estimate") return "بانتظار تسعير المهندس ⏳";
    if (s === "initial_ready") return "المقايسة المبدئية جاهزة 📄";
    if (s === "amendments_requested") return "تعديلات مطلوبة فنية 🛠️";
    if (s === "final") return "تم الاعتماد والتعاقد 🔒";
    return "تأسيس مواصفات المشروع";
  };

  const getWorkflowStageIndex = (stage: string) => {
    const s = String(stage || "").trim().toLowerCase();
    if (s === "needs_estimate") return 1;
    if (s === "initial_ready") return 2;
    if (s === "amendments_requested") return 3;
    if (s === "final") return 4;
    return 0; // pending_specs
  };

  const activeStageIndex = getWorkflowStageIndex(project.workflow_stage);

  // 🌟 فك تفعيل كارت المشاركة وتأمينه أوتوماتيكياً حسب مرحلة المقايسة
  const isShareActive = activeStageIndex >= 2;

  // مسار الباقة: العميل بياخد ملف الباقة الجاهز، من غير ما يستنى مقايسة المهندس
  const pkg = crmData.estimate?.packageTotal != null ? PACKAGES.find((p) => p.name === crmData.estimate?.packageName) : undefined;
  const pkgFile = pkg ? `/packages/${pkg.name.toLowerCase()}.pdf` : "";
  const shareOn = isShareActive || !!pkg;

  // كود دخول العميل للبوابة: بيتولد أول مرة ويفضل ثابت لحد ما السيلز يغيّره
  const [clientCode, setClientCode] = useState("");
  const loadClientCode = async (makeNew = false) => {
    if (!crmData.project?.id) return;
    const { data, error } = await supabase.rpc("client_access_code", { p_project_id: String(crmData.project.id), p_new: makeNew });
    if (error) {
      setClientCode("");
      if (makeNew) alert("تعذر إنشاء كود جديد: " + error.message);
      return;
    }
    setClientCode(String(data || ""));
  };
  useEffect(() => {
    setClientCode("");
    if (shareOn && canSendToClient) loadClientCode();
  }, [crmData.project?.id, shareOn, canSendToClient]);

  // دالة الإرسال التلقائي للواتساب وصياغة رسالة المقايسة الرسمية للشركة
  const handleSendWhatsApp = (e: React.MouseEvent) => {
    e.preventDefault(); // 👈 منع السلوك الافتراضي لتعطيل الريفريش
    
    const clientMobile = crmData.customer?.mobile;
    if (!clientMobile) {
      alert("⚠️ لا يوجد رقم هاتف جوال مسجل للعميل لإرسال المقايسة.");
      return;
    }

    if (!clientCode) {
      alert("⚠️ كود دخول العميل لسه ماتحملش. احفظ المشروع وتأكد إن العميل مسند ليك، وجرّب تاني.");
      return;
    }

    let cleanPhone = String(clientMobile).trim();
    if (cleanPhone.startsWith("01")) {
      cleanPhone = "2" + cleanPhone; 
    }

    const clientName = crmData.customer?.name || "العميل الكريم";
    const projName = project.projectName || "الوحدة السكنية";
    const projCode = project.projectCode || "P-XXXX";
    const area = project.area || 0;
    const finishing = project.finishingLevel || "اقتصادى (لوكس)";
    const estimateTotal = crmData.estimate?.total || 0;

    const portalText =
      `📍 تابع التفاصيل ومراحل التنفيذ من بوابة العميل:\n${window.location.origin}/public-estimate\n\n` +
      `الدخول برقم موبايلك: ${clientMobile}\nوكود الدخول: *${clientCode}*`;

    const packageText = pkg && `السلام عليكم يا فندم، مع حضرتك شركة *Golden Decoration*.\n\n` +
      `▪️ *الباقة المختارة:* ${pkg.name}\n` +
      `▪️ *المساحة:* ${area} م²\n` +
      `▪️ *إجمالي الباقة:* ${Number(crmData.estimate?.packageTotal).toLocaleString('en-US')} ج.م\n\n` +
      `📄 تفاصيل ومواصفات الباقة:\n${window.location.origin}${pkgFile}\n\n` +
      `الباقة لا تشمل المحارة، وتشمل مطبخ وحمام واحد، والديكورات بمقايسة منفصلة.\n\n` +
      portalText;

    const messageText = packageText || `السلام عليكم ورحمة الله وبركاته يا فندم، مع حضرتك قسم إدارة العلاقات والـ CRM بشركة *Golden Decoration* للتشطيبات الفاخرة واللوحات المعمارية.\n\n` +
      `يسعدنا إرسال تفاصيل ومواصفات المقايسة المبدئية المعتمدة لوحدتكم الموقرة *(${clientName})*:\n\n` +
      `▪️ *كود العقد الإنشائي:* ${projCode}\n` +
      `▪️ *وصف الموقع:* ${projName}\n` +
      `▪️ *المساحة الحركية المعتمدة:* ${area} م²\n` +
      `▪️ *مستوى المواد والتنسيق:* ${finishing}\n` +
      `▪️ *إجمالي القيمة التقديرية الكلية:* ${estimateTotal.toLocaleString('en-US')} ج.م\n\n` +
      `📍 تابع تفاصيل المقايسة ومراحل التنفيذ من بوابة العميل:\n` +
      `${window.location.origin}/public-estimate\n\n` +
      `الدخول برقم موبايلك: ${clientMobile}\n` +
      `وكود الدخول: *${clientCode}*\n\n` +
      `يسعدنا دوماً باستقبال أي تعديلات معمارية أو فنية، أو اعتماد العقد المالي للبدء الفوري بالتنفيذ الميداني.`;

    const encodedMessage = encodeURIComponent(messageText);
    const whatsappUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedMessage}`;
    
    window.open(whatsappUrl, "_blank");

    // إرسال الباقة بيقوم مقام "إصدار المقايسة" عشان المشروع يكمل للتعاقد
    if (pkg && activeStageIndex !== 2 && activeStageIndex !== 4) {
      advanceWorkflowStage(project.id, "initial_ready", "sales", `📦 تم إرسال باقة ${pkg.name} للعميل لموقع: ${project.projectName}`);
    }
  };

  // دالة أمر الطباعة لنسخة الـ PDF المتناسقة مع A4
  const handlePrintPDF = (e: React.MouseEvent) => {
    e.preventDefault(); // 👈 منع السلوك الافتراضي لتعطيل الريفريش
    // ✅ إصلاح: اسم ملف الـ PDF كان بياخد عنوان الصفحة العام (Golden Decoration ERP - الـ CRM...)
    // بدل اسم يوضح العميل والمشروع ورقم المقايسة، لأن المتصفح بيستخدم document.title كاسم مقترح للملف.
    const originalTitle = document.title;
    const customerName = crmData.customer?.name || "عميل";
    const projectName = project.projectName || "مشروع";
    const estimateNumber = liveEstimateNumber || "";
    document.title = `مقايسة ${customerName} - ${projectName}${estimateNumber ? ` - ${estimateNumber}` : ""}`;
    window.print();
    setTimeout(() => { document.title = originalTitle; }, 1000);
  };

  // معالجة حفظ وإرسال طلب التعديل الفني وسحبه بالـ CRM timeline تلقائياً
  const handleConfirmAmendments = async (e: React.FormEvent) => {
    e.preventDefault(); // 👈 منع السلوك الافتراضي لتعطيل الريفريش
    if (!amendmentsText.trim()) {
      alert("الرجاء كتابة تفاصيل التعديلات الفنية التي يطلبها العميل أولاً.");
      return;
    }
    setIsSubmitting(true);
    try {
      const { data: custData } = await supabase
        .from("customers")
        .select("id")
        .eq("customer_code", crmData.customer?.customerCode)
        .single();

      if (!custData) throw new Error("لم يتم العثور على العميل المرتبط بالمشروع.");

      const logText = `[طلبات تعديل العميل على المقايسة]: ${amendmentsText}`;
      const { error: logErr } = await supabase
        .from("customer_logs")
        .insert([{
          customer_id: custData.id,
          interaction_type: "طلب تعديل مقايسة",
          feedback: logText
        }]);
      if (logErr) throw logErr;

      await advanceWorkflowStage(
        project.id, 
        "amendments_requested", 
        "engineer", 
        `🛠️ العميل طلب تعديلات فنية للمقايسة بموقع (${project.projectName}): ${amendmentsText}`
      );

      setIsAmendmentsOpen(false);
      setAmendmentsText("");
      alert("✅ تم تسجيل وحفظ طلبات التعديل بالـ CRM وتنبيه المهندس بنجاح!");
    } catch (err: any) {
      alert("فشل ترحيل وتسجيل التعديلات الفنية: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 select-none text-right text-white font-alexandria border-t border-[#D4AF37]/25 pt-4 flex flex-col justify-between relative overflow-hidden" dir="rtl">
      
      <div className="space-y-4">
        {/* ترويسة الكارت مدمج بها أيقونة تعديلات المقايسة البرونزية الفاخرة على اليسار */}
        <h3 className="text-[#D4AF37] text-sm md:text-base font-bold border-b border-[#D4AF37] pb-3 flex items-center justify-between select-none">
          <div className="flex items-center gap-2">
            <Home className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <span>بيانات ومواصفات المشروع والوحدة الإنشائية</span>
          </div>

          {/* أيقونة برونزية مذهبة لتسجيل طلبات تعديل العميل تفتح الشاشة المنبثقة الفخمة */}
          {activeStageIndex >= 2 && (
            <button
              type="button" // 👈 حظر السلوك الافتراضي للمتصفح
              onClick={(e) => { e.preventDefault(); setIsAmendmentsOpen(true); }}
              className="p-1.5 rounded-xl border border-[#B48C34]/40 bg-[#020B1C] text-[#B48C34] hover:bg-[#B48C34] hover:text-[#020B1C] transition duration-300 cursor-pointer shadow-md shrink-0 flex items-center justify-center gap-1.5 text-[10px] font-black"
              title="تسجيل تعديلات العميل الفنية على المقايسة"
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>تسجيل تعديل</span>
            </button>
          )}
        </h3>

        {/* مديول المبدل الذكي للمشاريع المتعددة للعميل الواحد */}
        {customerProjects && customerProjects.length > 1 && (
          <div className="p-3 bg-[#020B1C]/80 border border-[#D4AF37]/20 rounded-xl mb-2">
            <label className="block text-[#D4AF37] mb-1.5 font-bold text-[10px] items-center gap-1.5 select-none">
              <ArrowRightLeft size={12} className="text-[#D4AF37]" />
              <span>المشاريع النشطة للعميل (تبديل):</span>
            </label>
            <select
              value={project.id || ""}
              onChange={(e) => handleSwitchActiveProject(e.target.value)}
              className="w-full h-10 rounded-lg bg-[#07132a] border border-[#D4AF37]/30 text-white px-3 outline-none text-xs font-bold cursor-pointer focus:border-[#D4AF37]"
            >
              {customerProjects.map(p => (
                <option key={p.id} value={p.id}>🏠 {p.project_name} ({p.location})</option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-xs font-semibold">
          
          <div>
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">رقم المقايسة </label>
            <input
              type="text"
              value={liveEstimateNumber || "لم تُصدر المقايسة بعد"}
              disabled
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-gray-500 px-3 outline-none text-center font-mono font-bold text-xs"
            />
          </div>

          <div>
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">اسم المشروع الحالي *</label>
            <input
              type="text"
              disabled={isLocked}
              placeholder="مثال: شقة المهندسين"
              value={project.projectName || ""}
              onChange={(e) => handleChange("projectName", e.target.value)}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-white px-3 outline-none focus:border-[#D4AF37] text-xs font-semibold disabled:opacity-40"
            />
          </div>

          <div>
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">تاريخ إصدار المقايسة</label>
            <fieldset disabled={isLocked} className="disabled:opacity-40">
              <DateField key={`${project.id}-${project.estimateDate || ""}`} value={project.estimateDate || ""} onChange={(v) => handleChange("estimateDate", v)} />
            </fieldset>
          </div>

          <div>
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">نوع الوحدة *</label>
            <select
              disabled={isLocked}
              value={project.unitType || "شقة"}
              onChange={(e) => handleChange("unitType", e.target.value)}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-white px-3 outline-none cursor-pointer text-xs disabled:opacity-40 focus:border-[#D4AF37]"
            >
              <option>شقة</option>
              <option>فيلا</option>
              <option>دوبلكس</option>
              <option>محل تجاري</option>
              <option>مكتب إداري</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">موقع وعنوان الوحدة بالتفصيل *</label>
            <input
              type="text"
              disabled={isLocked}
              placeholder="العنوان وموقع المشروع بدقة"
              value={project.unitAddress || ""}
              onChange={(e) => handleChange("unitAddress", e.target.value)}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-white px-4 outline-none focus:border-[#D4AF37] text-xs font-semibold disabled:opacity-40"
            />
          </div>

          <div>
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">حالة استلام الوحدة</label>
            <select
              disabled={isLocked}
              value={project.unitStatus || "بدون تشطيب (طوب احمر)"}
              onChange={(e) => handleChange("unitStatus", e.target.value)}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-white px-3 outline-none cursor-pointer text-xs disabled:opacity-40 focus:border-[#D4AF37]"
            >
              <option>بدون تشطيب (طوب احمر)</option>
              <option>نصف تشطيب (محارة وحلوق)</option>
              <option>تجديد (ساكنة)</option>
            </select>
          </div>

          {/* معالجة حراسة وعرض قيمة المساحة الرقمية لمنع الارتداد الوهمي */}
          <div>
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">المساحة الإجمالية (م²) *</label>
            <input
              type="number"
              disabled={isLocked}
              placeholder="اكتب المساحة الرقمية..."
              value={project.area === 0 ? "" : project.area || ""}
              onChange={(e) => handleChange("area", e.target.value !== "" ? Number(e.target.value) : "")}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-center text-white px-3 outline-none focus:border-[#D4AF37] font-mono placeholder:text-gray-500 placeholder:text-xs text-xs font-semibold disabled:opacity-40"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">مستوى التشطيب المطلوب</label>
            <select
              disabled={isLocked}
              value={project.finishingLevel || "اقتصادى (لوكس)"}
              onChange={(e) => handleChange("finishingLevel", e.target.value)}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-[#D4AF37] font-bold px-3 outline-none cursor-pointer text-xs disabled:opacity-40 focus:border-[#D4AF37]"
            >
              <option value="اقتصادى (لوكس)">اقتصادى (لوكس)</option>
              <option value="متوسط (سوبر لوكس )">متوسط (سوبر لوكس )</option>
              <option value="فاخر (الترا لوكس)">فاخر (الترا لوكس)</option>
            </select>
          </div>

          {/* 🌟 تم التحديث هنا: إضافة مستشعر مالي محاسبي حي لفصل الآلاف فوق حقل إدخال إجمالي العقد لمنع كوارث الملايين والمقاصة */}
          <div className="col-span-2">
            <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[12px]">الإجمالي (ج.م) *</label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              disabled={isLocked}
              readOnly={totalFromPath}
              placeholder={totalFromPath ? "" : "اكتب الإجمالي"}
              value={project.contractValue ? groupDigits(String(project.contractValue)) : ""}
              onChange={(e) => { const raw = groupDigits(e.target.value).replace(/,/g, ""); handleChange("contractValue", raw ? Number(raw) : ""); }}
              className="w-full h-11 rounded-xl bg-[#020B1C] border border-emerald-500/30 text-center text-emerald-400 px-3 outline-none font-mono font-black focus:border-emerald-400 disabled:opacity-50 text-sm"
            />
          </div>

        </div>
      </div>

      {/* 🌟 كارت مركز المشاركة الثابت الارتفاع بالكامل والمقفل تلقائياً بالتجميد الشفاف إذا كانت المقايسة قيد التحضير */}
      <div className={`p-4 rounded-xl bg-[#020B1C]/80 border transition-all duration-300 space-y-3 select-none ${
        shareOn 
          ? "border-[#D4AF37]/40 opacity-100 pointer-events-auto shadow-[0_0_20px_rgba(212,175,55,0.05)]" 
          : "border-[#1f2d4d] opacity-20 pointer-events-none filter grayscale select-none"
      }`}>
        <div className="flex items-center justify-between gap-2 border-b border-[#1f2d4d] pb-1.5 w-full">
          <span className="text-[10px] text-[#D4AF37] font-black">
            {pkg
              ? `📦 ملف باقة ${pkg.name} جاهز للإرسال للعميل:`
              : isShareActive 
              ? "✨ مركز مشاركة وإرسال المقايسة الفوري المعتمد للعميل:" 
              : "🔒 مركز مشاركة المقايسة (مغلق ريثما تصدر المقايسة المبدئية)"}
          </span>
          {!shareOn && <span className="text-[8px] text-gray-500 font-bold">بانتظار إنهاء التسعير...</span>}
          {shareOn && !canSendToClient && <span className="text-[8px] text-amber-500 font-bold">الإرسال للعميل من مسؤولية المبيعات</span>}
        </div>
        
        {canSendToClient && clientCode && (
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#F0E6D2]">
            <span>كود دخول العميل: <span className="font-mono text-[#D4AF37] text-sm select-all">{clientCode}</span></span>
            <button
              type="button"
              onClick={() => window.confirm("الكود القديم هيتلغي. تعمل كود جديد؟") && loadClientCode(true)}
              className="text-amber-400 underline cursor-pointer"
            >
              كود جديد
            </button>
          </div>
        )}

        <div className="flex gap-3 justify-end w-full">
          {/* أ. زر إرسال المقايسة واتساب ذكي بتنسيق إمبراطوري رائع — مقفول على المبيعات/الإدارة فقط */}
          <button
            type="button" 
            disabled={!shareOn || !canSendToClient}
            onClick={(e) => handleSendWhatsApp(e)}
            title={!canSendToClient ? "إرسال المقايسة للعميل من مسؤولية المبيعات وليس المهندس" : undefined}
            className="flex-1 h-10 rounded-xl bg-emerald-950/40 border border-emerald-500/50 hover:bg-emerald-500 hover:text-black text-emerald-400 text-xs font-black cursor-pointer transition flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Share2 className="w-4 h-4 animate-bounce" />
            <span>{pkg ? "إرسال الباقة واتساب" : "إرسال واتساب للعميل"}</span>
          </button>

          {/* ب. زر طباعة / تصدير PDF بتنسيق إمبراطوري رائع */}
          <button
            type="button" 
            disabled={!shareOn}
            onClick={(e) => pkg ? window.open(pkgFile, "_blank") : handlePrintPDF(e)}
            className="flex-1 h-10 rounded-xl bg-[#07132a] border border-[#D4AF37]/35 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#020B1C] text-xs font-black cursor-pointer transition flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Printer className="w-4 h-4" />
            <span>{pkg ? `PDF باقة ${pkg.name}` : "تصدير وطباعة PDF"}</span>
          </button>
        </div>
      </div>

      {/* شريط التحكم السفلي ثابت المقاس والارتفاع تماماً */}
      <div className="pt-4 border-t border-[#D4AF37]/20 flex items-center justify-between h-14 select-none mt-auto">
        
        {/* شارة التقييم والمرحلة الجارية بالـ ERP */}
        <div className="flex flex-col text-right">
          <span className="text-[9px] text-gray-500 font-bold leading-none mb-1">المرحلة الجارية بالـ ERP:</span>
          <span className="text-[11px] text-[#D4AF37] font-black">
            {project.id ? getWorkflowStageLabel(project.workflow_stage) : "تأسيس مواصفات المشروع"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          
          {/* أيقونات خط السير تظهر وتختفي داخلياً بحيز مجهري ثابت بناءً على المرحلة النشطة */}
          {project.id && !String(project.id).startsWith("new") && (
            <div className="flex items-center gap-2">
              
              {/* أيقونة طلب تسعير (Send) بتنسيق رائع ومضيء */}
              {!pkg && activeStageIndex === 0 && (
                <button
                  type="button" 
                  onClick={(e) => { e.preventDefault(); advanceWorkflowStage(project.id, "needs_estimate", "engineer", `🚨 مطلوب معاينة وتسعير فني لموقع: ${project.projectName}`); }}
                  disabled={saving}
                  className="w-10 h-10 rounded-xl bg-black/60 border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#020B1C] flex items-center justify-center cursor-pointer transition-all duration-300 shadow-[0_0_12px_rgba(212,175,55,0.15)] disabled:opacity-50"
                  title="إرسال طلب المعاينة الفورية والتسعير للمهندس"
                >
                  <Send className="w-4.5 h-4.5 animate-pulse" />
                </button>
              )}

              {/* أيقونة إصدار المقايسة المبدئية (FileText) — مقفولة على المهندس/الإدارة بس */}
              {!pkg && activeStageIndex === 1 && canActAsEngineer && (
                <button
                  type="button" 
                  onClick={(e) => {
                    e.preventDefault();
                    // ✅ تحقق إضافي: منع اعتماد المقايسة كـ"جاهزة" لو لسه مفيش بنود مسجلة فعلياً بيها
                    if (!crmData?.estimate?.items || crmData.estimate.items.length === 0) {
                      alert("⚠️ لازم تسجل بنود المقايسة الفعلية الأول (من تبويب المقايسة) قبل ما تعتمدها كجاهزة للعميل.");
                      return;
                    }
                    advanceWorkflowStage(project.id, "initial_ready", "sales", `✅ تم الانتهاء من حصر البنود وإصدار المقايسة المبدئية لموقع: ${project.projectName}`);
                  }}
                  disabled={saving}
                  className="w-10 h-10 rounded-xl bg-black/60 border border-emerald-500 text-emerald-400 hover:bg-emerald-500 hover:text-black flex items-center justify-center cursor-pointer transition-all duration-300 shadow-[0_0_12px_rgba(16,185,129,0.15)] disabled:opacity-50"
                  title="تجهيز وإصدار المقايسة المبدئية لإرسالها للعميل"
                >
                  <FileText className="w-4.5 h-4.5" />
                </button>
              )}
              {/* لغير المهندس/الإدارة: مؤشر انتظار بس، من غير أي إمكانية تخطي خطوة المهندس */}
              {!pkg && activeStageIndex === 1 && !canActAsEngineer && (
                <div
                  className="w-10 h-10 rounded-xl bg-black/40 border border-amber-500/40 text-amber-400 flex items-center justify-center opacity-70 cursor-not-allowed"
                  title="بانتظار قيام المهندس بالمعاينة والتسعير الفعلي — مش متاح لدورك الحالي"
                >
                  <FileText className="w-4.5 h-4.5" />
                </div>
              )}

              {/* أيقونة إعادة إصدار وتعديل المقايسة (Sparkles) — مقفولة على المهندس/الإدارة بس */}
              {!pkg && activeStageIndex === 3 && canActAsEngineer && (
                <button
                  type="button" 
                  onClick={(e) => { e.preventDefault(); advanceWorkflowStage(project.id, "initial_ready", "sales", `✅ تم تحديث وتعديل المقايسة بناء على الطلب لموقع: ${project.projectName}`); }}
                  disabled={saving}
                  className="w-10 h-10 rounded-xl bg-black/60 border border-emerald-500 text-emerald-400 hover:bg-emerald-500 hover:text-black flex items-center justify-center cursor-pointer transition-all duration-300 shadow-[0_0_12px_rgba(16,185,129,0.15)] disabled:opacity-50"
                  title="اعتماد وإعادة إرسال المقايسة المعدلة للعميل"
                >
                  <Sparkles className="w-4.5 h-4.5" />
                </button>
              )}
              {!pkg && activeStageIndex === 3 && !canActAsEngineer && (
                <div
                  className="w-10 h-10 rounded-xl bg-black/40 border border-amber-500/40 text-amber-400 flex items-center justify-center opacity-70 cursor-not-allowed"
                  title="بانتظار قيام المهندس بتنفيذ التعديلات المطلوبة — مش متاح لدورك الحالي"
                >
                  <Sparkles className="w-4.5 h-4.5" />
                </div>
              )}
            </div>
          )}

          {/* 💾 زر الحفظ الإمبراطوري الثابت تماماً والمعروض دائماً بعواكس الإضاءة النيونية السفلى الحصرية */}
          <button
            type="button" 
            onClick={(e) => { e.preventDefault(); handleSaveProject(); }}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-linear-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border-2 border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] hover:scale-[1.03] active:scale-95 transition-all duration-300 font-black cursor-pointer text-xs flex items-center justify-center gap-1.5 select-none relative overflow-hidden disabled:opacity-50"
          >
            {saving ? <Loader2 className="animate-spin w-3.5 h-3.5" /> : "💾 حفظ المشروع"}
            <span className="absolute bottom-0 left-0 right-0 h-0.5  bg-linear-to-r from-transparent via-[#D4AF37] to-transparent shadow-[0_-1px_6px_rgba(212,175,55,0.8)]" />
          </button>

        </div>
      </div>

      {/* شاشة تسجيل التعديلات المنبثقة الفاخرة */}
      {isAmendmentsOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-100 flex items-center justify-center p-4 select-none animate-fade-in text-right">
          <div className="bg-[#07132a] border-2 border-[#D4AF37] rounded-4xl p-6 md:p-8 w-full max-w-lg shadow-[0_0_40px_rgba(212,175,55,0.25)] relative space-y-4">
            
            <div className="flex justify-between items-center border-b border-[#243556] pb-3 mb-4 select-none">
              <h3 className="text-[#D4AF37] font-black text-base md:text-lg flex items-center gap-2">
                <FileEdit className="w-5 h-5 text-[#D4AF37]" />
                <span>تسجيل وتوثيق تعديلات العميل المطلوبة بالـ CRM</span>
              </h3>
              <button 
                type="button" 
                onClick={(e) => { e.preventDefault(); setIsAmendmentsOpen(false); }}
                className="text-gray-400 hover:text-rose-500 font-bold text-sm cursor-pointer transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-right">
              <label className="block text-[#D4AF37] font-bold text-xs">اكتب هنا تفاصيل البنود والكميات والخامات المراد تعديلها يدوياً للمهندس المشرف:</label>
              <textarea
                value={amendmentsText}
                onChange={(e) => setAmendmentsText(e.target.value)}
                placeholder="مثال: العميل يريد إلغاء أعمال الجبس بورد في الريسبشن واستبدال بانيو الحمام الرئيسي بكابينة زجاج سيكوريت 10 مم..."
                className="w-full h-32 p-4 rounded-xl bg-[#020B1C] border border-[#1f2d4d] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white outline-none transition-all resize-none text-xs leading-relaxed font-semibold text-right"
              />
              <span className="text-[10px] text-gray-500 block">سيتم أرشفة هذه التعديلات وحفظها باسم السيلز بملف مكالمات العميل التاريخية فورياً.</span>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#1f2d4d]/60">
              <button
                type="button" 
                onClick={(e) => { e.preventDefault(); handleConfirmAmendments(e); }}
                disabled={isSubmitting}
                className="px-6 py-3 rounded-xl bg-linear-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border-2 border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] hover:scale-[1.03] active:scale-95 transition-all duration-300 font-black cursor-pointer text-xs flex items-center justify-center gap-1.5 select-none relative overflow-hidden"
              >
                {isSubmitting ? <Loader2 className="animate-spin w-4 h-4" /> : "🚀 إرسال طلب التعديل للمهندس"}
                <span className="absolute bottom-0 left-0 right-0 h-0.5  bg-linear-to-r from-transparent via-[#D4AF37] to-transparent shadow-[0_-1px_6px_rgba(212,175,55,0.8)]" />
              </button>
            </div>

          </div>
        </div>
      )}

      {/* نسخة الطباعة المخفية: بتترندر مباشرة جوه body بعيد عن أي عنصر أب فيه transform/filter
          (شائعة جداً فى تأثيرات الـ hover بالتطبيق ده) عشان محدش يكسر تموضع #printable-estimate
          وقت الطباعة. display:none فى العرض العادي (صفر تأثير)، وبتظهر بس وقت الطباعة (print:block) */}
      {typeof document !== "undefined" && createPortal(
        <div id="printable-estimate" className="hidden print:block">
          <PrintableEstimate
            customer={crmData.customer}
            project={crmData.project}
            estimate={{ items: printableItems }}
          />
        </div>,
        document.body
      )}

    </div>
  );
}
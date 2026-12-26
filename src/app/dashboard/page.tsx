"use client";

import { useEffect, useState } from "react"; 
import { useRouter } from "next/navigation"; 
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";

import ProjectsTable from "@/components/dashboard/ProjectsTable";
import Notifications from "@/components/dashboard/Notifications";

import Tasks from "@/components/dashboard/Tasks";
import PerformanceChart from "@/components/dashboard/PerformanceChart";
import PerformanceIndicators from "@/components/dashboard/PerformanceIndicators";

import RecentActivities from "@/components/dashboard/RecentActivities";
import UpcomingProjects from "@/components/dashboard/UpcomingProjects";
import AppointmentsCalendar from "@/components/dashboard/AppointmentsCalendar";
import CampaignStatus from "@/components/dashboard/CampaignStatus";

import { supabase } from "@/lib/supabaseClient";
import { 
  Users, 
  Activity, 
  ShieldCheck, 
  TrendingUp, 
  TrendingDown, 
  RefreshCw,
  Clock,
  Layers
} from "lucide-react";

interface DashboardStatsState {
  customers: number;
  activeProjects: number;
  pendingEstimates: number;
  contracted: number;
  revenue: number;
  costs: number;
}

export default function DashboardPage() {
  const router = useRouter();

  const [userRole, setUserRole] = useState<string>("sales");
  const [loadingRole, setLoadingRole] = useState<boolean>(true);

  const [stats, setStats] = useState<DashboardStatsState>({
    customers: 0,
    activeProjects: 0,
    pendingEstimates: 0,
    contracted: 0,
    revenue: 0,
    costs: 0
  });
  const [pendingEstimateProjectIds, setPendingEstimateProjectIds] = useState<string[]>([]);

  useEffect(() => {
    document.title = "لوحة التحكم الإدارية | Golden Decoration";
    loadUserRoleAndStats();
  }, []);

  async function loadUserRoleAndStats() {
    setLoadingRole(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/");
        return;
      }

      const { data: profile } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .single();

      const roleKey = String(profile?.role || "sales").toLowerCase();
      setUserRole(roleKey);

      const [custCount, projCount, estCount, contractedCount, financialData, pendingProjectsData] = await Promise.all([
        supabase.from("customers").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("id", { count: "exact", head: true }).eq("unit_status", "جاري التنفيذ الميداني"),
        supabase.from("projects").select("id", { count: "exact", head: true }).eq("workflow_stage", "needs_estimate"),
        supabase.from("customers").select("id", { count: "exact", head: true }).eq("status", "تم التعاقد"),
        supabase.from("estimate_headers").select("grand_total, materials_total, labor_total").eq("status", "نهائية"),
        supabase.from("projects").select("id").eq("workflow_stage", "needs_estimate")
      ]);

      setPendingEstimateProjectIds((pendingProjectsData.data || []).map((p: any) => p.id));

      const totalRevenue = (financialData.data || []).reduce((sum, h) => sum + Number(h.grand_total || 0), 0);
      const totalCosts = (financialData.data || []).reduce((sum, h) => sum + Number(h.materials_total || 0) + Number(h.labor_total || 0), 0);

      setStats({
        customers: custCount.count || 0,
        activeProjects: projCount.count || 0,
        pendingEstimates: estCount.count || 0,
        contracted: contractedCount.count || 0,
        revenue: totalRevenue,
        costs: totalCosts
      });

    } catch (err) {
      console.error("خطأ أثناء جلب وتحليل البيانات:", err);
    } finally {
      setLoadingRole(false);
    }
  }

  const isFinancialStaff = ["admin", "owner", "manager", "accountant"].includes(userRole);
  const isOperationalStaff = ["admin", "owner", "manager", "sales_manager", "sales", "procurement", "accountant", "engineer"].includes(userRole);
  const isSalesStaff = ["admin", "owner", "manager", "sales_manager", "sales"].includes(userRole);
  const isEngineeringStaff = ["admin", "owner", "manager", "engineer", "procurement"].includes(userRole);

  if (loadingRole) {
    return (
      <div className="min-h-screen bg-[#020B1C] flex items-center justify-center text-[#D4AF37] font-black select-none">
        <div className="text-center">
          <Layers className="animate-spin text-[#D4AF37] mx-auto mb-3" size={40} />
          <p className="text-[#D4AF37] text-sm font-bold select-none animate-pulse">جاري تحميل لوحة التحكم Golden Decoration ERP</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#020B1C] relative overflow-hidden" dir="rtl">
      
      {/* 🛠️ جدار الحماية البصري الموحد لتوحيد شريط التمرير الفاخر 8px بأسهم التحكم */}
      <style dangerouslySetInnerHTML={{__html: `
        ::-webkit-scrollbar { width: 4px !important; height: 4px !important; }
        ::-webkit-scrollbar-track { background: #020B1C !important; }
        ::-webkit-scrollbar-thumb { background: #D4AF37 !important; border-radius: 9999px !important; }
        ::-webkit-scrollbar-thumb:hover { background: #C9A45D !important; }

        /* تلوين أزرار أسهم الصعود والهبوط يدوياً لشريط التمرير */
        ::-webkit-scrollbar-button {
          display: block !important;
          background-color: #020B1C !important;
          height: 10px !important;
          width: 10px !important;
        }
        ::-webkit-scrollbar-button:vertical:decrement {
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' fill='%23D4AF37'><polygon points='50,20 15,80 85,80'/></svg>") !important;
          background-size: 6px !important;
          background-repeat: no-repeat !important;
          background-position: center !important;
        }
        ::-webkit-scrollbar-button:vertical:increment {
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' fill='%23D4AF37'><polygon points='15,20 85,20 50,80'/></svg>") !important;
          background-size: 6px !important;
          background-repeat: no-repeat !important;
          background-position: center !important;
        }
        
        th, .table-header {
          font-size: 0.7rem !important;
          font-weight: 900 !important;
          color: #D4AF37 !important;
          text-align: right !important;
          padding: 12px 14px !important;
          border-bottom: 2px solid rgba(212, 175, 55, 0.2) !important;
          background-color: #0b1b3d !important;
        }

        td, .table-cell {
          font-size: 0.75rem !important;
          font-weight: 700 !important;
          color: #F0E6D2 !important;
          text-align: right !important;
          padding: 12px 14px !important;
          border-bottom: 1px solid rgba(212, 231, 144, 0.1) !important;
        }
      `}} />

      <Sidebar />

      <section className="w-full lg:pr-sidebar min-h-screen flex flex-col z-10 relative">
        <Header />

        <div className="p-4 md:p-8 space-y-8 text-right font-sans animate-fade-in">

          <div className="flex justify-between items-center border-b border-[#D4AF37]/20 pb-5">
            <div>
              {/* تصغير حجم العنوان الرئيسي للتوافق مع الدستور الجمالي الموحد */}
              <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2">
                <span>لوحة التحكم الرئيسية لـ Golden Decoration ERP</span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37] animate-pulse" />
              </h1>
              {/* تعديل لون الشرح أسفل العنوان للأبيض الصافي لتعزيز التباين البصري */}
              <p className="text-white text-xs mt-2 ">نحو إدارة أذكى لنجاح أكبر · <LiveClock /></p>
            </div>

            <button
              onClick={loadUserRoleAndStats}
              className="p-3 rounded-xl bg-[#07132a] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#D4AF37] transition duration-300"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* 1. المؤشرات الرئيسية */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard icon={<Users />} label="عملاء CRM" hint="كل العملاء المسجلين" value={stats.customers} onClick={() => router.push("/customers")} />
            <StatCard icon={<Activity />} label="مشاريع جارية" hint="جاري التنفيذ الميداني" value={stats.activeProjects} onClick={() => router.push("/projects")} />
            <StatCard icon={<Clock />} label="مقايسات معلقة" hint="مشاريع في انتظار المقايسة" value={stats.pendingEstimates}
              onClick={() => router.push(pendingEstimateProjectIds.length === 1 ? `/CRM?project_id=${pendingEstimateProjectIds[0]}` : "/CRM")} />
            <StatCard icon={<ShieldCheck />} label="تعاقدات نهائية" hint="عملاء حالتهم تم التعاقد" value={stats.contracted} onClick={() => router.push("/estimates")} />
            {isFinancialStaff ? (
              <>
                <StatCard icon={<TrendingUp className="text-emerald-400" />} label="إيرادات" hint="قيمة المقايسات النهائية" value={`${stats.revenue.toLocaleString()} ج.م`} onClick={() => router.push("/reports")} />
                <StatCard icon={<TrendingDown className="text-rose-400" />} label="تكاليف" hint="خامات وعمالة المقايسات النهائية" value={`${stats.costs.toLocaleString()} ج.م`} onClick={() => router.push("/reports")} />
              </>
            ) : (
              <p className="self-center text-center text-xs text-gray-500">بيانات مالية محجوبة</p>
            )}
          </div>

          {["admin", "owner", "manager", "sales_manager"].includes(userRole) && <CampaignStatus />}

          {/* 2. أداء الأعمال ومركز الإشعارات */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {isFinancialStaff && <div className="h-105 [&>div]:overflow-y-auto [&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B] xl:col-span-2"><PerformanceChart /></div>}
            {isOperationalStaff && <div className="h-105 [&>div]:overflow-y-auto [&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B]"><Notifications /></div>}
          </div>

          {/* 3. المشروعات الحالية */}
          {isOperationalStaff && <div className="[&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B]"><ProjectsTable /></div>}

          {/* 4. باقي الأقسام */}
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {isEngineeringStaff && <div className="h-105 [&>div]:overflow-y-auto [&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B]"><Tasks /></div>}
            {isFinancialStaff && <div className="h-105 [&>div]:overflow-y-auto [&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B]"><PerformanceIndicators /></div>}
            <AppointmentsCalendar />
            <div className="h-105 [&>div]:overflow-y-auto [&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B]"><UpcomingProjects /></div>
            <div className="h-105 [&>div]:overflow-y-auto [&>div]:!border-[#D4AF37]/35 [&>div]:!bg-gradient-to-br [&>div]:from-[#0E1D40] [&>div]:to-[#08122B]"><RecentActivities /></div>
          </div>

        </div>
      </section>
    </main>
  );
}

// التاريخ والساعة (بيتحسبوا في المتصفح بس)
function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return <span className="text-[#D4AF37]">{now?.toLocaleString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>;
}

// بطاقة مؤشر
function StatCard({ icon, label, hint, value, onClick }: { icon: React.ReactNode, label: string, hint: string, value: number | string, onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="h-full flex items-center gap-5 text-right p-5 rounded-2xl bg-gradient-to-br from-[#0E1D40] to-[#08122B] border border-[#D4AF37]/45 hover:border-[#D4AF37] hover:-translate-y-1 transition duration-300 shadow-lg cursor-pointer">
      <span className="text-[#D4AF37] [&>svg]:w-11 [&>svg]:h-11 [&>svg]:stroke-[1.5]">{icon}</span>
      <span>
        <span className="block text-3xl font-black text-[#D4AF37]">{value}</span>
        <span className="block mt-1 text-base font-bold text-white">{label}</span>
        <span className="block text-xs text-gray-400">{hint}</span>
      </span>
    </button>
  );
}

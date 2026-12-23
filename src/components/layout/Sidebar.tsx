"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  FolderKanban,
  Layers,
  FileText,
  HardHat,
  Wallet,
  Settings,
  Bot,
  Palette,
  Package,
  Key,
  BarChart,
  MessageSquare,
  CalendarDays,
  Notebook,
  Coins,
  Factory,
  Warehouse,
  Boxes,
  ShieldCheck,
  ChevronDown, // 👈 أيقونة السهم لتوجيه الأكورديون تفاعلياً
  Menu as MenuIcon,
  X as CloseIcon
} from "lucide-react";

type Workspace = "finishing" | "manufacturing";

// مسارات تخص قسم الديكور والتشطيبات فقط (باقي المسارات مشتركة وتتبع القسم المحفوظ)
const FINISHING_ONLY_PATHS = [
  "/dashboard", "/CRM", "/customer-requests", "/projects", "/estimates",
  "/maintenance", "/subcontractors", "/snags", "/schedule", "/gallery",
  "/project-materials", "/settings", "/ai-designer"
];

function pathToWorkspace(path: string): Workspace | null {
  if (path === "/factory" || path.startsWith("/factory/")) return "manufacturing";
  if (FINISHING_ONLY_PATHS.some((p) => path === p || path.startsWith(p + "/"))) return "finishing";
  return null;
}

function saveWorkspace(ws: Workspace) {
  try {
    localStorage.setItem("gd_active_workspace", ws);
    document.cookie = `gd_active_workspace=${ws}; path=/; max-age=604800; SameSite=Lax`;
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

// توحيد أسماء الأدوار المتشابهة مع الأدوار القديمة في النظام
function normalizeRole(r: string): string {
  const v = String(r || "").toLowerCase();
  if (v === "accounts") return "accountant";
  if (v === "purchasing_officer") return "procurement";
  if (v === "executive_management") return "manager";
  return v;
}

// احتياطي لو تعذّرت قراءة جدول erp_roles (المصدر الأساسي هو عمود portal_access)
const PORTAL_FALLBACK: Record<string, string> = {
  admin: "both", owner: "both", executive_management: "both", manager: "both",
  purchasing_officer: "both", procurement: "both", accountant: "both", accounts: "both",
  factory_manager: "manufacturing", production_manager: "manufacturing",
  warehouse_keeper: "manufacturing", quality_officer: "manufacturing",
  installation_officer: "manufacturing",
  sales_manager: "finishing", sales: "finishing", engineer: "finishing",
  client: "client"
};
function fallbackPortalAccess(roleCode: string): string {
  return PORTAL_FALLBACK[roleCode] || "finishing";
}

// قائمة المصنع: ما يراه كل دور (مؤقتاً بجدول ثابت، وتنتقل لاحقاً إلى erp_permissions)
const FACTORY_ACCESS: Record<string, string[] | "all"> = {
  admin: "all",
  owner: "all",
  manager: "all",
  factory_manager: ["/factory", "/factory/warehouses", "/factory/items", "/factory/balances", "/factory/permissions", "/purchase-orders", "/appointments", "/collaboration", "/notes", "/ai-assistant"],
  production_manager: ["/factory", "/factory/items", "/factory/balances", "/appointments", "/collaboration", "/notes", "/ai-assistant"],
  warehouse_keeper: ["/factory", "/factory/warehouses", "/factory/items", "/factory/balances", "/collaboration", "/notes"],
  quality_officer: ["/factory", "/appointments", "/collaboration", "/notes"],
  installation_officer: ["/factory", "/appointments", "/collaboration", "/notes"],
  procurement: ["/factory", "/factory/items", "/factory/balances", "/purchase-orders", "/collaboration", "/notes"],
  accountant: ["/factory", "/factory/balances", "/treasury", "/payroll", "/collaboration", "/notes"]
};
function canSeeFactoryItem(role: string, path: string): boolean {
  const a = FACTORY_ACCESS[role];
  if (!a) return false;
  return a === "all" || a.includes(path);
}

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();

  const [role, setRole] = useState<string>("sales");
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [portalAccess, setPortalAccess] = useState<string>("");
  const [storedWorkspace, setStoredWorkspace] = useState<Workspace>("finishing");

  // القائمة الجانبية: شريط أيقونات رفيع على الكمبيوتر يتوسع بالماوس، وقائمة منزلقة على الموبايل
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const asideRef = useRef<HTMLElement | null>(null);
  const hoverTimer = useRef<number | null>(null);

  // فتح/طي القائمة بالماوس (تأخير بسيط عند الطي حتى لا تومض عند الانتقال بين اللوجو والقائمة)
  const openHover = () => {
    if (hoverTimer.current) { window.clearTimeout(hoverTimer.current); hoverTimer.current = null; }
    setHovered(true);
  };
  const closeHover = () => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setHovered(false), 80);
  };

  // حالات التحكم المستقلة في فتح وإغلاق المجموعات الأربعة المنسدلة
  const [isSalesOpen, setIsSalesOpen] = useState(false);
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const [isCollabOpen, setIsCollabOpen] = useState(false);
  const [isFinanceOpen, setIsFinanceOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem("gd_active_workspace");
      if (saved === "finishing" || saved === "manufacturing") setStoredWorkspace(saved);
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, []);

  // المستخدم صاحب الصلاحية على القسمين: نحفظ آخر قسم دخل عليه حسب المسار
  useEffect(() => {
    if (portalAccess !== "both") return;
    const ws = pathToWorkspace(pathname);
    if (ws) {
      setStoredWorkspace(ws);
      saveWorkspace(ws);
    }
  }, [pathname, portalAccess]);

  // إغلاق القائمة عند التنقل بين الصفحات
  useEffect(() => {
    setMobileOpen(false);
    setHovered(false);
  }, [pathname]);

  // الضغط خارج القائمة (للمس) يطويها، ومفتاح Escape يغلق قائمة الموبايل
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (asideRef.current && !asideRef.current.contains(e.target as Node)) setHovered(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") { setMobileOpen(false); setHovered(false); }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // منع تمرير الصفحة خلف قائمة الموبايل المفتوحة
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  useEffect(() => {
    async function getUserRole() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setRole("");
          setLoading(false);
          return;
        }

        const { data: profile, error } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error) throw error;

        if (profile && profile.role) {
          setRole(profile.role);
          const roleCode = String(profile.role).toLowerCase();
          const { data: roleRow } = await supabase
            .from("erp_roles")
            .select("portal_access")
            .eq("code", roleCode)
            .maybeSingle();
          setPortalAccess(roleRow?.portal_access || fallbackPortalAccess(roleCode));
        }
      } catch (err) {
        console.warn("Could not fetch user role, falling back securely:", err);
        setRole("");
      } finally {
        setLoading(false);
      }
    }

    getUserRole();
  }, []);

  // 🌟 مستشعر التوجيه والمزامنة التلقائية: فتح المجموعة المعنية أوتوماتيكياً حسب مسار المتصفح الجاري فور التحميل
  useEffect(() => {
    if (["/customer-requests", "/CRM", "/customers"].includes(pathname)) {
      setIsSalesOpen(true);
    }
    if (["/projects", "/estimates", "/maintenance", "/settings"].includes(pathname)) {
      setIsProjectsOpen(true);
    }
    if (["/appointments", "/collaboration", "/notes"].includes(pathname)) {
      setIsCollabOpen(true);
    }
    if (["/treasury", "/payroll", "/disbursements", "/purchase-orders"].includes(pathname)) {
      setIsFinanceOpen(true);
    }
  }, [pathname]);

  const menuItems = [
    { name: "الرئيسية", path: "/dashboard", icon: LayoutDashboard, hint: "لوحة التحكم الرئيسية لمراقبة أداء المشاريع." },
    { name: "التقارير والتحليلات", path: "/reports", icon: BarChart, hint: "تحليل الأداء المالي والعمليات للمشروع." },
    
    // المجموعة الأولى: المبيعات والـ CRM
    { name: "طلبات العملاء", path: "/customer-requests", icon: ClipboardList, hint: "متابعة طلبات التسعير والمعاينة المستلمة." },
    { name: "CRM", path: "/CRM", icon: Users, hint: "إدارة تفاصيل مواصفات ومقايسات العملاء والمشاريع الحية." },
    { name: "العملاء", path: "/customers", icon: Users, hint: "سجل قائمة عملاء الشركة وتسجيل وإسناد المبيعات." },
    
    // المجموعة الثانية: المشاريع والـ BOQ والضمان
    { name: "المشاريع", path: "/projects", icon: FolderKanban, hint: "إدارة وحفظ وتحديث مواقع ومشاريع العمل الجارية." },
    { name: "اللوحات التنفيذية", path: "/shop-drawings", icon: Layers, hint: "إنتاج ومراجعة واعتماد اللوحات التنفيذية Shop Drawings (10 مراحل)." },
    { name: "المقايسات", path: "/estimates", icon: FileText, hint: "السجل المالي للمقايسات المبدئية والتفصيلية الـ BOQ." },
    { name: "تذاكر الضمان", path: "/maintenance", icon: FileText, hint: "متابعة تذاكر الصيانة والضمان بعد التسليم للملاك." }, // 👈 إظهار شاشة الضمان
    { name: "الإعدادات الفنية", path: "/settings", icon: Settings, hint: "إعدادات النظام الفنية ومعاملات حصر الكميات." }, // 👈 تغيير مسمى الإعدادات
    
    { name: "أرشيف العقود", path: "/contracts", icon: FileText, hint: "المركز السحابي لـمعاينة عقود العملاء والمقاولين." },
    { name: " البنود والخامات", path: "/products", icon: Package, hint: "إدارة وتسعير منتجات الخامات ومكتبة التوصيفات الإنشائية." },
    { name: "المقاولون", path: "/subcontractors", icon: HardHat, hint: "مراجعة سجل مقاولي الباطن والورش المسند إليها التنفيذ." },
    
    // المجموعة الرابعة: الحسابات والمالية الموحدة
    { name: "المالية والحسابات", path: "/treasury", icon: Wallet, hint: "حساب الخزينة الرئيسي وتتبع الإيرادات والمصروفات." },
    { name: "الرواتب والمسيرات", path: "/payroll", icon: Coins, hint: "إصدار كشوف مسيرات رواتب الموظفين والمهندسين وتسييلها ماليًا بالخزينة." },
    { name: "صرف الخامات", path: "/disbursements", icon: Package, hint: "سندات صرف الخامات والمخازن للمواقع الميدانية ومراقبة الهدر." },
    { name: "أوامر الشراء", path: "/purchase-orders", icon: Package, hint: "أوامر الشراء من الموردين، استلام الخامات، وتحديث المخزون تلقائياً." },

    // المجموعة الثالثة: التنسيق والجدولة المشتركة والمهام
    { name: "جدول المواعيد", path: "/appointments", icon: CalendarDays, hint: "جدولة اللقاءات والمعاينات الميدانية ومنع تضارب مواعيد الموظفين." },
    { name: "التواصل الداخلي", path: "/collaboration", icon: MessageSquare, hint: "تبادل الرسائل والمرفقات وتنسيق العمل الفني بين الموظفين." },
    { name: "المهام اليومية", path: "/notes", icon: Notebook, hint: "كتابة مهام سريعة وتصفح الملاحظات اليومية وتنبيهاتها حياً." }, // 👈 نقل المهام اليومية للمجموعة الثالثة
    
    { name: "Golden AI Designer", path: "/ai-designer", icon: Palette, hint: "مستشار ألوان وتصميم داخلي: تنسيق ألوان الأرضيات والحوائط والأبواب والسقف." },
    { name: "المساعد الذكي", path: "/ai-assistant", icon: Bot, hint: "استشارة المساعدين الأذكياء لتخطيط الأعمال والردود." },
    { name: "المستخدمين", path: "/users", icon: Key, hint: "شاشة مراجعة وصيانة حسابات الموظفين وصلاحياتهم." }
  ];

  const filteredMenuItems = menuItems.filter((item) => {
    const userRole = normalizeRole(role);
    if (userRole === "admin" || userRole === "owner" || userRole === "manager") return true;
    
    if (userRole === "sales") {
      const allowed = ["الرئيسية", "CRM", "العملاء", "المقايسات", "جدول المواعيد", "Golden AI Designer", "المساعد الذكي", "التواصل الداخلي", "المهام اليومية", "الإعدادات الفنية"];
      return allowed.includes(item.name);
    }
    
    if (userRole === "sales_manager") {
      const allowed = ["الرئيسية", "CRM", "طلبات العملاء", "العملاء", "أرشيف العقود", "المقايسات", "جدول المواعيد", "Golden AI Designer", "المساعد الذكي", "التواصل الداخلي", "المهام اليومية", "الإعدادات الفنية"];
      return allowed.includes(item.name);
    }
    if (userRole === "engineer") {
      const allowed = ["الرئيسية", "CRM", "المشاريع", "تذاكر الضمان", "أرشيف العقود", "Golden AI Designer", "المساعد الذكي", "التواصل الداخلي", "المهام اليومية", "الإعدادات الفنية"];
      return allowed.includes(item.name);
    }
    if (userRole === "accountant") {
      const allowed = ["الرئيسية", "التقارير والتحليلات", "العملاء", "أرشيف العقود", "المقايسات", "المالية والحسابات", "الرواتب والمسيرات", "صرف الخامات", "المساعد الذكي", "التواصل الداخلي", "المهام اليومية", "الإعدادات الفنية"];
      return allowed.includes(item.name);
    }
    if (userRole === "procurement") {
      const allowed = ["الرئيسية", " البنود والخامات", "المقاولون", "صرف الخامات", "أرشيف العقود", "المساعد الذكي", "التواصل الداخلي", "المهام اليومية", "الإعدادات الفنية"];
      return allowed.includes(item.name);
    }
    if (userRole === "client") {
      const allowed = ["الرئيسية", "المقايسات", "المساعد الذكي", "الإعدادات الفنية"];
      return allowed.includes(item.name);
    }
    return false;
  });

  // ===== القسم النشط وقائمة المصنع =====
  const userRoleNorm = normalizeRole(role);
  const isBoth = portalAccess === "both";
  const activeWorkspace: Workspace =
    portalAccess === "manufacturing"
      ? "manufacturing"
      : isBoth
        ? (pathToWorkspace(pathname) || storedWorkspace)
        : "finishing";

  function switchWorkspace(ws: Workspace) {
    setStoredWorkspace(ws);
    saveWorkspace(ws);
    router.push(ws === "manufacturing" ? "/factory" : "/dashboard");
  }

  const factoryMenuItems = [
    { name: "لوحة المصنع", path: "/factory", icon: Factory, hint: "مؤشرات المصنع والمخازن وتنبيهات نقص الخامات." },
    { name: "المخازن ومواقع التخزين", path: "/factory/warehouses", icon: Warehouse, hint: "إدارة المخازن الرئيسية والفرعية ومواقع التخزين." },
    { name: "دليل الأصناف والخامات", path: "/factory/items", icon: Package, hint: "بطاقات الأصناف والمواصفات ووحدات القياس والموردين." },
    { name: "أرصدة المخزون", path: "/factory/balances", icon: Boxes, hint: "الرصيد الفعلي والمحجوز والمتاح وتنبيهات الحد الأدنى." },
    { name: "أوامر الشراء", path: "/purchase-orders", icon: Package, hint: "أوامر الشراء من الموردين واستلام الخامات." },
    { name: "المالية والحسابات", path: "/treasury", icon: Wallet, hint: "حساب الخزينة وتتبع الإيرادات والمصروفات." },
    { name: "الرواتب والمسيرات", path: "/payroll", icon: Coins, hint: "كشوف مسيرات رواتب الموظفين." },
    { name: "جدول المواعيد", path: "/appointments", icon: CalendarDays, hint: "جدولة اللقاءات والمعاينات ومواعيد التركيب." },
    { name: "التواصل الداخلي", path: "/collaboration", icon: MessageSquare, hint: "تبادل الرسائل والمرفقات بين الموظفين." },
    { name: "المهام اليومية", path: "/notes", icon: Notebook, hint: "كتابة مهام سريعة وتصفح الملاحظات اليومية." },
    { name: "المساعد الذكي", path: "/ai-assistant", icon: Bot, hint: "استشارة المساعدين الأذكياء لتخطيط الأعمال." },
    { name: "الصلاحيات وسجل التدقيق", path: "/factory/permissions", icon: ShieldCheck, hint: "صلاحيات أدوار المصنع وسجل العمليات الحساسة." },
    { name: "المستخدمين", path: "/users", icon: Key, hint: "حسابات الموظفين وصلاحياتهم." }
  ];

  const factoryMenuNodes = factoryMenuItems
    .filter((item) => canSeeFactoryItem(userRoleNorm, item.path))
    .map((item) => {
      const Icon = item.icon;
      const isActive = pathname === item.path;
      return (
        <li key={item.path}>
          <button
            type="button"
            onClick={() => router.push(item.path)}
            data-hint={item.hint}
            className={`w-full px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-start gap-3 transition-all duration-300 cursor-pointer border relative overflow-hidden ${
              isActive
                ? "royal-active-btn"
                : "text-[#F0E6D2]/80 border-transparent hover:bg-[#07132a] hover:border-[#D4AF37]/35 hover:text-[#D4AF37] hover:translate-x-0.75"
            }`}
          >
            {isActive && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shadow-[0_0_6px_#D4AF37] animate-pulse shrink-0" />
            )}
            <Icon size={15} className={`shrink-0 transition-colors duration-300 ${isActive ? "text-[#D4AF37]" : "text-[#F0E6D2]/40"}`} />
            <span className="sb-label truncate">{item.name}</span>
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 royal-laser-line animate-pulse pointer-events-none" />
            )}
          </button>
        </li>
      );
    });

  if (!mounted || loading) {
    return (
      <>
        <div className="max-lg:hidden lg:w-18 h-20 fixed right-0 top-0 bg-[#07132a] border-b border-b-[#D4AF37] border-l border-l-[#1f2d4d] z-40 print:hidden" />
        <aside dir="rtl" className="max-lg:hidden lg:w-18 lg:top-20 lg:h-[calc(100vh-5rem)] fixed right-0 bg-[#020B1C] border-l border-[#1f2d4d] flex flex-col text-white shrink-0 select-none print:hidden z-40" suppressHydrationWarning>
          <div className="flex-1 px-3 pt-4 space-y-3">
            {[...Array(9)].map((_, i) => (
              <div key={i} className="h-10 w-full bg-[#020B1C]/60 rounded-xl animate-pulse" />
            ))}
          </div>
        </aside>
      </>
    );
  }

  // مصفوفات المسارات المجمعة لإخضاعها بذكاء لعقود الأكورديون التفاعلية
  const SALES_PATHS = ["/customer-requests", "/CRM", "/customers"];
  const PROJECT_PATHS = ["/projects", "/estimates", "/maintenance", "/settings"];
  const COLLAB_PATHS = ["/appointments", "/collaboration", "/notes"];
  const FINANCE_PATHS = ["/treasury", "/payroll", "/disbursements", "/purchase-orders"];

  // ✅ إصلاح: كان ظهور المجموعة كاملة (زرار الأكورديون + محتواها) مربوط بمسار "مرساة" ثابت
  // بعينه (زي "/customer-requests") — فلو دور المستخدم مالوش صلاحية على المسار ده تحديداً،
  // المجموعة كلها كانت بتختفي تماماً حتى لو باقي عناصرها (زي CRM والعملاء) مسموح له بيها.
  // دلوقتي بنحسب أول عنصر "ظاهر فعلياً" لكل مجموعة حسب صلاحيات المستخدم الحالي بدل الاعتماد
  // على مسار ثابت، فالمجموعة تفضل تظهر طول ما فيها عنصر واحد على الأقل مسموح للدور ده.
  const firstVisibleSalesPath = filteredMenuItems.find((fi) => SALES_PATHS.includes(fi.path))?.path;
  const firstVisibleProjectPath = filteredMenuItems.find((fi) => PROJECT_PATHS.includes(fi.path))?.path;
  const firstVisibleCollabPath = filteredMenuItems.find((fi) => COLLAB_PATHS.includes(fi.path))?.path;
  const firstVisibleFinancePath = filteredMenuItems.find((fi) => FINANCE_PATHS.includes(fi.path))?.path;

  return (
    <>
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;700;900&display=swap');
        
        *:not(code, pre, .font-mono, [class*="font-mono"]) {
          font-family: 'Alexandria', Arial, sans-serif !important;
          letter-spacing: normal !important;
        }

        /* شريط تمرير النظام المطور لدعم أسهم التحكم */
        ::-webkit-scrollbar {
          width: 5px !important;
          height: 5px !important;
        }
        ::-webkit-scrollbar-track {
          background: #020B1C !important;
        }
        ::-webkit-scrollbar-thumb {
          background: #D4AF37 !important;
          border-radius: 9999px !important;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: #C9A45D !important;
        }

        ::-webkit-scrollbar-button {
          display: block !important;
          background-color: #020B1C !important;
          height: 5px !important;
          width: 5px !important;
        }
        
        ::-webkit-scrollbar-button:vertical:decrement {
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' fill='%23D4AF37'><polygon points='50,20 15,80 85,80'/></svg>") !important;
          background-size: 5px !important;
          background-repeat: no-repeat !important;
          background-position: center !important;
        }
        
        ::-webkit-scrollbar-button:vertical:increment {
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' fill='%23D4AF37'><polygon points='15,20 85,20 50,80'/></svg>") !important;
          background-size: 5px !important;
          background-repeat: no-repeat !important;
          background-position: center !important;
        }

        @keyframes luxury-breath {
          0%, 100% {
            transform: scale(1);
            box-shadow: 0 0 4px rgba(212, 175, 55, 0.15), inset 0 0 2px rgba(212, 175, 55, 0.08);
            border-color: rgba(212, 175, 55, 0.4);
          }
          50% {
            transform: scale(1.02);
            box-shadow: 0 0 14px rgba(212, 175, 55, 0.35), inset 0 0 6px rgba(212, 175, 55, 0.15);
            border-color: rgba(212, 175, 55, 0.85);
          }
        }

        .luxury-breath-btn {
          animation: luxury-breath 3.5s infinite ease-in-out;
        }

        .sidebar-scroll::-webkit-scrollbar {
          width: 5px !important;
        }

        /* تكنولوجيا التبويبات المضيئة (The Active Gilded Laser Token) المعتمدة من FinishingTabs */
        .royal-active-btn {
          background: linear-gradient(180deg, #0c1e3d 0%, #040e20 100%) !important;
          color: #D4AF37 !important;
          font-weight: 900 !important;
          border: 1px solid #D4AF37 !important;
          box-shadow: 0 0 18px rgba(212, 175, 55, 0.25) !important;
          transform: scale(1.02) !important;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
        }
        .royal-laser-line {
          background: linear-gradient(90deg, transparent 0%, #D4AF37 50%, transparent 100%) !important;
          box-shadow: 0 -1px 6px rgba(212, 175, 55, 0.8) !important;
        }

        /* حالة الشريط الرفيع على الكمبيوتر: أيقونات فقط */
        @media (min-width: 1024px) {
          .sb-collapsed .sb-label,
          .sb-collapsed .sb-chevron,
          .sb-collapsed .sb-sub,
          .sb-collapsed .sb-footer { display: none !important; }
          .sb-collapsed nav { padding-left: 0.5rem !important; padding-right: 0.5rem !important; }
          .sb-collapsed nav button {
            justify-content: center !important;
            padding-left: 0 !important;
            padding-right: 0 !important;
            gap: 0 !important;
          }
          .sb-collapsed nav button > span:not(.sb-label):not(.royal-laser-line) { display: none !important; }
        }
      `}</style>

      {/* زرار فتح القائمة على الموبايل */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="فتح القائمة"
        className="lg:hidden fixed top-4 right-3 z-40 w-11 h-11 rounded-xl bg-linear-to-b from-[#0c1e3d] to-[#040e20] border-2 border-[#D4AF37] text-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] flex items-center justify-center active:scale-95 transition-all print:hidden"
      >
        <MenuIcon size={20} />
      </button>
      {mobileOpen && (
        <div onClick={() => setMobileOpen(false)} className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm print:hidden" />
      )}

      {/* اللوجو الثابت بجانب الهيدر (خارج القائمة الجانبية) — القائمة تبدأ من أسفله */}
      <div
        dir="rtl"
        onPointerEnter={(e) => { if (e.pointerType === "mouse") openHover(); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") closeHover(); }}
        className={`hidden lg:flex fixed top-0 right-0 h-20 z-50 items-center justify-center bg-[#07132a] border-b border-b-[#D4AF37] border-l border-l-[#1f2d4d] transition-[width] duration-300 ease-in-out select-none print:hidden ${
          hovered ? "w-56 shadow-[-8px_0_30px_rgba(0,0,0,0.5)]" : "w-18"
        }`}
      >
        <div
          onClick={() => router.push("/about")}
          className="luxury-breath-btn rounded-xl p-1.5 cursor-pointer flex items-center justify-center border border-[#D4AF37]/50 bg-[#020B1C]"
          title="الانتقال الى التعريف بالنظام والمزايا الأساسية"
        >
          <img
            src="/logo.png"
            alt="Golden Decoration Logo"
            className={`object-contain transition-all duration-300 ${hovered ? "h-12 w-auto" : "h-auto w-full max-w-10"}`}
          />
        </div>
      </div>

      <aside
        ref={asideRef}
        dir="rtl"
        suppressHydrationWarning
        onPointerEnter={(e) => { if (e.pointerType === "mouse") openHover(); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") closeHover(); }}
        onClick={() => { if (!hovered) setHovered(true); }}
        className={`max-lg:h-screen max-lg:top-0 lg:top-20 lg:h-[calc(100vh-5rem)] fixed right-0 z-50 overflow-hidden transition-[width,transform] duration-300 ease-in-out max-lg:w-64 ${
          mobileOpen ? "max-lg:translate-x-0" : "max-lg:translate-x-full"
        } ${
          hovered ? "lg:w-56 lg:shadow-[-8px_0_30px_rgba(0,0,0,0.5)] sb-expanded" : "lg:w-18 sb-collapsed"
        } bg-[#020B1C] border-l border-[#1f2d4d] flex flex-col text-white text-right shrink-0 select-none print:hidden z-40`}
      >
        {/* زرار إغلاق القائمة على الموبايل */}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setMobileOpen(false); }}
          aria-label="إغلاق القائمة"
          className="lg:hidden absolute top-3 left-3 z-10 w-9 h-9 rounded-lg bg-[#020B1C] border border-[#D4AF37]/50 text-[#D4AF37] flex items-center justify-center active:scale-95"
        >
          <CloseIcon size={18} />
        </button>
        {/* لوجو القائمة على الموبايل فقط (على الكمبيوتر اللوجو ثابت بجانب الهيدر) */}
        <div className="lg:hidden shrink-0 h-16 flex items-center justify-center border-b border-[#D4AF37] bg-[#07132a]">
          <img src="/logo.png" alt="Golden Decoration Logo" className="h-11 w-auto object-contain" />
        </div>

        {/* قائمة روابط السايدبار التفاعلية المدمجة بالأكورديونات الأربعة الهرمية الفاخرة للشركة */}
        <nav className="sidebar-scroll flex-1 min-h-0 px-3 pt-3 pb-2 text-right overflow-y-auto">
          {/* مبدّل القسم: يظهر فقط لمن له صلاحية على القسمين */}
          {isBoth && (
            <div className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-[#07132a] border border-[#D4AF37]/30">
              <button
                type="button"
                onClick={() => switchWorkspace("finishing")}
                title="إدارة الديكور والتشطيبات"
                className={`py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 ${
                  activeWorkspace === "finishing"
                    ? "bg-black border border-[#D4AF37] text-[#D4AF37]"
                    : "border border-transparent text-[#F0E6D2]/60 hover:text-[#D4AF37]"
                }`}
              >
                <LayoutDashboard size={14} className="shrink-0" />
                <span className="sb-label">الديكور</span>
              </button>
              <button
                type="button"
                onClick={() => switchWorkspace("manufacturing")}
                title="إدارة المصنع"
                className={`py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 ${
                  activeWorkspace === "manufacturing"
                    ? "bg-black border border-[#D4AF37] text-[#D4AF37]"
                    : "border border-transparent text-[#F0E6D2]/60 hover:text-[#D4AF37]"
                }`}
              >
                <Factory size={14} className="shrink-0" />
                <span className="sb-label">المصنع</span>
              </button>
            </div>
          )}
          <ul className="space-y-1.5">
            {activeWorkspace === "manufacturing" ? factoryMenuNodes : filteredMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.path;

              // 1. المجموعة الأولى: المبيعات والـ CRM
              if (SALES_PATHS.includes(item.path)) {
                if (item.path === firstVisibleSalesPath) {
                  const isAnySubActive = SALES_PATHS.includes(pathname);
                  return (
                    <li key="sales-accordion" className="space-y-1 animate-fade-in">
                      <button
                        type="button"
                        onClick={() => setIsSalesOpen(!isSalesOpen)}
                        className={`w-full px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-between transition-all duration-300 cursor-pointer border ${
                          isAnySubActive 
                            ? "border-[#D4AF37]/50 text-[#D4AF37] bg-[#07132a]/60 shadow-[0_0_12px_rgba(212,175,55,0.15)]" 
                            : "text-[#F0E6D2]/80 border-transparent hover:bg-[#07132a] hover:border-[#D4AF37]/35 hover:text-[#D4AF37]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <ClipboardList size={15} className={isAnySubActive ? "text-[#D4AF37]" : "text-[#F0E6D2]/40"} />
                          <span className="sb-label"> المبيعات والـ CRM</span>
                        </div>
                        <ChevronDown 
                          size={14} 
                          className={`sb-chevron transition-transform duration-300 ${isSalesOpen ? "rotate-180 text-[#D4AF37]" : "text-[#F0E6D2]/40"}`} 
                        />
                      </button>

                      <div className={`sb-sub transition-all duration-300 ease-in-out overflow-hidden ${
                        isSalesOpen 
                          ? "max-h-48 opacity-100 mt-1.5 space-y-1 pr-3 border-r border-[#D4AF37]/20 mr-2" 
                          : "max-h-0 opacity-0 pointer-events-none"
                      }`}>
                        {filteredMenuItems.some(x => x.path === "/customer-requests") && (
                          <button
                            type="button"
                            onClick={() => router.push("/customer-requests")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/customer-requests"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/customer-requests" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>طلبات المعاينة (Leads)</span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/CRM") && (
                          <button
                            type="button"
                            onClick={() => router.push("/CRM")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/CRM"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/CRM" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>بيانات الـ CRM </span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/customers") && (
                          <button
                            type="button"
                            onClick={() => router.push("/customers")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/customers"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/customers" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>سجل كشوف العملاء</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                }
                return null;
              }

              // 2. المجموعة الثانية: المشاريع والـ BOQ
              if (PROJECT_PATHS.includes(item.path)) {
                if (item.path === firstVisibleProjectPath) {
                  const isAnySubActive = PROJECT_PATHS.includes(pathname);
                  return (
                    <li key="project-accordion" className="space-y-1 animate-fade-in">
                      <button
                        type="button"
                        onClick={() => setIsProjectsOpen(!isProjectsOpen)}
                        className={`w-full px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-between transition-all duration-300 cursor-pointer border ${
                          isAnySubActive 
                            ? "border-[#D4AF37]/50 text-[#D4AF37] bg-[#07132a]/60 shadow-[0_0_12px_rgba(212,175,55,0.15)]" 
                            : "text-[#F0E6D2]/80 border-transparent hover:bg-[#07132a] hover:border-[#D4AF37]/35 hover:text-[#D4AF37]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <FolderKanban size={15} className={isAnySubActive ? "text-[#D4AF37]" : "text-[#F0E6D2]/40"} />
                          <span className="sb-label"> المشاريع والـ BOQ</span>
                        </div>
                        <ChevronDown 
                          size={14} 
                          className={`sb-chevron transition-transform duration-300 ${isProjectsOpen ? "rotate-180 text-[#D4AF37]" : "text-[#F0E6D2]/40"}`} 
                        />
                      </button>

                      <div className={`sb-sub transition-all duration-300 ease-in-out overflow-hidden ${
                        isProjectsOpen 
                          ? "max-h-56 opacity-100 mt-1.5 space-y-1 pr-3 border-r border-[#D4AF37]/20 mr-2" 
                          : "max-h-0 opacity-0 pointer-events-none"
                      }`}>
                        {filteredMenuItems.some(x => x.path === "/projects") && (
                          <button
                            type="button"
                            onClick={() => router.push("/projects")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/projects"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/projects" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>المشاريع والمواقع </span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/estimates") && (
                          <button
                            type="button"
                            onClick={() => router.push("/estimates")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/estimates"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/estimates" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>المقايسات والـ BOQ</span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/maintenance") && (
                          <button
                            type="button"
                            onClick={() => router.push("/maintenance")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/maintenance"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/maintenance" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span> الضمان والصيانة</span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/settings") && (
                          <button
                            type="button"
                            onClick={() => router.push("/settings")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/settings"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/settings" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>الإعدادات الفنية للحصر</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                }
                return null;
              }

              // 3. المجموعة الثالثة: التنسيق والجدولة المشتركة والمهام
              if (COLLAB_PATHS.includes(item.path)) {
                if (item.path === firstVisibleCollabPath) {
                  const isAnySubActive = COLLAB_PATHS.includes(pathname);
                  return (
                    <li key="collab-accordion" className="space-y-1 animate-fade-in">
                      <button
                        type="button"
                        onClick={() => setIsCollabOpen(!isCollabOpen)}
                        className={`w-full px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-between transition-all duration-300 cursor-pointer border ${
                          isAnySubActive 
                            ? "border-[#D4AF37]/50 text-[#D4AF37] bg-[#07132a]/60 shadow-[0_0_12px_rgba(212,175,55,0.15)]" 
                            : "text-[#F0E6D2]/80 border-transparent hover:bg-[#07132a] hover:border-[#D4AF37]/35 hover:text-[#D4AF37]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <CalendarDays size={15} className={isAnySubActive ? "text-[#D4AF37]" : "text-[#F0E6D2]/40"} />
                          <span className="sb-label">التنسيق المشتركة</span>
                        </div>
                        <ChevronDown 
                          size={14} 
                          className={`sb-chevron transition-transform duration-300 ${isCollabOpen ? "rotate-180 text-[#D4AF37]" : "text-[#F0E6D2]/40"}`} 
                        />
                      </button>

                      <div className={`sb-sub transition-all duration-300 ease-in-out overflow-hidden ${
                        isCollabOpen 
                          ? "max-h-48 opacity-100 mt-1.5 space-y-1 pr-3 border-r border-[#D4AF37]/20 mr-2" 
                          : "max-h-0 opacity-0 pointer-events-none"
                      }`}>
                        {filteredMenuItems.some(x => x.path === "/appointments") && (
                          <button
                            type="button"
                            onClick={() => router.push("/appointments")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/appointments"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/appointments" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span> المواعيد واللقاءات</span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/collaboration") && (
                          <button
                            type="button"
                            onClick={() => router.push("/collaboration")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/collaboration"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/collaboration" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>التواصل والدردشة </span>
                          </button>
                        )}
                        {filteredMenuItems.some(x => x.path === "/notes") && (
                          <button
                            type="button"
                            onClick={() => router.push("/notes")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/notes"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/notes" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>المهام والملاحظات</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                }
                return null;
              }

              // 4. المجموعة الرابعة: المالية والحسابات الموحدة
              if (FINANCE_PATHS.includes(item.path)) {
                if (item.path === firstVisibleFinancePath) {
                  const isAnySubActive = FINANCE_PATHS.includes(pathname);
                  return (
                    <li key="finance-accordion" className="space-y-1 animate-fade-in">
                      <button
                        type="button"
                        onClick={() => setIsFinanceOpen(!isFinanceOpen)}
                        className={`w-full px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-between transition-all duration-300 cursor-pointer border ${
                          isAnySubActive 
                            ? "border-[#D4AF37]/50 text-[#D4AF37] bg-[#07132a]/60 shadow-[0_0_12px_rgba(212,175,55,0.15)]" 
                            : "text-[#F0E6D2]/80 border-transparent hover:bg-[#07132a] hover:border-[#D4AF37]/35 hover:text-[#D4AF37]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Wallet size={15} className={isAnySubActive ? "text-[#D4AF37]" : "text-[#F0E6D2]/40"} />
                          <span className="sb-label">المالية والحسابات </span>
                        </div>
                        <ChevronDown 
                          size={14} 
                          className={`sb-chevron transition-transform duration-300 ${isFinanceOpen ? "rotate-180 text-[#D4AF37]" : "text-[#F0E6D2]/40"}`} 
                        />
                      </button>

                      <div className={`sb-sub transition-all duration-300 ease-in-out overflow-hidden ${
                        isFinanceOpen 
                          ? "max-h-48 opacity-100 mt-1.5 space-y-1 pr-3 border-r border-[#D4AF37]/20 mr-2" 
                          : "max-h-0 opacity-0 pointer-events-none"
                      }`}>
                        {filteredMenuItems.some(x => x.path === "/treasury") && (
                          <button
                            type="button"
                            onClick={() => router.push("/treasury")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/treasury"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/treasury" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>الدفتر العام والخزينة</span>
                          </button>
                        )}

                        {filteredMenuItems.some(x => x.path === "/payroll") && (
                          <button
                            type="button"
                            onClick={() => router.push("/payroll")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/payroll"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/payroll" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span> الرواتب والخصومات</span>
                          </button>
                        )}

                        {filteredMenuItems.some(x => x.path === "/disbursements") && (
                          <button
                            type="button"
                            onClick={() => router.push("/disbursements")}
                            className={`w-full px-3 py-2 rounded-lg font-bold text-[11px] flex items-center justify-start gap-2.5 transition-all duration-200 cursor-pointer border ${
                              pathname === "/disbursements"
                                ? "bg-black border border-[#D4AF37] text-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.2)]"
                                : "text-[#F0E6D2]/70 border-transparent hover:text-[#D4AF37]"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pathname === "/disbursements" ? "bg-[#D4AF37] animate-pulse" : "bg-gray-700"}`} />
                            <span>صرف الخامات للمواقع</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                }
                return null;
              }

              return (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => router.push(item.path)}
                    data-hint={item.hint}
                    className={`w-full px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-start gap-3 transition-all duration-300 cursor-pointer border relative overflow-hidden ${
                      isActive 
                        ? "royal-active-btn" 
                        : "text-[#F0E6D2]/80 border-transparent hover:bg-[#07132a] hover:border-[#D4AF37]/35 hover:text-[#D4AF37] hover:translate-x-0.75"
                    }`}
                  >
                    {/* نبضة نيون ذهبية دائرية تظهر بجانب الخيار النشط بالسايدبار لتوحيد النسق */}
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shadow-[0_0_6px_#D4AF37] animate-pulse shrink-0" />
                    )}

                    <Icon size={15} className={`shrink-0 transition-colors duration-300 ${isActive ? "text-[#D4AF37]" : "text-[#F0E6D2]/40"}`} />
                    <span className="sb-label truncate">{item.name}</span>

                    {/* خط الليزر السفلي المتوهج بقاع الخيار النشط بالسايدبار */}
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 royal-laser-line animate-pulse pointer-events-none" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* منطقة الفوتر: الدعم المباشر + جملة الحقوق باللون البني المعتمد */}
        <div className="sb-footer p-3 border-t border-[#1f2d4d] mt-auto select-none shrink-0 bg-[#07132a] flex flex-col gap-2">
          {/* كارت الدعم الفني المنفس */}
          <a
            href="https://wa.me/201065282534"
            target="_blank"
            rel="noopener noreferrer"
            className="luxury-breath-btn block rounded-xl py-2 px-3 transition-all duration-300 bg-[#020B1C] border border-[#D4AF37]/40"
          >
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 shrink-0">
                <span className="font-mono font-bold text-[10px] text-[#D4AF37]">01065282534</span>
              </div>
              <div className="border-l border-[#D4AF37]/35 h-3.5" />
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[9px] font-bold text-[#F0E6D2]">الدعم المباشر</span>
              </div>
            </div>
          </a>

          {/* جملة جميع الحقوق محفوظة باللون البني البرونزي الفاخر كمتطلب ثابت */}
          <div className="text-center pt-1">
            <span className="text-[9px] font-medium text-[#A17A4C] block tracking-wide">
              جميع الحقوق محفوظة © ٢٠٢٦ جولدن ديكور
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
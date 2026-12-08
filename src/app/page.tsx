"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "@/lib/supabaseClient";
import { Eye, EyeOff, Loader2, LogOut, Sparkles, Factory } from "lucide-react";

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

async function resolvePortalAccess(role: string): Promise<string> {
  try {
    const { data } = await supabase
      .from("erp_roles")
      .select("portal_access")
      .eq("code", role)
      .maybeSingle();
    if (data?.portal_access) return String(data.portal_access);
  } catch {
    // نستخدم الاحتياطي
  }
  return PORTAL_FALLBACK[role] || "finishing";
}

export default function LoginPage() {
  const router = useRouter();

  const [view, setView] = useState<"login" | "reset" | "portal_select">("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [showPassword, setShowPassword] = useState(false);

  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const [loggedUser, setLoggedUser] = useState<{ name: string; role: string } | null>(null);
  const [portalAccess, setPortalAccess] = useState<string>("both");

  function enterPortal(portal: "finishing" | "manufacturing") {
    try {
      localStorage.setItem("gd_active_workspace", portal);
      document.cookie = `gd_active_workspace=${portal}; path=/; max-age=604800; SameSite=Lax`;
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
    if (portal === "manufacturing") {
      router.push("/factory");
    } else {
      router.push("/dashboard");
    }
  }

  // توجيه الموظف حسب صلاحية القسم (portal_access):
  // قسم واحد = دخول مباشر، والقسمان = آخر قسم استخدمه، وأول مرة = شاشة الاختيار
  async function routeStaff(name: string, role: string) {
    const portal = await resolvePortalAccess(role);
    setLoggedUser({ name, role });
    setPortalAccess(portal);

    if (portal === "manufacturing") {
      enterPortal("manufacturing");
      return;
    }
    if (portal === "finishing") {
      enterPortal("finishing");
      return;
    }

    let saved: string | null = null;
    try {
      saved = localStorage.getItem("gd_active_workspace");
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
    if (saved === "finishing" || saved === "manufacturing") {
      enterPortal(saved);
      return;
    }
    setView("portal_select");
  }

  // فحص الجلسة الاستباقي الآمن
  useEffect(() => {
    async function checkActiveSession() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          const { data: userProfile } = await supabase
            .from("users")
            .select("name, role")
            .eq("id", session.user.id)
            .single();

          if (userProfile) {
            const userRole = String(userProfile.role || "").toLowerCase();
            if (userRole === "client") {
              router.push("/client");
            } else {
              await routeStaff(userProfile.name || "موظف النظام", userRole);
            }
          }
        }
      } catch (e) {
        console.warn("No active session detected or user table not sync yet.", e);
      }
    }
    checkActiveSession();
  }, [router]);

  // دالة الدخول التفاعلية الذكية لجميع رتب وموظفي وعملاء النظام دون أي تجميد
  async function handleClientSideLogin() {
    if (!email || !password) {
      alert("يرجى كتابة البريد الإلكتروني وكلمة المرور.");
      return;
    }

    setLoading(true);
    try {
      // 1. تسجيل الدخول عبر نظام المصادقة السحابي
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
      if (!data.user) throw new Error("لم يتم العثور على حساب مستخدم صالح.");

      // 2. الاستعلام عن الرتبة والصلاحيات المسجلة بالجدول
      const { data: userProfile, error: profileError } = await supabase
        .from("users")
        .select("name, role")
        .eq("id", data.user.id)
        .single();

      if (profileError || !userProfile) {
        await supabase.auth.signOut();
        const errorDetail = profileError
          ? `كود الخطأ: ${profileError.code} - تفاصيل الخلل: ${profileError.message}`
          : "لم يتم العثور على صلاحيات متطابق لمعرف هذا الحساب بقاعدة المستخدمين.";
        throw new Error(`عذراً، حسابك لا يمتلك أي صلاحية فنية نشطة. ${errorDetail}`);
      }

      const userRole = String(userProfile.role || "").toLowerCase();

      // 3. التوجيه الآمن للعميل أو إظهار بوابة اختيار القسمين للموظفين
      if (userRole === "client") {
        router.push("/client");
      } else {
        await routeStaff(userProfile.name || "موظف النظام", userRole);
      }
    } catch (err: any) {
      alert("فشل تسجيل الدخول: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetEmail) {
      alert("يرجى كتابة البريد الإلكتروني الخاص بك أولاً.");
      return;
    }

    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`
      });

      if (error) throw error;

      await supabase.from("notifications").insert({
        title: "طلب استعادة كلمة مرور",
        message: `🚨 تنبيه أمني: الحساب صاحب البريد (${resetEmail}) يطلب تغيير وإعادة تعيين كلمة المرور لنسيانها.`,
        type: "tasks",
        link: "/users"
      });

      alert(`📩 تم إرسال رابط مشفر بنجاح لإعادة تعيين كلمة المرور إلى البريد: (${resetEmail})، ومزامنة إشعار الدعم الفني للمدير العام .`);
      setView("login");
      setResetEmail("");
    } catch (err: any) {
      alert("فشل إرسال رابط الاستعادة: " + err.message);
    } finally {
      setResetLoading(false);
    }
  }

  async function handleSwitchAccountLogout() {
    await supabase.auth.signOut();
    setLoggedUser(null);
    setPassword("");
    setView("login");
  }

  const canEnterFinishing = portalAccess === "both" || portalAccess === "finishing";
  const canEnterManufacturing = portalAccess === "both" || portalAccess === "manufacturing";

  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-[#020B1C] px-4 relative overflow-hidden" dir="rtl">

      {/* حركية التنفس المذهب للبطاقة بدون إعادة استيراد خط خارجي يسبب FOUT */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes luxury-breath-card {
          0%, 100% {
            transform: scale(1);
            border-color: rgba(212, 175, 55, 0.3);
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.8), 0 0 15px rgba(212, 175, 55, 0.12), inset 0 0 8px rgba(212, 175, 55, 0.04);
          }
          50% {
            transform: scale(1.015);
            border-color: rgba(212, 175, 55, 0.85);
            box-shadow: 0 15px 50px rgba(0, 0, 0, 0.9), 0 0 45px rgba(212, 175, 55, 0.35), inset 0 0 18px rgba(212, 175, 55, 0.12);
          }
        }

        .luxury-breath-card {
          animation: luxury-breath-card 4.5s infinite ease-in-out;
          transition: all 0.5s ease-in-out;
        }
      `}} />

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] rounded-full bg-[#D4AF37]/5 blur-[120px] pointer-events-none select-none z-0" />

      <div className="w-full max-w-md bg-white/[0.01] backdrop-blur-xl border-2 border-[#D4AF37] rounded-3xl p-8 space-y-5 select-none relative z-10 luxury-breath-card">

        <div className="text-center">
          <Image
            src="/logo.png"
            alt="Golden Decoration"
            width={210}
            height={210}
            className="mx-auto drop-shadow-[0_4px_15px_rgba(212,175,55,0.25)]"
            priority
          />
          <h2 className="text-[#D4AF37] text-xl font-bold mt-1">نظام تخطيط وإدارة الحسابات (ERP)</h2>
          <p className="text-gray-400 text-[10px] font-serif tracking-widest mt-1">GOLDEN DECORATION — EXCELLENCE IN WORK</p>
        </div>

        {view === "login" && (
          <div className="space-y-4 text-right">
            <div>
              <label className="block text-[#F0E6D2] text-xs mb-1.5 font-bold">البريد الإلكتروني المعتمد *</label>
              <input
                type="email"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleClientSideLogin(); }}
                className="w-full h-12 text-sm rounded-xl bg-[#010612]/70 border border-[#243556] text-white px-4 outline-none focus:border-[#D4AF37] transition duration-200"
                required
                dir="ltr"
                style={{ direction: "ltr", textAlign: "left" }}
                suppressHydrationWarning
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[#F0E6D2] text-xs font-bold">كلمة المرور  *</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="اكتب كلمة مرورك السرية"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleClientSideLogin(); }}
                  className="w-full h-12 text-sm rounded-xl bg-[#010612]/70 border border-[#243556] text-white pr-4 pl-12 outline-none focus:border-[#D4AF37] transition duration-200"
                  required
                  dir="ltr"
                  style={{ direction: "ltr", textAlign: "left" }}
                  suppressHydrationWarning
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-4 top-3.5 text-gray-400 hover:text-[#D4AF37] cursor-pointer transition duration-150"
                  title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-[#243556] bg-[#020B1C] text-[#D4AF37] accent-[#D4AF37] cursor-pointer"
                />
                <label htmlFor="remember" className="text-gray-400 font-bold cursor-pointer select-none">تذكرني</label>
              </div>
              <span
                onClick={() => setView("reset")}
                className="text-[#D4AF37] hover:text-[#F0E6D2] font-bold cursor-pointer transition duration-150"
              >
                نسيت كلمة المرور؟
              </span>
            </div>

            <button
              type="button"
              onClick={handleClientSideLogin}
              disabled={loading}
              className="w-full h-12 rounded-xl bg-gradient-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border-2 border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] hover:scale-[1.03] active:scale-95 transition-all duration-300 cursor-pointer text-xs font-bold flex items-center justify-center gap-2 select-none relative overflow-hidden disabled:opacity-40"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin w-4 h-4 text-[#D4AF37]" />
                  <span>جاري فحص الصلاحيات الإدارية...</span>
                </>
              ) : (
                <span>🔑 تسجيل دخول للنظام</span>
              )}
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent shadow-[0_-1px_6px_rgba(212,175,55,0.8)]" />
            </button>
          </div>
        )}

        {view === "portal_select" && (
          <div className="space-y-4 text-right">
            <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-2xl p-4 text-center space-y-1">
              <p className="text-[#F0E6D2] text-sm font-black">مرحباً {loggedUser?.name}</p>
              <p className="text-gray-400 text-xs font-bold">اختر القسم المطلوب للدخول إليه:</p>
            </div>

            {/* الزر الأول: التشطيبات والديكور */}
            {canEnterFinishing && (
            <button
              type="button"
              onClick={() => enterPortal("finishing")}
              className="w-full h-14 rounded-xl bg-gradient-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border-2 border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer text-sm font-black flex items-center justify-center gap-2.5 select-none relative overflow-hidden disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span>التشطيبات والديكور</span>
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent shadow-[0_-1px_6px_rgba(212,175,55,0.8)]" />
            </button>
            )}

            {/* الزر الثاني: المطابخ والدريسنج */}
            {canEnterManufacturing && (
            <button
              type="button"
              onClick={() => enterPortal("manufacturing")}
              className="w-full h-14 rounded-xl bg-gradient-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border-2 border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer text-sm font-black flex items-center justify-center gap-2.5 select-none relative overflow-hidden"
            >
              <Factory className="w-4 h-4 text-[#D4AF37]" />
              <span>المطابخ والدريسنج</span>
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent shadow-[0_-1px_6px_rgba(212,175,55,0.8)]" />
            </button>
            )}

            {/* الأنظمة المشتركة بين القسمين */}
            <div className="bg-[#07132a] border border-[#D4AF37]/20 rounded-2xl p-3">
              <p className="text-[#D4AF37] text-[11px] font-black mb-2">أنظمة مشتركة</p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-[#F0E6D2]/80 font-bold">
                <span>✓ المخازن وأذون الصرف</span>
                <span>✓ المشتريات والموردون</span>
                <span>✓ الحسابات والخزينة</span>
                <span>✓ الموظفون والصلاحيات</span>
                <span>✓ التكاليف والتقارير</span>
                <span>✓ إدارة العملاء</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#243556] flex justify-center">
              <button
                type="button"
                onClick={handleSwitchAccountLogout}
                className="text-xs text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1.5 cursor-pointer py-1.5 px-3 rounded-lg hover:bg-rose-500/10 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج أو تغيير الحساب</span>
              </button>
            </div>
          </div>
        )}

        {view === "reset" && (
          <form onSubmit={handleResetPassword} className="space-y-4 text-right transition-all duration-300">
            <p className="text-gray-300 text-xs leading-relaxed mb-3 text-center">أدخل بريدك الإلكتروني المسجل وسيقوم النظام بإرسال رابط آمن ومشفر لتغيير وتحديث كلمة المرور ببريدك .</p>

            <div>
              <label className="block text-[#F0E6D2] text-xs mb-1.5 font-bold">البريد الإلكتروني المسجل *</label>
              <input
                type="email"
                placeholder="email@example.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="w-full h-12 text-sm rounded-xl bg-[#010612]/70 border border-[#243556] text-white px-4 outline-none focus:border-[#D4AF37] transition duration-200"
                required
              />
            </div>

            <div className="flex justify-between items-center text-xs pt-1">
              <span
                onClick={() => setView("login")}
                className="text-gray-400 hover:text-white font-bold cursor-pointer transition duration-150"
              >
                ⬅️ العودة لتسجيل الدخول
              </span>
            </div>

            <button
              type="submit"
              disabled={resetLoading}
              className="w-full h-12 rounded-xl bg-gradient-to-b from-[#0c1e3d] to-[#040e20] text-[#D4AF37] border-2 border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] hover:scale-[1.03] active:scale-95 transition-all duration-300 cursor-pointer text-xs font-black flex items-center justify-center gap-2 select-none relative overflow-hidden disabled:opacity-40"
            >
              {resetLoading ? (
                <>
                  <Loader2 className="animate-spin w-4 h-4 text-[#D4AF37]" />
                  <span>جاري إرسال الرابط...</span>
                </>
              ) : (
                <span>📩 إرسال رابط الاستعادة للبريد</span>
              )}
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent shadow-[0_-1px_6px_rgba(212,175,55,0.8)]" />
            </button>
          </form>
        )}

      </div>

    </main>
  );
}
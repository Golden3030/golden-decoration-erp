import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// =====================================================================
// حارس الوصول (Next.js proxy)
// 1) كل الصفحات تتطلب تسجيل دخول ما عدا المسارات العامة أدناه.
// 2) يفصل القسمين: موظف المصنع لا يفتح شاشات التشطيبات، وموظف التشطيبات
//    لا يفتح /factory، والعميل يبقى داخل بوابته فقط.
// 3) يفشل بإغلاق الباب (fail-closed): أي خطأ في المصادقة = إعادة للدخول.
// ملاحظة: مسارات /api لها حماية خاصة بها داخل كل Route، ولا تمر من هنا.
// الحماية الحقيقية للبيانات تبقى في RLS وفحوصات الـ API؛ هذا الحارس يمنع الدخول للشاشات.
// =====================================================================

// مسارات عامة بدون تسجيل دخول
const PUBLIC_PATHS = ['/', '/login', '/about', '/calculator', '/public-estimate']

// شاشات تخص قسم الديكور والتشطيبات فقط (نفس قائمة Sidebar)
const FINISHING_ONLY_PATHS = [
  '/dashboard', '/CRM', '/customer-requests', '/projects', '/estimates',
  '/maintenance', '/subcontractors', '/snags', '/schedule', '/gallery',
  '/project-materials', '/settings', '/ai-designer'
]

// العميل يرى بوابته فقط (قابلة للتوسعة عند اكتمال بوابة العميل)
const CLIENT_ALLOWED_PATHS = ['/client', '/estimates']

// من يفتح شاشة المستخدمين
const USERS_SCREEN_ROLES = ['admin', 'owner', 'executive_management', 'manager']

// احتياطي لو تعذّر قراءة جدول erp_roles (المصدر الأساسي عمود portal_access)
const PORTAL_FALLBACK: Record<string, string> = {
  admin: 'both', owner: 'both', executive_management: 'both', manager: 'both',
  purchasing_officer: 'both', procurement: 'both', accountant: 'both', accounts: 'both',
  factory_manager: 'manufacturing', production_manager: 'manufacturing',
  warehouse_keeper: 'manufacturing', quality_officer: 'manufacturing',
  installation_officer: 'manufacturing',
  sales_manager: 'finishing', sales: 'finishing', engineer: 'finishing',
  client: 'client'
}

// ذاكرة مؤقتة قصيرة لتقليل الاستعلامات (تُمسح تلقائياً مع إعادة تشغيل الخادم)
const ROLE_TTL_MS = 30_000
const PORTAL_TTL_MS = 60_000
const roleCache = new Map<string, { role: string; exp: number }>()
let portalCache: { map: Record<string, string>; exp: number } | null = null

type ServerClient = ReturnType<typeof createServerClient>

function matches(path: string, list: string[]): boolean {
  const p = path.toLowerCase()
  return list.some((x) => {
    const l = x.toLowerCase()
    return p === l || p.startsWith(l + '/')
  })
}

async function getRole(supabase: ServerClient, userId: string): Promise<string> {
  const now = Date.now()
  const hit = roleCache.get(userId)
  if (hit && hit.exp > now) return hit.role

  const { data } = await supabase.from('users').select('role').eq('id', userId).maybeSingle()
  const role = String(data?.role || '').toLowerCase()
  if (role) roleCache.set(userId, { role, exp: now + ROLE_TTL_MS })
  return role
}

async function getPortalAccess(supabase: ServerClient, role: string): Promise<string> {
  const now = Date.now()
  if (!portalCache || portalCache.exp <= now) {
    const { data } = await supabase.from('erp_roles').select('code, portal_access')
    const map: Record<string, string> = {}
    for (const r of data || []) {
      if (r.code && r.portal_access) map[String(r.code).toLowerCase()] = String(r.portal_access)
    }
    // نخزّن النتيجة فقط لو كانت مقروءة (العميل لا يقرأ هذا الجدول فتبقى الذاكرة فارغة)
    if (Object.keys(map).length > 0) portalCache = { map, exp: now + PORTAL_TTL_MS }
    else return PORTAL_FALLBACK[role] || 'finishing'
  }
  return portalCache.map[role] || PORTAL_FALLBACK[role] || 'finishing'
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  const isPublic = PUBLIC_PATHS.some((p) => path === p || (p !== '/' && path.startsWith(p + '/')))

  let response = NextResponse.next({
    request: { headers: request.headers },
  })

  // التحويل يحمل معه كوكيز الجلسة المحدّثة
  const redirectTo = (target: string) => {
    const res = NextResponse.redirect(new URL(target, request.url))
    response.cookies.getAll().forEach((c) => res.cookies.set(c))
    return res
  }

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return request.cookies.get(name)?.value
          },
          set(name: string, value: string, options: CookieOptions) {
            request.cookies.set({ name, value, ...options })
            response = NextResponse.next({ request: { headers: request.headers } })
            response.cookies.set({ name, value, ...options })
          },
          remove(name: string, options: CookieOptions) {
            request.cookies.set({ name, value: '', ...options })
            response = NextResponse.next({ request: { headers: request.headers } })
            response.cookies.set({ name, value: '', ...options })
          },
        },
      }
    )

    const { data: { user } } = await supabase.auth.getUser()

    // غير مسجّل: المسارات العامة فقط
    if (!user) {
      return isPublic ? response : redirectTo('/')
    }

    // مسجّل على مسار عام
    if (isPublic) {
      if (path === '/') {
        const role = await getRole(supabase, user.id)
        if (role === 'client') return redirectTo('/client')
        // الموظفون يبقون على '/' لاختيار القسم
      }
      return response
    }

    // مسجّل على مسار محمي: لازم نعرف دوره
    const role = await getRole(supabase, user.id)
    if (!role) return redirectTo('/')

    const portal = await getPortalAccess(supabase, role)

    if (portal === 'client') {
      return matches(path, CLIENT_ALLOWED_PATHS) ? response : redirectTo('/client')
    }

    if (matches(path, ['/users']) && !USERS_SCREEN_ROLES.includes(role)) {
      return redirectTo(portal === 'manufacturing' ? '/factory' : '/dashboard')
    }

    if (portal === 'manufacturing' && matches(path, FINISHING_ONLY_PATHS)) {
      return redirectTo('/factory')
    }

    if (portal === 'finishing' && matches(path, ['/factory'])) {
      return redirectTo('/dashboard')
    }

    return response
  } catch (err) {
    // fail-closed: لا نفتح صفحة محمية عند أي خطأ في التحقق
    console.error('proxy auth check failed:', err)
    return isPublic ? response : redirectTo('/')
  }
}

export const config = {
  // كل الصفحات ما عدا: مسارات /api (لها حمايتها)، وملفات Next الثابتة، وأي ملف بامتداد
  matcher: ['/((?!api/|_next/|favicon.ico|manifest|.*\\..*).*)'],
}
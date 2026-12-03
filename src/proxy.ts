import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request: { headers: request.headers },
  })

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
    const path = request.nextUrl.pathname

    if (!user && path !== '/' && !path.startsWith('/login')) {
      return NextResponse.redirect(new URL('/', request.url))
    }

    if (user && path === '/') {
      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .maybeSingle()

      if (String(profile?.role || '').toLowerCase() === 'client') {
        return NextResponse.redirect(new URL('/client', request.url))
      }
      // الموظفون يظلون على '/' لاختيار (التشطيبات والديكور) أو (المطابخ والدريسنج)
      return response
    }
  } catch (err) {
    console.warn("⚠️ تم التجاوز الأمني الاحتياطي لضمان استقرار الخادم.")
  }

  return response
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/dashboard/:path*',
    '/factory/:path*',
    '/client/:path*',
    '/reports/:path*',
    '/customers/:path*',
    '/CRM/:path*',
    '/schedule/:path*',
    '/purchase-orders/:path*',
    '/snags/:path*',
    '/gallery/:path*',
    '/project-materials/:path*',
    '/treasury/:path*',
    '/payroll/:path*',
    '/disbursements/:path*',
    '/users/:path*',
    '/settings/:path*',
    '/projects/:path*',
    '/estimates/:path*',
  ],
}
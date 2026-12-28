import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { withGeminiFallback } from "@/lib/aiConfig";
import { createClient } from "@/lib/supabase/server";
import { getServiceSupabase } from "@/lib/serverAuth";

export const maxDuration = 60;

// الأرقام محسوبة في البرنامج، وGemini بيشرح ويقترح بس. مفيش أسماء ولا أرقام عملاء بتتبعت
export async function POST(req: Request) {
  try {
    const auth = await createClient();
    const { data: { user } } = await auth.auth.getUser();
    if (!user) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
    const { data: me } = await getServiceSupabase().from("users").select("role").eq("id", user.id).single();
    if (!["admin", "owner", "manager", "sales_manager"].includes(String(me?.role).toLowerCase()))
      return NextResponse.json({ error: "غير مسموح." }, { status: 403 });

    const { summary } = await req.json();
    const data = JSON.stringify(summary ?? {});
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ error: "مفتاح Gemini غير مضبوط." }, { status: 500 });
    if (data.length > 20000) return NextResponse.json({ error: "البيانات أكبر من اللازم، اختار فترة أقصر." }, { status: 413 });

    const prompt = `أنت مستشار ميديا باينج لشركة تشطيبات مصرية. البيانات التالية محسوبة من نظام الشركة.
اكتب 3 نصايح قصيرة بالعامية المصرية، كل نصيحة في سطر ومبدوءة بـ "-"، وفيها إجراء واضح.
ممنوع تحسب أو تخترع أي رقم غير موجود في البيانات. لو البيانات قليلة (أقل من 10 ليدز) قول بوضوح إن الحكم لسه بدري.
"fees" هي ربح الشركة من العقود و"spend" صرف الإعلان.
البيانات: ${data}`;
    const result = await withGeminiFallback((model) => new GoogleGenerativeAI(key).getGenerativeModel({ model }).generateContent(prompt));
    return NextResponse.json({ text: result.response.text() });
  } catch (error) {
    console.error("marketing tips:", error);
    return NextResponse.json({ error: "Gemini ما ردش، جرّب تاني بعد شوية." }, { status: 502 });
  }
}

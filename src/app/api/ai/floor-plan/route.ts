import { readAppFile } from "@/lib/drive";
import { driveIdFromPath } from "@/lib/drivePath";
import { withGeminiFallback } from "@/lib/aiConfig";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getServiceSupabase, writeAuditLog } from "@/lib/serverAuth";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLAN_ACTION, PLAN_DAILY_LIMIT, PLAN_MAX_BYTES, buildPlanPrompt, planMimeFromPath, sanitizePlanAnalysis } from "@/lib/floorPlan";
import { canUseDesigner } from "@/lib/designProjectsLogic";

// قراءة مخطط الشقة (Golden AI Designer). الملف بيتقرا من التخزين (مش من جسم الطلب، عشان حد حجم الطلب في Vercel)،
// والرد بيتنقّى بالكود. له حد يومي وكل طلب بيتسجل في audit_logs.
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  try {
    // 1) المستخدم لازم يكون موظف بدور مسموح له بوحدة التصميم (الـ API بيستهلك رصيد الذكاء الاصطناعي)
    const supabaseAuth = await createServerClient();
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "يرجى تسجيل الدخول أولاً." }, { status: 401 });
    }
    const { data: profile } = await supabaseAuth.from("users").select("name, role").eq("id", user.id).single();
    const role = String(profile?.role || "").toLowerCase();
    if (!canUseDesigner(role)) {
      return NextResponse.json({ error: "غير مصرح لك بهذا الإجراء." }, { status: 403 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "مفتاح الأمان GEMINI_API_KEY غير معرّف أو مفقود." }, { status: 500 });
    }

    // 2) التحقق من المدخلات: مشروع المستخدم يقدر يشوفه (RLS)، ومخطط تابع لنفس المشروع
    let body: { projectId?: unknown; path?: unknown } | null;
    try { body = await req.json(); } catch { body = null; }
    const projectId = typeof body?.projectId === "string" && UUID.test(body.projectId) ? body.projectId : null;
    const path = typeof body?.path === "string" ? body.path : "";
    const mimeType = projectId ? planMimeFromPath(projectId, path) : null;
    if (!projectId || !mimeType) {
      return NextResponse.json({ error: "ملف المخطط غير صحيح، ارفعه من جديد." }, { status: 400 });
    }
    const { data: project } = await supabaseAuth.from("design_projects").select("id").eq("id", projectId).maybeSingle();
    if (!project) {
      return NextResponse.json({ error: "مشروع التصميم غير متاح لك." }, { status: 403 });
    }

    // 3) الحد اليومي (آخر 24 ساعة) من سجل التدقيق. لو السجل مش متاح بنكمل بدون حد بدل ما نوقف الخدمة
    let admin: SupabaseClient | null = null;
    try { admin = getServiceSupabase(); } catch { admin = null; }
    let usedToday: number | null = null;
    if (admin) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count, error: countError } = await admin
        .from("audit_logs").select("id", { count: "exact", head: true })
        .eq("actor_id", user.id).eq("action", PLAN_ACTION).gte("created_at", since);
      if (!countError) usedToday = count ?? 0;
    }
    if (usedToday !== null && usedToday >= PLAN_DAILY_LIMIT) {
      return NextResponse.json({ error: `وصلت للحد اليومي (${PLAN_DAILY_LIMIT} طلب). جرّب بعد 24 ساعة من أول طلب.` }, { status: 429 });
    }

    // 4) تحميل الملف من التخزين ثم النموذج: بيرجّع JSON فقط، وبنطبّق عليه التنقية
    const driveId = driveIdFromPath(path);
    let fileRes: Response;
    try {
      fileRes = driveId
        ? new Response((await readAppFile(driveId)).body)
        : await fetch(supabaseAuth.storage.from("project-photos").getPublicUrl(path).data.publicUrl);
    } catch (readError) {
      console.error("floor-plan read error:", readError);
      return NextResponse.json({ error: "تعذّر قراءة ملف المخطط من التخزين." }, { status: 502 });
    }
    if (!fileRes.ok) {
      return NextResponse.json({ error: "تعذّر قراءة ملف المخطط من التخزين." }, { status: 502 });
    }
    const bytes = Buffer.from(await fileRes.arrayBuffer());
    if (bytes.length === 0 || bytes.length > PLAN_MAX_BYTES) {
      return NextResponse.json({ error: "حجم ملف المخطط غير مناسب." }, { status: 400 });
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    let text = "";
    let modelUsed = "";
    let promptTokens: number | null = null;
    let outputTokens: number | null = null;
    try {
      const result = await withGeminiFallback(async (modelName) => {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseMimeType: "application/json", temperature: 0 },
        });
        const r = await model.generateContent([buildPlanPrompt(), { inlineData: { mimeType, data: bytes.toString("base64") } }]);
        return { response: r.response, modelName };
      });
      text = result.response.text();
      modelUsed = result.modelName;
      promptTokens = result.response.usageMetadata?.promptTokenCount ?? null;
      outputTokens = result.response.usageMetadata?.candidatesTokenCount ?? null;
    } catch (geminiError: unknown) {
      console.error("Gemini floor-plan error:", geminiError);
      const msg = geminiError instanceof Error ? geminiError.message : "";
      if (msg.startsWith("خوادم الذكاء الاصطناعي")) {
        return NextResponse.json({ error: msg }, { status: 503 });
      }
      return NextResponse.json({ error: "تعذّر الاتصال بخدمة الذكاء الاصطناعي. حاول مرة أخرى بعد لحظات." }, { status: 502 });
    }

    const analysis = sanitizePlanAnalysis(text);
    if (!analysis) {
      return NextResponse.json({ error: "تعذّر قراءة الرد، حاول مرة تانية." }, { status: 422 });
    }

    // 5) تسجيل الاستخدام (best-effort: فشله ما بيعطّل الرد)
    if (admin) {
      await writeAuditLog(admin, {
        actorId: user.id,
        actorName: profile?.name || "موظف",
        actorRole: role,
        module: "ai_designer",
        action: PLAN_ACTION,
        entityType: "design_project",
        entityId: projectId,
        summary: "تحليل مخطط الشقة بالذكاء الاصطناعي",
        metadata: { model: modelUsed, file_bytes: bytes.length, prompt_tokens: promptTokens, output_tokens: outputTokens },
      });
    }

    return NextResponse.json({
      analysis,
      usage: {
        model: modelUsed,
        promptTokens,
        outputTokens,
        remainingToday: usedToday === null ? null : Math.max(0, PLAN_DAILY_LIMIT - usedToday - 1),
      },
    });
  } catch (error: unknown) {
    console.error("floor-plan route error:", error);
    return NextResponse.json({ error: "حصل خطأ غير متوقع، حاول مرة تانية." }, { status: 500 });
  }
}
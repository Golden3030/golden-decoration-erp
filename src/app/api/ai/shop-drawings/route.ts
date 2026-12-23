import { withGeminiFallback } from "@/lib/aiConfig";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const MAX_IMAGE_BASE64_LENGTH = 10 * 1024 * 1024;

function toInlineImagePart(dataUrl: string) {
  const base64Data = dataUrl.split(",")[1] || dataUrl;
  const mimeType = dataUrl.split(";")[0]?.split(":")[1] || "image/jpeg";
  return {
    inlineData: {
      data: base64Data,
      mimeType
    }
  };
}

export async function POST(req: Request) {
  try {
    const supabaseAuth = await createServerClient();
    const { data: { user }, error: authCheckError } = await supabaseAuth.auth.getUser();
    if (authCheckError || !user) {
      return NextResponse.json({ error: "يرجى تسجيل الدخول أولاً." }, { status: 401 });
    }
    const { data: requesterProfile } = await supabaseAuth.from("users").select("role").eq("id", user.id).single();
    if (!requesterProfile || requesterProfile.role === "client") {
      return NextResponse.json({ error: "غير مصرح لك بهذا الإجراء." }, { status: 403 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        error: "مفتاح الأمان GEMINI_API_KEY غير معرّف في متغيرات البيئة."
      }, { status: 500 });
    }

    const body = await req.json();
    const {
      action,
      imageBase64,
      referenceLayoutImageBase64,
      furnitureReferenceImageBase64,
      prompt,
      projectData
    } = body;

    if (
      (imageBase64 && imageBase64.length > MAX_IMAGE_BASE64_LENGTH) ||
      (referenceLayoutImageBase64 && referenceLayoutImageBase64.length > MAX_IMAGE_BASE64_LENGTH) ||
      (furnitureReferenceImageBase64 && furnitureReferenceImageBase64.length > MAX_IMAGE_BASE64_LENGTH)
    ) {
      return NextResponse.json({ error: "حجم إحدى الصور المرفوعة أكبر من الحد المسموح به." }, { status: 400 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    // 1. تحليل المسقط المعماري 2D
    if (action === "analyze_floorplan") {
      if (!imageBase64) {
        return NextResponse.json({ error: "يرجى إرفاق صورة المسقط المعماري." }, { status: 400 });
      }

      const declaredAreaText = projectData?.unitArea ? `${projectData.unitArea} م²` : "غير محددة";
      const componentsText = projectData?.unitComponents?.trim() || "غير محددة";

      const visionPrompt = `
أنت مهندس معماري ومكتب فني متخصص في قراءة المخططات الهندسية والمساقط الأفقية 2D.
افحص الصورة الأولى فقط (المسقط المعماري الأساسي Base Floor Plan) واستخرج بيانات الفراغات بدقة هندسية:
- المساحة الإجمالية المعلنة من العميل: ${declaredAreaText}
- مكونات الوحدة المعلنة: ${componentsText}

المطلوب:
1. أسماء الغرف والفراغات الموضحة (ريسبشن، غرف نوم، مطبخ، حمامات، طرقة توزيع، بلكونات).
2. تقدير مساحات وأبعاد كل فراغ (الطول × العرض) بالمتر وحساب مجموع المساحات التقديرية (estimatedTotalArea).
3. حصر عدد ومواقع الأبواب والشبابيك.
4. ملاحظات معمارية عامة عن المداخل ومسارات الحركة.
5. التحقق من مطابقة أبعاد المسقط مع المساحة الإجمالية المعلنة ومكونات الوحدة، وذكر أي اختلاف واضح في حقل areaMismatchNote.
${referenceLayoutImageBase64 ? "\nملاحظة صارمة: الصورة الثانية المرفقة هي نموذج لوحة مرجعية (Reference Layout Style) لتقليد أسلوب الإخراج وتوزيع الجداول والرموز فقط — يُمنع نقل أي جدران أو فتحات أو أبعاد أو مساحات منها!" : ""}

صيغ الإجابة باللغة العربية بأسلوب هندسي منظم، وقدم في النهاية ملخصاً بصيغة JSON بين علامتي \`\`\`json و \`\`\` يحتوي على:
{
  "rooms": [
    { "name": "الريسبشن", "area": "30 م²", "dimensions": "6.0 × 5.0 م" }
  ],
  "estimatedTotalArea": 145,
  "doorsCount": 6,
  "windowsCount": 5,
  "areaMismatchNote": ""
}
`;

      const parts: any[] = [
        visionPrompt,
        "الصورة 1: المسقط المعماري الأساسي (Base Floor Plan):",
        toInlineImagePart(imageBase64)
      ];

      if (referenceLayoutImageBase64) {
        parts.push(
          "الصورة 2: نموذج لوحة مرجعية (Reference Layout Style) — لأسلوب الإخراج وتوزيع الجداول والرموز فقط دون نقل جدران أو أبعاد:",
          toInlineImagePart(referenceLayoutImageBase64)
        );
      }

      const result = await withGeminiFallback(async (modelName) => {
        const model = genAI.getGenerativeModel({ model: modelName });
        return await model.generateContent(parts);
      });

      const responseText = result.response.text();
      return NextResponse.json({ analysis: responseText });
    }

    // 2. اقتراح توزيع الأثاث لدورة الاعتماد
    if (action === "propose_furniture") {
      const parts: any[] = [];
      if (imageBase64) {
        parts.push("الصورة 1: المسقط المعماري الأساسي (Base Floor Plan):", toInlineImagePart(imageBase64));
      }
      if (referenceLayoutImageBase64) {
        parts.push(
          "الصورة 2: نموذج لوحة مرجعية (Reference Layout Style) — لأسلوب الإخراج وتوزيع الجداول والرموز فقط دون نقل جدران أو أبعاد:",
          toInlineImagePart(referenceLayoutImageBase64)
        );
      }
      if (furnitureReferenceImageBase64) {
        parts.push(
          "الصورة 3: صورة مرجعية لقطع الأثاث (Furniture Reference) — للاسترشاد بطراز وشكل القطع وتكييفها مع أبعاد الفراغات الفعلية فقط:",
          toInlineImagePart(furnitureReferenceImageBase64)
        );
      }

      const proposalPrompt = `
أنت مهندس معماري متخصص في توزيع الأثاث الداخلي (Furniture Layout) وفق الكود الهندسي ومعايير شركة GOLDEN DECORATION.
بناءً على المسقط المعماري المرفق وبيانات المشروع:
- Project: ${projectData?.titleBlockProject || projectData?.projectName || "مشروع سكني"}
- Block: ${projectData?.titleBlockBlock || "-"}
- Model: ${projectData?.titleBlockModel || "-"}
- Owner: ${projectData?.titleBlockOwner || projectData?.clientName || "-"}
- المساحة المعلنة: ${projectData?.unitArea || "غير محددة"}
- مكونات الوحدة: ${projectData?.unitComponents || "غير محددة"}

المطلوب:
1. تقديم مقترح توزيع تفصيلي للأثاث لكل فراغ بالوحدة:
   - تحديد أماكن وضع قطع الأثاث الرئيسية والفرعية مع المقاسات الواقعية (سم) لضمان سهولة الحركة وعدم إعاقة فتح الأبواب أو النوافذ.
   - تحديد مسارات الحركة الرئيسية (Circulation paths) بعرض لا يقل عن 80-90 سم.
   ${furnitureReferenceImageBase64 ? "- مراعاة طراز وقطع الأثاث الظاهرة في الصورة المرجعية لقطع الأثاث وتكييفها مع مقاسات المسقط الحقيقية." : ""}
   ${referenceLayoutImageBase64 ? "- تقليد أسلوب عرض الجداول والرموز فقط من نموذج اللوحة المرجعية دون نقل أي جدران أو أبعاد منها." : ""}
2. أعد قائمة حصر قطع الأثاث بكل فراغ بالعدد والأبعاد.
3. أخرج في نهاية الرد كود JSON بين علامتي \`\`\`json و \`\`\` بالمصفوفة المنظمة للغرف وقطع الأثاث:
{
  "rooms": [
    {
      "roomName": "الريسبشن",
      "roomArea": "32 م²",
      "items": [
        { "name": "كنبة ثلاثية", "count": 1, "dimensions": "220 × 90 سم", "notes": "محاذاة مع جدار الشاشة" },
        { "name": "طاولة طعام 6 كراسي", "count": 1, "dimensions": "180 × 90 سم", "notes": "قريبة من المطبخ" }
      ]
    }
  ]
}
`;
      parts.push(proposalPrompt);

      const result = await withGeminiFallback(async (modelName) => {
        const model = genAI.getGenerativeModel({ model: modelName });
        return await model.generateContent(parts);
      });

      return NextResponse.json({ proposal: result.response.text() });
    }

    // 3. استشارة عامة وتوليد جداول هندسية لأي لوحة
    if (action === "generate_drawing_data") {
      const userPrompt = prompt || "قم بإعداد جداول الملاحظات والمواصفات التنفيذية للوحة المحددة.";
      const parts: any[] = [userPrompt];

      if (imageBase64) {
        parts.push("الصورة 1: المسقط المعماري الأساسي (Base Floor Plan):", toInlineImagePart(imageBase64));
      }
      if (referenceLayoutImageBase64) {
        parts.push(
          "الصورة 2: نموذج لوحة مرجعية (Reference Layout Style) — قلّد أسلوب الإخراج وتوزيع الجداول والرموز فقط دون نقل جدران أو أبعاد منها:",
          toInlineImagePart(referenceLayoutImageBase64)
        );
      }
      if (furnitureReferenceImageBase64) {
        parts.push(
          "الصورة 3: صورة مرجعية لقطع الأثاث (Furniture Reference) — للاسترشاد بنوع وطراز القطع فقط:",
          toInlineImagePart(furnitureReferenceImageBase64)
        );
      }

      const result = await withGeminiFallback(async (modelName) => {
        const model = genAI.getGenerativeModel({ model: modelName });
        return await model.generateContent(parts);
      });

      return NextResponse.json({ result: result.response.text() });
    }

    return NextResponse.json({ error: "إجراء غير معروف." }, { status: 400 });
  } catch (error: any) {
    console.error("Shop Drawings API Error:", error);
    return NextResponse.json({ error: error.message || "حدث خطأ غير متوقع في خادم الذكاء الاصطناعي." }, { status: 500 });
  }
}

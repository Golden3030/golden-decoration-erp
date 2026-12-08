import { NextResponse } from "next/server";
import { requireStaffPermission, writeAuditLog } from "@/lib/serverAuth";

// أدوار حساسة: لا يمنحها أو يحذفها إلا admin أو owner
const PRIVILEGED_ROLES = ["admin", "owner"];

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

// ---------------------------------------------------------------------
// POST /api/users  — إنشاء حساب موظف (دخول + ملف في جدول users)
// ---------------------------------------------------------------------
export async function POST(request: Request) {
  const auth = await requireStaffPermission("rbac_management", "edit");
  if (!auth.ok) return auth.response;
  const { staff } = auth;
  const adminClient = staff.adminClient;

  let createdAuthId: string | null = null;

  try {
    const body = await request.json();

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const name = String(body.name || "").trim();
    // الواجهة ترسل mobile، والعمود الفعلي في جدول users اسمه phone
    const phone = String(body.phone ?? body.mobile ?? "").trim();
    const role = String(body.role || "").trim().toLowerCase();

    if (!email || !password || !name || !role) {
      return NextResponse.json(
        { error: "يرجى توفير البريد الإلكتروني وكلمة المرور والاسم والرتبة." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "صيغة البريد الإلكتروني غير صحيحة." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "كلمة المرور يجب ألا تقل عن 8 أحرف." },
        { status: 400 }
      );
    }
    if (role === "client") {
      return NextResponse.json(
        { error: "حسابات العملاء لا تُنشأ من هنا؛ تُفعَّل من سجل العميل." },
        { status: 400 }
      );
    }

    // الدور لازم يكون معرّفاً في جدول erp_roles
    const { data: roleRow, error: roleErr } = await adminClient
      .from("erp_roles")
      .select("code")
      .eq("code", role)
      .maybeSingle();
    if (roleErr) throw roleErr;
    if (!roleRow) {
      return NextResponse.json({ error: `الرتبة (${role}) غير معرّفة في النظام.` }, { status: 400 });
    }

    if (PRIVILEGED_ROLES.includes(role) && !PRIVILEGED_ROLES.includes(staff.role)) {
      return NextResponse.json(
        { error: "منح رتبة مدير النظام أو المالك مقصور على مدير النظام والمالك." },
        { status: 403 }
      );
    }

    // 1) حساب الدخول
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });

    if (authError) {
      const msg = String(authError.message || "");
      if (/already (been )?registered|already exists/i.test(msg)) {
        return NextResponse.json({ error: "هذا البريد الإلكتروني مسجّل بالفعل." }, { status: 409 });
      }
      throw authError;
    }
    if (!authData.user) throw new Error("فشل إنشاء حساب المستخدم في نظام المصادقة.");
    createdAuthId = authData.user.id;

    // 2) ملف الموظف (العمود الصحيح: phone)
    const { error: profileError } = await adminClient.from("users").insert({
      id: createdAuthId,
      name,
      email,
      phone: phone || null,
      role
    });

    if (profileError) {
      // تراجع: لا نترك حساب دخول بدون ملف موظف
      await adminClient.auth.admin.deleteUser(createdAuthId);
      createdAuthId = null;
      throw profileError;
    }

    await writeAuditLog(adminClient, {
      actorId: staff.userId,
      actorName: staff.name,
      actorRole: staff.role,
      module: "users",
      action: "create",
      entityType: "user",
      entityId: authData.user.id,
      summary: `إنشاء حساب موظف: ${name} بالرتبة ${role}`,
      newData: { name, email, phone: phone || null, role }
    });

    return NextResponse.json({ success: true, id: authData.user.id });
  } catch (err: any) {
    console.error("Admin User Creation Error:", err);
    if (createdAuthId) {
      try {
        await adminClient.auth.admin.deleteUser(createdAuthId);
      } catch (cleanupErr) {
        console.error("Cleanup failed:", cleanupErr);
      }
    }
    return NextResponse.json(
      { error: err?.message || "تعذر إنشاء حساب الموظف." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------
// DELETE /api/users  — حذف حساب موظف  (body: { id })
// ---------------------------------------------------------------------
export async function DELETE(request: Request) {
  const auth = await requireStaffPermission("rbac_management", "edit");
  if (!auth.ok) return auth.response;
  const { staff } = auth;
  const adminClient = staff.adminClient;

  try {
    const body = await request.json();
    const id = body?.id;

    if (!isUuid(id)) {
      return NextResponse.json({ error: "معرّف المستخدم غير صالح." }, { status: 400 });
    }
    if (id === staff.userId) {
      return NextResponse.json({ error: "لا يمكنك حذف حسابك الحالي." }, { status: 400 });
    }

    const { data: target, error: targetErr } = await adminClient
      .from("users")
      .select("id, name, email, role")
      .eq("id", id)
      .maybeSingle();
    if (targetErr) throw targetErr;
    if (!target) {
      return NextResponse.json({ error: "المستخدم غير موجود." }, { status: 404 });
    }

    const targetRole = String(target.role || "").toLowerCase();

    if (PRIVILEGED_ROLES.includes(targetRole) && !PRIVILEGED_ROLES.includes(staff.role)) {
      return NextResponse.json(
        { error: "حذف مدير النظام أو المالك مقصور على مدير النظام والمالك." },
        { status: 403 }
      );
    }

    // لا نحذف آخر مدير نظام
    if (targetRole === "admin") {
      const { count, error: countErr } = await adminClient
        .from("users")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");
      if (countErr) throw countErr;
      if ((count ?? 0) <= 1) {
        return NextResponse.json(
          { error: "لا يمكن حذف آخر مدير نظام." },
          { status: 400 }
        );
      }
    }

    // الملف أولاً (لو فيه سجلات مرتبطة بالموظف يفشل الحذف قبل أن نمس حساب الدخول)
    const { error: profileDeleteErr } = await adminClient.from("users").delete().eq("id", id);
    if (profileDeleteErr) {
      return NextResponse.json(
        {
          error:
            "تعذر حذف الموظف لوجود سجلات مرتبطة به. الأفضل إيقاف حسابه بدل الحذف. التفاصيل: " +
            profileDeleteErr.message
        },
        { status: 409 }
      );
    }

    const { error: authDeleteErr } = await adminClient.auth.admin.deleteUser(id);
    if (authDeleteErr) {
      console.error("Auth delete error:", authDeleteErr.message);
      return NextResponse.json(
        {
          error:
            "تم حذف ملف الموظف لكن تعذر حذف حساب الدخول؛ احذفه من Supabase → Authentication. " +
            authDeleteErr.message
        },
        { status: 500 }
      );
    }

    await writeAuditLog(adminClient, {
      actorId: staff.userId,
      actorName: staff.name,
      actorRole: staff.role,
      module: "users",
      action: "delete",
      entityType: "user",
      entityId: id,
      summary: `حذف حساب موظف: ${target.name} (${targetRole})`,
      oldData: target
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Admin User Delete Error:", err);
    return NextResponse.json({ error: err?.message || "تعذر حذف الحساب." }, { status: 500 });
  }
}
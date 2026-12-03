import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export type PermissionAction = "view" | "create" | "edit" | "approve" | "cancel" | "print" | "export";

export interface AuthenticatedStaff {
  userId: string;
  name: string;
  role: string;
  adminClient: SupabaseClient;
}

export function getServiceSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("إعدادات خادم Supabase غير مكتملة.");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function requireStaffPermission(
  moduleName: string,
  action: PermissionAction
): Promise<{ ok: true; staff: AuthenticatedStaff } | { ok: false; response: NextResponse }> {
  try {
    const supabaseAuth = await createServerClient();
    const {
      data: { user },
      error: authErr
    } = await supabaseAuth.auth.getUser();

    if (authErr || !user) {
      return {
        ok: false,
        response: NextResponse.json({ error: "يرجى تسجيل الدخول أولاً." }, { status: 401 })
      };
    }

    const adminClient = getServiceSupabase();

    const { data: profile, error: profileErr } = await adminClient
      .from("users")
      .select("id, name, role")
      .eq("id", user.id)
      .single();

    if (profileErr || !profile) {
      return {
        ok: false,
        response: NextResponse.json({ error: "لا يوجد ملف موظف نشط لهذا الحساب." }, { status: 403 })
      };
    }

    const role = String(profile.role || "").toLowerCase();
    if (!role || role === "client") {
      return {
        ok: false,
        response: NextResponse.json({ error: "غير مصرح لحسابات العملاء بالدخول إلى هذا القسم." }, { status: 403 })
      };
    }

    if (role === "admin" || role === "owner") {
      return {
        ok: true,
        staff: { userId: user.id, name: profile.name || "مدير النظام", role, adminClient }
      };
    }

    const { data: permRow } = await adminClient
      .from("erp_permissions")
      .select("id")
      .eq("module", moduleName)
      .eq("action", action)
      .maybeSingle();

    if (!permRow) {
      return {
        ok: false,
        response: NextResponse.json({ error: "الصلاحية المطلوبة غير معرّفة في النظام." }, { status: 403 })
      };
    }

    const { data: override } = await adminClient
      .from("erp_user_permission_overrides")
      .select("allowed")
      .eq("user_id", user.id)
      .eq("permission_id", permRow.id)
      .maybeSingle();

    if (override !== null && override !== undefined) {
      if (!override.allowed) {
        return {
          ok: false,
          response: NextResponse.json({ error: "غير مصرح لك بتنفيذ هذه العملية." }, { status: 403 })
        };
      }
      return {
        ok: true,
        staff: { userId: user.id, name: profile.name || "موظف", role, adminClient }
      };
    }

    const { data: rolePerm } = await adminClient
      .from("erp_role_permissions")
      .select("permission_id")
      .eq("role_code", role)
      .eq("permission_id", permRow.id)
      .maybeSingle();

    if (!rolePerm) {
      return {
        ok: false,
        response: NextResponse.json({ error: `رتبتك (${role}) لا تملك صلاحية (${action}) على (${moduleName}).` }, { status: 403 })
      };
    }

    return {
      ok: true,
      staff: { userId: user.id, name: profile.name || "موظف", role, adminClient }
    };
  } catch (err: any) {
    return {
      ok: false,
      response: NextResponse.json({ error: err?.message || "خطأ في التحقق من الصلاحيات." }, { status: 500 })
    };
  }
}

export async function writeAuditLog(
  adminClient: SupabaseClient,
  params: {
    actorId: string;
    actorName: string;
    actorRole: string;
    module: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    oldData?: unknown;
    newData?: unknown;
    metadata?: Record<string, unknown>;
  }
) {
  const { error } = await adminClient.from("audit_logs").insert({
    actor_id: params.actorId,
    actor_name: params.actorName,
    actor_role: params.actorRole,
    module: params.module,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId || null,
    summary: params.summary,
    old_data: params.oldData ?? null,
    new_data: params.newData ?? null,
    metadata: params.metadata ?? {}
  });
  if (error) {
    console.error("Audit log insert error:", error.message);
  }
}
import { NextResponse } from "next/server";
import { requireStaffPermission, writeAuditLog } from "@/lib/serverAuth";

export async function GET() {
  const auth = await requireStaffPermission("rbac_management", "view");
  if (!auth.ok) return auth.response;

  const { adminClient } = auth.staff;
  const [rolesRes, permsRes, rpRes, usersRes, ovRes, auditRes] = await Promise.all([
    adminClient.from("erp_roles").select("*").order("code"),
    adminClient.from("erp_permissions").select("*").order("module").order("action"),
    adminClient.from("erp_role_permissions").select("*"),
    adminClient.from("users").select("id, name, email, role").order("name"),
    adminClient.from("erp_user_permission_overrides").select("*"),
    adminClient.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100)
  ]);

  if (rolesRes.error) return NextResponse.json({ error: rolesRes.error.message }, { status: 500 });

  return NextResponse.json({
    roles: rolesRes.data || [],
    permissions: permsRes.data || [],
    rolePermissions: rpRes.data || [],
    users: usersRes.data || [],
    overrides: ovRes.data || [],
    auditLogs: auditRes.data || []
  });
}

export async function POST(req: Request) {
  const auth = await requireStaffPermission("rbac_management", "edit");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { adminClient, userId, name: actorName, role } = auth.staff;

  if (body.kind === "role_permission") {
    const roleCode = String(body.role_code || "").trim();
    const permId = String(body.permission_id || "").trim();
    const enabled = Boolean(body.enabled);
    if (!roleCode || !permId) {
      return NextResponse.json({ error: "معرف الدور والصلاحية مطلوبان." }, { status: 400 });
    }

    if (enabled) {
      const { error } = await adminClient
        .from("erp_role_permissions")
        .upsert({ role_code: roleCode, permission_id: permId }, { onConflict: "role_code,permission_id" });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const { error } = await adminClient
        .from("erp_role_permissions")
        .delete()
        .eq("role_code", roleCode)
        .eq("permission_id", permId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await writeAuditLog(adminClient, {
      actorId: userId,
      actorName,
      actorRole: role,
      module: "rbac_management",
      action: "edit",
      entityType: "role_permission",
      entityId: `${roleCode}:${permId}`,
      summary: `${enabled ? "منح" : "سحب"} صلاحية للدور (${roleCode})`,
      newData: { roleCode, permId, enabled }
    });

    return NextResponse.json({ success: true });
  }

  if (body.kind === "user_role") {
    const targetUserId = String(body.user_id || "").trim();
    const newRole = String(body.role || "").trim();
    if (!targetUserId || !newRole) {
      return NextResponse.json({ error: "معرف المستخدم والدور مطلوبان." }, { status: 400 });
    }
    const { data: oldUser } = await adminClient.from("users").select("id, name, role").eq("id", targetUserId).single();
    if (!oldUser) return NextResponse.json({ error: "المستخدم غير موجود." }, { status: 404 });

    const { error } = await adminClient.from("users").update({ role: newRole }).eq("id", targetUserId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await writeAuditLog(adminClient, {
      actorId: userId,
      actorName,
      actorRole: role,
      module: "rbac_management",
      action: "edit",
      entityType: "user_role",
      entityId: targetUserId,
      summary: `تغيير دور المستخدم (${oldUser.name}) من (${oldUser.role}) إلى (${newRole})`,
      oldData: oldUser,
      newData: { ...oldUser, role: newRole }
    });

    return NextResponse.json({ success: true });
  }

  if (body.kind === "user_override") {
    const targetUserId = String(body.user_id || "").trim();
    const permId = String(body.permission_id || "").trim();
    const stateValue = body.state as "inherit" | "allow" | "deny";
    if (!targetUserId || !permId) {
      return NextResponse.json({ error: "بيانات التخصيص غير مكتملة." }, { status: 400 });
    }

    if (stateValue === "inherit") {
      await adminClient.from("erp_user_permission_overrides").delete().eq("user_id", targetUserId).eq("permission_id", permId);
    } else {
      await adminClient.from("erp_user_permission_overrides").upsert(
        {
          user_id: targetUserId,
          permission_id: permId,
          allowed: stateValue === "allow",
          updated_by: userId,
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id,permission_id" }
      );
    }

    await writeAuditLog(adminClient, {
      actorId: userId,
      actorName,
      actorRole: role,
      module: "rbac_management",
      action: "edit",
      entityType: "user_permission_override",
      entityId: `${targetUserId}:${permId}`,
      summary: `تعديل استثناء صلاحية لمستخدم (${stateValue})`,
      newData: { targetUserId, permId, stateValue }
    });

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "نوع الطلب غير مدعوم." }, { status: 400 });
}
import { NextResponse } from "next/server";
import { requireStaffPermission, writeAuditLog } from "@/lib/serverAuth";

export async function GET() {
  const auth = await requireStaffPermission("warehouses", "view");
  if (!auth.ok) return auth.response;

  const { adminClient } = auth.staff;
  const [whRes, locRes, usersRes] = await Promise.all([
    adminClient.from("warehouses").select("*").order("created_at", { ascending: true }),
    adminClient.from("storage_locations").select("*").order("code", { ascending: true }),
    adminClient.from("users").select("id, name, role").neq("role", "client").order("name")
  ]);

  if (whRes.error) return NextResponse.json({ error: whRes.error.message }, { status: 500 });
  return NextResponse.json({
    warehouses: whRes.data || [],
    locations: locRes.data || [],
    staff: usersRes.data || []
  });
}

export async function POST(req: Request) {
  const auth = await requireStaffPermission("warehouses", "create");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { adminClient, userId, name: actorName, role } = auth.staff;

  if (body.kind === "location") {
    const warehouseId = String(body.warehouse_id || "").trim();
    const code = String(body.code || "").trim();
    const locName = String(body.name || "").trim();
    if (!warehouseId || !code || !locName) {
      return NextResponse.json({ error: "يرجى تحديد المخزن وكود واسم موقع التخزين." }, { status: 400 });
    }
    const { data, error } = await adminClient
      .from("storage_locations")
      .insert({ warehouse_id: warehouseId, code, name: locName, zone: body.zone || null })
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await writeAuditLog(adminClient, {
      actorId: userId,
      actorName,
      actorRole: role,
      module: "warehouses",
      action: "create",
      entityType: "storage_location",
      entityId: data.id,
      summary: `إضافة موقع تخزين (${locName} - ${code})`,
      newData: data
    });

    return NextResponse.json({ location: data });
  }

  const code = String(body.code || "").trim().toUpperCase();
  const whName = String(body.name || "").trim();
  const warehouseType = String(body.warehouse_type || "sub_warehouse");
  if (!code || !whName) {
    return NextResponse.json({ error: "كود المخزن واسمه حقول إلزامية." }, { status: 400 });
  }

  const { data, error } = await adminClient
    .from("warehouses")
    .insert({
      code,
      name: whName,
      warehouse_type: warehouseType,
      parent_warehouse_id: body.parent_warehouse_id || null,
      keeper_user_id: body.keeper_user_id || null,
      location_address: body.location_address || null,
      notes: body.notes || null
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog(adminClient, {
    actorId: userId,
    actorName,
    actorRole: role,
    module: "warehouses",
    action: "create",
    entityType: "warehouse",
    entityId: data.id,
    summary: `إنشاء مخزن جديد (${whName} - ${code})`,
    newData: data
  });

  return NextResponse.json({ warehouse: data });
}

export async function PATCH(req: Request) {
  const auth = await requireStaffPermission("warehouses", "edit");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { adminClient, userId, name: actorName, role } = auth.staff;

  const id = String(body.id || "").trim();
  if (!id) return NextResponse.json({ error: "معرّف المخزن مطلوب." }, { status: 400 });

  const { data: oldRow } = await adminClient.from("warehouses").select("*").eq("id", id).single();
  if (!oldRow) return NextResponse.json({ error: "المخزن غير موجود." }, { status: 404 });

  const { data, error } = await adminClient
    .from("warehouses")
    .update({
      name: body.name ?? oldRow.name,
      keeper_user_id: body.keeper_user_id !== undefined ? body.keeper_user_id || null : oldRow.keeper_user_id,
      location_address: body.location_address !== undefined ? body.location_address : oldRow.location_address,
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : oldRow.is_active,
      notes: body.notes !== undefined ? body.notes : oldRow.notes,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog(adminClient, {
    actorId: userId,
    actorName,
    actorRole: role,
    module: "warehouses",
    action: "edit",
    entityType: "warehouse",
    entityId: id,
    summary: `تحديث بيانات المخزن (${data.name})`,
    oldData: oldRow,
    newData: data
  });

  return NextResponse.json({ warehouse: data });
}
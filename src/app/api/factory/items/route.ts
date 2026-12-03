import { NextResponse } from "next/server";
import { requireStaffPermission, writeAuditLog } from "@/lib/serverAuth";

export async function GET() {
  const auth = await requireStaffPermission("inventory_items", "view");
  if (!auth.ok) return auth.response;

  const { adminClient } = auth.staff;
  const [itemsRes, catsRes, uomRes, whRes, locRes, convRes, itemSupRes, supRes, libRes] = await Promise.all([
    adminClient.from("inventory_items").select("*").order("created_at", { ascending: false }),
    adminClient.from("inventory_item_categories").select("*").order("name_ar"),
    adminClient.from("units_of_measure").select("*").order("name_ar"),
    adminClient.from("warehouses").select("id, code, name").eq("is_active", true).order("name"),
    adminClient.from("storage_locations").select("id, warehouse_id, code, name").eq("is_active", true).order("code"),
    adminClient.from("unit_conversions").select("*"),
    adminClient.from("inventory_item_suppliers").select("*, suppliers(id, name, supplier_code, phone)"),
    adminClient.from("suppliers").select("id, supplier_code, name, phone, category").order("name"),
    adminClient.from("products_library").select("id, code, product_name, unit, price").order("product_name")
  ]);

  if (itemsRes.error) return NextResponse.json({ error: itemsRes.error.message }, { status: 500 });

  return NextResponse.json({
    items: itemsRes.data || [],
    categories: catsRes.data || [],
    units: uomRes.data || [],
    warehouses: whRes.data || [],
    locations: locRes.data || [],
    conversions: convRes.data || [],
    itemSuppliers: itemSupRes.data || [],
    suppliers: supRes.data || [],
    libraryProducts: libRes.data || []
  });
}

export async function POST(req: Request) {
  const body = await req.json();

  if (body.kind === "conversion") {
    const auth = await requireStaffPermission("inventory_items", "edit");
    if (!auth.ok) return auth.response;
    const { adminClient, userId, name: actorName, role } = auth.staff;

    const factor = Number(body.conversion_factor);
    if (!body.item_id || !body.from_unit_code || !body.to_unit_code || !(factor > 0)) {
      return NextResponse.json({ error: "بيانات تحويل الوحدة غير مكتملة أو معامل التحويل غير صالح." }, { status: 400 });
    }
    if (body.from_unit_code === body.to_unit_code) {
      return NextResponse.json({ error: "لا يمكن تحويل الوحدة إلى نفسها." }, { status: 400 });
    }

    const { data, error } = await adminClient
      .from("unit_conversions")
      .upsert(
        {
          item_id: body.item_id,
          from_unit_code: body.from_unit_code,
          to_unit_code: body.to_unit_code,
          conversion_factor: factor,
          is_approved: true,
          approved_by: userId
        },
        { onConflict: "item_id,from_unit_code,to_unit_code" }
      )
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await writeAuditLog(adminClient, {
      actorId: userId,
      actorName,
      actorRole: role,
      module: "inventory_items",
      action: "edit",
      entityType: "unit_conversion",
      entityId: data.id,
      summary: `اعتماد تحويل وحدة: 1 ${body.from_unit_code} = ${factor} ${body.to_unit_code}`,
      newData: data
    });

    return NextResponse.json({ conversion: data });
  }

  if (body.kind === "item_supplier") {
    const auth = await requireStaffPermission("inventory_items", "edit");
    if (!auth.ok) return auth.response;
    const { adminClient, userId, name: actorName, role } = auth.staff;

    if (!body.item_id || !body.supplier_id) {
      return NextResponse.json({ error: "يجب تحديد الصنف والمورد." }, { status: 400 });
    }

    const { data, error } = await adminClient
      .from("inventory_item_suppliers")
      .upsert(
        {
          item_id: body.item_id,
          supplier_id: body.supplier_id,
          supplier_sku: body.supplier_sku || null,
          last_price: Math.max(0, Number(body.last_price || 0)),
          lead_time_days: Math.max(0, Math.round(Number(body.lead_time_days || 0))),
          is_preferred: Boolean(body.is_preferred),
          notes: body.notes || null,
          updated_at: new Date().toISOString()
        },
        { onConflict: "item_id,supplier_id" }
      )
      .select("*, suppliers(id, name, supplier_code, phone)")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await writeAuditLog(adminClient, {
      actorId: userId,
      actorName,
      actorRole: role,
      module: "inventory_items",
      action: "edit",
      entityType: "inventory_item_supplier",
      entityId: data.id,
      summary: `ربط مورد بالصنف (${body.item_id})`,
      newData: data
    });

    return NextResponse.json({ itemSupplier: data });
  }

  const auth = await requireStaffPermission("inventory_items", "create");
  if (!auth.ok) return auth.response;
  const { adminClient, userId, name: actorName, role } = auth.staff;

  const itemCode = String(body.item_code || "").trim().toUpperCase();
  const itemName = String(body.name || "").trim();
  const baseUnitCode = String(body.base_unit_code || "").trim();

  if (!itemCode || !itemName || !baseUnitCode) {
    return NextResponse.json({ error: "كود الصنف واسمه ووحدة القياس الأساسية حقول إلزامية." }, { status: 400 });
  }

  const minStock = Math.max(0, Number(body.min_stock_level || 0));
  const avgCost = Math.max(0, Number(body.avg_cost || 0));
  const lastPrice = Math.max(0, Number(body.last_purchase_price || avgCost || 0));

  const { data, error } = await adminClient
    .from("inventory_items")
    .insert({
      item_code: itemCode,
      name: itemName,
      category_id: body.category_id || null,
      description: body.description || null,
      specifications: body.specifications || null,
      dimensions: body.dimensions || null,
      thickness: body.thickness || null,
      color: body.color || null,
      base_unit_code: baseUnitCode,
      avg_cost: avgCost,
      last_purchase_price: lastPrice,
      min_stock_level: minStock,
      default_warehouse_id: body.default_warehouse_id || null,
      default_location_id: body.default_location_id || null,
      library_product_id: body.library_product_id || null,
      created_by: userId
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await writeAuditLog(adminClient, {
    actorId: userId,
    actorName,
    actorRole: role,
    module: "inventory_items",
    action: "create",
    entityType: "inventory_item",
    entityId: data.id,
    summary: `إضافة صنف جديد (${itemName} - ${itemCode})`,
    newData: data
  });

  return NextResponse.json({ item: data });
}

export async function PATCH(req: Request) {
  const auth = await requireStaffPermission("inventory_items", "edit");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { adminClient, userId, name: actorName, role } = auth.staff;
  const id = String(body.id || "").trim();
  if (!id) return NextResponse.json({ error: "معرّف الصنف مطلوب." }, { status: 400 });

  const { data: oldRow } = await adminClient.from("inventory_items").select("*").eq("id", id).single();
  if (!oldRow) return NextResponse.json({ error: "الصنف غير موجود." }, { status: 404 });

  const { data, error } = await adminClient
    .from("inventory_items")
    .update({
      name: body.name ?? oldRow.name,
      category_id: body.category_id !== undefined ? body.category_id || null : oldRow.category_id,
      description: body.description !== undefined ? body.description : oldRow.description,
      specifications: body.specifications !== undefined ? body.specifications : oldRow.specifications,
      dimensions: body.dimensions !== undefined ? body.dimensions : oldRow.dimensions,
      thickness: body.thickness !== undefined ? body.thickness : oldRow.thickness,
      color: body.color !== undefined ? body.color : oldRow.color,
      min_stock_level: body.min_stock_level !== undefined ? Math.max(0, Number(body.min_stock_level)) : oldRow.min_stock_level,
      default_warehouse_id: body.default_warehouse_id !== undefined ? body.default_warehouse_id || null : oldRow.default_warehouse_id,
      default_location_id: body.default_location_id !== undefined ? body.default_location_id || null : oldRow.default_location_id,
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : oldRow.is_active,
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
    module: "inventory_items",
    action: "edit",
    entityType: "inventory_item",
    entityId: id,
    summary: `تعديل بطاقة الصنف (${data.name})`,
    oldData: oldRow,
    newData: data
  });

  return NextResponse.json({ item: data });
}
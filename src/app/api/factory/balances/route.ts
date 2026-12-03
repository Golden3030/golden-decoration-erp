import { NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/serverAuth";

export async function GET() {
  const auth = await requireStaffPermission("inventory_balances", "view");
  if (!auth.ok) return auth.response;

  const { adminClient } = auth.staff;
  const [itemsRes, whRes, locRes, balRes, uomRes] = await Promise.all([
    adminClient.from("inventory_items").select("*").eq("is_active", true).order("name"),
    adminClient.from("warehouses").select("*").eq("is_active", true).order("name"),
    adminClient.from("storage_locations").select("*"),
    adminClient.from("warehouse_balances").select("*"),
    adminClient.from("units_of_measure").select("*")
  ]);

  if (itemsRes.error) return NextResponse.json({ error: itemsRes.error.message }, { status: 500 });

  const items = itemsRes.data || [];
  const balances = balRes.data || [];
  const uomMap = Object.fromEntries((uomRes.data || []).map((u: any) => [u.code, u.name_ar]));
  const whMap = Object.fromEntries((whRes.data || []).map((w: any) => [w.id, w]));
  const locMap = Object.fromEntries((locRes.data || []).map((l: any) => [l.id, l]));

  const summaryByItem = items.map((it: any) => {
    const itemBals = balances.filter((b: any) => b.item_id === it.id);
    const actual = itemBals.reduce((s: number, b: any) => s + Number(b.actual_qty || 0), 0);
    const reserved = itemBals.reduce((s: number, b: any) => s + Number(b.reserved_qty || 0), 0);
    const available = actual - reserved;
    const minLevel = Number(it.min_stock_level || 0);
    return {
      item_id: it.id,
      item_code: it.item_code,
      name: it.name,
      unit_name: uomMap[it.base_unit_code] || it.base_unit_code,
      avg_cost: Number(it.avg_cost || 0),
      actual_qty: actual,
      reserved_qty: reserved,
      available_qty: available,
      min_stock_level: minLevel,
      stock_value: actual * Number(it.avg_cost || 0),
      is_below_min: available <= minLevel
    };
  });

  const detailed = balances.map((b: any) => {
    const it = items.find((x: any) => x.id === b.item_id);
    const wh = whMap[b.warehouse_id];
    const loc = b.location_id ? locMap[b.location_id] : null;
    return {
      id: b.id,
      warehouse_id: b.warehouse_id,
      warehouse_name: wh?.name || "-",
      warehouse_code: wh?.code || "-",
      location_name: loc ? `${loc.name} (${loc.code})` : "عام بالمخزن",
      item_id: b.item_id,
      item_code: it?.item_code || "-",
      item_name: it?.name || "-",
      unit_name: it ? uomMap[it.base_unit_code] || it.base_unit_code : "-",
      actual_qty: Number(b.actual_qty || 0),
      reserved_qty: Number(b.reserved_qty || 0),
      available_qty: Number(b.available_qty || 0)
    };
  });

  return NextResponse.json({
    warehouses: whRes.data || [],
    summaryByItem,
    detailed,
    lowStockCount: summaryByItem.filter((x: any) => x.is_below_min).length,
    totalInventoryValue: summaryByItem.reduce((s: number, x: any) => s + x.stock_value, 0)
  });
}
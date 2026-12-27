"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import GoldButton from "@/components/ui/GoldButton";
import { Warehouse, MapPin, Loader2 } from "lucide-react";

const WAREHOUSE_TYPE_LABELS: Record<string, string> = {
  wood_boards: "مخزن ألواح الخشب",
  aluminum_profiles: "مخزن قطاعات الألومنيوم",
  accessories: "مخزن الإكسسوارات",
  operating_supplies: "مخزن مستلزمات التشغيل",
  wip: "مخزن المنتجات تحت التشغيل",
  finished_goods: "مخزن المنتجات تامة الصنع",
  sub_warehouse: "مخزن فرعي"
};

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [warehouseType, setWarehouseType] = useState("sub_warehouse");
  const [parentWarehouseId, setParentWarehouseId] = useState("");
  const [keeperUserId, setKeeperUserId] = useState("");
  const [locationAddress, setLocationAddress] = useState("");

  const [locWhId, setLocWhId] = useState("");
  const [locCode, setLocCode] = useState("");
  const [locName, setLocName] = useState("");
  const [locZone, setLocZone] = useState("");

  useEffect(() => {
    document.title = "المخازن ومواقع التخزين | Golden Decoration";
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/factory/warehouses");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل جلب المخازن.");
      setWarehouses(data.warehouses || []);
      setLocations(data.locations || []);
      setStaff(data.staff || []);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateWarehouse(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      alert("أدخل كود المخزن واسمه.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/factory/warehouses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          warehouse_type: warehouseType,
          parent_warehouse_id: parentWarehouseId || null,
          keeper_user_id: keeperUserId || null,
          location_address: locationAddress || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل إنشاء المخزن.");
      setCode("");
      setName("");
      setParentWarehouseId("");
      setKeeperUserId("");
      setLocationAddress("");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateLocation(e: React.FormEvent) {
    e.preventDefault();
    if (!locWhId || !locCode.trim() || !locName.trim()) {
      alert("حدد المخزن وكود واسم موقع التخزين.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/factory/warehouses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "location",
          warehouse_id: locWhId,
          code: locCode,
          name: locName,
          zone: locZone || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل إضافة موقع التخزين.");
      setLocCode("");
      setLocName("");
      setLocZone("");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen flex bg-[#020B1C] relative overflow-hidden" dir="rtl">
      <Sidebar />
      <section className="w-full lg:pr-sidebar m-0 min-h-screen flex flex-col">
        <Header />
        <div className="p-4 md:p-8 space-y-6 text-right flex-1">
          <div className="border-b border-[#D4AF37]/20 pb-4">
            <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2">
              <Warehouse className="w-6 h-6" />
              <span>إدارة المخازن ومواقع التخزين</span>
            </h1>
            <p className="text-white text-xs mt-1.5">المخازن الرئيسية والفرعية ومناطق الرفوف والتخزين داخل المصنع.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreateWarehouse} className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
              <h3 className="text-[#D4AF37] font-black text-sm border-b border-[#D4AF37]/20 pb-2">➕ إضافة مخزن رئيسي أو فرعي</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  placeholder="كود المخزن (مثل WH-SUB-1)"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none focus:border-[#D4AF37] font-mono"
                />
                <input
                  placeholder="اسم المخزن"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none focus:border-[#D4AF37]"
                />
                <select
                  value={warehouseType}
                  onChange={(e) => setWarehouseType(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-[#D4AF37] px-3 font-bold outline-none"
                >
                  {Object.entries(WAREHOUSE_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <select
                  value={parentWarehouseId}
                  onChange={(e) => setParentWarehouseId(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none"
                >
                  <option value="">-- مخزن مستقل (أو اختر المخزن الأب) --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <select
                  value={keeperUserId}
                  onChange={(e) => setKeeperUserId(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none"
                >
                  <option value="">-- أمين المخزن المسؤول --</option>
                  {staff.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
                <input
                  placeholder="الموقع / العنوان"
                  value={locationAddress}
                  onChange={(e) => setLocationAddress(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none focus:border-[#D4AF37]"
                />
              </div>
              <GoldButton type="submit" size="fill" disabled={saving}>
                {saving ? "جاري الحفظ..." : "💾 حفظ المخزن"}
              </GoldButton>
            </form>

            <form onSubmit={handleCreateLocation} className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
              <h3 className="text-[#D4AF37] font-black text-sm border-b border-[#D4AF37]/20 pb-2 flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                <span>إضافة موقع تخزين (رف / ممر / منطقة)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <select
                  value={locWhId}
                  onChange={(e) => setLocWhId(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-[#D4AF37] px-3 font-bold outline-none sm:col-span-2"
                >
                  <option value="">-- اختر المخزن --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
                <input
                  placeholder="كود الموقع (مثل A-01)"
                  value={locCode}
                  onChange={(e) => setLocCode(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none font-mono"
                />
                <input
                  placeholder="اسم الموقع (مثل رف ألواح 1)"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none"
                />
                <input
                  placeholder="المنطقة / الزون (اختياري)"
                  value={locZone}
                  onChange={(e) => setLocZone(e.target.value)}
                  className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none sm:col-span-2"
                />
              </div>
              <GoldButton type="submit" size="fill" disabled={saving}>
                {saving ? "جاري الإضافة..." : "📍 إضافة موقع التخزين"}
              </GoldButton>
            </form>
          </div>

          <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] overflow-hidden shadow-2xl">
            <div className="p-4 bg-[#0b1b3d] border-b border-[#D4AF37]/30">
              <h3 className="text-[#D4AF37] font-black text-sm">قائمة المخازن ومواقع التخزين ({warehouses.length})</h3>
            </div>
            {loading ? (
              <div className="p-10 text-center text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-2">
                <Loader2 className="animate-spin w-4 h-4" />
                <span>جاري التحميل...</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="app-table w-full text-right text-xs min-w-[750px]">
                  <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                    <tr>
                      <th className="p-3.5">الكود</th>
                      <th className="p-3.5">اسم المخزن</th>
                      <th className="p-3.5">النوع</th>
                      <th className="p-3.5">أمين المخزن</th>
                      <th className="p-3.5">مواقع التخزين المسجلة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1f2d4d]">
                    {warehouses.map((w) => {
                      const keeper = staff.find((s) => s.id === w.keeper_user_id);
                      const whLocs = locations.filter((l) => l.warehouse_id === w.id);
                      return (
                        <tr key={w.id} className="hover:bg-[#020B1C]/40">
                          <td className="p-3.5 font-mono text-[#D4AF37] font-bold">{w.code}</td>
                          <td className="p-3.5 font-black text-white">{w.name}</td>
                          <td className="p-3.5 text-gray-300">{WAREHOUSE_TYPE_LABELS[w.warehouse_type] || w.warehouse_type}</td>
                          <td className="p-3.5 text-gray-300">{keeper?.name || "غير محدد"}</td>
                          <td className="p-3.5 text-[#F0E6D2]">
                            {whLocs.length > 0
                              ? whLocs.map((l) => `${l.name} (${l.code})`).join("، ")
                              : "عام بدون تقسيم رفوف"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
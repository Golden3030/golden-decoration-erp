"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import GoldButton from "@/components/ui/GoldButton";
import { Package, Search, Scale, Users, Loader2 } from "lucide-react";

export default function InventoryItemsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [conversions, setConversions] = useState<any[]>([]);
  const [itemSuppliers, setItemSuppliers] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [libraryProducts, setLibraryProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  // نموذج إضافة صنف جديد
  const [itemCode, setItemCode] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [baseUnitCode, setBaseUnitCode] = useState("sheet");
  const [dimensions, setDimensions] = useState("");
  const [thickness, setThickness] = useState("");
  const [color, setColor] = useState("");
  const [specifications, setSpecifications] = useState("");
  const [minStockLevel, setMinStockLevel] = useState("0");
  const [avgCost, setAvgCost] = useState("0");
  const [lastPrice, setLastPrice] = useState("0");
  const [defaultWarehouseId, setDefaultWarehouseId] = useState("");
  const [defaultLocationId, setDefaultLocationId] = useState("");
  const [libraryProductId, setLibraryProductId] = useState("");

  // نموذج تحويل الوحدات للصنف المحدد
  const [convFromUnit, setConvFromUnit] = useState("sheet");
  const [convToUnit, setConvToUnit] = useState("sqm");
  const [convFactor, setConvFactor] = useState("");

  // نموذج ربط مورد إضافي للصنف المحدد
  const [supId, setSupId] = useState("");
  const [supPrice, setSupPrice] = useState("0");
  const [supPreferred, setSupPreferred] = useState(false);

  useEffect(() => {
    document.title = "دليل الأصناف والخامات | Golden Decoration";
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/factory/items");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل جلب دليل الأصناف.");
      setItems(data.items || []);
      setCategories(data.categories || []);
      setUnits(data.units || []);
      setWarehouses(data.warehouses || []);
      setLocations(data.locations || []);
      setConversions(data.conversions || []);
      setItemSuppliers(data.itemSuppliers || []);
      setSuppliers(data.suppliers || []);
      setLibraryProducts(data.libraryProducts || []);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemCode.trim() || !name.trim() || !baseUnitCode) {
      alert("أدخل كود الصنف واسمه ووحدة القياس الأساسية.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/factory/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_code: itemCode,
          name,
          category_id: categoryId || null,
          base_unit_code: baseUnitCode,
          dimensions: dimensions || null,
          thickness: thickness || null,
          color: color || null,
          specifications: specifications || null,
          min_stock_level: Number(minStockLevel || 0),
          avg_cost: Number(avgCost || 0),
          last_purchase_price: Number(lastPrice || 0),
          default_warehouse_id: defaultWarehouseId || null,
          default_location_id: defaultLocationId || null,
          library_product_id: libraryProductId || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل تسجيل الصنف.");
      setItemCode("");
      setName("");
      setDimensions("");
      setThickness("");
      setColor("");
      setSpecifications("");
      setMinStockLevel("0");
      setAvgCost("0");
      setLastPrice("0");
      setLibraryProductId("");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddConversion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem || !(Number(convFactor) > 0)) {
      alert("حدد معامل تحويل صحيح أكبر من صفر.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/factory/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "conversion",
          item_id: selectedItem.id,
          from_unit_code: convFromUnit,
          to_unit_code: convToUnit,
          conversion_factor: Number(convFactor)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل حفظ تحويل الوحدة.");
      setConvFactor("");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLinkSupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem || !supId) {
      alert("اختر المورد أولاً.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/factory/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "item_supplier",
          item_id: selectedItem.id,
          supplier_id: supId,
          last_price: Number(supPrice || 0),
          is_preferred: supPreferred
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل ربط المورد.");
      setSupId("");
      setSupPrice("0");
      setSupPreferred(false);
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  const unitMap = useMemo(
    () => Object.fromEntries(units.map((u) => [u.code, u.name_ar])),
    [units]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        String(i.name || "").toLowerCase().includes(q) ||
        String(i.item_code || "").toLowerCase().includes(q) ||
        String(i.color || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const whLocations = locations.filter((l) => !defaultWarehouseId || l.warehouse_id === defaultWarehouseId);

  return (
    <main className="min-h-screen flex bg-[#020B1C] relative overflow-hidden" dir="rtl">
      <Sidebar />
      <section className="w-full lg:pr-sidebar m-0 min-h-screen flex flex-col">
        <Header />

        <div className="p-4 md:p-8 space-y-6 text-right flex-1">
          <div className="border-b border-[#D4AF37]/20 pb-4">
            <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2">
              <Package className="w-6 h-6" />
              <span>دليل الأصناف والخامات وبطاقة الصنف</span>
            </h1>
            <p className="text-white text-xs mt-1.5">
              تعريف ألواح الخشب وقطاعات الألومنيوم والإكسسوارات ووحدات القياس المعتمدة وتحويلاتها وتعدد الموردين.
            </p>
          </div>

          <form onSubmit={handleCreateItem} className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
            <h3 className="text-[#D4AF37] font-black text-sm border-b border-[#D4AF37]/20 pb-2">➕ بطاقة صنف جديد</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input placeholder="كود الصنف * (مثل MDF-18-WHT)" value={itemCode} onChange={(e) => setItemCode(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none font-mono" />
              <input placeholder="اسم الصنف *" value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none" />
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-[#D4AF37] px-3 font-bold outline-none">
                <option value="">-- التصنيف --</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}
              </select>
              <select value={baseUnitCode} onChange={(e) => setBaseUnitCode(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-[#D4AF37] px-3 font-bold outline-none">
                {units.map((u) => <option key={u.code} value={u.code}>وحدة التخزين: {u.name_ar}</option>)}
              </select>
              <input placeholder="المقاس (مثل 244×122 سم)" value={dimensions} onChange={(e) => setDimensions(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none" />
              <input placeholder="السُمك (مثل 18 مم)" value={thickness} onChange={(e) => setThickness(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none" />
              <input placeholder="اللون" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none" />
              <input type="number" min="0" step="0.01" placeholder="الحد الأدنى للمخزون" value={minStockLevel} onChange={(e) => setMinStockLevel(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none font-mono" />
              <input type="number" min="0" step="0.01" placeholder="متوسط التكلفة المبدئي" value={avgCost} onChange={(e) => setAvgCost(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none font-mono" />
              <input type="number" min="0" step="0.01" placeholder="آخر سعر شراء" value={lastPrice} onChange={(e) => setLastPrice(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none font-mono" />
              <select value={defaultWarehouseId} onChange={(e) => { setDefaultWarehouseId(e.target.value); setDefaultLocationId(""); }} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none">
                <option value="">-- المخزن الافتراضي --</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <select value={defaultLocationId} onChange={(e) => setDefaultLocationId(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none">
                <option value="">-- موقع التخزين --</option>
                {whLocations.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}
              </select>
              <select value={libraryProductId} onChange={(e) => setLibraryProductId(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none sm:col-span-2">
                <option value="">-- ربط اختياري بصنف التشطيبات القائم (منع التكرار) --</option>
                {libraryProducts.map((lp) => <option key={lp.id} value={lp.id}>{lp.product_name} ({lp.code})</option>)}
              </select>
              <input placeholder="المواصفات الفنية والوصف" value={specifications} onChange={(e) => setSpecifications(e.target.value)} className="h-11 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 outline-none sm:col-span-2" />
            </div>
            <GoldButton type="submit" disabled={saving}>
              {saving ? "جاري الحفظ..." : "💾 حفظ بطاقة الصنف"}
            </GoldButton>
          </form>

          <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] overflow-hidden shadow-2xl">
            <div className="p-4 bg-[#0b1b3d] border-b border-[#D4AF37]/30 flex flex-col sm:flex-row justify-between items-center gap-3">
              <h3 className="text-[#D4AF37] font-black text-sm">دليل الأصناف المسجلة ({filteredItems.length})</h3>
              <div className="relative w-full sm:w-72">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث بالكود أو الاسم أو اللون..."
                  className="w-full h-10 rounded-full bg-[#020B1C] border border-[#243556] text-white pr-10 pl-4 text-xs outline-none focus:border-[#D4AF37]"
                />
                <Search className="w-4 h-4 text-[#D4AF37] absolute right-3.5 top-3" />
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-2">
                <Loader2 className="animate-spin w-4 h-4" />
                <span>جاري تحميل الأصناف...</span>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="app-table w-full text-right text-xs min-w-[900px]">
                  <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                    <tr>
                      <th className="p-3.5">كود الصنف</th>
                      <th className="p-3.5">اسم الصنف</th>
                      <th className="p-3.5">المواصفات (المقاس/السُمك/اللون)</th>
                      <th className="p-3.5">وحدة القياس</th>
                      <th className="p-3.5">متوسط التكلفة</th>
                      <th className="p-3.5">آخر سعر شراء</th>
                      <th className="p-3.5">الحد الأدنى</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1f2d4d]">
                    {filteredItems.map((it) => (
                      <tr
                        key={it.id}
                        onClick={() => setSelectedItem(it)}
                        className={`cursor-pointer hover:bg-[#020B1C]/50 ${selectedItem?.id === it.id ? "bg-[#0b1b3d] border-r-4 border-r-[#D4AF37]" : ""}`}
                      >
                        <td className="p-3.5 font-mono text-[#D4AF37] font-bold">{it.item_code}</td>
                        <td className="p-3.5 font-black text-white">{it.name}</td>
                        <td className="p-3.5 text-gray-300">
                          {[it.dimensions, it.thickness, it.color].filter(Boolean).join(" / ") || "-"}
                        </td>
                        <td className="p-3.5 text-[#F0E6D2] font-bold">{unitMap[it.base_unit_code] || it.base_unit_code}</td>
                        <td className="p-3.5 font-mono text-emerald-400">{Number(it.avg_cost || 0).toLocaleString("en-US")} ج.م</td>
                        <td className="p-3.5 font-mono text-gray-200">{Number(it.last_purchase_price || 0).toLocaleString("en-US")} ج.م</td>
                        <td className="p-3.5 font-mono text-amber-300">{Number(it.min_stock_level || 0)}</td>
                      </tr>
                    ))}
                    {filteredItems.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-gray-500 font-bold">لا توجد أصناف مطابقة للبحث.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedItem && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
                <h3 className="text-[#D4AF37] font-black text-sm flex items-center gap-2 border-b border-[#D4AF37]/20 pb-2">
                  <Scale className="w-4 h-4" />
                  <span>تحويلات الوحدات المعتمدة للصنف: {selectedItem.name}</span>
                </h3>
                <form onSubmit={handleAddConversion} className="grid grid-cols-3 gap-2 text-xs">
                  <select value={convFromUnit} onChange={(e) => setConvFromUnit(e.target.value)} className="h-10 rounded-lg bg-[#020B1C] border border-[#243556] text-white px-2">
                    {units.map((u) => <option key={u.code} value={u.code}>من: {u.name_ar}</option>)}
                  </select>
                  <select value={convToUnit} onChange={(e) => setConvToUnit(e.target.value)} className="h-10 rounded-lg bg-[#020B1C] border border-[#243556] text-white px-2">
                    {units.map((u) => <option key={u.code} value={u.code}>إلى: {u.name_ar}</option>)}
                  </select>
                  <input type="number" step="0.0001" min="0.0001" placeholder="المعامل (مثلاً 2.97)" value={convFactor} onChange={(e) => setConvFactor(e.target.value)} className="h-10 rounded-lg bg-[#020B1C] border border-[#243556] text-white px-2 font-mono" />
                  <div className="col-span-3">
                    <GoldButton type="submit" size="fill" disabled={saving}>اعتماد معامل التحويل</GoldButton>
                  </div>
                </form>
                <div className="space-y-1.5 text-xs">
                  {conversions.filter((c) => c.item_id === selectedItem.id).map((c) => (
                    <div key={c.id} className="p-2.5 rounded-lg bg-[#020B1C] border border-[#1f2d4d] flex justify-between">
                      <span>1 {unitMap[c.from_unit_code] || c.from_unit_code}</span>
                      <span className="font-mono text-[#D4AF37] font-bold">= {c.conversion_factor} {unitMap[c.to_unit_code] || c.to_unit_code}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
                <h3 className="text-[#D4AF37] font-black text-sm flex items-center gap-2 border-b border-[#D4AF37]/20 pb-2">
                  <Users className="w-4 h-4" />
                  <span>الموردون المعتمدون للصنف: {selectedItem.name}</span>
                </h3>
                <form onSubmit={handleLinkSupplier} className="grid grid-cols-2 gap-2 text-xs">
                  <select value={supId} onChange={(e) => setSupId(e.target.value)} className="h-10 rounded-lg bg-[#020B1C] border border-[#243556] text-white px-2 col-span-2">
                    <option value="">-- اختر مورداً --</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.supplier_code})</option>)}
                  </select>
                  <input type="number" min="0" step="0.01" placeholder="سعر المورد" value={supPrice} onChange={(e) => setSupPrice(e.target.value)} className="h-10 rounded-lg bg-[#020B1C] border border-[#243556] text-white px-2 font-mono" />
                  <label className="flex items-center gap-2 text-gray-300 px-2">
                    <input type="checkbox" checked={supPreferred} onChange={(e) => setSupPreferred(e.target.checked)} />
                    <span>مورد مفضل</span>
                  </label>
                  <div className="col-span-2">
                    <GoldButton type="submit" size="fill" disabled={saving}>ربط المورد بالصنف</GoldButton>
                  </div>
                </form>
                <div className="space-y-1.5 text-xs">
                  {itemSuppliers.filter((x) => x.item_id === selectedItem.id).map((x) => (
                    <div key={x.id} className="p-2.5 rounded-lg bg-[#020B1C] border border-[#1f2d4d] flex justify-between">
                      <span>{x.suppliers?.name || "-"} {x.is_preferred ? "⭐" : ""}</span>
                      <span className="font-mono text-emerald-400">{Number(x.last_price || 0).toLocaleString("en-US")} ج.م</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
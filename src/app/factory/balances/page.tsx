"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { Boxes, AlertTriangle, Loader2 } from "lucide-react";

export default function InventoryBalancesPage() {
  const [summary, setSummary] = useState<any[]>([]);
  const [detailed, setDetailed] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [selectedWh, setSelectedWh] = useState("all");
  const [onlyLow, setOnlyLow] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "أرصدة المخزون والتنبيهات | Golden Decoration";
    loadBalances();
  }, []);

  async function loadBalances() {
    setLoading(true);
    try {
      const res = await fetch("/api/factory/balances");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل جلب أرصدة المخزون.");
      setSummary(data.summaryByItem || []);
      setDetailed(data.detailed || []);
      setWarehouses(data.warehouses || []);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  const filteredSummary = useMemo(
    () => (onlyLow ? summary.filter((s) => s.is_below_min) : summary),
    [summary, onlyLow]
  );

  const filteredDetailed = useMemo(
    () => (selectedWh === "all" ? detailed : detailed.filter((d) => d.warehouse_id === selectedWh)),
    [detailed, selectedWh]
  );

  return (
    <main className="min-h-screen flex bg-[#020B1C] relative overflow-hidden" dir="rtl">
      <Sidebar />
      <section className="w-full lg:pr-sidebar m-0 min-h-screen flex flex-col">
        <Header />

        <div className="p-4 md:p-8 space-y-6 text-right flex-1">
          <div className="border-b border-[#D4AF37]/20 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2">
                <Boxes className="w-6 h-6" />
                <span>أرصدة المخزون وتنبيهات الحد الأدنى</span>
              </h1>
              <p className="text-white text-xs mt-1.5">الرصيد الفعلي، الرصيد المحجوز لأوامر التشغيل، والرصيد المتاح لكل صنف ومخزن.</p>
            </div>
            <label className="flex items-center gap-2 bg-[#07132a] border border-rose-500/40 px-4 py-2 rounded-xl text-xs font-bold text-rose-300 cursor-pointer">
              <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
              <span>عرض الأصناف تحت الحد الأدنى فقط</span>
            </label>
          </div>

          <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] overflow-hidden shadow-2xl">
            <div className="p-4 bg-[#0b1b3d] border-b border-[#D4AF37]/30">
              <h3 className="text-[#D4AF37] font-black text-sm">إجمالي أرصدة الأصناف والتنبيهات ({filteredSummary.length})</h3>
            </div>
            {loading ? (
              <div className="p-10 text-center text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-2">
                <Loader2 className="animate-spin w-4 h-4" />
                <span>جاري الحساب...</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="app-table w-full text-right text-xs min-w-[850px]">
                  <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                    <tr>
                      <th className="p-3.5">كود الصنف</th>
                      <th className="p-3.5">اسم الصنف</th>
                      <th className="p-3.5">الوحدة</th>
                      <th className="p-3.5">الرصيد الفعلي</th>
                      <th className="p-3.5">المحجوز</th>
                      <th className="p-3.5">المتاح</th>
                      <th className="p-3.5">الحد الأدنى</th>
                      <th className="p-3.5 text-center">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1f2d4d]">
                    {filteredSummary.map((row) => (
                      <tr key={row.item_id} className="hover:bg-[#020B1C]/40">
                        <td className="p-3.5 font-mono text-[#D4AF37] font-bold">{row.item_code}</td>
                        <td className="p-3.5 font-black text-white">{row.name}</td>
                        <td className="p-3.5 text-gray-300">{row.unit_name}</td>
                        <td className="p-3.5 font-mono text-white font-bold">{row.actual_qty}</td>
                        <td className="p-3.5 font-mono text-amber-300">{row.reserved_qty}</td>
                        <td className="p-3.5 font-mono text-emerald-400 font-black">{row.available_qty}</td>
                        <td className="p-3.5 font-mono text-gray-400">{row.min_stock_level}</td>
                        <td className="p-3.5 text-center">
                          {row.is_below_min ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-black text-[10px]">
                              <AlertTriangle className="w-3 h-3" />
                              نقص مخزون
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-black text-[10px]">
                              آمن
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] overflow-hidden shadow-2xl">
            <div className="p-4 bg-[#0b1b3d] border-b border-[#D4AF37]/30 flex flex-col sm:flex-row justify-between items-center gap-3">
              <h3 className="text-[#D4AF37] font-black text-sm">التفصيل حسب المخزن وموقع التخزين</h3>
              <select
                value={selectedWh}
                onChange={(e) => setSelectedWh(e.target.value)}
                className="h-10 rounded-xl bg-[#020B1C] border border-[#243556] text-[#D4AF37] px-3 text-xs font-bold outline-none"
              >
                <option value="all">كل المخازن</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="app-table w-full text-right text-xs min-w-[850px]">
                <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                  <tr>
                    <th className="p-3.5">المخزن</th>
                    <th className="p-3.5">موقع التخزين</th>
                    <th className="p-3.5">الصنف</th>
                    <th className="p-3.5">الوحدة</th>
                    <th className="p-3.5">الفعلي</th>
                    <th className="p-3.5">المحجوز</th>
                    <th className="p-3.5">المتاح</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f2d4d]">
                  {filteredDetailed.map((d) => (
                    <tr key={d.id}>
                      <td className="p-3.5 text-[#D4AF37] font-bold">{d.warehouse_name}</td>
                      <td className="p-3.5 text-gray-300">{d.location_name}</td>
                      <td className="p-3.5 text-white font-bold">{d.item_name} ({d.item_code})</td>
                      <td className="p-3.5 text-gray-300">{d.unit_name}</td>
                      <td className="p-3.5 font-mono">{d.actual_qty}</td>
                      <td className="p-3.5 font-mono text-amber-300">{d.reserved_qty}</td>
                      <td className="p-3.5 font-mono text-emerald-400 font-bold">{d.available_qty}</td>
                    </tr>
                  ))}
                  {filteredDetailed.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-gray-500 font-bold">
                        لا توجد حركات رصيد مسجلة بعد (ستتحدث تلقائياً بعد اعتماد أذون الإضافة في المرحلة الثالثة).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
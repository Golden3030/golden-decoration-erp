"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { Factory, Warehouse, Package, Boxes, ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";

export default function FactoryHomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    warehousesCount: 0,
    itemsCount: 0,
    lowStockCount: 0,
    totalInventoryValue: 0
  });

  useEffect(() => {
    document.title = "المطابخ والدريسنج والمصنع | Golden Decoration";
    loadSummary();
  }, []);

  async function loadSummary() {
    setLoading(true);
    try {
      const [whRes, balRes] = await Promise.all([
        fetch("/api/factory/warehouses"),
        fetch("/api/factory/balances")
      ]);
      const whData = whRes.ok ? await whRes.json() : { warehouses: [] };
      const balData = balRes.ok ? await balRes.json() : { summaryByItem: [], lowStockCount: 0, totalInventoryValue: 0 };

      setStats({
        warehousesCount: (whData.warehouses || []).length,
        itemsCount: (balData.summaryByItem || []).length,
        lowStockCount: Number(balData.lowStockCount || 0),
        totalInventoryValue: Number(balData.totalInventoryValue || 0)
      });
    } catch (err) {
      console.error("Error loading factory summary:", err);
    } finally {
      setLoading(false);
    }
  }

  const cards = [
    {
      title: "المخازن ومواقع التخزين",
      desc: "إدارة المخازن الرئيسية والفرعية (ألواح الخشب، الألومنيوم، الإكسسوارات، تحت التشغيل، التام).",
      path: "/factory/warehouses",
      icon: Warehouse
    },
    {
      title: "دليل الأصناف والخامات",
      desc: "بطاقات الأصناف والمواصفات والمقاسات والموردين المتعددين ومعاملات تحويل الوحدات.",
      path: "/factory/items",
      icon: Package
    },
    {
      title: "أرصدة المخزون والتنبيهات",
      desc: "متابعة الرصيد الفعلي والمحجوز والمتاح وتنبيهات الوصول للحد الأدنى للمخزون.",
      path: "/factory/balances",
      icon: Boxes
    },
    {
      title: "الصلاحيات وسجل التدقيق",
      desc: "تخصيص صلاحيات أدوار المصنع والمخازن ومراجعة سجل العمليات الحساسة (Audit Log).",
      path: "/factory/permissions",
      icon: ShieldCheck
    }
  ];

  return (
    <main className="min-h-screen flex bg-[#020B1C] relative overflow-hidden" dir="rtl">
      <Sidebar />
      <section className="w-full lg:pr-sidebar m-0 min-h-screen flex flex-col">
        <Header />

        <div className="p-4 md:p-8 space-y-6 text-right flex-1">
          <div className="border-b border-[#D4AF37]/20 pb-5">
            <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2.5">
              <Factory className="w-6 h-6 text-[#D4AF37]" />
              <span>إدارة مصنع المطابخ والدريسنج والمخازن</span>
            </h1>
            <p className="text-white text-xs mt-2">
              بيئة موحدة ضمن Golden Decoration ERP — مرتبطة مباشرة بقاعدة بيانات العملاء والمشروعات والحسابات.
            </p>
          </div>

          {loading ? (
            <div className="p-12 text-center text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-2">
              <Loader2 className="animate-spin w-4 h-4" />
              <span>جاري تحميل مؤشرات المخازن والأصناف...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-[#07132a] border border-[#D4AF37]/40">
                <p className="text-gray-400 text-xs font-bold">المخازن النشطة</p>
                <p className="text-2xl font-black text-[#D4AF37] font-mono mt-2">{stats.warehousesCount}</p>
              </div>
              <div className="p-5 rounded-2xl bg-[#07132a] border border-[#D4AF37]/40">
                <p className="text-gray-400 text-xs font-bold">الأصناف المعرّفة</p>
                <p className="text-2xl font-black text-[#F0E6D2] font-mono mt-2">{stats.itemsCount}</p>
              </div>
              <div className="p-5 rounded-2xl bg-[#07132a] border border-rose-500/40">
                <p className="text-rose-300 text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>تنبيهات نقص الخامات</span>
                </p>
                <p className="text-2xl font-black text-rose-400 font-mono mt-2">{stats.lowStockCount}</p>
              </div>
              <div className="p-5 rounded-2xl bg-[#07132a] border border-emerald-500/40">
                <p className="text-emerald-300 text-xs font-bold">قيمة المخزون الحالية</p>
                <p className="text-2xl font-black text-emerald-400 font-mono mt-2">
                  {Math.round(stats.totalInventoryValue).toLocaleString("en-US")} ج.م
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.path}
                  onClick={() => router.push(c.path)}
                  className="bg-[#07132a] border border-[#D4AF37]/40 hover:border-[#D4AF37] rounded-[2rem] p-6 space-y-4 cursor-pointer transition-all hover:scale-[1.01] shadow-xl"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-[#020B1C] border border-[#D4AF37]/30 text-[#D4AF37]">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-[#D4AF37] font-black text-base">{c.title}</h3>
                  </div>
                  <p className="text-gray-300 text-xs leading-relaxed">{c.desc}</p>
                  <span className="inline-block text-xs font-black text-[#D4AF37] underline">فتح الوحدة ←</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
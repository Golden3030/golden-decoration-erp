"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { activeCustomers, avgProgress, contractGrowth, taskDone } from "@/lib/indicators";
import { Gauge } from "lucide-react";

export default function PerformanceIndicators() {
  const [indicators, setIndicators] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadPerformanceData() {
      try {
        setLoading(true);

        const [projRes, tasksRes, custRes, finalRes] = await Promise.all([
          supabase.from("projects").select("progress_percentage"),
          supabase.from("tasks").select("status"),
          supabase.from("customers").select("status"),
          supabase.from("estimate_headers").select("project_id,created_at").eq("status", "نهائية")
        ]);

        const item = (title: string, value: number | null) => ({
          title,
          value: value === null ? "—" : `${value}%`,
          progress: Math.min(100, Math.max(0, value ?? 0))
        });

        setIndicators([
          item("نسبة إنجاز مهام المواقع الجارية", taskDone(tasksRes.data || [])),
          item("متوسط إنجاز المشاريع الميدانية", avgProgress(projRes.data || [])),
          item("نمو التعاقدات عن نفس المدة من السنة اللي فاتت", contractGrowth(finalRes.data || [], new Date().toLocaleDateString("en-CA"))),
          item("العملاء النشطون (غير المؤجلين والملغيين)", activeCustomers(custRes.data || []))
        ]);

      } catch (err) {
        console.error("Error loading performance indicators:", err);
      } finally {
        setLoading(false);
      }
    }

    loadPerformanceData();
  }, []);

  return (
    <>
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700;800;900&display=swap');
        
        .font-alexandria {
          font-family: 'Alexandria', Arial, sans-serif !important;
          letter-spacing: normal !important;
        }
      `}</style>

      <div dir="rtl" className="h-full bg-[#07132a] border border-[#1f2d4d] rounded-2xl p-5 overflow-hidden transition-all duration-300 hover:border-[#D4AF37]/35 shadow-2xl font-alexandria">
        
        {/* رأس كرت التنبيهات المزين بالأيقونة الفخمة مع تصحيح الاتجاه والمحاذاة الموحدة */}
        <div className="flex items-center gap-3 mb-6 justify-start border-b border-[#D4AF37] pb-3 select-none">
          <Gauge className="w-5 h-5 text-[#D4AF37] shrink-0 animate-pulse" />
          <h2 className="text-[#D4AF37] text-sm font-bold">
            مؤشرات الأداء الإداري المباشر
          </h2>
        </div>

        {loading ? (
          <div className="text-center text-xs text-[#F0E6D2]/45 py-12 animate-pulse font-semibold">جاري تحليل مؤشرات الأداء الإداري...</div>
        ) : (
          <div className="space-y-4">
            {indicators.map((item) => (
              <div key={item.title} className="group cursor-pointer select-none">
                
                <div className="flex justify-between items-center mb-2">
                  <span dir="ltr" className="text-[#F0E6D2] font-mono font-bold text-sm transition duration-150 group-hover:scale-105">
                    {item.value}
                  </span>
                  <span className="text-[#F0E6D2]/80 text-xs font-bold transition duration-150 group-hover:text-white leading-normal">
                    {item.title}
                  </span>
                </div>

                {/* شريط الأداء المتطور بمؤشر توهج مذهب يتجاوب بمرونة عند الـ Hover */}
                <div className="h-3 bg-[#020B1C] rounded-full overflow-hidden p-0.5 border border-[#1f2d4d] transition-all duration-300 group-hover:border-[#D4AF37]/30">
                  <div
                    className="h-1.5 bg-[#D4AF37] rounded-full transition-all duration-500 shadow-[0_0_8px_#D4AF37]"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </>
  );
}
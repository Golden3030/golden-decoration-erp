"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

const ARABIC_MONTH_NAMES = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

export default function AppointmentsCalendar() {
  const router = useRouter();
  // ✅ إصلاح: كان الشهر/السنة/اليوم الحالي كلهم ثابتين يدوياً على يوليو 2026
  // فكان التقويم هيتعطل تماماً (صفر مواعيد، تاريخ غلط) بمجرد ما يعدي الشهر ده
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11
  const todayDate = now.getDate();

  const [selectedDay, setSelectedDay] = useState<number>(todayDate);
  const [events, setEvents] = useState<Record<number, { title: string; time: string }[]>>({}); 
  const [loadingEvents, setLoadingEvents] = useState(true);

  // جلب المواعيد النشطة للشهر الحالي حيوياً من قاعدة البيانات
  useEffect(() => {
    async function fetchLiveCalendarEvents() {
      try {
        setLoadingEvents(true);

        const monthStart = new Date(currentYear, currentMonth, 1, 0, 0, 0);
        const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);

        const { data, error } = await supabase
          .from("appointments")
          .select("title, start_time")
          .eq("status", "scheduled")
          .gte("start_time", monthStart.toISOString())
          .lte("start_time", monthEnd.toISOString());

        if (error) throw error;

        const mappedEvents: Record<number, { title: string; time: string }[]> = {};
        (data || []).forEach((app: any) => {
          const dateObj = new Date(app.start_time);
          const day = dateObj.getDate(); // استخراج رقم اليوم الفعلي
          
          if (!mappedEvents[day]) {
            mappedEvents[day] = [];
          }
          mappedEvents[day].push({ title: app.title, time: dateObj.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" }) });
        });

        setEvents(mappedEvents);
      } catch (err) {
        console.error("Error loading live calendar events:", err);
      } finally {
        setLoadingEvents(false);
      }
    }

    fetchLiveCalendarEvents();
  }, [currentYear, currentMonth]);

  // ✅ حساب عدد أيام الشهر الحالي فعلياً (بدل الرقم الثابت 31)
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  // ✅ حساب يوم بداية الشهر الفعلي في الأسبوع (0 = أحد) بدل الأوفست الثابت
  const startOffset = new Date(currentYear, currentMonth, 1).getDay();

  const daysArray = [];
  for (let i = 0; i < startOffset; i++) {
    daysArray.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    daysArray.push(i);
  }

  return (
    <div dir="rtl" className="h-105 overflow-y-auto rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#0E1D40] to-[#08122B] p-5 text-right font-alexandria">
      <div className="flex items-center justify-between border-b border-[#D4AF37] pb-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]"><CalendarDays size={18} />المواعيد والمعاينات</h2>
        <button type="button" onClick={() => router.push("/appointments")} className="text-xs font-bold text-[#D4AF37] underline cursor-pointer">عرض الكل</button>
      </div>
      <p className="my-2 text-center text-xs font-bold text-white">{ARABIC_MONTH_NAMES[currentMonth]} {currentYear}</p>
      <div className="grid grid-cols-7 text-center text-[10px] font-bold text-gray-400">
        {["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 justify-items-center gap-y-1">
        {daysArray.map((day, idx) => day === null ? <span key={`e${idx}`} /> : (
          <button key={day} type="button" aria-pressed={selectedDay === day} onClick={() => setSelectedDay(day)}
            className={`relative h-8 w-8 rounded-full text-xs font-bold transition cursor-pointer ${selectedDay === day ? "bg-[#D4AF37] text-[#020B1C]" : todayDate === day ? "border border-[#D4AF37] text-[#D4AF37]" : "text-white hover:bg-white/10"}`}>
            {day}
            {events[day] && <span className={`absolute bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full animate-pulse ${selectedDay === day ? "bg-[#020B1C]" : "bg-[#D4AF37]"}`} />}
          </button>
        ))}
      </div>
      <div className="mt-3 border-t border-[#D4AF37]/20 pt-2">
        {loadingEvents ? <p className="text-xs text-gray-400 animate-pulse">جاري تحميل المواعيد...</p>
          : events[selectedDay]?.length ? events[selectedDay].map((e, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-white/5 py-2 text-xs">
              <span className="font-bold text-[#D4AF37]">{e.time}</span><span className="flex-1 text-white">{e.title}</span>
            </div>
          )) : <p className="text-xs text-gray-400">لا توجد مواعيد يوم {selectedDay} {ARABIC_MONTH_NAMES[currentMonth]}.</p>}
      </div>
    </div>
  );
}

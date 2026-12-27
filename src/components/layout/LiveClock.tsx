"use client";

import React, { useEffect, useState } from "react";

// التاريخ والساعة (بيتحسبوا في المتصفح بس)
export default function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return <p className="text-[#D4AF37] text-[10px] md:text-xs font-bold mt-1 whitespace-nowrap">{now?.toLocaleString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>;
}

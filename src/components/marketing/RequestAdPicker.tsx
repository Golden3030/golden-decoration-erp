"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Ad = { id: string; name: string; mkt_campaigns: { name: string } | null };

// مصدر الطلب: بيتملي لوحده من رابط الإعلان، أو تختاره بإيدك لو العميل كلمك
export default function RequestAdPicker({ request, locked, onSaved }: { request: { id: string | number; ad_id?: string | null }; locked: boolean; onSaved: (adId: string | null) => void }) {
  const [ads, setAds] = useState<Ad[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.from("mkt_ads").select("id,name,mkt_campaigns(name)").order("created_at", { ascending: false })
      .then(({ data, error }) => (error ? setError(error.message) : setAds(data as unknown as Ad[])));
  }, []);

  const save = async (value: string) => {
    setError("");
    const { error } = await supabase.from("customer_requests").update({ ad_id: value || null }).eq("id", request.id);
    if (error) setError(error.message);
    else onSaved(value || null);
  };

  return (
    <div>
      <label className="block text-[#D4AF37] mb-1.5 font-bold px-2 text-[13px]">الإعلان اللي جاب العميل
        <select disabled={locked} value={request.ad_id ?? ""} onChange={(e) => save(e.target.value)}
          className="mt-1.5 w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/35 text-[#D4AF37] font-black px-3 text-xs cursor-pointer disabled:opacity-60">
          <option value="">مش من إعلان / غير معروف</option>
          {ads.map((a) => <option key={a.id} value={a.id}>{a.mkt_campaigns?.name} ← {a.name}</option>)}
        </select>
      </label>
      {error && <p className="text-xs text-red-400 px-2">تعذّر: {error}</p>}
    </div>
  );
}

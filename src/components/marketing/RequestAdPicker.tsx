"use client";

import React, { useState } from "react";
import SourceSelect from "@/components/marketing/SourceSelect";
import { supabase } from "@/lib/supabaseClient";

// مصدر الطلب: الإعلان بيتملي لوحده من رابطه، أو تختار المصدر بإيدك لو العميل كلمك
export default function RequestAdPicker({ request, locked, onSaved }: { request: { id: string | number; ad_id?: string | null; source?: string | null }; locked: boolean; onSaved: (adId: string | null, source: string | null) => void }) {
  const [error, setError] = useState("");

  const save = async (adId: string, source: string) => {
    setError("");
    const { error } = await supabase.from("customer_requests").update({ ad_id: adId || null, source: source || null }).eq("id", request.id);
    if (error) setError(error.message);
    else onSaved(adId || null, source || null);
  };

  return (
    <fieldset disabled={locked} className="disabled:opacity-60">
      <p className="text-[#D4AF37] mb-1.5 font-bold px-2 text-[13px]">مصدر العميل</p>
      <SourceSelect key={String(request.id)} adId={request.ad_id ?? ""} source={request.source ?? ""} onChange={save} />
      {error && <p className="text-xs text-red-400 px-2">تعذّر: {error}</p>}
    </fieldset>
  );
}

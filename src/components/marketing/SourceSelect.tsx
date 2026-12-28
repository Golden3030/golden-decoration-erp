"use client";

import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Ad = { id: string; name: string; mkt_campaigns: { name: string } | null };
const box = "w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-[#F0E6D2] px-4 outline-none text-xs font-medium focus:border-[#D4AF37]";

// مصدر العميل: إعلان ممول (للمديرين) أو مصدر تاني. المدير يقدر يضيف مصدر جديد
export default function SourceSelect({ adId, source, onChange }: { adId: string; source: string; onChange: (adId: string, source: string) => void }) {
  const [ads, setAds] = useState<Ad[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [canAdd, setCanAdd] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [a, s, u] = await Promise.all([
      supabase.from("mkt_ads").select("id,name,mkt_campaigns(name)"),
      supabase.from("lead_sources").select("name").order("created_at"),
      supabase.rpc("mkt_can_manage"),
    ]);
    setAds((a.data ?? []) as unknown as Ad[]);
    setSources((s.data ?? []).map((x) => x.name));
    setCanAdd(u.data === true);
    if (s.error) setError(s.error.message);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    const value = (name ?? "").trim();
    if (!value) return;
    const { error } = await supabase.from("lead_sources").insert({ name: value });
    if (error) return setError(error.message);
    setName(null); await load(); onChange("", value);
  };

  return (
    <div>
      <select aria-label="مصدر العميل" className={box} value={adId ? `ad:${adId}` : source ? `src:${source}` : ""}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "new") return setName("");
          onChange(v.startsWith("ad:") ? v.slice(3) : "", v.startsWith("src:") ? v.slice(4) : "");
        }}>
        <option value="">غير معروف</option>
        {ads.length > 0 && <optgroup label="إعلان ممول">{ads.map((a) => <option key={a.id} value={`ad:${a.id}`}>{a.mkt_campaigns?.name} ← {a.name}</option>)}</optgroup>}
        <optgroup label="مصادر أخرى">{sources.map((s) => <option key={s} value={`src:${s}`}>{s}</option>)}</optgroup>
        {canAdd && <option value="new">+ إضافة مصدر جديد</option>}
      </select>
      {name !== null && (
        <div className="flex gap-2 mt-2">
          <input className={box} placeholder="اسم المصدر" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" onClick={add} className="h-11 px-4 rounded-xl border border-[#D4AF37] text-[#D4AF37] text-xs font-bold cursor-pointer">إضافة</button>
        </div>
      )}
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  );
}

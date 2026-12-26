"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

type Campaign = { id: string; name: string; mkt_ads: { mkt_ad_spend: { spend: number }[] }[] };

export default function CampaignList({ version, onDeleted }: { version: unknown; onDeleted: () => void }) {
  const [list, setList] = useState<Campaign[]>([]);
  const [asking, setAsking] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("mkt_campaigns").select("id,name,mkt_ads(mkt_ad_spend(spend))").order("created_at", { ascending: false });
    if (error) setError(error.message);
    else setList(data as unknown as Campaign[]);
  }, []);
  useEffect(() => { void load(); }, [load, version]);

  const remove = async (id: string) => {
    setBusy(true); setError("");
    const { error } = await supabase.rpc("mkt_delete_campaign", { p_id: id });
    setBusy(false); setAsking("");
    if (error) return setError(`تعذّر الحذف: ${error.message}`);
    await load();
    onDeleted();
  };

  if (!list.length && !error) return null;
  return (
    <div className="md:col-span-2 border-t border-[#D4AF37]/20 pt-3">
      <p className="text-xs font-bold text-[#D4AF37]">الحملات المسجلة</p>
      {error && <p className="text-xs text-red-400 py-2">{error}</p>}
      {list.map((c) => {
        const total = c.mkt_ads.flatMap((a) => a.mkt_ad_spend).reduce((s, x) => s + Number(x.spend), 0);
        return (
          <div key={c.id} className="flex flex-wrap items-center gap-3 border-b border-white/5 py-2 text-xs">
            <span className="flex-1 font-bold">{c.name}</span>
            <span className="font-black text-[#D4AF37]" dir="ltr">{total.toLocaleString("en-US")}</span>
            {asking === c.id ? (
              <>
                <span className="w-full text-red-300">هيتمسح صرف وإعلانات الحملة نهائياً، والعملاء المربوطين هيتفك ربطهم بس.</span>
                <button type="button" disabled={busy} onClick={() => remove(c.id)} className="h-9 px-3 rounded-lg bg-red-500/20 border border-red-500/50 text-red-300 font-bold cursor-pointer">تأكيد الحذف</button>
                <button type="button" disabled={busy} onClick={() => setAsking("")} className="h-9 px-3 rounded-lg border border-[#D4AF37]/40 cursor-pointer">إلغاء</button>
              </>
            ) : (
              <button type="button" aria-label={`حذف ${c.name}`} onClick={() => setAsking(c.id)} className="h-9 w-9 grid place-items-center rounded-lg border border-red-500/40 text-red-400 cursor-pointer"><Trash2 size={15} /></button>
            )}
          </div>
        );
      })}
    </div>
  );
}

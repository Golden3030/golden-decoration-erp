"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { generateSequentialCode } from "@/lib/generateSequentialCode";
import { NumberField } from "@/components/marketing/Fields";

export type NewLead = { area: string; unitAddress: string; adId: string };
export const EMPTY_LEAD: NewLead = { area: "", unitAddress: "", adId: "" };
const box = "w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-[#F0E6D2] px-4 outline-none text-xs font-medium focus:border-[#D4AF37]";
const label = "block text-[#D4AF37] font-black mb-1.5 text-[10px]";

export default function NewLeadFields({ value, onChange }: { value: NewLead; onChange: (v: NewLead) => void }) {
  const [ads, setAds] = useState<any[]>([]);
  useEffect(() => { supabase.from("mkt_ads").select("id,name,mkt_campaigns(name)").then(({ data }) => setAds(data ?? [])); }, []);
  return (
    <>
      <div><span className={label}>مساحة الوحدة (م²)</span><NumberField label="المساحة" value={value.area} onChange={(area) => onChange({ ...value, area })} /></div>
      <label className="sm:col-span-2"><span className={label}>عنوان الوحدة / المشروع</span>
        <input className={box} value={value.unitAddress} onChange={(e) => onChange({ ...value, unitAddress: e.target.value })} /></label>
      {ads.length > 0 && <label><span className={label}>مصدر العميل (الإعلان)</span>
        <select className={box} value={value.adId} onChange={(e) => onChange({ ...value, adId: e.target.value })}>
          <option value="">مش من إعلان / غير معروف</option>
          {ads.map((a) => <option key={a.id} value={a.id}>{a.mkt_campaigns?.name} ← {a.name}</option>)}
        </select></label>}
    </>
  );
}

// بعد حفظ العميل: مشروع مبدئي بالمساحة والعنوان (السيلز يكمله في الـ CRM)، ومصدر الإعلان. بيرجّع رسالة لو حاجة ما اتحفظتش
export async function saveNewLead(customerCode: string, customerName: string, lead: NewLead): Promise<string> {
  if (!lead.area && !lead.unitAddress && !lead.adId) return "";
  const c = await supabase.from("customers").select("id,created_at").eq("customer_code", customerCode).single();
  if (c.error) return c.error.message;
  const errors: string[] = [];
  if (lead.area || lead.unitAddress) {
    const { error } = await supabase.from("projects").insert({
      customer_id: c.data.id, project_name: `مشروع العميل ${customerName}`, project_code: await generateSequentialCode("projects", "project_code", "P"),
      area: Number(lead.area || 0), unit_address: lead.unitAddress, unit_type: "شقة", status: "pending",
    });
    if (error) errors.push(`المشروع: ${error.message}`);
  }
  if (lead.adId) {
    const { error } = await supabase.from("mkt_lead_profiles").insert({ customer_id: c.data.id, ad_id: lead.adId, lead_at: c.data.created_at });
    if (error) errors.push(`مصدر العميل: ${error.message}`);
  }
  return errors.join("\n");
}

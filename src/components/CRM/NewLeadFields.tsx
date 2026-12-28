"use client";

import React from "react";
import SourceSelect from "@/components/marketing/SourceSelect";
import { supabase } from "@/lib/supabaseClient";
import { generateSequentialCode } from "@/lib/generateSequentialCode";
import { NumberField } from "@/components/marketing/Fields";

export type NewLead = { area: string; unitAddress: string; adId: string; source: string };
export const EMPTY_LEAD: NewLead = { area: "", unitAddress: "", adId: "", source: "" };
const box = "w-full h-11 rounded-xl bg-[#020B1C] border border-[#D4AF37]/20 text-[#F0E6D2] px-4 outline-none text-xs font-medium focus:border-[#D4AF37]";
const label = "block text-[#D4AF37] font-black mb-1.5 text-[10px]";

export default function NewLeadFields({ value, onChange }: { value: NewLead; onChange: (v: NewLead) => void }) {
  return (
    <>
      <div><span className={label}>مساحة الوحدة (م²)</span><NumberField label="المساحة" value={value.area} onChange={(area) => onChange({ ...value, area })} /></div>
      <label className="sm:col-span-2"><span className={label}>عنوان الوحدة / المشروع</span>
        <input className={box} value={value.unitAddress} onChange={(e) => onChange({ ...value, unitAddress: e.target.value })} /></label>
      <div><span className={label}>مصدر العميل</span>
        <SourceSelect adId={value.adId} source={value.source} onChange={(adId, source) => onChange({ ...value, adId, source })} /></div>
    </>
  );
}

// بعد حفظ العميل: مشروع مبدئي بالمساحة والعنوان (السيلز يكمله في الـ CRM)، ومصدر الإعلان. بيرجّع رسالة لو حاجة ما اتحفظتش
export async function saveNewLead(customerCode: string, customerName: string, lead: NewLead): Promise<string> {
  if (!lead.area && !lead.unitAddress && !lead.adId && !lead.source) return "";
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
  if (lead.adId || lead.source) {
    const { error } = await supabase.from("mkt_lead_profiles").insert({ customer_id: c.data.id, ad_id: lead.adId || null, source: lead.source || null, lead_at: c.data.created_at });
    if (error) errors.push(`مصدر العميل: ${error.message}`);
  }
  return errors.join("\n");
}

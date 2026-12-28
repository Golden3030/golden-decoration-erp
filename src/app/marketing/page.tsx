"use client";

import React, { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabaseClient";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import AdReport from "@/components/marketing/AdReport";
import Link from "next/link";
import AdLinks from "@/components/marketing/AdLinks";
import ImportLeadsModal from "@/components/CRM/ImportLeadsModal";
import SourceSelect from "@/components/marketing/SourceSelect";
import CampaignList from "@/components/marketing/CampaignList";
import { DateField, NumberField } from "@/components/marketing/Fields";
import { parseSpendRows, type SpendRow } from "@/lib/marketing";

type Ad = { id: string; name: string; mkt_campaigns: { name: string } | null };
type Customer = { id: string; name: string; mobile: string; created_at: string };
type Form = Record<string, string | boolean>;

const box = "w-full h-10 rounded-xl bg-[#020B1C] border border-[#D4AF37]/25 text-[#F0E6D2] px-3 text-xs";
const btn = "h-10 px-4 rounded-xl border border-[#D4AF37] text-[#D4AF37] text-xs font-bold disabled:opacity-40";

async function saveSpend(rows: SpendRow[]) {
  for (const name of new Set(rows.map((r) => r.campaign))) {
    const c = await supabase.from("mkt_campaigns").upsert({ name }, { onConflict: "name" }).select("id").single();
    if (c.error) throw c.error;
    const mine = rows.filter((r) => r.campaign === name);
    const a = await supabase.from("mkt_ads").upsert([...new Set(mine.map((r) => r.ad))].map((ad) => ({ campaign_id: c.data.id, name: ad })), { onConflict: "campaign_id,name" }).select("id,name");
    if (a.error) throw a.error;
    const ids = new Map(a.data.map((x) => [x.name, x.id]));
    const s = await supabase.from("mkt_ad_spend").upsert(mine.map((r) => ({ ad_id: ids.get(r.ad), day: r.day, spend: r.spend, impressions: r.impressions, clicks: r.clicks })), { onConflict: "ad_id,day" });
    if (s.error) throw s.error;
  }
}

export default function MarketingPage() {
  const [tab, setTab] = useState<"spend" | "leads" | "report">("spend");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [ads, setAds] = useState<Ad[]>([]);
  const [manual, setManual] = useState({ campaign: "", ad: "", day: "", spend: "" });
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Customer[]>([]);
  const [lead, setLead] = useState<Customer | null>(null);
  const [form, setForm] = useState<Form>({});

  const loadAds = useCallback(async () => {
    const { data, error } = await supabase.from("mkt_ads").select("id,name,mkt_campaigns(name)").order("created_at", { ascending: false });
    if (error) setMsg(`تعذّر التحميل: ${error.message}`);
    else setAds(data as unknown as Ad[]);
  }, []);
  useEffect(() => { void loadAds(); }, [loadAds]);

  const run = async (job: () => Promise<string>) => {
    setBusy(true); setMsg("");
    try { setMsg(await job()); } catch (e) { setMsg(`خطأ: ${(e as { message?: string }).message ?? "غير معروف"}`); }
    setBusy(false);
  };

  const importFile = (file: File) => run(async () => {
    const wb = file.name.toLowerCase().endsWith(".csv")
      ? XLSX.read(await file.text(), { type: "string", raw: true })
      : XLSX.read(await file.arrayBuffer(), { type: "array" });
    const { rows, errors } = parseSpendRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "", raw: false }));
    if (errors.length) return `الملف ما اتحفظش. ${errors.slice(0, 3).join(" | ")}`;
    if (!rows.length) return "الملف مافيهوش صفوف.";
    await saveSpend(rows); await loadAds();
    return `تم حفظ ${rows.length} صف (إعادة الاستيراد بتحدّث ومابتكررش).`;
  });

  const addManual = () => run(async () => {
    const { rows, errors } = parseSpendRows([{ "Campaign name": manual.campaign, "Ad name": manual.ad, Day: manual.day, "Amount spent (EGP)": manual.spend }]);
    if (errors.length || !rows.length || !manual.spend) return "اكتب الحملة والإعلان واليوم والمبلغ.";
    if (rows[0].day > new Date().toLocaleDateString("en-CA")) return "تاريخ الصرف في المستقبل، راجع اليوم والسنة.";
    const ad = ads.find((a) => a.name === rows[0].ad && a.mkt_campaigns?.name === rows[0].campaign);
    if (ad) {
      // ماتمسحش الظهور والنقرات المستوردة لنفس اليوم
      const old = await supabase.from("mkt_ad_spend").select("impressions,clicks").eq("ad_id", ad.id).eq("day", rows[0].day).maybeSingle();
      if (old.error) throw old.error;
      Object.assign(rows[0], old.data ?? {});
    }
    await saveSpend(rows); await loadAds();
    return "تم حفظ الصرف.";
  });

  const search = () => run(async () => {
    const q = query.replace(/[,()%]/g, " ").trim();
    const { data, error } = await supabase.from("customers").select("id,name,mobile,created_at").or(`name.ilike.%${q}%,mobile.ilike.%${q}%`).order("created_at", { ascending: false }).limit(10);
    if (error) throw error;
    setFound(data); setLead(null);
    return data.length ? "" : "مفيش عميل بالاسم أو الرقم ده.";
  });

  const openLead = (c: Customer) => run(async () => {
    const { data, error } = await supabase.from("mkt_lead_profiles").select("ad_id,source").eq("customer_id", c.id).maybeSingle();
    if (error) throw error;
    setForm({ ad_id: String(data?.ad_id ?? ""), source: String(data?.source ?? ""), exists: !!data }); setLead(c);
    return "";
  });

  const saveLead = () => run(async () => {
    if (!lead) return "";
    const ad_id = form.ad_id || null;
    const { error } = form.exists
      ? await supabase.from("mkt_lead_profiles").update({ ad_id, source: form.source || null }).eq("customer_id", lead.id)
      : await supabase.from("mkt_lead_profiles").insert({ customer_id: lead.id, ad_id, source: form.source || null, lead_at: lead.created_at });
    if (error) throw error;
    setForm((f) => ({ ...f, exists: true }));
    return "تم حفظ مصدر العميل.";
  });

  return (
    <main dir="rtl" className="min-h-screen bg-[#020B1C] text-[#F0E6D2] relative font-alexandria">
      <Sidebar />
      <section className="w-full lg:pr-sidebar min-h-screen flex flex-col relative">
        <Header />
        <div className="w-full max-w-6xl mx-auto p-4 lg:p-8 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-black text-[#D4AF37]">بيانات الإعلانات</h1>
        <Link href="/customer-requests" className={`${btn} inline-flex items-center`}>طلبات العملاء</Link>
      </div>
      <SegmentedTabs options={[{ key: "spend", label: "الصرف" }, { key: "leads", label: "مصدر العملاء" }, { key: "report", label: "التقييم" }]} value={tab} onChange={(k) => { setTab(k); setMsg(""); }} />
      {msg && <p className="text-xs border border-[#D4AF37]/30 rounded-xl p-3">{msg}</p>}

      {tab === "report" ? <AdReport /> : tab === "spend" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
          <label className="block text-xs md:col-span-2">ملف Meta (CSV أو Excel) بالأيام وعلى مستوى الإعلان
            <input type="file" accept=".csv,.xlsx" disabled={busy} className={`${box} py-2`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
          </label>
          <p className="text-xs text-[#D4AF37] pt-2 md:col-span-2">إدخال يدوي</p>
          {([["campaign", "اسم الحملة"], ["ad", "اسم الإعلان"]] as const).map(([k, label]) => (
            <input key={k} aria-label={label} placeholder={label} className={box} value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} />
          ))}
          <DateField value={manual.day} onChange={(day) => setManual((m) => ({ ...m, day }))} />
          <NumberField label="المبلغ بالجنيه" value={manual.spend} onChange={(v) => setManual((m) => ({ ...m, spend: v }))} />
          <button className={btn} disabled={busy} onClick={addManual}>حفظ الصرف</button>
          <AdLinks ads={ads} />
          <CampaignList version={ads} onDeleted={() => { setMsg("تم حذف الحملة."); void loadAds(); }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
          <button className={`${btn} md:col-span-2`} onClick={() => setImporting(true)}>استيراد ملف الليدز (العملاء + إعلان كل عميل)</button>
          <ImportLeadsModal isOpen={importing} onClose={() => setImporting(false)} onImportSuccess={() => void loadAds()} />
          <div className="flex gap-2 md:col-span-2">
            <input className={box} placeholder="اسم العميل أو الموبايل" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className={btn} disabled={busy} onClick={search}>بحث</button>
          </div>
          {!lead && found.map((c) => <button key={c.id} className={`${box} text-right`} onClick={() => openLead(c)}>{c.name} · {c.mobile}</button>)}
          {lead && (
            <>
              <p className="text-xs font-bold text-[#D4AF37] md:col-span-2">{lead.name}</p>
              <div className="md:col-span-2">
                <SourceSelect key={lead.id} adId={String(form.ad_id)} source={String(form.source)} onChange={(ad_id, source) => setForm((f) => ({ ...f, ad_id, source }))} />
              </div>
              <p className="text-xs text-gray-400">التأهيل والمتابعة والمعاينة من كارت العميل في الـ CRM.</p>
              <button className={btn} disabled={busy} onClick={saveLead}>حفظ</button>
            </>
          )}
        </div>
      )}
        </div>
      </section>
    </main>
  );
}

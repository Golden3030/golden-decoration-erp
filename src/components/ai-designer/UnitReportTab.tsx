"use client";

// تبويب «التقرير»: تقرير الوحدة بالفراغات المعتمدة، ويتطبع أو يتحفظ PDF من المتصفح (A4).
import LoadingScreen from "@/components/ai-designer/LoadingScreen";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import { Card } from "./fields";
import { DesignApiError } from "@/lib/designProjectsApi";
import type { DesignProjectRow } from "@/lib/designProjectsLogic";
import { designImageUrl } from "@/lib/designImagesApi";
import { listSpaces } from "@/lib/designSpacesApi";
import { ERRORS } from "@/lib/designerLabels";
import type { SpaceRow } from "@/lib/spaceBrief";
import { buildUnitReport, type UnitReport } from "@/lib/unitReport";

// التقرير بيترسم نسخة تانية تحت body مباشرة عشان يتقسم على صفحات صح، وباقي الشاشة بتختفي وقت الطباعة
const PRINT_CSS = `
#unit-report-print { display: none; }
@media print {
  @page { size: A4 portrait; margin: 0; }
  html, body { background: #fff !important; }
  body > *:not(#unit-report-print) { display: none !important; }
  #unit-report-print { display: block; }
  #unit-report-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  #unit-report-print .report-page { min-height: 296mm; break-after: page; }
  #unit-report-print .report-page:last-child { break-after: auto; }
  #unit-report-print tr, #unit-report-print li { break-inside: avoid; }
}`;

const NAVY = "#07132a";

// صفحة داخلية: ترويسة بالشعار وعنوان القسم، وتذييل ثابت
function Page({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="report-page flex flex-col bg-white border-b-8 border-[#D4AF37]">
      <header className="flex items-center justify-between gap-3 px-8 py-4 text-white" style={{ backgroundColor: NAVY }}>
        <div>
          <h3 className="text-base font-black text-[#D4AF37]">{title}</h3>
          {sub && <p className="text-[11px] text-white/80">{sub}</p>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Golden Decoration" className="h-10 w-auto" />
      </header>
      <div className="flex-1 px-8 py-4 space-y-3">{children}</div>
      <footer className="flex justify-between px-8 py-3 text-[9px] text-[#8a7c63] border-t border-[#eee6d6]">
        <span dir="ltr">GOLDEN DECORATION · ART IN EVERY SPACE</span>
        <span>تقرير تصميم داخلي</span>
      </footer>
    </section>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <h4 className="text-sm font-black border-r-4 border-[#D4AF37] pr-2">{children}</h4>;

export function ReportBody({ report, date }: { report: UnitReport; date: string }) {
  const info = (label: string) => report.info.find(([k]) => k === label)?.[1];
  return (
    <div dir="rtl" className="bg-white text-[#1d1a15] text-right">
      <section className="report-page flex flex-col text-white" style={{ backgroundColor: NAVY }}>
        <div className="flex flex-col items-center gap-3 px-8 pt-12 pb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Golden Decoration" className="h-24 w-auto" />
          <p dir="ltr" className="text-[10px] tracking-[0.4em] text-[#D4AF37]">ART IN EVERY SPACE</p>
          <h2 className="text-3xl font-black mt-4">ملف التصميم الداخلي</h2>
          <p className="text-lg text-[#D4AF37] font-bold">{info("المشروع")}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={designImageUrl((report.spaces.find((x) => !x.board) ?? report.spaces[0]).imagePath)} alt="غلاف التقرير" className="w-full h-[120mm] object-cover object-center border-y-4 border-[#D4AF37]" />
        <div className="flex-1 flex items-end justify-between gap-4 px-8 py-8 text-xs">
          <div><p className="text-white/60">مقدم إلى</p><p className="text-base font-black">{info("العميل") ?? "العميل"}</p></div>
          <div className="text-left"><p className="text-white/60">تاريخ الإصدار</p><p className="text-base font-black">{date}</p></div>
        </div>
      </section>

      <Page title="ملخص المشروع" sub={report.approvalText}>
        <Heading>بيانات المشروع</Heading>
        <table className="w-full text-xs">
          <tbody>
            {report.info.map(([k, v]) => (
              <tr key={k} className="border-b border-[#eee6d6]"><th className="py-2 text-right w-40 text-[#8a7c63]">{k}</th><td className="font-bold">{v}</td></tr>
            ))}
          </tbody>
        </table>
        <Heading>الفراغات</Heading>
        <table className="w-full text-xs">
          <thead className="text-white" style={{ backgroundColor: NAVY }}><tr><th className="p-2 text-right">#</th><th className="p-2 text-right">الفراغ</th><th className="p-2 text-right">النوع</th><th className="p-2 text-right">المقاسات</th></tr></thead>
          <tbody>
            {report.spaces.map((s, i) => (
              <tr key={s.id} className="border-b border-[#eee6d6]"><td className="p-2">{i + 1}</td><td className="p-2 font-bold">{s.name}</td><td className="p-2">{s.typeLabel}</td><td className="p-2">{s.dims ?? "غير محدد"}</td></tr>
            ))}
          </tbody>
        </table>
        {report.pending.length > 0 && <p className="text-[11px] font-bold text-[#9a3412]">غير داخلة في التقرير (لسه ما اتعتمدتش): {report.pending.join("، ")}</p>}
      </Page>

      {report.palette.length > 0 && (
        <Page title="لوحة الألوان" sub="درجات دهان الوحدة وأكوادها">
          <ul className="grid grid-cols-3 gap-4">
            {report.palette.map((c) => (
              <li key={c.code + c.hex} className="border border-[#eee6d6] rounded-xl overflow-hidden">
                <div className="h-28" style={{ backgroundColor: c.hex }} />
                <div className="p-2 text-[11px] space-y-0.5">
                  <p className="font-black">{c.name}</p>
                  <p dir="ltr" className="text-right text-[#8a7c63]">{c.code} · {c.hex}</p>
                  <p>{c.usedIn.join("، ")}</p>
                </div>
              </li>
            ))}
          </ul>
        </Page>
      )}

      {report.spaces.flatMap((s) => [
        s.board && (
          <section key={s.id + "-board"} className="report-page flex items-center justify-center bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={designImageUrl(s.imagePath)} alt={`لوحة ${s.name}`} className="w-full max-h-[292mm] object-contain" />
          </section>
        ),
        <Page key={s.id} title={s.name} sub={[s.typeLabel, s.dims, s.kelvin === null ? null : `إضاءة ${s.kelvin}K`].filter(Boolean).join(" · ")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {!s.board && <img src={designImageUrl(s.imagePath)} alt={`تصور ${s.name}`} className="w-full h-[88mm] object-contain bg-[#f7f4ee] rounded-xl" />}
          <Heading>الخامات والألوان المعتمدة</Heading>
          <table className="w-full text-xs">
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.key} className="border-b border-[#eee6d6]">
                  <td className="py-1 w-14">
                    {r.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={designImageUrl(r.image.path)} alt={r.title} className="h-7 w-12 rounded object-cover" />
                    ) : (
                      <span className="block h-7 w-12 rounded border border-black/10" style={{ backgroundColor: r.swatchHex ?? "#f1ece0" }} />
                    )}
                  </td>
                  <th className="text-right w-32">{r.title}</th>
                  <td>{r.text}</td>
                  <td className="w-20 text-left text-[#8a7c63]" dir="ltr">{r.swatchHex}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.notes && <p className="text-xs rounded-xl bg-[#f7f4ee] p-3"><b>ملاحظات التنفيذ:</b> {s.notes}</p>}
        </Page>,
      ])}

      <Page title="الاعتماد" sub={report.approvalText}>
        <ul className="list-disc pr-4 space-y-2 text-xs">
          <li>الصور تصورات تصميمية وليست رسومات تنفيذية معتمدة.</li>
          <li>درجات الألوان على الشاشة والطباعة تقريبية، وتُراجع على عينة فعلية قبل التنفيذ.</li>
          <li>المقاسات تُراجع على الطبيعة قبل توريد الخامات.</li>
        </ul>
        <div className="grid grid-cols-2 gap-8 pt-16 text-xs font-bold">
          {["اعتماد العميل", "عن Golden Decoration"].map((who) => (
            <div key={who} className="space-y-8"><p>{who}</p><p className="border-t border-[#1d1a15] pt-1">الاسم والتوقيع والتاريخ</p></div>
          ))}
        </div>
      </Page>
    </div>
  );
}

export default function UnitReportTab({ project }: { project: DesignProjectRow }) {
  const [spaces, setSpaces] = useState<SpaceRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listSpaces(project.id)
      .then((rows) => { if (!cancelled) setSpaces(rows); })
      .catch((e) => { if (!cancelled) { setSpaces([]); setError(e instanceof DesignApiError ? e.message : ERRORS.generic); } });
    return () => { cancelled = true; };
  }, [project.id]);

  if (spaces === null) return <LoadingScreen label="جاري تجهيز التقرير..." />;
  if (error) return <p className="text-xs font-bold text-rose-400 p-4">{error}</p>;

  const report = buildUnitReport(project, spaces);
  if (report.spaces.length === 0) {
    return <Card title="التقرير"><p className="text-xs text-[#F0E6D2]">التقرير بيظهر بعد اعتماد فراغ واحد على الأقل من «تصميم الوحدة».</p></Card>;
  }
  const date = new Date().toLocaleDateString("ar-EG");

  return (
    <div className="space-y-3">
      <style>{PRINT_CSS}</style>
      <GoldButton size="fill" onClick={() => window.print()}><Printer size={14} /> طباعة التقرير / حفظ PDF</GoldButton>
      <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/50"><ReportBody report={report} date={date} /></div>
      {createPortal(<div id="unit-report-print"><ReportBody report={report} date={date} /></div>, document.body)}
    </div>
  );
}

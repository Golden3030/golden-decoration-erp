"use client";

// تبويب «التقرير»: تقرير الوحدة بالفراغات المعتمدة، ويتطبع أو يتحفظ PDF من المتصفح (A4).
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
  @page { size: A4 portrait; margin: 10mm; }
  html, body { background: #fff !important; }
  body > *:not(#unit-report-print) { display: none !important; }
  #unit-report-print { display: block; }
  #unit-report-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  #unit-report-print section { break-before: page; }
  #unit-report-print tr, #unit-report-print li { break-inside: avoid; }
}`;

function ReportBody({ report, date }: { report: UnitReport; date: string }) {
  return (
    <div dir="rtl" className="bg-white text-[#1d1a15] text-right p-4 space-y-4">
      <header className="flex items-center justify-between gap-3 border-b-2 border-[#D4AF37] pb-3">
        <div>
          <h2 className="text-lg font-black">تقرير تصميم الوحدة</h2>
          <p className="text-[11px] text-[#6b5d44]">تاريخ الإصدار: {date}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Golden Decoration" className="h-12 w-auto" />
      </header>
      <table className="w-full text-xs">
        <tbody>
          {[...report.info, ["حالة الاعتماد", report.approvalText]].map(([k, v]) => (
            <tr key={k} className="border-b border-[#eee6d6]"><th className="py-1 text-right w-32 text-[#6b5d44]">{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>
      {report.pending.length > 0 && <p className="text-xs font-bold text-[#9a3412]">غير داخلة في التقرير (لسه ما اتعتمدتش): {report.pending.join("، ")}</p>}
      {report.palette.length > 0 && (
        <div>
          <h3 className="text-sm font-black mb-2">لوحة الألوان</h3>
          <ul className="grid grid-cols-2 gap-2">
            {report.palette.map((c) => (
              <li key={c.code + c.hex} className="flex items-center gap-2 border border-[#eee6d6] rounded-lg p-2">
                <span className="h-9 w-9 rounded-md border border-black/10 shrink-0" style={{ backgroundColor: c.hex }} />
                <span className="text-[11px]"><b>{c.name}</b> <span dir="ltr">{c.code} · {c.hex}</span><br />{c.usedIn.join("، ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {report.spaces.map((s) => (
        <section key={s.id} className="space-y-2 pt-3 border-t-2 border-[#D4AF37]">
          <h3 className="text-sm font-black">{s.name} <span className="font-normal text-[#6b5d44]">({s.typeLabel}{s.dims ? `، ${s.dims}` : ""})</span></h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={designImageUrl(s.imagePath)} alt={`تصور ${s.name}`} className="w-full max-h-[120mm] object-contain" />
          <table className="w-full text-xs">
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.key} className="border-b border-[#eee6d6]">
                  <th className="py-1 text-right w-32">{r.title}</th>
                  <td>{r.text}</td>
                  <td className="w-24 text-left" dir="ltr">
                    {r.swatchHex && <span className="inline-flex items-center gap-1">{r.swatchHex}<span className="h-4 w-4 rounded border border-black/10" style={{ backgroundColor: r.swatchHex }} /></span>}
                  </td>
                </tr>
              ))}
              {s.kelvin !== null && <tr><th className="py-1 text-right">درجة الإضاءة</th><td>{s.kelvin}K</td><td /></tr>}
            </tbody>
          </table>
          {s.notes && <p className="text-xs"><b>ملاحظات التنفيذ:</b> {s.notes}</p>}
        </section>
      ))}
      <footer className="border-t border-[#eee6d6] pt-3 space-y-4 text-[11px]">
        <p className="text-[#6b5d44]">الصور تصورات تصميمية وليست رسومات تنفيذية معتمدة، ودرجات الألوان على الشاشة والطباعة تقريبية.</p>
        <p className="font-bold">اعتماد العميل: ........................ التوقيع: ........................ التاريخ: ........................</p>
      </footer>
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

  if (spaces === null) return <p className="text-xs text-gray-400 p-4">جاري التحميل...</p>;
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

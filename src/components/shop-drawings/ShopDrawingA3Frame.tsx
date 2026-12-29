"use client";

import React, { useEffect, useRef, useState } from "react";
import { Printer, Download } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import CadSheet from "./CadSheet";
import DecorViewer from "./DecorViewer";
import CadViewer, { type DrawTool } from "./CadViewer";
import { KIND_LABELS, type CadElement } from "@/lib/cadTypes";
import { ELEC, glyph } from "@/lib/sheetElectrical";
import { PIPE_STYLE, PLUMB, plumbGlyph } from "@/lib/sheetPlumbing";
import { ALL_MEP, SHEET_NUMBERS } from "@/lib/sheetMep";
import { CEILING_DETAILS, ceilingDetailsSvg } from "@/lib/sheetDetails";
import { buildSheetSvg, downloadPng, renderPng, printSheets, toDataUrl } from "@/lib/sheetExport";

interface TableDef {
  widths?: number[];
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

interface Props {
  drawingCode: string;
  drawingTitleAr: string;
  drawingTitleEn: string;
  projectName: string;
  clientName: string;
  unitCode: string;
  unitArea?: string | number;
  unitComponents?: string;
  titleBlockProject?: string;
  titleBlockBlock?: string;
  titleBlockModel?: string;
  titleBlockOwner?: string;
  revision?: string;
  dateStr?: string;
  imageSrc?: string | null;
  notes?: string;
  tables?: TableDef[];
  onDeleteRow?: (tableIndex: number, rowIndex: number) => void;
  interactiveViewer?: boolean;
  elements?: CadElement[];
  underlay?: CadElement[];
  highlightId?: string | null;
  approved?: boolean;
  metersPerWidth?: number | null;
  exportNotes?: string[];
  extraPages?: { svg: string; heading: string; tables?: TableDef[]; notes?: string[]; sections?: { title: string; lines: string[] }[]; scaleText?: string; number?: string; planW?: number; legend?: { label: string; code?: string; color?: string; dashed?: boolean }[]; unitId?: string; tab?: string }[];
  activeUnit?: CadElement;
  onUnitData?: (id: string, data: Record<string, string>) => void;
  dimActive?: boolean;
  onDimTool?: () => void;
  onDriveSave?: (file: Blob, name: string) => Promise<void>; // واجهات الحوائط والديكور
  sheetNumber?: string;
  drawing?: DrawTool | null;
  onDraw?: (points: CadElement["points"]) => void;
  onSize?: (size: { w: number; h: number }) => void;
}

// عينة صغيرة لمفتاح الرموز بنفس شكل العنصر على اللوحة
function LegendSwatch({ element }: { element: CadElement }) {
  const p = (x: number, y: number) => ({ x, y });
  const points =
    element.type === "furniture" || element.type === "zone" ? [p(100, 150), p(900, 850)]
    : element.type === "symbol" || element.type === "label" ? [p(500, 500)]
    : element.type === "opening" && element.kind === "door" ? [p(300, 900), p(640, 900)]
    : [p(60, 500), p(940, 500)];
  return (
    <CadSheet
      imageSrc=""
      width={40}
      height={20}
      unit={0.5}
      elements={[{ ...element, points, text: undefined, thickness: 30, cols: 3, rows: 2, rotation: 0 }]}
      viewBox={{ x: 0, y: 0, w: 40, h: 20 }}
      className="w-8 h-4"
    />
  );
}

export default function ShopDrawingA3Frame({
  drawingCode,
  drawingTitleAr,
  drawingTitleEn,
  projectName,
  clientName,
  unitCode,
  unitArea,
  unitComponents,
  titleBlockProject,
  titleBlockBlock,
  titleBlockModel,
  titleBlockOwner,
  revision = "01",
  dateStr = new Date().toLocaleDateString("en-GB"),
  imageSrc,
  notes,
  tables = [],
  onDeleteRow,
  interactiveViewer = true,
  elements = [],
  underlay = [],
  highlightId,
  approved = false,
  metersPerWidth,
  exportNotes = [],
  extraPages = [],
  activeUnit,
  onUnitData,
  dimActive,
  onDimTool,
  onDriveSave,
  sheetNumber,
  drawing,
  onDraw,
  onSize
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);

  const kinds = Array.from(new Set(elements.filter((e) => KIND_LABELS[e.kind] && !["GD-ELC-01", "GD-PLM-01", "GD-HVC-01", "GD-GYP-01", "GD-FLR-01", "GD-WAL-01", "GD-ELV-01"].includes(drawingCode)).map((e) => e.kind)));
  const [planSize, setPlanSize] = useState<{ w: number; h: number } | null>(null);
  const [variant, setVariant] = useState("modified");
  const [exporting, setExporting] = useState(false);
  const sheetsRef = useRef<HTMLDivElement>(null);
  const isArc = drawingCode === "GD-ARC-00";

  // النهائي: الهدم يُمحى أولاً، ثم الحوائط الجديدة، ثم الفتحات
  const order = (e: CadElement) => (e.type === "opening" ? 2 : e.kind === "new" ? 1 : 0);
  const finalPlan = elements.filter((e) => e.type === "wall" || e.type === "opening").sort((a, b) => order(a) - order(b));

  const VARIANTS = [
    { key: "original", title: "المسقط الأساسي (كما استلم من العميل)", suffix: "01-الأساسي" },
    { key: "modified", title: isArc ? "مسقط التعديل المعماري (هدم وبناء)" : drawingTitleAr, suffix: "02-المعدل" },
    { key: "final", title: "المسقط المعماري النهائي بعد التعديل", suffix: "03-النهائي" }
  ];

  const isDecor = drawingCode === "GD-ELV-01";
  const [decorLogo, setDecorLogo] = useState<string | null>(null);
  const [allUnits, setAllUnits] = useState(false);
  const unitPages = extraPages.filter((x) => x.unitId === activeUnit?.id);
  useEffect(() => {
    if (isDecor) toDataUrl("/logo.png").then(setDecorLogo).catch(() => setDecorLogo(null));
  }, [isDecor]);
  const decorSheet = (page: NonNullable<typeof extraPages>[number], logo: string | null, i: number) => ({
    suffix: `details-${i + 1}`,
    svg: buildSheetSvg({
      planSvg: page.svg, logo, heading: page.heading, drawingNo: page.number || drawingCode,
      project: titleBlockProject || projectName, owner: titleBlockOwner || clientName,
      block: titleBlockBlock || "", model: titleBlockModel || "", revision,
      tables: page.tables || [], notes: page.notes || [], sections: page.sections, scaleText: page.scaleText,
      legend: page.legend || [], planW: page.planW || 274, planH: 236, noNorth: true, approved
    })
  });

  const buildSheets = async () => {
    if (isDecor) {
      if (!extraPages.length) throw new Error("أضف وحدة ديكور أولاً.");
      const logo = await toDataUrl("/logo.png").catch(() => null);
      return (allUnits ? extraPages : unitPages).map((page, i) => decorSheet(page, logo, i));
    }
    if (!imageSrc || !planSize) throw new Error("انتظر تحميل المسقط أولاً.");
    const picked = !isArc ? [VARIANTS[1]] : variant === "all" ? VARIANTS : VARIANTS.filter((v) => v.key === variant);
    const plan = await toDataUrl(imageSrc);
    const logo = await toDataUrl("/logo.png").catch(() => null);
    const legend = [
      { kind: "demolition", label: "حوائط مطلوب هدمها", color: "#dc2626", dashed: true },
      { kind: "new", label: "حوائط جديدة", color: "#15803d" },
      { kind: "door", label: "أبواب مستحدثة / معدلة", color: "#c026d3" },
      { kind: "window", label: "شبابيك مستحدثة / معدلة", color: "#c026d3" }
    ];
    const equipmentLegend = [
      { code: "AC", label: "تكييف سبليت - وحدة داخلية" },
      { code: "TV", label: "تلفزيون معلق" },
      { code: "WH", label: "سخان فوري" },
      { code: "EF", label: "شفاط حمام" },
      { label: "سقف فلات مع إضاءة مخفية", color: "#c026d3", dashed: true },
      { label: "سقف فلات", color: "#0891b2", dashed: true },
      { label: "بيت نور", color: "#ca8a04", dashed: true }
    ];
    const english: Record<string, string> = {
      "GD-FUR-01": "FURNITURE LAYOUT PLAN",
      "GD-ELC-01": "ELECTRICAL & LIGHTING PLAN",
      "GD-PLM-01": "PLUMBING PLAN",
      "GD-HVC-01": "AIR CONDITIONING & REFRIGERANT PIPING PLAN",
      "GD-GYP-01": "GYPSUM BOARD CEILING EXECUTION DRAWING",
      "GD-FLR-01": "FLOOR TILE SETTING-OUT PLAN",
      "GD-WAL-01": "WALL TILE SETTING-OUT PLAN",
      "GD-ELV-01": "WALL DECOR & JOINERY PLAN",
      "GD-EQP-01": "EQUIPMENT & CEILING COORDINATION PLAN"
    };
    const sheets = picked.map((v) => {
      const node = sheetsRef.current?.querySelector(`[data-variant="${v.key}"] svg`);
      if (!node) throw new Error("تعذر تجهيز الرسم.");
      const svg = node.cloneNode(true) as SVGSVGElement;
      svg.querySelector("image")?.setAttribute("href", plan);
      const sheetTables = v.key === "modified" ? tables.filter((t) => t.rows.length) : [];
      const area = (kind: string) =>
        (sheetTables[0]?.rows || []).filter((r) => String(r[0]).includes(kind)).reduce((sum, r) => sum + (Number(r[4]) || 0), 0);
      const totals = [["هدم", "إجمالي الهدم"], ["بناء", "إجمالي البناء"]]
        .filter(([kind]) => isArc && area(kind) > 0)
        .map(([kind, label]) => `${label}: ${area(kind).toFixed(2)} م²`);
      return {
        suffix: v.suffix,
        svg: buildSheetSvg({
          planSvg: new XMLSerializer().serializeToString(svg),
          logo,
          heading: english[drawingCode] || v.title,
          drawingNo: isArc ? `${sheetNumber || drawingCode} / ${v.suffix.slice(0, 2)}` : sheetNumber || SHEET_NUMBERS[drawingCode] || drawingCode,
          project: titleBlockProject || projectName,
          owner: titleBlockOwner || clientName,
          block: titleBlockBlock || "",
          model: titleBlockModel || "",
          revision,
          tables: sheetTables,
          notes: [...totals, ...exportNotes],
          legend: isArc && v.key === "modified"
            ? legend.filter((l) => elements.some((e) => e.kind === l.kind))
            : drawingCode === "GD-EQP-01" ? equipmentLegend
            : drawingCode === "GD-ELC-01"
            ? Object.keys(ELEC)
                .filter((k) => elements.some((e) => e.kind === k))
                .map((k) => (k === "el_led" ? { label: ELEC[k].label, color: "#ca8a04", dashed: true } : { label: ELEC[k].label, glyph: glyph(k, 1.5) }))
            : drawingCode === "GD-PLM-01"
            ? Object.keys(PLUMB)
                .filter((k) => elements.some((e) => e.kind === k))
                .map((k) => (PIPE_STYLE[k] ? { label: PLUMB[k].label, color: PIPE_STYLE[k].color, dashed: PIPE_STYLE[k].dash } : { label: PLUMB[k].label, glyph: plumbGlyph(k, 1.6) }))
            : ["GD-HVC-01", "GD-GYP-01", "GD-FLR-01", "GD-WAL-01"].includes(drawingCode)
            ? [...(drawingCode === "GD-GYP-01" ? [{ label: "هيكل معدني فرعي ورئيسي", color: "#64748b", dashed: true }, { label: "نقطة تعليق", code: "+" }] : []), ...Object.keys(ALL_MEP)
                .filter((k) => elements.some((e) => e.kind === k))
                .map((k) => (ALL_MEP[k].shape === "point" || ALL_MEP[k].shape === "box"
                  ? { label: ALL_MEP[k].label, code: ALL_MEP[k].code }
                  : { label: ALL_MEP[k].label, color: ALL_MEP[k].color, dashed: ALL_MEP[k].dash }))]
            : [],
          metersPerWidth: metersPerWidth || undefined,
          planW: planSize.w,
          planH: planSize.h,
          approved
        })
      };
    });
    // صفحة مستقلة لقطاعات وتفاصيل الجبس بورد (بدون ضغطها داخل المسقط)
    if (drawingCode === "GD-GYP-01") {
      const materialRows = tables.find((t) => t.title === "جدول الخامات");
      const materials = Object.fromEntries((materialRows?.rows || []).map((r, i) => [["g1", "g2", "mf1", "mf2", "mf3", "mf4", "screw", "joint"][i], r[2] === "[REV]" ? "" : String(r[2])]));
      sheets.push({
        suffix: "details",
        svg: buildSheetSvg({
          planSvg: ceilingDetailsSvg(elements, materials),
          logo,
          heading: "CEILING SECTIONS & DETAILS",
          drawingNo: `${sheetNumber || SHEET_NUMBERS[drawingCode]}/D`,
          project: titleBlockProject || projectName,
          owner: titleBlockOwner || clientName,
          block: titleBlockBlock || "",
          model: titleBlockModel || "",
          revision,
          tables: [...(materialRows ? [materialRows] : []), { title: "جدول التفاصيل", headers: ["رقم", "التفصيلة", "الموقع", "المقياس"], widths: [13, 44, 31, 12], rows: CEILING_DETAILS.map((d) => [...d, "NTS"]) }],
          notes: ["القطاعات كروكي توضيحي بدون مقياس، ويعتمدها المهندس قبل التنفيذ.", "التثبيت والمسافات طبقاً لنظام الشركة المصنعة."],
          legend: [],
          planW: 274,
          noNorth: true,
          planH: 236,
          approved
        })
      });
    }
    extraPages.forEach((page, i) => sheets.push({
      suffix: `details-${i + 1}`,
      svg: buildSheetSvg({
        planSvg: page.svg,
        logo,
        heading: page.heading,
        drawingNo: i === 0 && page.heading.startsWith("TV UNIT") ? sheetNumber || SHEET_NUMBERS[drawingCode] : `${sheetNumber || SHEET_NUMBERS[drawingCode]}/E${i + 1}`,
        project: titleBlockProject || projectName,
        owner: titleBlockOwner || clientName,
        block: titleBlockBlock || "",
        model: titleBlockModel || "",
        revision,
        tables: page.tables || [],
        notes: page.notes || [],
        sections: page.sections,
        scaleText: page.scaleText,
        legend: [],
        planW: page.planW || 274,
        planH: 236,
        noNorth: true,
        approved
      })
    }));
    return sheets;
  };

  const driveExport = async () => {
    if (!onDriveSave) return;
    setExporting(true);
    try {
      for (const sheet of await buildSheets()) {
        await onDriveSave(await renderPng(sheet.svg, [4000, 3000]), `${drawingCode}-${sheet.suffix}-Rev${revision}`);
      }
      alert("تم حفظ اللوحة في فولدر 02-اللوحات التنفيذية على Google Drive.");
    } catch (err: any) {
      alert(`تعذر الحفظ في Drive: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };
  const driveButton = onDriveSave && (
    <button type="button" disabled={exporting} onClick={driveExport} className="h-9 px-3 rounded-xl border border-[#243556] text-[#D4AF37] text-xs cursor-pointer disabled:opacity-50">
      ☁ حفظ في Drive
    </button>
  );

  const runExport = async (format: "png" | "pdf") => {
    setExporting(true);
    try {
      const sheets = await buildSheets();
      const name = `${drawingCode}-${projectName || "project"}`;
      if (format === "pdf") printSheets(sheets.map((s) => s.svg), name);
      else for (const sheet of sheets) await downloadPng(sheet.svg, isArc || sheet.suffix.startsWith("details") ? `${name}-${sheet.suffix}` : name);
    } catch (err: any) {
      console.error(err);
      alert(`تعذر التصدير: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  // لوحات الديكور لا تعتمد على المسقط: معاينة على ورق أبيض
  if (isDecor) {
    return (
      <div className="space-y-3">
        <div className="flex gap-2 justify-end items-center">
          <label className="text-[11px] text-[#D4AF37] flex items-center gap-1"><input type="checkbox" checked={allUnits} onChange={(e) => setAllUnits(e.target.checked)} /> تصدير كل الوحدات</label>
          {driveButton}
          <button type="button" disabled={exporting || !extraPages.length} onClick={() => runExport("png")} className="h-9 px-3 rounded-xl border border-[#243556] text-[#D4AF37] text-xs cursor-pointer disabled:opacity-50">
            {exporting ? "جاري التجهيز..." : "صورة عالية الجودة"}
          </button>
          <GoldButton onClick={() => runExport("pdf")} size="md">
            <Printer size={14} /> PDF / طباعة A3
          </GoldButton>
        </div>
        <DecorViewer
          pages={unitPages.map((page, i) => ({ title: page.tab || page.heading, svg: decorSheet(page, decorLogo, i).svg }))}
          unit={activeUnit}
          onData={(id, data) => onUnitData?.(id, data)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* تنسيقات الطباعة A3 Landscape */}
      <style jsx global>{`
        ::-webkit-scrollbar { 
          width: 6px !important; 
          height: 6px !important; 
          display: block !important;
        }
        ::-webkit-scrollbar-track { 
          background: #020B1C !important; 
        }
        ::-webkit-scrollbar-thumb { 
          background: #D4AF37 !important; 
          border-radius: 9999px !important; 
        }
        ::-webkit-scrollbar-thumb:hover { 
          background: #AA7C11 !important; 
        }

          ::-webkit-scrollbar-button {
            display: block !important;
            background-color: #020B1C !important;
            height: 10px !important;
            width: 10px !important;
          }
          ::-webkit-scrollbar-button:vertical:decrement {
            background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' fill='%23D4AF37'><polygon points='50,20 15,80 85,80'/></svg>") !important;
            background-size: 6px !important;
            background-repeat: no-repeat !important;
            background-position: center !important;
          }
          ::-webkit-scrollbar-button:vertical:increment {
            background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' fill='%23D4AF37'><polygon points='15,20 85,20 50,80'/></svg>") !important;
            background-size: 6px !important;
            background-repeat: no-repeat !important;
            background-position: center !important;
          }

        @media print {
          @page {
            size: A3 landscape;
            margin: 0;
          }
          html, body {
            height: 297mm !important;
            overflow: hidden !important;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          /* globals.css يخفي كل عناصر الصفحة عند الطباعة، فنُظهر اللوحة صراحةً */
          .a3-sheet-container, .a3-sheet-container * {
            visibility: visible !important;
          }
          .a3-sheet-container {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 420mm !important;
            height: 296mm !important;
            min-height: 0 !important;
            padding: 8mm !important;
            box-sizing: border-box !important;
            background: white !important;
            border: 2px solid #000 !important;
            border-radius: 0 !important;
          }
          .a3-sheet-container * {
            color: #111 !important;
            border-color: #444 !important;
            background-color: transparent !important;
            box-shadow: none !important;
          }
          .a3-body {
            grid-template-columns: repeat(12, minmax(0, 1fr)) !important;
            grid-template-rows: minmax(0, 1fr) !important;
            min-height: 0 !important;
          }
          .a3-plan, .a3-side {
            min-height: 0 !important;
            max-height: none !important;
            overflow: hidden !important;
          }
          .a3-plan { grid-column: span 8 !important; }
          .a3-side { grid-column: span 4 !important; }
          .a3-canvas { height: auto !important; min-height: 0 !important; flex: 1 1 0 !important; }
          .a3-title { grid-template-columns: repeat(6, minmax(0, 1fr)) !important; }
        }
      `}</style>

      {/* شريط الإجراءات العلوي */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#0c1e3d] text-[#D4AF37] border border-[#D4AF37]/40">
            {drawingCode}
          </span>
          <span className="text-xs font-bold text-gray-200">
            {drawingTitleAr} - A3 Landscape (420 × 297 mm)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onDimTool && (
            <button type="button" onClick={onDimTool} className={`h-9 px-3 rounded-xl border-2 text-xs text-[#D4AF37] cursor-pointer ${dimActive ? "border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.35)]" : "border-[#243556]"}`}>
              📏 {dimActive ? "انقر نقطتين (Esc للخروج)" : "خط أبعاد"}
            </button>
          )}
          {driveButton}
          {isArc && (
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
              className="h-9 bg-[#07132a] border border-[#243556] rounded-xl px-2 text-xs text-gray-200"
            >
              <option value="original">1) الأساسي</option>
              <option value="modified">2) المعدل</option>
              <option value="final">3) النهائي</option>
              <option value="all">اللوحات الثلاثة</option>
            </select>
          )}
          <button
            type="button"
            disabled={(!imageSrc && !isDecor) || exporting}
            onClick={() => runExport("png")}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#243556] text-gray-200 hover:text-[#D4AF37] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Download size={14} /> {exporting ? "جاري التجهيز..." : "صورة عالية الجودة"}
          </button>
          <GoldButton onClick={() => runExport("pdf")} size="md">
            <Printer size={14} /> PDF / طباعة A3
          </GoldButton>
        </div>
      </div>

      {/* لوحة A3 الهندسية الحية */}
      {imageSrc && planSize && (
        <div ref={sheetsRef} className="hidden">
          <div data-variant="original"><CadSheet imageSrc={imageSrc} width={planSize.w} height={planSize.h} elements={[]} /></div>
          <div data-variant="modified"><CadSheet imageSrc={imageSrc} width={planSize.w} height={planSize.h} elements={elements} underlay={underlay} /></div>
          <div data-variant="final"><CadSheet imageSrc={imageSrc} width={planSize.w} height={planSize.h} elements={elements.filter((e) => e.type === "dimension")} underlay={finalPlan} /></div>
        </div>
      )}

      <div
        ref={frameRef}
        className="a3-sheet-container w-full bg-[#07132a] border-2 border-[#D4AF37]/70 rounded-2xl p-4 md:p-6 shadow-2xl flex flex-col justify-between relative overflow-hidden"
        style={{ minHeight: "560px" }}
      >
        <div className="absolute inset-2 border border-[#D4AF37]/30 pointer-events-none rounded-xl" />
        <div className="a3-body flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[68vh] min-h-[460px] pb-3">
          {/* الجانب الأيسر: المسقط المعماري */}
          <div className="a3-plan lg:col-span-7 flex flex-col h-full gap-2">
            <div className="a3-canvas flex-1 w-full h-[460px] lg:h-full relative rounded-xl overflow-hidden border border-[#243556] bg-[#020B1C]/90">
              {imageSrc ? (
                <CadViewer
                  imageSrc={imageSrc}
                  elements={elements}
                  underlay={underlay}
                  highlightId={highlightId}
                  drawing={drawing}
                  onDraw={onDraw}
                  onSize={(size) => {
                    setPlanSize(size);
                    onSize?.(size);
                  }}
                  interactive={interactiveViewer}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-gray-500 space-y-3">
                  <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] text-2xl font-mono">
                    CAD
                  </div>
                  <p className="text-xs font-bold text-gray-300">لم يتم توليد أو رفع مخطط هذه اللوحة بعد.</p>
                </div>
              )}
            </div>
            {kinds.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-gray-300">
                <span className="font-bold text-[#D4AF37]">مفتاح الرموز:</span>
                {kinds.map((k) => {
                  const sample = elements.find((e) => e.kind === k)!;
                  return (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <LegendSwatch element={sample} />
                      {KIND_LABELS[k]}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="a3-side lg:col-span-5 flex flex-col gap-3 overflow-y-auto max-h-[75vh] pr-1">
            <div className="bg-[#020B1C] border border-[#D4AF37]/40 rounded-xl p-3 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black text-[#D4AF37] tracking-wider">GOLDEN DECORATION</h4>
                <p className="text-[9px] text-gray-400 font-mono">ARCHITECTURAL & INTERIOR CONTRACTING</p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Golden Decoration Logo" className="h-8 w-auto object-contain" />
            </div>

            {tables.length > 0 ? (
              tables.map((table, tIdx) => (
                <div key={tIdx} className="bg-[#020B1C] border border-[#243556] rounded-xl p-2.5 space-y-1.5">
                  <h5 className="text-[11px] font-bold text-[#D4AF37] border-b border-[#243556] pb-1">
                    {table.title}
                  </h5>
                  <div className="overflow-x-auto text-[10px]">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-[#243556] text-gray-400 font-bold">
                          {onDeleteRow && <th className="print:hidden w-4" />}
                          {table.headers.map((h, hIdx) => (
                            <th key={hIdx} className="py-1 px-0.5">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1f2d4d]/60">
                        {table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[#07132a] text-gray-300">
                            {onDeleteRow && (
                              <td className="print:hidden">
                                <button
                                  type="button"
                                  title="حذف البند"
                                  onClick={() => window.confirm("حذف هذا البند؟") && onDeleteRow(tIdx, rIdx)}
                                  className="text-red-400 font-bold px-1 cursor-pointer"
                                >
                                  ×
                                </button>
                              </td>
                            )}
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="py-1 px-0.5 font-medium">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-[#020B1C] border border-[#243556] rounded-xl p-3 text-[11px] text-gray-400 space-y-1">
                <span className="font-bold text-[#D4AF37] block">الملاحظات التنفيذية العامة:</span>
                <p className="leading-relaxed text-[10px] text-gray-300">
                  {notes || "تطابق جميع المقاسات على الطبيعة من شرب الموقع (+1.00 م) قبل بدء التكسير أو التمديدات. لا تُعتمد أي تعديلات إلا بموافقة مهندس المكتب الفني."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* خرطوشة اللوحة الهندسية السفلية (The Engineering Title Block) */}
        <div className="a3-title bg-[#020B1C] border border-[#D4AF37]/60 rounded-xl p-3 grid grid-cols-2 md:grid-cols-6 gap-2 text-right text-[10px]">
          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">المكتب الاستشاري والمنفذ:</span>
            <span className="text-[#D4AF37] font-black text-[11px] block">GOLDEN DECORATION</span>
            <span className="text-gray-400 text-[9px] block">المكتب الفني والتنفيذ</span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">Project / Owner:</span>
            <span className="text-white font-bold block truncate">{titleBlockProject || projectName || "مشروع بدون اسم"}</span>
            <span className="text-gray-400 text-[9px] block truncate">Owner: {titleBlockOwner || clientName || "-"}</span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">Block / Model / Area:</span>
            <span className="text-[#D4AF37] font-mono font-bold block truncate">
              {titleBlockBlock || "-"} / {titleBlockModel || unitCode || "GD-UNIT-01"}
            </span>
            <span className="text-gray-400 text-[9px] block truncate">
              {unitArea ? `${unitArea} م²` : "-"}{unitComponents ? ` • ${unitComponents}` : ""}
            </span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5">
            <span className="text-gray-500 block text-[9px]">اسم ورقم اللوحة:</span>
            <span className="text-white font-black text-[11px] block">{drawingTitleAr}</span>
            <span className="text-[#D4AF37] font-mono font-bold text-[10px] block">{drawingCode}</span>
          </div>

          <div className="border-l border-[#243556] pl-2 space-y-0.5 font-mono">
            <span className="text-gray-500 block text-[9px]">SCALE / REV / DATE:</span>
            <span className="text-gray-300 font-bold block">NTS @ A3</span>
            <span className="text-gray-400 text-[9px] block">REV: {revision} • {dateStr}</span>
          </div>


          <div className="space-y-0.5 flex flex-col justify-between">
            <span className="text-gray-500 block text-[9px]">الاعتماد الفني:</span>
            <span className={`font-bold text-[10px] block ${approved ? "text-emerald-400" : "text-amber-400"}`}>
              {approved ? "✓ معتمد للتنفيذ" : "مسودة - قيد المراجعة"}
            </span>
            <span className="text-gray-400 text-[8px] block font-mono">ENG. APPROVAL</span>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

// تبويب «الخامات» (دهانات): مطابقة لون كل عنصر بأقرب ألوان حقيقية من كتالوج الشركة، واختيار دهان لكل عنصر،
// واستيراد وإدارة الكتالوج (للإدارة فقط). كل لون معروض سجل فعلي من الكتالوج، ومفيش أي دهان مخترع.
import { useEffect, useMemo, useState } from "react";
import GoldButton from "@/components/ui/GoldButton";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { Card, INPUT_CLASS, Swatch } from "./fields";
import { TIER_IDS, type PaletteHex, type TierId } from "@/lib/colorAdvisor";
import { deltaE76, findNearestColors, hexToLab, matchQuality } from "@/lib/colorMatch";
import { colorNameAr } from "@/lib/colorNames";
import {
  PAINT_ELEMENTS, PAINT_IMPORT_TEMPLATE_HEADER, paintDisplayName, parsePaintImport, toPaintSelection,
  type ImportResult, type MaterialsMap, type PaintColorRow, type PaintElement,
} from "@/lib/paintCatalog";
import type { DesignProjectRow, ProposalRow } from "@/lib/designProjectsLogic";
import { DesignApiError, listProposals } from "@/lib/designProjectsApi";
import { deletePaintColor, importPaintColors, listPaintColors, updateProposalMaterials } from "@/lib/paintCatalogApi";
import { ELEMENT_LABELS, ERRORS, PAINT_LABELS, TIER_LABELS } from "@/lib/designerLabels";

const PAINT_IMPORT_MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 ميجا (2000 صف بيكونوا أقل من 1 ميجا)

// زرار اختيار ملف ظاهر (بنفس نمط باقي النظام: حقل الملف مخفي والزرار هو الـ label)
export function FilePickButton({ label, onPick }: { label: string; onPick: (file: File | undefined) => void }) {
  return (
    <label className="flex items-center justify-center w-full h-11 rounded-xl border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-bold cursor-pointer hover:bg-[#D4AF37]/10 transition-all">
      {label}
      <input
        type="file"
        accept=".csv,.txt,.tsv,text/csv,text/plain"
        className="hidden"
        onChange={(e) => {
          const input = e.target;
          onPick(input.files?.[0]);
          input.value = ""; // عشان نفس الملف يتختار تاني لو اتعدّل
        }}
      />
    </label>
  );
}

const errMsg = (e: unknown) => (e instanceof DesignApiError ? e.message : ERRORS.generic);

interface Props {
  project: DesignProjectRow;
  canManage: boolean; // admin / owner / manager
}

export default function MaterialsTab({ project, canManage }: Props) {
  const [proposals, setProposals] = useState<ProposalRow[] | null>(null);
  const [catalog, setCatalog] = useState<PaintColorRow[] | null>(null);
  const [tier, setTier] = useState<TierId>("economic_elegant");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // الاستيراد
  const [importText, setImportText] = useState("");
  const [brand, setBrand] = useState("Jotun"); // بيستخدم لو الملف مفيهوش عمود شركة
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  // قائمة الكتالوج
  const [query, setQuery] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [p, c] = await Promise.allSettled([listProposals(project.id), listPaintColors()]);
      if (cancelled) return;
      setProposals(p.status === "fulfilled" ? p.value : []);
      setCatalog(c.status === "fulfilled" ? c.value : []);
      const failed = [p, c].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) setError(errMsg(failed.reason));
    })();
    return () => { cancelled = true; };
  }, [project.id]);

  const current = proposals?.find((p) => p.tier === tier) ?? null;
  const matches = useMemo(() => {
    const out: Partial<Record<PaintElement, ReturnType<typeof findNearestColors<PaintColorRow>>>> = {};
    if (!current || !catalog || catalog.length === 0) return out;
    for (const el of PAINT_ELEMENTS) out[el] = findNearestColors(current.colors[el], catalog, 3);
    return out;
  }, [current, catalog]);

  async function choose(el: PaintElement, paint: PaintColorRow | null, de: number) {
    if (!current) return;
    const next: MaterialsMap = { ...current.materials };
    if (paint) next[el] = toPaintSelection(paint, de);
    else delete next[el];
    setBusy(true);
    setError(null);
    try {
      const saved = await updateProposalMaterials(current.id, next);
      setProposals((list) => (list ?? []).map((p) => (p.id === saved.id ? saved : p)));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPreview(null);
    setImportMsg(null);
    setError(null);
    if (file.size > PAINT_IMPORT_MAX_FILE_BYTES) {
      setError(PAINT_LABELS.fileTooBig);
      return;
    }
    try {
      setImportText(await file.text());
      setFileName(file.name);
    } catch {
      setError(PAINT_LABELS.fileReadError);
    }
  }

  async function runImport() {
    if (!preview || preview.rows.length === 0) return;
    setBusy(true);
    setError(null);
    setImportMsg(null);
    try {
      const n = await importPaintColors(preview.rows);
      setCatalog(await listPaintColors());
      setImportMsg(PAINT_LABELS.imported(n));
      setImportText("");
      setPreview(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function removeColor(id: string) {
    setError(null);
    try {
      await deletePaintColor(id);
      setCatalog((c) => (c ?? []).filter((x) => x.id !== id));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setConfirmDelete(null);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog ?? [];
    if (!q) return list.slice(0, 50);
    return list
      .filter((p) => [p.brand, p.product_line, p.color_code, p.color_name_ar ?? "", p.color_name_en ?? "", p.color_family ?? "", p.common_usage ?? ""].some((v) => v.toLowerCase().includes(q)))
      .slice(0, 50);
  }, [catalog, query]);

  if (proposals === null || catalog === null) return <p className="text-xs text-gray-400 p-4">جاري التحميل...</p>;

  return (
    <div className="space-y-4">
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}

      {proposals.length === 0 ? (
        <Card title="دهانات المقترحات">
          <p className="text-xs text-[#F0E6D2] leading-relaxed">{PAINT_LABELS.needProposals}</p>
        </Card>
      ) : (
        <>
          <SegmentedTabs ariaLabel="المقترحات" options={TIER_IDS.map((t) => ({ key: t, label: TIER_LABELS[t].name }))} value={tier} onChange={setTier} />
          {current ? (
            PAINT_ELEMENTS.map((el) => (
              <PaintElementCard
                key={el}
                label={PAINT_LABELS.elements[el]}
                elementLabel={ELEMENT_LABELS[el]}
                targetHex={current.colors[el as keyof PaletteHex]}
                catalogEmpty={catalog.length === 0}
                canManage={canManage}
                matches={matches[el] ?? []}
                selected={current.materials?.[el]}
                busy={busy}
                onChoose={(paint, de) => choose(el, paint, de)}
              />
            ))
          ) : (
            <p className="text-xs text-gray-400">المقترح ده مش موجود. أعد التوليد من تبويب الألوان.</p>
          )}
          <p className="text-[10px] text-gray-500 leading-relaxed">{PAINT_LABELS.screenDisclaimer}</p>
        </>
      )}

      {canManage && (
        <Card title={PAINT_LABELS.importTitle} hint={PAINT_LABELS.importHint}>
          <div className="space-y-1">
            <div className="text-[10px] text-gray-400">{PAINT_LABELS.templateTitle}</div>
            <code className="block rounded-lg bg-[#020B1C] border border-[#243556] p-2 text-[10px] text-[#F0E6D2] break-all" dir="ltr">
              {PAINT_IMPORT_TEMPLATE_HEADER}
            </code>
          </div>
          <label className="block space-y-1.5">
            <span className="block text-[11px] font-bold text-[#F0E6D2]/80">{PAINT_LABELS.brandField}</span>
            <input type="text" value={brand} maxLength={100} onChange={(e) => { setBrand(e.target.value); setPreview(null); }} className={INPUT_CLASS} />
          </label>
          <textarea
            value={importText}
            onChange={(e) => { setImportText(e.target.value); setPreview(null); setImportMsg(null); }}
            rows={6}
            dir="ltr"
            className={INPUT_CLASS.replace("h-11", "min-h-32") + " py-2 font-mono text-left"}
            aria-label={PAINT_LABELS.importTitle}
          />
          <FilePickButton label={PAINT_LABELS.chooseFile} onPick={onFile} />
          {fileName && <p className="text-[11px] text-gray-300">{PAINT_LABELS.fileChosen(fileName)}</p>}
          <p className="text-[10px] text-gray-500">{PAINT_LABELS.excelHint}</p>
          <GoldButton size="fill" disabled={busy || importText.trim() === ""} onClick={() => setPreview(parsePaintImport(importText, brand))}>
            {PAINT_LABELS.check}
          </GoldButton>
          {preview && (
            <div className="space-y-2">
              <p className="text-xs text-[#F0E6D2]">
                {preview.rows.length} صف سليم{preview.duplicates ? ` (${preview.duplicates} مكرر اتدمج)` : ""}
                {preview.errors.length ? `، و${preview.errors.length} فيهم أخطاء` : ""}.
              </p>
              {preview.errors.length > 0 && (
                <ul className="list-disc pr-4 space-y-1 text-[11px] text-amber-300">
                  {preview.errors.slice(0, 10).map((e) => <li key={e.line}>سطر {e.line}: {e.message}</li>)}
                  {preview.errors.length > 10 && <li>وفي {preview.errors.length - 10} أخطاء تانية...</li>}
                </ul>
              )}
              {preview.rows.length > 0 && (
                <GoldButton size="fill" disabled={busy} onClick={runImport}>
                  {busy ? PAINT_LABELS.importing : PAINT_LABELS.doImport(preview.rows.length)}
                </GoldButton>
              )}
            </div>
          )}
          {importMsg && <p className="text-[11px] font-bold text-emerald-400">{importMsg}</p>}
        </Card>
      )}

      <Card title={`${PAINT_LABELS.catalogTitle} (${PAINT_LABELS.count(catalog.length)})`}>
        {catalog.length === 0 ? (
          <p className="text-xs text-gray-300">{canManage ? PAINT_LABELS.emptyCatalogManage : PAINT_LABELS.emptyCatalog}</p>
        ) : (
          <>
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={PAINT_LABELS.search} className={INPUT_CLASS} />
            <ul className="space-y-2">
              {filtered.map((p) => (
                <li key={p.id} className="flex items-center gap-2 rounded-xl border border-[#243556] bg-[#020B1C] p-2">
                  <Swatch hex={p.hex} size={34} />
                  <div className="min-w-0 flex-1 text-[11px]">
                    <div className="font-black text-[#D4AF37] truncate">{p.brand}{p.product_line ? ` · ${p.product_line}` : ""}</div>
                    <div className="text-gray-300 truncate">{p.color_code} · {paintDisplayName(p)} · <span dir="ltr">{p.hex}</span></div>
                    {(p.color_family || p.common_usage) && (
                      <div className="text-[10px] text-gray-500 truncate">{[p.color_family, p.common_usage].filter(Boolean).join("، ")}</div>
                    )}
                  </div>
                  {canManage && (
                    confirmDelete === p.id ? (
                      <div className="flex gap-1">
                        <button type="button" onClick={() => removeColor(p.id)} className="text-[10px] font-bold text-rose-400 cursor-pointer px-2 py-1">{PAINT_LABELS.confirmDelete}</button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="text-[10px] text-gray-400 cursor-pointer px-2 py-1">{PAINT_LABELS.cancel}</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setConfirmDelete(p.id)} className="text-[10px] font-bold text-rose-400 cursor-pointer px-2 py-1">{PAINT_LABELS.delete}</button>
                    )
                  )}
                </li>
              ))}
            </ul>
            {catalog.length > filtered.length && !query && <p className="text-[10px] text-gray-500">بيظهر أول 50 لون. استخدم البحث للباقي.</p>}
          </>
        )}
      </Card>
    </div>
  );
}

// ---------- كارت عنصر: لونه المطلوب + أقرب دهانات من الكتالوج ----------
export function PaintElementCard({ label, elementLabel, targetHex, catalogEmpty, canManage, matches, selected, busy, onChoose }: {
  label: string; elementLabel: string; targetHex: string; catalogEmpty: boolean; canManage: boolean;
  matches: ReturnType<typeof findNearestColors<PaintColorRow>>;
  selected: MaterialsMap[PaintElement];
  busy: boolean;
  onChoose: (paint: PaintColorRow | null, deltaE: number) => void;
}) {
  // الفرق الحالي بين المختار ولون العنصر (لو اللون اتغيّر بعد الاختيار)
  const selectedDe = selected ? deltaE76(hexToLab(targetHex), hexToLab(selected.hex)) : null;
  const stale = selectedDe !== null && matchQuality(selectedDe) === "far";

  return (
    <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#07132a] p-3 space-y-3">
      <div className="flex items-center gap-3">
        <Swatch hex={targetHex} size={44} />
        <div className="text-xs">
          <div className="font-black text-[#D4AF37]">{label}</div>
          <div className="text-[10px] text-gray-400">{elementLabel} · {colorNameAr(targetHex)} · <span dir="ltr">{targetHex}</span></div>
        </div>
      </div>

      {selected && (
        <div className="rounded-xl border border-emerald-500/40 bg-[#020B1C] p-2 flex items-center gap-2">
          <Swatch hex={selected.hex} size={34} />
          <div className="min-w-0 flex-1 text-[11px]">
            <div className="font-black text-emerald-400">{PAINT_LABELS.chosen}</div>
            <div className="text-[#F0E6D2] truncate">{selected.brand}{selected.product_line ? ` · ${selected.product_line}` : ""} · {selected.color_code} · {selected.color_name}</div>
            {stale && <div className="text-amber-300 font-bold">{PAINT_LABELS.staleWarning}</div>}
          </div>
          <button type="button" disabled={busy} onClick={() => onChoose(null, 0)} className="text-[10px] font-bold text-rose-400 cursor-pointer px-2 py-1">{PAINT_LABELS.clear}</button>
        </div>
      )}

      {catalogEmpty ? (
        <p className="text-[11px] text-amber-300">{canManage ? PAINT_LABELS.emptyCatalogManage : PAINT_LABELS.emptyCatalog}</p>
      ) : (
        <ul className="space-y-2">
          {matches.map(({ item, deltaE, quality }) => {
            const isChosen = selected?.paint_id === item.id;
            return (
              <li key={item.id} className="flex items-center gap-2 rounded-xl border border-[#243556] bg-[#020B1C] p-2">
                <Swatch hex={item.hex} size={34} />
                <div className="min-w-0 flex-1 text-[11px]">
                  <div className="font-black text-[#D4AF37] truncate">{item.brand}{item.product_line ? ` · ${item.product_line}` : ""}</div>
                  <div className="text-gray-300 truncate">{item.color_code} · {paintDisplayName(item)}{item.finish ? ` · ${item.finish}` : ""}</div>
                  <div className={quality === "far" ? "text-amber-300 font-bold" : "text-gray-400"}>{PAINT_LABELS.matchQuality[quality]} (ΔE {deltaE.toFixed(1)})</div>
                </div>
                <button
                  type="button"
                  disabled={busy || isChosen}
                  onClick={() => onChoose(item, deltaE)}
                  className={`text-[11px] font-bold rounded-lg border px-3 py-2 cursor-pointer ${isChosen ? "border-emerald-500/60 text-emerald-400" : "border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37]/10"}`}
                >
                  {isChosen ? PAINT_LABELS.chosenMark : PAINT_LABELS.choose}
                </button>
              </li>
            );
          })}
          {matches[0]?.quality === "far" && <li className="text-[11px] text-amber-300 font-bold">{PAINT_LABELS.farWarning}</li>}
        </ul>
      )}
    </div>
  );
}
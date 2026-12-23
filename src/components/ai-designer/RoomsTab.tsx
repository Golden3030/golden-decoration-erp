"use client";

// تبويب «الغرف»: الفراغات (الريسبشن مثلاً) بأبعادها وصور الموقع (التصميم الإنشائي)، ونموذج التصميم لكل اقتراح من الثلاثة،
// ومولّد البرومت اللي بيتلصق في Gemini مع الصور بالترتيب. مفيش استدعاء تلقائي لأي خدمة ذكاء اصطناعي هنا (بدون تكلفة).
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Plus, Trash2, Upload, X } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { Card, Field, INPUT_CLASS, NumberInput, SelectInput, TextInput } from "./fields";
import { TIER_IDS, type TierId } from "@/lib/colorAdvisor";
import { DesignApiError, listProposals } from "@/lib/designProjectsApi";
import { parseNumberInput, type DesignProjectRow, type ProposalRow } from "@/lib/designProjectsLogic";
import { designImageUrl, uploadDesignImage } from "@/lib/designImagesApi";
import type { ImageKind } from "@/lib/designImages";
import { createSpace, deleteSpace, listSpaces, updateSpace } from "@/lib/designSpacesApi";
import { buildRenderPrompt, type PromptMode } from "@/lib/renderPrompt";
import { resolveStyle } from "@/lib/designStyles";
import { ROOM_TYPE_LABELS, asRoomType, roomArea } from "@/lib/floorPlan";
import { ERRORS, SPACE_LABELS, TIER_LABELS } from "@/lib/designerLabels";
import { colorNameAr } from "@/lib/colorNames";
import {
  CEILING_TYPES, FLOOR_FINISHES, FLOOR_MATERIALS, FURNITURE_SETS, KELVIN_MAX, KELVIN_MIN, MAX_SITE_PHOTOS, PAINT_SOURCES,
  emptySpaceForm, normalizeBriefs, normalizeSitePhotos, spaceFormToPayload, spaceRowToForm, validateBrief, validateSpaceForm,
  type BriefErrors, type ImageRef, type SpaceBrief, type SpaceForm, type SpaceFormErrors, type SpaceRow,
} from "@/lib/spaceBrief";

const errMsg = (e: unknown) => (e instanceof DesignApiError ? e.message : ERRORS.generic);
const opts = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));
const KELVIN_QUICK = [2700, 3000, 4000, 6500];

type Briefs = Record<TierId, SpaceBrief>;
type Kelvins = Record<TierId, string>;

const kelvinTextsOf = (b: Briefs): Kelvins => ({
  economic_elegant: b.economic_elegant.light_kelvin === null ? "" : String(b.economic_elegant.light_kelvin),
  modern_balanced: b.modern_balanced.light_kelvin === null ? "" : String(b.modern_balanced.light_kelvin),
  luxury_premium: b.luxury_premium.light_kelvin === null ? "" : String(b.luxury_premium.light_kelvin),
});
const parseKelvin = (t: string): number | null => {
  const p = parseNumberInput(t);
  return p.ok && p.value !== null && Number.isInteger(p.value) && p.value >= KELVIN_MIN && p.value <= KELVIN_MAX ? p.value : null;
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

interface Props { project: DesignProjectRow }

export default function RoomsTab({ project }: Props) {
  const [spaces, setSpaces] = useState<SpaceRow[] | null>(null);
  const [proposals, setProposals] = useState<ProposalRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // "save" | "upload" | "create" | "delete"
  const [adding, setAdding] = useState(false);
  const [newForm, setNewForm] = useState<SpaceForm>(emptySpaceForm());
  const [newErrors, setNewErrors] = useState<SpaceFormErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  // حالة الفراغ المفتوح
  const [form, setForm] = useState<SpaceForm>(emptySpaceForm());
  const [formErrors, setFormErrors] = useState<SpaceFormErrors>({});
  const [photos, setPhotos] = useState<ImageRef[]>([]);
  const [briefs, setBriefs] = useState<Briefs>(() => normalizeBriefs({}));
  const [kelvins, setKelvins] = useState<Kelvins>({ economic_elegant: "", modern_balanced: "", luxury_premium: "" });
  const [briefErrors, setBriefErrors] = useState<Partial<Record<TierId, BriefErrors>>>({});
  const [tier, setTier] = useState<TierId>("economic_elegant");
  const [mode, setMode] = useState<PromptMode>("render_only");
  const [snapshot, setSnapshot] = useState("");
  const [copied, setCopied] = useState(false);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, p] = await Promise.allSettled([listSpaces(project.id), listProposals(project.id)]);
      if (cancelled) return;
      const rows = s.status === "fulfilled" ? s.value : [];
      setSpaces(rows);
      if (rows.length > 0) openSpace(rows[0]); // أول فراغ بيتفتح ببياناته على طول
      setProposals(p.status === "fulfilled" ? p.value : []);
      const failed = [s, p].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) setError(errMsg(failed.reason));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const stateKey = (f: SpaceForm, ph: ImageRef[], b: Briefs, k: Kelvins) => JSON.stringify({ f, ph, b, k });
  const dirty = selectedId !== null && stateKey(form, photos, briefs, kelvins) !== snapshot;

  function openSpace(row: SpaceRow) {
    const f = spaceRowToForm(row);
    const ph = normalizeSitePhotos(row.site_photos);
    const b = normalizeBriefs(row.briefs);
    const k = kelvinTextsOf(b);
    setSelectedId(row.id);
    setForm(f); setPhotos(ph); setBriefs(b); setKelvins(k);
    setFormErrors({}); setBriefErrors({}); setNotice(null); setError(null); setConfirmDelete(false);
    setSnapshot(stateKey(f, ph, b, k));
  }

  async function addSpace() {
    const v = validateSpaceForm(newForm);
    setNewErrors(v);
    if (Object.keys(v).length) return;
    setBusy("create"); setError(null);
    try {
      const row = await createSpace(project.id, spaceFormToPayload(newForm));
      setSpaces((l) => [...(l ?? []), row]);
      setAdding(false); setNewForm(emptySpaceForm());
      openSpace(row);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(null); }
  }

  async function save() {
    if (!selectedId) return;
    const fe = validateSpaceForm(form);
    const be: Partial<Record<TierId, BriefErrors>> = {};
    for (const t of TIER_IDS) {
      const e = validateBrief(briefs[t], kelvins[t]);
      if (Object.keys(e).length) be[t] = e;
    }
    setFormErrors(fe); setBriefErrors(be);
    if (Object.keys(fe).length || Object.keys(be).length) {
      setNotice(null); setError("راجع الحقول اللي فيها خطأ قبل الحفظ.");
      const firstBad = TIER_IDS.find((t) => be[t]);
      if (firstBad) setTier(firstBad);
      return;
    }
    const finalBriefs = clone(briefs);
    for (const t of TIER_IDS) finalBriefs[t].light_kelvin = kelvins[t].trim() === "" ? null : parseKelvin(kelvins[t]);
    setBusy("save"); setError(null); setNotice(null);
    try {
      const p = spaceFormToPayload(form);
      const row = await updateSpace(selectedId, { ...p, site_photos: photos, briefs: finalBriefs });
      setSpaces((l) => (l ?? []).map((x) => (x.id === row.id ? row : x)));
      openSpace(row);
      setNotice("تم الحفظ.");
    } catch (e) { setError(errMsg(e)); } finally { setBusy(null); }
  }

  async function removeSpace() {
    if (!selectedId) return;
    setBusy("delete"); setError(null);
    try {
      await deleteSpace(selectedId);
      setSpaces((l) => (l ?? []).filter((x) => x.id !== selectedId));
      setSelectedId(null); setConfirmDelete(false);
    } catch (e) { setError(errMsg(e)); setConfirmDelete(false); } finally { setBusy(null); }
  }

  async function upload(kind: ImageKind, file: File | undefined, apply: (r: ImageRef) => void) {
    if (!file) return;
    setBusy("upload"); setError(null);
    try { apply(await uploadDesignImage(project.id, kind, file)); } catch (e) { setError(errMsg(e)); } finally { setBusy(null); }
  }
  async function uploadSitePhotos(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (photos.length >= MAX_SITE_PHOTOS) { setError(`الحد الأقصى ${MAX_SITE_PHOTOS} صور موقع.`); break; }
      await upload("site", f, (r) => setPhotos((cur) => (cur.length >= MAX_SITE_PHOTOS ? cur : [...cur, r])));
    }
  }

  const setBrief = (t: TierId, fn: (b: SpaceBrief) => SpaceBrief) => setBriefs((cur) => ({ ...cur, [t]: fn(cur[t]) }));
  const brief = briefs[tier];
  const errs = briefErrors[tier] ?? {};

  // البرومت بيتحسب على الفورم الحالي (حتى لو لسه ماتحفظش)
  const result = useMemo(() => {
    if (!selectedId) return null;
    const prop = proposals.find((p) => p.tier === tier);
    return buildRenderPrompt({
      tier,
      space: { name: form.name, lengthM: parseNumberInput(form.lengthM).value, widthM: parseNumberInput(form.widthM).value },
      brief: { ...briefs[tier], light_kelvin: parseKelvin(kelvins[tier]) },
      sitePhotos: photos,
      proposal: prop ? { colors: prop.colors, materials: prop.materials ?? {} } : null,
      styleNameAr: resolveStyle(project.style_key).labelAr,
      mode,
    });
  }, [selectedId, proposals, tier, form, briefs, kelvins, photos, mode, project.style_key]);

  async function copyPrompt() {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.prompt); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { promptRef.current?.select(); setCopied(false); setNotice("اتحدد النص، انسخه يدوياً."); }
  }

  const openRow = spaces?.find((x) => x.id === selectedId) ?? null;
  const roomHint = openRow
    ? [openRow.room_type ? ROOM_TYPE_LABELS[asRoomType(openRow.room_type)] : null, roomArea(openRow) !== null ? `المساحة ${roomArea(openRow)} م²` : "المقاسات ناقصة، اكتبها"].filter(Boolean).join("، ")
    : undefined;

  if (spaces === null) return <p className="text-xs text-gray-400 p-4">جاري التحميل...</p>;

  const prop = proposals.find((p) => p.tier === tier);
  const paintFromProposal = prop?.materials?.walls
    ? `${prop.materials.walls.brand} - ${prop.materials.walls.color_name} ${prop.materials.walls.color_code}`
    : prop ? `لون ${colorNameAr(prop.colors.walls)} (لسه ماتحددش دهان من الكتالوج)` : null;

  return (
    <div className="space-y-4">
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}

      <Card title="الفراغات" hint="كل فراغ (ريسبشن، غرفة نوم...) له أبعاده وصور موقعه ونموذج تصميمه لكل اقتراح.">
        <div className="flex flex-wrap gap-2">
          {spaces.map((s) => (
            <button
              key={s.id} type="button" onClick={() => openSpace(s)} aria-pressed={s.id === selectedId}
              className={`h-10 px-4 rounded-xl border text-xs font-bold cursor-pointer ${s.id === selectedId ? "border-[#D4AF37] text-[#D4AF37] bg-[#0c1e3d]" : "border-[#243556] text-gray-300 hover:border-[#D4AF37]/60"}`}
            >
              {s.name}
              {roomArea(s) !== null && <span className="text-gray-500 font-normal"> {roomArea(s)} م²</span>}
            </button>
          ))}
          <button type="button" onClick={() => setAdding((a) => !a)} className="h-10 px-4 rounded-xl border border-dashed border-[#D4AF37]/60 text-xs font-bold text-[#D4AF37] cursor-pointer inline-flex items-center gap-1">
            <Plus size={14} /> فراغ جديد
          </button>
        </div>
        {adding && (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Field label="اسم الفراغ *" error={newErrors.name} wide>
              <TextInput value={newForm.name} onChange={(v) => setNewForm({ ...newForm, name: v })} placeholder="الريسبشن" />
            </Field>
            <Field label="الطول (م)" error={newErrors.lengthM}><NumberInput value={newForm.lengthM} onChange={(v) => setNewForm({ ...newForm, lengthM: v })} allowDecimals placeholder="6.5" /></Field>
            <Field label="العرض (م)" error={newErrors.widthM}><NumberInput value={newForm.widthM} onChange={(v) => setNewForm({ ...newForm, widthM: v })} allowDecimals placeholder="3.8" /></Field>
            <div className="col-span-2"><GoldButton size="fill" disabled={busy !== null} onClick={addSpace}>{busy === "create" ? "جاري الإضافة..." : "إضافة الفراغ"}</GoldButton></div>
          </div>
        )}
        {spaces.length === 0 && !adding && <p className="text-xs text-gray-400">مفيش فراغات لسه. ارفع المخطط من «بيانات المشروع» أو ابدأ بفراغ جديد.</p>}
      </Card>

      {selectedId && (
        <>
          <Card title="بيانات الفراغ" hint={roomHint}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="اسم الفراغ *" error={formErrors.name} wide><TextInput value={form.name} onChange={(v) => setForm({ ...form, name: v })} /></Field>
              <Field label="الطول (م)" error={formErrors.lengthM}><NumberInput value={form.lengthM} onChange={(v) => setForm({ ...form, lengthM: v })} allowDecimals /></Field>
              <Field label="العرض (م)" error={formErrors.widthM}><NumberInput value={form.widthM} onChange={(v) => setForm({ ...form, widthM: v })} allowDecimals /></Field>
            </div>
          </Card>

          <Card title="صور الموقع (التصميم الإنشائي)" hint={`ارفع صورة أو أكتر للفراغ زي ما هو على الطبيعة (حتى ${MAX_SITE_PHOTOS}). الصورة الأولى هي المرجع الأساسي للزاوية، فاختارها بعناية وبجودة عالية.`}>
            <div className="flex flex-wrap gap-2">
              {photos.map((p, i) => (
                <div key={p.path} className="relative h-20 w-28 rounded-lg overflow-hidden border border-[#243556]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={designImageUrl(p.path)} alt={`صورة الموقع ${i + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute top-1 right-1 text-[10px] font-black bg-black/60 text-white rounded px-1">{i + 1}</span>
                  <button type="button" aria-label="حذف الصورة" onClick={() => setPhotos((cur) => cur.filter((x) => x.path !== p.path))} className="absolute top-1 left-1 bg-black/60 rounded p-0.5 cursor-pointer"><X size={12} className="text-white" /></button>
                </div>
              ))}
              {photos.length < MAX_SITE_PHOTOS && (
                <label className="h-20 w-28 rounded-lg border border-dashed border-[#D4AF37]/60 flex flex-col items-center justify-center text-[#D4AF37] text-[11px] font-bold cursor-pointer gap-1">
                  <Upload size={16} /> {busy === "upload" ? "جاري الرفع..." : "رفع صورة"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={busy !== null}
                    onChange={(e) => { const input = e.target; void uploadSitePhotos(input.files).then(() => { input.value = ""; }); }} />
                </label>
              )}
            </div>
          </Card>

          <SegmentedTabs ariaLabel="الاقتراحات" options={TIER_IDS.map((t) => ({ key: t, label: TIER_LABELS[t].name }))} value={tier} onChange={setTier} />

          <Card title={`تصميم ${TIER_LABELS[tier].name}`} hint="كل اقتراح له نموذجه (ممكن تغيّر لون الأرضية أو الإضاءة بين اقتراح وتاني).">
            {tier !== "economic_elegant" && (
              <button type="button" onClick={() => { setBriefs((cur) => ({ ...cur, [tier]: clone(cur.economic_elegant) })); setKelvins((cur) => ({ ...cur, [tier]: cur.economic_elegant })); }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4AF37] cursor-pointer hover:underline"><Copy size={12} /> نسخ من الاقتراح الأول</button>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="الدهان" wide>
                <SelectInput value={brief.paint.source} onChange={(v) => setBrief(tier, (b) => ({ ...b, paint: { ...b.paint, source: v === "custom" ? "custom" : "proposal" } }))} options={PAINT_SOURCES.map((v) => ({ value: v, label: SPACE_LABELS.paintSource[v] }))} emptyLabel={SPACE_LABELS.paintSource.proposal} />
                {brief.paint.source === "proposal" && (
                  <span className="block text-[11px] text-gray-300">{paintFromProposal ?? "ولّد المقترحات من تبويب «الألوان» عشان يتحدد الدهان."}</span>
                )}
              </Field>
              {brief.paint.source === "custom" && (
                <>
                  <Field label="اسم الدهان وكوده" error={errs.paint_custom} wide><TextInput value={brief.paint.custom_text} onChange={(v) => setBrief(tier, (b) => ({ ...b, paint: { ...b.paint, custom_text: v } }))} placeholder="مثال: Jotun - Breeze 0552" /></Field>
                  <div className="col-span-2"><ImagePick label="عينة لون الدهان (اختياري)" value={brief.paint.image} busy={busy !== null} onPick={(f) => upload("paint", f, (r) => setBrief(tier, (b) => ({ ...b, paint: { ...b.paint, image: r } })))} onClear={() => setBrief(tier, (b) => ({ ...b, paint: { ...b.paint, image: null } }))} /></div>
                </>
              )}

              <Field label="خامة الأرضية"><SelectInput value={brief.floor.material} onChange={(v) => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, material: FLOOR_MATERIALS.find((m) => m === v) ?? "porcelain" } }))} options={opts(SPACE_LABELS.floorMaterial)} emptyLabel={SPACE_LABELS.floorMaterial.porcelain} /></Field>
              <Field label="التشطيب"><SelectInput value={brief.floor.finish} onChange={(v) => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, finish: FLOOR_FINISHES.find((m) => m === v) ?? "glossy" } }))} options={opts(SPACE_LABELS.floorFinish)} emptyLabel={SPACE_LABELS.floorFinish.glossy} /></Field>
              <Field label="لون الأرضية" error={errs.floor_color}><TextInput value={brief.floor.color} onChange={(v) => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, color: v } }))} placeholder="رمادي" /></Field>
              <Field label="الشكل / النقشة" error={errs.floor_pattern}><TextInput value={brief.floor.pattern} onChange={(v) => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, pattern: v } }))} placeholder="عروق بيضاء" /></Field>
              <Field label="المقاس" error={errs.floor_size} wide><TextInput value={brief.floor.size} onChange={(v) => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, size: v } }))} placeholder="120×60 سم" /></Field>
              <div className="col-span-2"><ImagePick label="شكل البلاطة (اختياري)" value={brief.floor.image} busy={busy !== null} onPick={(f) => upload("floor", f, (r) => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, image: r } })))} onClear={() => setBrief(tier, (b) => ({ ...b, floor: { ...b.floor, image: null } }))} /></div>

              <Field label="السقف" wide>
                <SelectInput value={brief.ceiling.type} onChange={(v) => setBrief(tier, (b) => ({ ...b, ceiling: { ...b.ceiling, type: CEILING_TYPES.find((m) => m === v) ?? "flat_led_trough" } }))} options={opts(SPACE_LABELS.ceilingType)} emptyLabel={SPACE_LABELS.ceilingType.flat_led_trough} />
              </Field>
              <Field label="ملاحظة على السقف" error={errs.ceiling_note} wide><TextInput value={brief.ceiling.note} onChange={(v) => setBrief(tier, (b) => ({ ...b, ceiling: { ...b.ceiling, note: v } }))} /></Field>
              <div className="col-span-2"><ImagePick label="شكل تصميم السقف المطلوب (اختياري)" value={brief.ceiling.image} busy={busy !== null} onPick={(f) => upload("ceiling", f, (r) => setBrief(tier, (b) => ({ ...b, ceiling: { ...b.ceiling, image: r } })))} onClear={() => setBrief(tier, (b) => ({ ...b, ceiling: { ...b.ceiling, image: null } }))} /></div>

              <div className="col-span-2"><ToggleSwitch checked={brief.panels} onChange={(v) => setBrief(tier, (b) => ({ ...b, panels: v }))} label="بانوهات" /></div>
              <div className="col-span-2"><ToggleSwitch checked={brief.hidden_door} onChange={(v) => setBrief(tier, (b) => ({ ...b, hidden_door: v }))} label="باب غرفة مخفي" /></div>
              <div className="col-span-2"><ToggleSwitch checked={brief.tv_unit.enabled} onChange={(v) => setBrief(tier, (b) => ({ ...b, tv_unit: { ...b.tv_unit, enabled: v } }))} label="مكتبة تلفزيون" /></div>
              {brief.tv_unit.enabled && (
                <>
                  <Field label="وصف مكتبة التلفزيون" error={errs.tv_note} wide><TextInput value={brief.tv_unit.note} onChange={(v) => setBrief(tier, (b) => ({ ...b, tv_unit: { ...b.tv_unit, note: v } }))} placeholder="تصميم مودرن مع إضاءة ليد" /></Field>
                  <div className="col-span-2"><ImagePick label="شكل تصميم المكتبة (اختياري)" value={brief.tv_unit.image} busy={busy !== null} onPick={(f) => upload("tv", f, (r) => setBrief(tier, (b) => ({ ...b, tv_unit: { ...b.tv_unit, image: r } })))} onClear={() => setBrief(tier, (b) => ({ ...b, tv_unit: { ...b.tv_unit, image: null } }))} /></div>
                </>
              )}

              <Field label={`درجة الإضاءة (كلفن، ${KELVIN_MIN} إلى ${KELVIN_MAX})`} error={errs.light_kelvin} wide>
                <NumberInput value={kelvins[tier]} onChange={(v) => setKelvins((cur) => ({ ...cur, [tier]: v }))} placeholder="4000" />
                <div className="flex gap-2 pt-1">
                  {KELVIN_QUICK.map((k) => (
                    <button key={k} type="button" onClick={() => setKelvins((cur) => ({ ...cur, [tier]: String(k) }))} className="text-[11px] font-bold rounded-lg border border-[#243556] px-2 py-1 text-gray-300 cursor-pointer hover:border-[#D4AF37]/60">{k}K</button>
                  ))}
                </div>
              </Field>

              <Field label="الأثاث" wide>
                <SelectInput value={brief.furniture.set} onChange={(v) => setBrief(tier, (b) => ({ ...b, furniture: { ...b.furniture, set: FURNITURE_SETS.find((m) => m === v) ?? "modern_chic_dining" } }))} options={opts(SPACE_LABELS.furnitureSet)} emptyLabel={SPACE_LABELS.furnitureSet.modern_chic_dining} />
              </Field>
              <Field label={brief.furniture.set === "custom" ? "وصف الأثاث" : "إضافة على الأثاث (اختياري)"} error={errs.furniture_note} wide><TextInput value={brief.furniture.note} onChange={(v) => setBrief(tier, (b) => ({ ...b, furniture: { ...b.furniture, note: v } }))} /></Field>
              <Field label="ملاحظات إضافية" error={errs.extra_notes} wide>
                <textarea value={brief.extra_notes} onChange={(e) => setBrief(tier, (b) => ({ ...b, extra_notes: e.target.value }))} rows={3} className={INPUT_CLASS.replace("h-11", "min-h-20") + " py-2"} />
              </Field>
            </div>
          </Card>

          <GoldButton size="fill" disabled={busy !== null || !dirty} onClick={save}>{busy === "save" ? "جاري الحفظ..." : dirty ? "حفظ الفراغ" : "محفوظ"}</GoldButton>
          {notice && <p className="text-[11px] font-bold text-emerald-400">{notice}</p>}

          <Card title="البرومت لـ Gemini" hint="الصق البرومت في Gemini وارفق الصور بنفس الترتيب المكتوب تحت. البرومت بيتحدّث فوراً مع أي تعديل في النموذج.">
            <SegmentedTabs ariaLabel="شكل المخرج" options={[{ key: "render_only" as const, label: "صورة واقعية فقط" }, { key: "full_board" as const, label: "لوحة كاملة زي نموذجك" }]} value={mode} onChange={setMode} />
            {result && result.warnings.length > 0 && (
              <ul className="list-disc pr-4 space-y-1 text-[11px] font-bold text-amber-300">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            )}
            {result && (
              <>
                <textarea ref={promptRef} readOnly value={result.prompt} rows={14} className={INPUT_CLASS.replace("h-11", "min-h-60") + " py-2 leading-relaxed"} aria-label="البرومت" />
                <GoldButton size="fill" onClick={copyPrompt}><Copy size={14} /> {copied ? "اتنسخ" : "نسخ البرومت"}</GoldButton>
                {result.attachments.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-black text-[#D4AF37]">الصور اللي هترفقها في Gemini بالترتيب:</div>
                    <ul className="space-y-2">
                      {result.attachments.map((a) => (
                        <li key={a.n} className="flex items-center gap-2 rounded-xl border border-[#243556] bg-[#020B1C] p-2 text-[11px]">
                          <span className="font-black text-[#D4AF37] w-6 text-center">{a.n}</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={designImageUrl(a.path)} alt={a.label} className="h-10 w-14 object-cover rounded" />
                          <span className="flex-1 text-gray-200">{a.label}</span>
                          <a href={designImageUrl(a.path)} target="_blank" rel="noreferrer" className="text-[#D4AF37] font-bold cursor-pointer">فتح</a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
            <p className="text-[10px] text-gray-500 leading-relaxed">تقدر تعدّل البرومت قبل ما تلصقه. استقبال الصورة الناتجة من Gemini وتركيب لوحة التفاصيل هيتضافوا في الخطوة الجاية (تبويب «المعاينة»).</p>
          </Card>

          {confirmDelete ? (
            <div className="grid grid-cols-2 gap-2">
              <GoldButton size="fill" disabled={busy !== null} onClick={removeSpace}>تأكيد حذف الفراغ</GoldButton>
              <GoldButton toggle active={false} size="fill" onClick={() => setConfirmDelete(false)}>إلغاء</GoldButton>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 cursor-pointer hover:underline"><Trash2 size={13} /> حذف الفراغ</button>
          )}
        </>
      )}
    </div>
  );
}

// اختيار صورة مرجعية مفردة (رفع/عرض/حذف)
export function ImagePick({ label, value, busy, onPick, onClear }: { label: string; value: ImageRef | null; busy: boolean; onPick: (f: File | undefined) => void; onClear: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-[#243556] bg-[#020B1C] p-2">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={designImageUrl(value.path)} alt={label} className="h-12 w-16 object-cover rounded" />
      ) : (
        <div className="h-12 w-16 rounded border border-dashed border-[#243556]" aria-hidden />
      )}
      <div className="flex-1 text-[11px]">
        <div className="text-gray-200 font-bold">{label}</div>
        {value && <div className="text-gray-500 truncate">{value.name}</div>}
      </div>
      <label className="text-[11px] font-bold text-[#D4AF37] cursor-pointer px-2 py-1">
        {value ? "تغيير" : "رفع"}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
          onChange={(e) => { const input = e.target; onPick(input.files?.[0]); input.value = ""; }} />
      </label>
      {value && <button type="button" onClick={onClear} aria-label="حذف الصورة" className="text-rose-400 cursor-pointer p-1"><X size={14} /></button>}
    </div>
  );
}
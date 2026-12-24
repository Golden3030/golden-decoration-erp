"use client";

// تبويب «تصميم الوحدة»: كل فراغ بحالته، وتفتحه فتلاقي بياناته وألوانه والبرومت ونتيجة Gemini والاعتماد وطباعة اللوحة.
import LoadingScreen from "@/components/ai-designer/LoadingScreen";
import { useEffect, useRef, useState } from "react";
import { Copy, Plus, Printer, Trash2, Upload, X } from "lucide-react";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { ActionButton, Section } from "./ui";
import { Card, Field, INPUT_CLASS, NumberInput, SelectInput, TextInput } from "./fields";
import { ImagePick } from "./RoomsTab";
import PaintPick from "./PaintPick";
import BoardView from "./BoardView";
import { DesignApiError } from "@/lib/designProjectsApi";
import { parseNumberInput, type DesignProjectRow } from "@/lib/designProjectsLogic";
import { designImageUrl, uploadDesignImage } from "@/lib/designImagesApi";
import type { ImageKind } from "@/lib/designImages";
import { createSpace, deleteSpace, listSpaces, updateSpace } from "@/lib/designSpacesApi";
import { listPaintColors } from "@/lib/paintCatalogApi";
import type { PaintColorRow } from "@/lib/paintCatalog";
import { normalizeFavoritePaints } from "@/lib/favoritePaints";
import { resolveStyle } from "@/lib/designStyles";
import { ROOM_TYPE_LABELS, asRoomType, roomArea, type RoomType } from "@/lib/floorPlan";
import { ERRORS, SPACE_LABELS } from "@/lib/designerLabels";
import {
  CEILING_TYPES, FLOOR_FINISHES, FLOOR_MATERIALS, KELVIN_MAX, KELVIN_MIN, MAX_SITE_PHOTOS,
  emptySpaceForm, normalizeSitePhotos, spaceFormToPayload, spaceRowToForm, validateSpaceForm,
  type ImageRef, type SpaceBrief, type SpaceForm, type SpaceFormErrors, type SpaceRow,
} from "@/lib/spaceBrief";
import {
  UNIT_STATUS_LABELS, approvalBlockers, buildUnitBoard, clientNeeds, buildUnitPrompt, isWet, readUnitDesign, spaceType, suggestFromWall, unitStatus, withApprovalRule, copyFinishes, setResult,
  type PromptMode, type UnitDesign,
} from "@/lib/unitDesign";

const errMsg = (e: unknown) => (e instanceof DesignApiError ? e.message : ERRORS.generic);
const opts = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));
const STATUS_CLASS = { todo: "text-gray-500", review: "text-amber-300", approved: "text-emerald-400" } as const;

interface Draft { form: SpaceForm; type: RoomType; photos: ImageRef[]; design: UnitDesign; kelvin: string }
const draftOf = (row: SpaceRow): Draft => {
  const design = readUnitDesign(row);
  return {
    form: spaceRowToForm(row), type: spaceType(row), photos: normalizeSitePhotos(row.site_photos), design,
    kelvin: design.brief.light_kelvin === null ? "" : String(design.brief.light_kelvin),
  };
};

export default function UnitDesignTab({ project, onDirtyChange }: { project: DesignProjectRow; onDirtyChange?: (d: boolean) => void }) {
  const [copyTo, setCopyTo] = useState("all");
  const [spaces, setSpaces] = useState<SpaceRow[] | null>(null);
  const [catalog, setCatalog] = useState<PaintColorRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newForm, setNewForm] = useState<SpaceForm>(emptySpaceForm());
  const [newErrors, setNewErrors] = useState<SpaceFormErrors>({});
  const [formErrors, setFormErrors] = useState<SpaceFormErrors>({});
  const [checked, setChecked] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [mode, setMode] = useState<PromptMode>("full_board");
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);

  // تنبيه قبل ضياع التعديلات (تحديث الصفحة أو تغيير التاب)
  useEffect(() => {
    onDirtyChange?.(dirty);
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  async function copyDesign() {
    if (!saved || !spaces) return;
    const targets = spaces.filter((x) => x.id !== selectedId && (copyTo === "all" || x.id === copyTo));
    setBusy(true); setError(null); setNotice(null);
    let done = 0;
    try {
      for (const t of targets) {
        const row = await updateSpace(t.id, {
          name: t.name, length_m: t.length_m, width_m: t.width_m, site_photos: normalizeSitePhotos(t.site_photos),
          unit_design: copyFinishes(saved.design, readUnitDesign(t)),
        });
        setSpaces((l) => (l ?? []).map((x) => (x.id === row.id ? row : x)));
        done++;
      }
      setNotice(`اتنسخ التصميم لـ ${done} فراغ.`);
    } catch (e) { setError(`${errMsg(e)} (اتنسخ ${done} من ${targets.length})`); } finally { setBusy(false); }
  }

  // تحميل صور البرومت مرقمة بنفس ترتيبها
  async function downloadAll(list: { n: number; path: string }[]) {
    setBusy(true); setError(null);
    try {
      for (const a of list) {
        const res = await fetch(a.path.startsWith("/") ? a.path : designImageUrl(a.path));
        if (!res.ok) throw new Error("download");
        const url = URL.createObjectURL(await res.blob());
        const link = document.createElement("a");
        link.href = url; link.download = `${a.n}.${a.path.split(".").pop()}`; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
    } catch { setError("تعذّر تحميل بعض الصور، افتحها واحدة واحدة."); } finally { setBusy(false); }
  }

  function open(row: SpaceRow) {
    const d = draftOf(row);
    setSelectedId(row.id); setDraft(d); setSaved(d);
    setFormErrors({}); setError(null); setNotice(null); setChecked(false); setConfirmDelete(false);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, c] = await Promise.allSettled([listSpaces(project.id), listPaintColors()]);
      if (cancelled) return;
      const rows = s.status === "fulfilled" ? s.value : [];
      setSpaces(rows);
      setCatalog(c.status === "fulfilled" ? c.value : []);
      if (rows.length > 0) open(rows[0]);
      const failed = [s, c].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) setError(errMsg(failed.reason));
    })();
    return () => { cancelled = true; };
  }, [project.id]);

  async function persist(next: Draft, message: string) {
    if (!selectedId || !saved) return;
    const fe = validateSpaceForm(next.form);
    setFormErrors(fe);
    const kelvin = parseNumberInput(next.kelvin);
    if (Object.keys(fe).length || !kelvin.ok || (kelvin.value !== null && (!Number.isInteger(kelvin.value) || kelvin.value < KELVIN_MIN || kelvin.value > KELVIN_MAX))) {
      setError(`راجع اسم الفراغ ومقاساته، ودرجة الإضاءة بين ${KELVIN_MIN} و ${KELVIN_MAX}.`);
      return;
    }
    const edited: UnitDesign = { ...next.design, brief: { ...next.design.brief, light_kelvin: kelvin.value } };
    // زرار الاعتماد بيغيّر approved_at بس، فمابيتلغيش؛ أي تعديل تاني بيلغيه
    const design = withApprovalRule(saved.design, edited);
    setBusy(true); setError(null); setNotice(null);
    try {
      const row = await updateSpace(selectedId, { ...spaceFormToPayload(next.form), room_type: next.type, site_photos: next.photos, unit_design: design });
      setSpaces((l) => (l ?? []).map((x) => (x.id === row.id ? row : x)));
      open(row);
      setNotice(message);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  async function addSpace() {
    const v = validateSpaceForm(newForm);
    setNewErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true); setError(null);
    try {
      const row = await createSpace(project.id, spaceFormToPayload(newForm));
      setSpaces((l) => [...(l ?? []), row]);
      setAdding(false); setNewForm(emptySpaceForm());
      open(row);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  async function removeSpace() {
    if (!selectedId) return;
    setBusy(true); setError(null);
    try {
      await deleteSpace(selectedId);
      setSpaces((l) => (l ?? []).filter((x) => x.id !== selectedId));
      setSelectedId(null); setDraft(null); setSaved(null); setConfirmDelete(false);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  async function upload(kind: ImageKind, file: File | undefined, apply: (d: Draft, r: ImageRef) => Draft) {
    if (!file) return null;
    setBusy(true); setError(null);
    try {
      const ref = await uploadDesignImage(project.id, kind, file);
      setDraft((d) => (d ? apply(d, ref) : d));
      return ref;
    } catch (e) { setError(errMsg(e)); return null; } finally { setBusy(false); }
  }

  if (spaces === null) return <LoadingScreen label="جاري تحميل تصميم الوحدة..." />;

  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const setDesign = (p: Partial<UnitDesign>) => setDraft((d) => (d ? { ...d, design: { ...d.design, ...p } } : d));
  const setBrief = (p: Partial<SpaceBrief>) => setDraft((d) => (d ? { ...d, design: { ...d.design, brief: { ...d.design.brief, ...p } } } : d));

  const input = draft && {
    space: { name: draft.form.name, type: draft.type, lengthM: parseNumberInput(draft.form.lengthM).value, widthM: parseNumberInput(draft.form.widthM).value },
    design: { ...draft.design, brief: { ...draft.design.brief, light_kelvin: parseNumberInput(draft.kelvin).value } },
    sitePhotos: draft.photos,
    styleNameAr: resolveStyle(project.style_key).labelAr,
    client: clientNeeds(project),
  };
  const result = input ? buildUnitPrompt(input, mode) : null;
  const blockers = draft ? approvalBlockers(draft.design, draft.type, draft.photos.length) : [];
  const favorites = normalizeFavoritePaints((project as { favorite_paints?: unknown }).favorite_paints);
  const suggestion = draft?.design.wall ? suggestFromWall(draft.design.wall.hex) : null;
  const statuses = spaces.map((s) => unitStatus(readUnitDesign(s)));
  const brief = draft?.design.brief;
  const wet = draft ? isWet(draft.type) : false;
  const status = saved ? unitStatus(saved.design) : "todo";

  async function copyPrompt() {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.prompt); setNotice("اتنسخ البرومت."); }
    catch { promptRef.current?.select(); setNotice("اتحدد النص، انسخه يدوياً."); }
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}

      <Card title="فراغات الوحدة" hint={spaces.length ? `معتمد ${statuses.filter((s) => s === "approved").length} من ${spaces.length}` : undefined}>
        <div className="flex flex-wrap gap-2">
          {spaces.map((s, i) => (
            <button key={s.id} type="button" aria-pressed={s.id === selectedId}
              onClick={() => { if (s.id === selectedId) return; if (dirty) setError("احفظ الفراغ المفتوح الأول، أو اضغط «تجاهل التعديلات»."); else open(s); }}
              className={`min-h-12 px-3 py-1 rounded-xl border text-xs font-bold cursor-pointer text-right ${s.id === selectedId ? "border-[#D4AF37] text-[#D4AF37] bg-[#0c1e3d]" : "border-[#243556] text-gray-300 hover:border-[#D4AF37]/60"}`}>
              <span className="block">{s.name}{roomArea(s) !== null && <span className="text-gray-500 font-normal"> {roomArea(s)} م²</span>}</span>
              <span className={`block text-[10px] ${STATUS_CLASS[statuses[i]]}`}>{UNIT_STATUS_LABELS[statuses[i]]}</span>
            </button>
          ))}
          <button type="button" onClick={() => setAdding((a) => !a)} className="min-h-12 px-4 rounded-xl border border-dashed border-[#D4AF37]/60 text-xs font-bold text-[#D4AF37] cursor-pointer inline-flex items-center gap-1">
            <Plus size={14} /> فراغ جديد
          </button>
        </div>
        {adding && (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Field label="اسم الفراغ *" error={newErrors.name} wide><TextInput value={newForm.name} onChange={(v) => setNewForm({ ...newForm, name: v })} /></Field>
            <Field label="الطول (م)" error={newErrors.lengthM}><NumberInput value={newForm.lengthM} onChange={(v) => setNewForm({ ...newForm, lengthM: v })} allowDecimals /></Field>
            <Field label="العرض (م)" error={newErrors.widthM}><NumberInput value={newForm.widthM} onChange={(v) => setNewForm({ ...newForm, widthM: v })} allowDecimals /></Field>
            <div className="col-span-2"><ActionButton disabled={busy} onClick={addSpace}>إضافة الفراغ</ActionButton></div>
          </div>
        )}
        {spaces.length === 0 && !adding && <p className="text-xs text-gray-400">مفيش فراغات لسه. ارفع المخطط من «بيانات المشروع» أو أضف فراغ.</p>}
      </Card>

      {draft && brief && result && input && (
        <>
          <Section title="1) بيانات الفراغ">
            <div className="grid grid-cols-2 gap-3">
              <Field label="اسم الفراغ *" error={formErrors.name}><TextInput value={draft.form.name} onChange={(v) => patch({ form: { ...draft.form, name: v } })} /></Field>
              <Field label="نوع الفراغ"><SelectInput value={draft.type} onChange={(v) => patch({ type: asRoomType(v) })} options={opts(ROOM_TYPE_LABELS)} emptyLabel={ROOM_TYPE_LABELS.other} /></Field>
              <Field label="الطول (م)" error={formErrors.lengthM}><NumberInput value={draft.form.lengthM} onChange={(v) => patch({ form: { ...draft.form, lengthM: v } })} allowDecimals /></Field>
              <Field label="العرض (م)" error={formErrors.widthM}><NumberInput value={draft.form.widthM} onChange={(v) => patch({ form: { ...draft.form, widthM: v } })} allowDecimals /></Field>
            </div>
            <span className="block text-[11px] font-bold text-[#F0E6D2]/80">صور الموقع (الأولى هي مرجع الزاوية)</span>
            <div className="flex flex-wrap gap-2">
              {draft.photos.map((p, i) => (
                <div key={p.path} className="relative h-20 w-28 rounded-lg overflow-hidden border border-[#243556]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={designImageUrl(p.path)} alt={`صورة الموقع ${i + 1}`} className="h-full w-full object-cover" />
                  <button type="button" aria-label="حذف الصورة" onClick={() => patch({ photos: draft.photos.filter((x) => x.path !== p.path) })} className="absolute top-1 left-1 bg-black/60 rounded p-0.5 cursor-pointer"><X size={12} className="text-white" /></button>
                </div>
              ))}
              {draft.photos.length < MAX_SITE_PHOTOS && (
                <label className="h-20 w-28 rounded-lg border border-dashed border-[#D4AF37]/60 flex flex-col items-center justify-center text-[#D4AF37] text-[11px] font-bold cursor-pointer gap-1">
                  <Upload size={16} /> رفع صورة
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
                    onChange={(e) => { const el = e.target; void upload("site", el.files?.[0], (d, r) => ({ ...d, photos: [...d.photos, r].slice(0, MAX_SITE_PHOTOS) })); el.value = ""; }} />
                </label>
              )}
            </div>
          </Section>

          <Section title="2) الألوان والخامات" open>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1">
                <ImagePick label="تصميم مرجعي (عايز تصميم مماثل له)" value={draft.design.reference} busy={busy} onPick={(f) => void upload("reference", f, (d, r) => ({ ...d, design: { ...d.design, reference: r } }))} onClear={() => setDesign({ reference: null })} />
              </div>
              <PaintPick label="دهان الحوائط" value={draft.design.wall} catalog={catalog} favorites={favorites} onChange={(wall) => setDesign({ wall })} />
              <PaintPick label="دهان السقف" value={draft.design.ceiling} catalog={catalog} favorites={favorites} suggestionHex={suggestion?.ceiling} onChange={(ceiling) => setDesign({ ceiling })} />
              <PaintPick label="لون الأبواب والحلق" value={draft.design.doors} catalog={catalog} favorites={favorites} suggestionHex={suggestion?.doors} onChange={(doors) => setDesign({ doors })} />

              <div className="col-span-2"><ImagePick label="عينة لون الدهان (اختياري)" value={brief.paint.image} busy={busy} onPick={(f) => void upload("paint", f, (d, r) => ({ ...d, design: { ...d.design, brief: { ...d.design.brief, paint: { ...d.design.brief.paint, image: r } } } }))} onClear={() => setBrief({ paint: { ...brief.paint, image: null } })} /></div>
              <PaintPick label="حائط التميّز (اختياري)" value={draft.design.feature} catalog={catalog} favorites={favorites} onChange={(feature) => setDesign({ feature })} />
              <PaintPick label="لون الأثاث والستائر (اختياري)" value={draft.design.accents} catalog={catalog} favorites={favorites} onChange={(accents) => setDesign({ accents })} />

              {wet && (
                <>
                  <Field label="لون سيراميك الحوائط"><TextInput value={draft.design.wallTile.color} onChange={(color) => setDesign({ wallTile: { ...draft.design.wallTile, color } })} /></Field>
                  <Field label="مقاس سيراميك الحوائط"><TextInput value={draft.design.wallTile.size} onChange={(size) => setDesign({ wallTile: { ...draft.design.wallTile, size } })} /></Field>
                  <div className="col-span-2"><ImagePick label="عينة سيراميك الحوائط" value={draft.design.wallTile.image} busy={busy} onPick={(f) => void upload("floor", f, (d, r) => ({ ...d, design: { ...d.design, wallTile: { ...d.design.wallTile, image: r } } }))} onClear={() => setDesign({ wallTile: { ...draft.design.wallTile, image: null } })} /></div>
                </>
              )}

              <Field label="خامة الأرضية"><SelectInput value={brief.floor.material} onChange={(v) => setBrief({ floor: { ...brief.floor, material: FLOOR_MATERIALS.find((m) => m === v) ?? "porcelain" } })} options={opts(SPACE_LABELS.floorMaterial)} emptyLabel={SPACE_LABELS.floorMaterial.porcelain} /></Field>
              <Field label="التشطيب"><SelectInput value={brief.floor.finish} onChange={(v) => setBrief({ floor: { ...brief.floor, finish: FLOOR_FINISHES.find((m) => m === v) ?? "glossy" } })} options={opts(SPACE_LABELS.floorFinish)} emptyLabel={SPACE_LABELS.floorFinish.glossy} /></Field>
              <Field label="لون الأرضية"><TextInput value={brief.floor.color} onChange={(color) => setBrief({ floor: { ...brief.floor, color } })} /></Field>
              <Field label="الشكل / النقشة"><TextInput value={brief.floor.pattern} onChange={(pattern) => setBrief({ floor: { ...brief.floor, pattern } })} /></Field>
              <Field label="مقاس الأرضية" wide><TextInput value={brief.floor.size} onChange={(size) => setBrief({ floor: { ...brief.floor, size } })} /></Field>
              <div className="col-span-2"><ImagePick label="شكل الأرضيات" value={brief.floor.image} busy={busy} onPick={(f) => void upload("floor", f, (d, r) => ({ ...d, design: { ...d.design, brief: { ...d.design.brief, floor: { ...d.design.brief.floor, image: r } } } }))} onClear={() => setBrief({ floor: { ...brief.floor, image: null } })} /></div>

              <Field label="السقف" wide><SelectInput value={brief.ceiling.type} onChange={(v) => setBrief({ ceiling: { ...brief.ceiling, type: CEILING_TYPES.find((m) => m === v) ?? "flat_led_trough" } })} options={opts(SPACE_LABELS.ceilingType)} emptyLabel={SPACE_LABELS.ceilingType.flat_led_trough} /></Field>
              <Field label="ملاحظة على السقف" wide><TextInput value={brief.ceiling.note} onChange={(note) => setBrief({ ceiling: { ...brief.ceiling, note } })} /></Field>
              <div className="col-span-2"><ImagePick label="شكل السقف المطلوب" value={brief.ceiling.image} busy={busy} onPick={(f) => void upload("ceiling", f, (d, r) => ({ ...d, design: { ...d.design, brief: { ...d.design.brief, ceiling: { ...d.design.brief.ceiling, image: r } } } }))} onClear={() => setBrief({ ceiling: { ...brief.ceiling, image: null } })} /></div>

              <div className="col-span-2"><ToggleSwitch checked={brief.hidden_door} onChange={(hidden_door) => setBrief({ hidden_door })} label="باب مخفي" /></div>
                  <div className="col-span-2"><ToggleSwitch checked={brief.panels} onChange={(panels) => setBrief({ panels })} label="بانوهات" /></div>
                  <div className="col-span-2"><ToggleSwitch checked={brief.tv_unit.enabled} onChange={(enabled) => setBrief({ tv_unit: { ...brief.tv_unit, enabled } })} label="وحدة التلفزيون" /></div>
                  {brief.tv_unit.enabled && (
                    <>
                      <Field label="وصف وحدة التلفزيون" wide><TextInput value={brief.tv_unit.note} onChange={(note) => setBrief({ tv_unit: { ...brief.tv_unit, note } })} /></Field>
                      <div className="col-span-2"><ImagePick label="شكل وحدة التلفزيون" value={brief.tv_unit.image} busy={busy} onPick={(f) => void upload("tv", f, (d, r) => ({ ...d, design: { ...d.design, brief: { ...d.design.brief, tv_unit: { ...d.design.brief.tv_unit, image: r } } } }))} onClear={() => setBrief({ tv_unit: { ...brief.tv_unit, image: null } })} /></div>
                    </>
                  )}
              <Field label={`الإضاءة (كلفن ${KELVIN_MIN} إلى ${KELVIN_MAX})`} wide><NumberInput value={draft.kelvin} onChange={(kelvin) => patch({ kelvin })} placeholder="4000" /></Field>
              <Field label="الخلاطات والإكسسوارات" wide><TextInput value={draft.design.fixtures} onChange={(fixtures) => setDesign({ fixtures })} /></Field>
              <Field label="التجليد الخشبي" wide><TextInput value={draft.design.wood} onChange={(wood) => setDesign({ wood })} /></Field>
              <Field label={wet ? "الأطقم الصحية" : "الأثاث"} wide><TextInput value={draft.design.furniture} onChange={(furniture) => setDesign({ furniture })} /></Field>
              <Field label="ملاحظات إضافية" wide>
                <textarea value={brief.extra_notes} onChange={(e) => setBrief({ extra_notes: e.target.value })} rows={3} className={INPUT_CLASS.replace("h-11", "min-h-20") + " py-2"} />
              </Field>
            </div>
          </Section>

          {spaces.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#F0E6D2]">
              <span>انسخ الأرضية والسقف والدهانات إلى</span>
              <select aria-label="الفراغ المنسوخ إليه" value={copyTo} onChange={(e) => setCopyTo(e.target.value)} className={INPUT_CLASS + " !w-auto cursor-pointer"}>
                <option value="all">كل الفراغات</option>
                {spaces.filter((x) => x.id !== selectedId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              <ActionButton variant="secondary" disabled={busy || dirty} onClick={copyDesign}>نسخ</ActionButton>
            </div>
          )}

          <Section title="3) البرومت" open>
            <Field label="المطلوب من Gemini" wide>
              <SelectInput value={mode} onChange={(v) => setMode(v === "full_board" ? "full_board" : "render_only")} emptyLabel="لوحة كاملة بالتفاصيل"
                options={[{ value: "full_board", label: "لوحة كاملة بالتفاصيل (زي القالب)" }, { value: "render_only", label: "صورة واقعية فقط" }]} />
            </Field>
            {result.warnings.length > 0 && <ul className="list-disc pr-4 space-y-1 text-[11px] font-bold text-amber-300">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
            <textarea ref={promptRef} readOnly value={result.prompt} rows={10} aria-label="البرومت" className={INPUT_CLASS.replace("h-11", "min-h-40") + " py-2 leading-relaxed"} />
            <ActionButton onClick={copyPrompt}><Copy size={14} /> نسخ البرومت</ActionButton>
            {result.attachments.length > 0 && <ActionButton variant="secondary" disabled={busy} onClick={() => downloadAll(result.attachments)}>تحميل كل الصور</ActionButton>}
            {result.attachments.length > 0 && (
              <ul className="space-y-1">
                {result.attachments.map((a) => (
                  <li key={a.n} className="flex items-center gap-2 text-[11px] text-gray-200">
                    <span className="font-black text-[#D4AF37]">{a.n}</span><span className="flex-1">{a.label}</span>
                    <a href={a.path.startsWith("/") ? a.path : designImageUrl(a.path)} target="_blank" rel="noreferrer" className="font-bold text-[#D4AF37] cursor-pointer">فتح</a>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="4) النتيجة والاعتماد" open>
            <label className="flex items-center justify-center w-full h-11 rounded-xl border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-bold cursor-pointer hover:bg-[#D4AF37]/10">
              {draft.design.result ? "استبدال صورة النتيجة (بيلغي الاعتماد)" : "رفع صورة النتيجة من Gemini"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
                onChange={(e) => {
                  const el = e.target; const file = el.files?.[0]; el.value = "";
                  void upload("render", file, (d) => d).then((image) => {
                    if (!image) return;
                    setChecked(false);
                    void persist({ ...draft, design: setResult(draft.design, image, mode === "full_board") }, "اترفعت الصورة واتحفظ الفراغ.");
                  });
                }} />
            </label>
            {draft.design.result && (
              <BoardView data={buildUnitBoard(input)} renderImagePath={draft.design.result.image.path} imageOnly={draft.design.result.board} />
            )}
            {draft.design.history.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {draft.design.history.map((h) => (
                  <button key={h.path} type="button" disabled={busy} title="استرجاع النتيجة دي" onClick={() => persist({ ...draft, design: setResult(draft.design, h, draft.design.result?.board ?? false) }, "رجعت النتيجة السابقة.")} className="h-16 w-20 overflow-hidden rounded-lg border border-[#243556] cursor-pointer hover:border-[#D4AF37]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={designImageUrl(h.path)} alt="نتيجة سابقة" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {draft.design.result && status !== "approved" && (
              <>
                <ToggleSwitch checked={checked} onChange={setChecked} label="راجعت الصورة: الحوائط والفتحات مطابقة للموقع" />
                <ActionButton disabled={busy || dirty || !checked || blockers.length > 0}
                  onClick={() => persist({ ...draft, design: { ...draft.design, approved_at: new Date().toISOString() } }, "تم اعتماد الفراغ.")}>اعتماد الفراغ</ActionButton>
                {blockers.length > 0 && <p className="text-[11px] font-bold text-amber-300">ناقص للاعتماد: {blockers.join("، ")}.</p>}
                {dirty && <p className="text-[10px] text-gray-500">احفظ التعديلات قبل الاعتماد.</p>}
              </>
            )}
            {status === "approved" && !dirty && (
              <ActionButton onClick={() => window.print()}><Printer size={14} /> طباعة اللوحة A3 / حفظ PDF</ActionButton>
            )}
          </Section>

          <div className="sticky bottom-2 z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#020B1C]/95 p-2">
            <span role="status" className="text-[11px] font-bold text-emerald-400">{notice ?? (dirty ? "فيه تعديلات غير محفوظة" : "")}</span>
            <span>
              {dirty && saved && <ActionButton variant="secondary" onClick={() => { setDraft(saved); setError(null); }}>تجاهل</ActionButton>}
              <ActionButton disabled={busy || !dirty} onClick={() => persist(draft, "تم الحفظ.")}>{busy ? "جاري التنفيذ..." : dirty ? "حفظ الفراغ" : "محفوظ"}</ActionButton>
            </span>
          </div>

          {confirmDelete ? (
            <div className="grid grid-cols-2 gap-2">
              <ActionButton disabled={busy} onClick={removeSpace}>تأكيد حذف الفراغ</ActionButton>
              <ActionButton variant="secondary" onClick={() => setConfirmDelete(false)}>إلغاء</ActionButton>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 cursor-pointer hover:underline"><Trash2 size={13} /> حذف الفراغ</button>
          )}
        </>
      )}
    </div>
  );
}
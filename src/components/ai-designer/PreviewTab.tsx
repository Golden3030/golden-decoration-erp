"use client";

// تبويب «المعاينة»: رفع نتيجة Gemini لكل اقتراح، ومقارنتها بصورة الموقع (التصميم الإنشائي)، وتأكيد المطابقة،
// وتركيب لوحة «تفاصيل التصميم والفرش» بالخامات الحقيقية، وطباعة/حفظ PDF. الاقتراح مايبقاش «جاهز للعميل» إلا بعد تأكيد المطابقة.
import { useEffect, useMemo, useState } from "react";
import { Printer, Trash2 } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { Card } from "./fields";
import BoardView from "./BoardView";
import { TIER_IDS, type TierId } from "@/lib/colorAdvisor";
import { buildBoardData } from "@/lib/boardData";
import { DesignApiError, listProposals } from "@/lib/designProjectsApi";
import { type DesignProjectRow, type ProposalRow } from "@/lib/designProjectsLogic";
import { designImageUrl, uploadDesignImage } from "@/lib/designImagesApi";
import { listSpaces, updateSpaceRenders } from "@/lib/designSpacesApi";
import { resolveStyle } from "@/lib/designStyles";
import { ERRORS, SPACE_LABELS, TIER_LABELS } from "@/lib/designerLabels";
import { supabase } from "@/lib/supabaseClient";
import { normalizeBriefs, normalizeRenders, normalizeSitePhotos, type RenderEntry, type RenderKind, type SpaceRenders, type SpaceRow } from "@/lib/spaceBrief";

const errMsg = (e: unknown) => (e instanceof DesignApiError ? e.message : ERRORS.generic);

interface Props { project: DesignProjectRow }

export default function PreviewTab({ project }: Props) {
  const [spaces, setSpaces] = useState<SpaceRow[] | null>(null);
  const [proposals, setProposals] = useState<ProposalRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tier, setTier] = useState<TierId>("economic_elegant");
  const [kind, setKind] = useState<RenderKind>("render");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkWalls, setCheckWalls] = useState(false);
  const [checkNoExtra, setCheckNoExtra] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, p] = await Promise.allSettled([listSpaces(project.id), listProposals(project.id)]);
      if (cancelled) return;
      const rows = s.status === "fulfilled" ? s.value : [];
      setSpaces(rows);
      setProposals(p.status === "fulfilled" ? p.value : []);
      if (rows.length > 0) setSelectedId(rows[0].id);
      const failed = [s, p].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) setError(errMsg(failed.reason));
    })();
    return () => { cancelled = true; };
  }, [project.id]);

  const space = spaces?.find((s) => s.id === selectedId) ?? null;
  const renders = useMemo(() => normalizeRenders(space?.renders), [space]);
  const briefs = useMemo(() => normalizeBriefs(space?.briefs), [space]);
  const sitePhotos = useMemo(() => normalizeSitePhotos(space?.site_photos), [space]);
  const entry: RenderEntry | undefined = renders[tier];
  const prop = proposals.find((p) => p.tier === tier) ?? null;

  const board = useMemo(() => {
    if (!space) return null;
    return buildBoardData({
      tier,
      space: { name: space.name, lengthM: space.length_m, widthM: space.width_m },
      brief: briefs[tier],
      proposal: prop ? { colors: prop.colors, materials: prop.materials ?? {} } : null,
      anchorHex: project.anchor_hex,
      styleLabel: resolveStyle(project.style_key).labelAr,
    });
  }, [space, tier, briefs, prop, project.anchor_hex, project.style_key]);

  async function persist(next: SpaceRenders) {
    if (!space) return;
    setBusy(true); setError(null);
    try {
      const row = await updateSpaceRenders(space.id, next);
      setSpaces((l) => (l ?? []).map((x) => (x.id === row.id ? row : x)));
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  async function onUpload(file: File | undefined) {
    if (!file || !space) return;
    setBusy(true); setError(null);
    try {
      const image = await uploadDesignImage(project.id, "render", file);
      setCheckWalls(false); setCheckNoExtra(false);
      const next: SpaceRenders = { ...renders, [tier]: { image, kind, confirmed: false, confirmed_at: null, confirmed_by: null } };
      const row = await updateSpaceRenders(space.id, next); // الصورة الجديدة بتلغي أي تأكيد قديم
      setSpaces((l) => (l ?? []).map((x) => (x.id === row.id ? row : x)));
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  async function confirmMatch() {
    if (!entry) return;
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await persist({ ...renders, [tier]: { ...entry, confirmed: true, confirmed_at: new Date().toISOString(), confirmed_by: user?.id ?? null } });
    } finally { setBusy(false); }
  }

  const unconfirm = () => entry && persist({ ...renders, [tier]: { ...entry, confirmed: false, confirmed_at: null, confirmed_by: null } });
  async function removeRender() {
    const next = { ...renders };
    delete next[tier];
    setConfirmRemove(false); setCheckWalls(false); setCheckNoExtra(false);
    await persist(next);
  }

  if (spaces === null) return <p className="text-xs text-gray-400 p-4">جاري التحميل...</p>;
  if (spaces.length === 0) {
    return (
      <Card title="المعاينة">
        <p className="text-xs text-[#F0E6D2] leading-relaxed">أضف فراغ من تبويب «الغرف» الأول، وجهّز البرومت وولّد الصورة في Gemini، وبعدها ارفعها هنا.</p>
      </Card>
    );
  }

  const warnings: string[] = [];
  if (!prop) warnings.push("مقترح الألوان لسه ماتولّدش من تبويب «الألوان»، فمعظم عينات اللوحة هتبقى فاضية.");
  else if (briefs[tier].paint.source === "proposal" && !prop.materials?.walls) warnings.push("دهان الحوائط لسه ماتحددش من كتالوج الشركة (تبويب «الخامات»)، فاللوحة هتعرض اسم لون تقريبي بدل كود الشركة.");
  if (sitePhotos.length === 0) warnings.push("مفيش صورة موقع لهذا الفراغ، فمش هتقدر تقارن بالتصميم الإنشائي (ارفعها من تبويب «الغرف»).");

  const canConfirm = checkWalls && checkNoExtra && sitePhotos.length > 0;

  return (
    <div className="space-y-4">
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {spaces.map((s) => (
          <button key={s.id} type="button" aria-pressed={s.id === selectedId} onClick={() => { setSelectedId(s.id); setCheckWalls(false); setCheckNoExtra(false); setConfirmRemove(false); }}
            className={`h-10 px-4 rounded-xl border text-xs font-bold cursor-pointer ${s.id === selectedId ? "border-[#D4AF37] text-[#D4AF37] bg-[#0c1e3d]" : "border-[#243556] text-gray-300 hover:border-[#D4AF37]/60"}`}>{s.name}</button>
        ))}
      </div>

      <SegmentedTabs ariaLabel="الاقتراحات" options={TIER_IDS.map((t) => ({ key: t, label: TIER_LABELS[t].name }))} value={tier}
        onChange={(t) => { setTier(t); setCheckWalls(false); setCheckNoExtra(false); setConfirmRemove(false); }} />

      {!entry ? (
        <Card title={`رفع نتيجة ${TIER_LABELS[tier].name}`} hint="ارفع الصورة اللي طلعت من Gemini بالبرومت بتاع تبويب «الغرف» (JPG أو PNG أو WEBP، حتى 8 ميجا).">
          <SegmentedTabs ariaLabel="نوع الصورة" options={[{ key: "render" as const, label: "صورة واقعية فقط" }, { key: "board" as const, label: "لوحة كاملة من Gemini" }]} value={kind} onChange={setKind} />
          <p className="text-[11px] text-gray-400 leading-relaxed">{kind === "render" ? "البرنامج هيركّب لوحة التفاصيل بخاماتك الحقيقية حوالين الصورة." : "هتتعرض الصورة كما هي (فيها لوحة Gemini)، من غير لوحة البرنامج."}</p>
          <label className="flex items-center justify-center w-full h-11 rounded-xl border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-bold cursor-pointer hover:bg-[#D4AF37]/10 transition-all">
            {busy ? "جاري الرفع..." : "اختيار صورة النتيجة من الجهاز"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
              onChange={(e) => { const input = e.target; void onUpload(input.files?.[0]).then(() => { input.value = ""; }); }} />
          </label>
        </Card>
      ) : (
        <>
          <Card title="مقارنة بالتصميم الإنشائي" hint="قارن النتيجة بصورة الموقع قبل ما تأكد. موديلات الصور مش بتضمن الالتزام بالتصميم الإنشائي، فالتأكيد مسؤولية المهندس.">
            <div className="grid grid-cols-2 gap-2">
              <figure className="space-y-1">
                {sitePhotos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={designImageUrl(sitePhotos[0].path)} alt={SPACE_LABELS.attachmentLabels.site} className="w-full aspect-video object-cover rounded-lg border border-[#243556]" />
                ) : (
                  <div className="w-full aspect-video rounded-lg border border-dashed border-[#243556] flex items-center justify-center text-[11px] text-gray-500">لا توجد صورة موقع</div>
                )}
                <figcaption className="text-[10px] text-gray-400 text-center">{SPACE_LABELS.attachmentLabels.site}</figcaption>
              </figure>
              <figure className="space-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={designImageUrl(entry.image.path)} alt="النتيجة" className="w-full aspect-video object-cover rounded-lg border border-[#243556]" />
                <figcaption className="text-[10px] text-gray-400 text-center">النتيجة</figcaption>
              </figure>
            </div>
            {entry.confirmed ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-emerald-400">تم تأكيد المطابقة{entry.confirmed_at ? ` في ${new Date(entry.confirmed_at).toLocaleString("ar-EG")}` : ""}. الاقتراح جاهز للعميل.</p>
                <button type="button" disabled={busy} onClick={unconfirm} className="text-[11px] font-bold text-amber-300 cursor-pointer hover:underline">إلغاء التأكيد</button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-amber-300">لسه مش مؤكد المطابقة: غير جاهز للعميل.</p>
                <ToggleSwitch checked={checkWalls} onChange={setCheckWalls} label="الحوائط والفتحات (أبواب ونوافذ وبلكونة) في نفس أماكنها ونسبها" />
                <ToggleSwitch checked={checkNoExtra} onChange={setCheckNoExtra} label="مفيش مساحات أو عناصر إنشائية مضافة أو متشالة" />
                <GoldButton size="fill" disabled={busy || !canConfirm} onClick={confirmMatch}>تأكيد المطابقة مع التصميم الإنشائي</GoldButton>
              </div>
            )}
          </Card>

          {board && <BoardView data={board} renderImagePath={entry.image.path} imageOnly={entry.kind === "board"} />}

          {warnings.length > 0 && <ul className="list-disc pr-4 space-y-1 text-[11px] font-bold text-amber-300">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}

          <GoldButton size="fill" disabled={!entry.confirmed} onClick={() => window.print()}><Printer size={14} /> طباعة / حفظ PDF</GoldButton>
          {!entry.confirmed && <p className="text-[10px] text-gray-500">الطباعة بتتفتح بعد تأكيد المطابقة. في نافذة الطباعة اختار «حفظ كـ PDF».</p>}

          {confirmRemove ? (
            <div className="grid grid-cols-2 gap-2">
              <GoldButton size="fill" disabled={busy} onClick={removeRender}>تأكيد حذف النتيجة</GoldButton>
              <GoldButton toggle active={false} size="fill" onClick={() => setConfirmRemove(false)}>إلغاء</GoldButton>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#D4AF37] cursor-pointer">
                استبدال الصورة (بيلغي التأكيد)
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
                  onChange={(e) => { const input = e.target; void onUpload(input.files?.[0]).then(() => { input.value = ""; }); }} />
              </label>
              <button type="button" onClick={() => setConfirmRemove(true)} className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 cursor-pointer hover:underline"><Trash2 size={13} /> حذف النتيجة</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
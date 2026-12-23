"use client";

// تبويب «الألوان»: توليد المقترحات الثلاثة (بمحرك القواعد المحلي، بدون AI)، لوحة ألوان تفاعلية،
// تعديل لون عنصر واحد مع إعادة التحقق التلقائي وبدائل مقترحة، والمفضلة.
import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Save, Sparkles, Star } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { Card, ColorField, INPUT_CLASS, Swatch } from "./fields";
import {
  ELEMENTS, ELEMENT_ROLE, TIER_IDS, classifyLightness, classifyUndertone, generateProposals, normalizeHex, suggestAlternatives,
  validatePalette, type ElementId, type PaletteHex, type TierId,
} from "@/lib/colorAdvisor";
import { colorNameAr } from "@/lib/colorNames";
import { resolveStyle } from "@/lib/designStyles";
import { advisorInputFromRow, type DesignProjectRow, type FavoriteColorRow, type ProposalRow } from "@/lib/designProjectsLogic";
import {
  DesignApiError, addFavorite, listFavorites, listProposals, removeFavorite, saveGeneratedProposals, updateProjectAnchor, updateProposalColors,
} from "@/lib/designProjectsApi";
import {
  ADJUSTMENT_MESSAGES, ANCHOR_LIGHTNESS_LABELS, ELEMENT_LABELS, ERRORS, HARMONY_LABELS, ROLE_LABELS, RULE_MESSAGES, TIER_LABELS, UNDERTONE_LABELS,
} from "@/lib/designerLabels";

const errMsg = (e: unknown) => (e instanceof DesignApiError ? e.message : ERRORS.generic);

interface Props {
  project: DesignProjectRow;
  formDirty: boolean; // في تعديلات غير محفوظة في بيانات المشروع
  onProposalsGenerated: () => void;
  onAnchorSaved: (hex: string) => void;
}

export default function ColorsTab({ project, formDirty, onProposalsGenerated, onAnchorSaved }: Props) {
  const [floorDraft, setFloorDraft] = useState(project.anchor_hex ?? "");
  const [proposals, setProposals] = useState<ProposalRow[] | null>(null);
  const [favorites, setFavorites] = useState<FavoriteColorRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PaletteHex>>({});
  const [tier, setTier] = useState<TierId>("economic_elegant");
  const [busy, setBusy] = useState<"generate" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, f] = await Promise.all([listProposals(project.id), listFavorites()]);
        if (cancelled) return;
        setProposals(p);
        setFavorites(f);
      } catch (e) {
        if (cancelled) return;
        setProposals([]);
        setError(errMsg(e));
      }
    })();
    return () => { cancelled = true; };
  }, [project.id]);

  const anchor = project.anchor_hex;
  const ctx = useMemo(
    () => ({ floorHex: anchor ?? "#FFFFFF" }),
    [anchor]
  );
  const current = proposals?.find((p) => p.tier === tier) ?? null;
  const draft = current ? drafts[current.id] : undefined;
  const dirty = !!(current && draft && JSON.stringify(draft) !== JSON.stringify(current.colors));

  // الألوان الحالية (المعدّلة أو المحفوظة) + مخالفات القواعد + بدائل لكل عنصر مخالف: حساب واحد بمدخلات واضحة
  const view = useMemo(() => {
    if (!current || !anchor) return null;
    const palette: PaletteHex = draft ?? current.colors;
    const found = validatePalette(palette, ctx);
    const alts: Partial<Record<ElementId, string[]>> = {};
    for (const el of ELEMENTS) if (found.some((v) => v.element === el)) alts[el] = suggestAlternatives(palette, el, ctx);
    return { colors: palette, violations: found, alternatives: alts };
  }, [current, draft, anchor, ctx]);
  const colors = view?.colors ?? null;
  const violations = view?.violations ?? [];
  const alternatives = view?.alternatives ?? {};

  async function generate() {
    const input = advisorInputFromRow(project);
    if (!input) return;
    setBusy("generate");
    setError(null);
    try {
      const rows = await saveGeneratedProposals(project.id, generateProposals(input));
      setProposals(rows);
      setDrafts({});
      setConfirmRegen(false);
      onProposalsGenerated();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  function setElementColor(el: ElementId, hex: string) {
    if (!current || !colors) return;
    setDrafts((d) => ({ ...d, [current.id]: { ...colors, [el]: hex } }));
  }

  async function saveColors() {
    if (!current || !colors) return;
    setBusy("save");
    setError(null);
    try {
      const saved = await updateProposalColors(current.id, colors, violations);
      setProposals((list) => (list ?? []).map((p) => (p.id === saved.id ? saved : p)));
      setDrafts((d) => {
        const next = { ...d };
        delete next[current.id];
        return next;
      });
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function toggleFavorite(hex: string) {
    setError(null);
    try {
      const existing = favorites.find((f) => f.hex === hex);
      if (existing) {
        await removeFavorite(existing.id);
        setFavorites((l) => l.filter((f) => f.id !== existing.id));
      } else {
        const added = await addFavorite(hex, colorNameAr(hex));
        setFavorites((l) => [added, ...l]);
      }
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function saveFloor() {
    const hex = normalizeHex(floorDraft);
    if (!hex) { setError("كود اللون غير صحيح (مثال: #D8C8B0)."); return; }
    setBusy("save"); setError(null);
    try {
      await updateProjectAnchor(project.id, hex);
      onAnchorSaved(hex);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  const floorCard = (
    <Card title="لون الأرضية" hint="المقترحات بتتبني حواليه (مؤقتاً هنا لحد ما اختيار الألوان يتنقل لكل فراغ).">
      <ColorField value={floorDraft} onChange={setFloorDraft} />
      <GoldButton size="fill" disabled={busy !== null || !floorDraft.trim() || normalizeHex(floorDraft) === anchor} onClick={saveFloor}>حفظ لون الأرضية</GoldButton>
      {error && !anchor && <p className="text-[11px] font-bold text-rose-400">{error}</p>}
    </Card>
  );

  // ---------- حالات قبل التوليد ----------
  if (!anchor) return floorCard;
  if (proposals === null) return <p className="text-xs text-gray-400 p-4">جاري التحميل...</p>;

  const hasProposals = proposals.length > 0;
  const undertone = classifyUndertone(anchor);
  const lightness = classifyLightness(anchor);
  const styleName = resolveStyle(project.style_key).labelAr;
  const style = styleName ? `الطراز: ${styleName}` : "الطراز الافتراضي (مودرن)";

  return (
    <div className="space-y-4">
      {floorCard}
      <Card title="التوليد" hint="المقترحات بتتحسب بمحرك قواعد محلي (مفيش استدعاء لخدمة ذكاء اصطناعي)، فالنتيجة ثابتة لنفس البيانات.">
        <div className="flex items-center gap-3">
          <Swatch hex={anchor} size={44} />
          <div className="text-xs space-y-0.5">
            <div className="font-black text-[#D4AF37]">{colorNameAr(anchor)}</div>
            <div className="font-mono text-gray-300" dir="ltr">{anchor}</div>
            <div className="text-gray-400">درجة {UNDERTONE_LABELS[undertone]}، إضاءة {ANCHOR_LIGHTNESS_LABELS[lightness]} · {style}</div>
          </div>
        </div>
        {formDirty && (
          <p className="text-[11px] font-bold text-amber-300">في تعديلات غير محفوظة في بيانات المشروع. احفظها الأول عشان المقترحات تتبني على آخر تعديل.</p>
        )}
        {!hasProposals ? (
          <GoldButton size="fill" disabled={formDirty || busy !== null} onClick={generate}>
            <Sparkles size={14} /> {busy === "generate" ? "جاري التوليد..." : "توليد المقترحات الثلاثة"}
          </GoldButton>
        ) : confirmRegen ? (
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-amber-300">إعادة التوليد هتستبدل المقترحات الحالية وتمسح تعديلاتك عليها. متأكد؟</p>
            <div className="grid grid-cols-2 gap-2">
              <GoldButton size="fill" disabled={formDirty || busy !== null} onClick={generate}>
                {busy === "generate" ? "جاري التوليد..." : "أيوه، أعد التوليد"}
              </GoldButton>
              <GoldButton toggle active={false} size="fill" onClick={() => setConfirmRegen(false)}>إلغاء</GoldButton>
            </div>
          </div>
        ) : (
          <GoldButton toggle active={false} size="fill" disabled={formDirty || busy !== null} onClick={() => setConfirmRegen(true)}>
            <Sparkles size={14} /> إعادة توليد المقترحات
          </GoldButton>
        )}
        {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}
      </Card>

      {hasProposals && (
        <>
          <SegmentedTabs
            ariaLabel="المقترحات"
            options={TIER_IDS.map((t) => ({ key: t, label: TIER_LABELS[t].name }))}
            value={tier}
            onChange={setTier}
          />

          {current && colors ? (
            <>
              <Card title={`${TIER_LABELS[tier].name} · ${TIER_LABELS[tier].en}`} hint={`${TIER_LABELS[tier].summary} ${current.harmony ? "(" + HARMONY_LABELS[current.harmony] + ")" : ""}`}>
                <RoomSketch colors={colors} floor={anchor} />
                <p className="text-[10px] text-gray-500">مخطط ألوان تقريبي للتوضيح، مش صورة واقعية للغرفة ولا رسم تنفيذي.</p>
              </Card>

              <div className="grid grid-cols-1 gap-3">
                {ELEMENTS.map((el) => (
                  <ElementCard
                    key={el}
                    element={el}
                    hex={colors[el]}
                    generatedHex={current.generated_colors[el]}
                    isFavorite={favorites.some((f) => f.hex === colors[el].toUpperCase())}
                    messages={violations.filter((v) => v.element === el).map((v) => RULE_MESSAGES[v.code])}
                    alternatives={alternatives[el] ?? []}
                    onChange={(h) => setElementColor(el, h)}
                    onToggleFavorite={() => toggleFavorite(colors[el].toUpperCase())}
                  />
                ))}
              </div>

              {violations.length === 0 ? (
                <p className="text-[11px] font-bold text-emerald-400">اللوحة الحالية متوافقة مع كل قواعد الألوان.</p>
              ) : (
                <p className="text-[11px] font-bold text-amber-300">في {violations.length} ملاحظة على اللوحة الحالية (موضحة تحت كل عنصر مع بدائل مقترحة).</p>
              )}

              {current.adjustments.length > 0 && (
                <Card title="تعديلات المحرك التلقائية">
                  <ul className="space-y-1 text-[11px] text-gray-300 list-disc pr-4">
                    {current.adjustments.map((a, i) => (
                      <li key={i}>{ELEMENT_LABELS[a.element]}: {ADJUSTMENT_MESSAGES[a.code]}</li>
                    ))}
                  </ul>
                </Card>
              )}

              {dirty && (
                <GoldButton size="fill" disabled={busy !== null} onClick={saveColors}>
                  <Save size={14} /> {busy === "save" ? "جاري الحفظ..." : "حفظ تعديلات الألوان"}
                </GoldButton>
              )}
            </>
          ) : (
            <p className="text-xs text-gray-400">المقترح ده مش موجود. أعد التوليد.</p>
          )}
        </>
      )}
    </div>
  );
}

// ---------- كارت عنصر لوني ----------
function ElementCard({ element, hex, generatedHex, isFavorite, messages, alternatives, onChange, onToggleFavorite }: {
  element: ElementId; hex: string; generatedHex: string; isFavorite: boolean; messages: string[]; alternatives: string[];
  onChange: (hex: string) => void; onToggleFavorite: () => void;
}) {
  // نص الإدخال اليدوي: بيتزامن مع اللون لما يتغير من برا (المنتقي أو البدائل أو إعادة الضبط)
  const [text, setText] = useState(hex);
  const [prev, setPrev] = useState(hex);
  if (prev !== hex) {
    setPrev(hex);
    setText(hex);
  }

  function onText(v: string) {
    setText(v);
    const n = normalizeHex(v);
    if (n && n !== hex) onChange(n);
  }

  return (
    <div className={`rounded-2xl border bg-[#07132a] overflow-hidden ${messages.length ? "border-amber-400/60" : "border-[#D4AF37]/30"}`}>
      <div className="h-16 w-full" style={{ backgroundColor: hex }} aria-hidden />
      <div className="p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-black text-[#D4AF37]">{ELEMENT_LABELS[element]}</div>
            <div className="text-[10px] text-gray-500">{ROLE_LABELS[ELEMENT_ROLE[element]]} · {colorNameAr(hex)}</div>
          </div>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? "إزالة من المفضلة" : "إضافة للمفضلة"}
            aria-pressed={isFavorite}
            className="h-9 w-9 shrink-0 rounded-lg border border-[#243556] flex items-center justify-center cursor-pointer hover:border-[#D4AF37]/60"
          >
            <Star size={16} className={isFavorite ? "text-[#D4AF37] fill-[#D4AF37]" : "text-gray-500"} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="relative h-11 w-11 shrink-0 rounded-xl border border-[#243556] overflow-hidden cursor-pointer" title="تغيير اللون">
            <span className="absolute inset-0" style={{ backgroundColor: hex }} />
            <input
              type="color"
              value={hex.toLowerCase()}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
              className="absolute inset-0 opacity-0 cursor-pointer"
              aria-label={"تغيير لون " + ELEMENT_LABELS[element]}
            />
          </label>
          <input
            type="text"
            dir="ltr"
            value={text}
            onChange={(e) => onText(e.target.value)}
            onBlur={() => setText(hex)}
            className={INPUT_CLASS + " font-mono text-left"}
            aria-label={"كود لون " + ELEMENT_LABELS[element]}
          />
          {hex !== generatedHex && (
            <button
              type="button"
              onClick={() => onChange(generatedHex)}
              title="رجوع للون اللي اقترحه المحرك"
              aria-label="رجوع للون المقترح الأصلي"
              className="h-11 w-11 shrink-0 rounded-xl border border-[#243556] flex items-center justify-center cursor-pointer hover:border-[#D4AF37]/60"
            >
              <RotateCcw size={15} className="text-[#D4AF37]" />
            </button>
          )}
        </div>

        {messages.length > 0 && (
          <ul className="space-y-1">
            {messages.map((m, i) => (
              <li key={i} className="text-[11px] font-bold text-amber-300">{m}</li>
            ))}
          </ul>
        )}
        {alternatives.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] text-gray-400">بدائل مقترحة (اضغط لتطبيق):</div>
            <div className="flex flex-wrap gap-2">
              {alternatives.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => onChange(a)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243556] bg-[#020B1C] px-2 py-1.5 cursor-pointer hover:border-[#D4AF37]/60"
                >
                  <Swatch hex={a} size={20} />
                  <span className="text-[10px] font-mono text-gray-300" dir="ltr">{a}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- مخطط الغرفة بالألوان (SVG بسيط، مش صورة واقعية) ----------
function RoomSketch({ colors, floor }: { colors: PaletteHex; floor: string }) {
  return (
    <svg viewBox="0 0 320 200" className="w-full rounded-xl border border-[#243556]" role="img" aria-label="مخطط توضيحي لألوان الغرفة">
      <polygon points="0,0 320,0 280,30 40,30" fill={colors.ceiling} />
      <rect x="40" y="30" width="240" height="100" fill={colors.walls} />
      <polygon points="0,0 40,30 40,130 0,170" fill={colors.feature} />
      <polygon points="320,0 280,30 280,130 320,170" fill={colors.walls} />
      <polygon points="320,0 280,30 280,130 320,170" fill="#000" opacity="0.08" />
      <polygon points="0,170 40,130 280,130 320,170 320,200 0,200" fill={floor} />
      <rect x="205" y="58" width="40" height="72" rx="2" fill={colors.doors} stroke="#000" strokeOpacity="0.25" />
      <circle cx="238" cy="96" r="2.5" fill={colors.accents} />
      <rect x="70" y="102" width="100" height="28" rx="6" fill={colors.accents} />
      <rect x="62" y="96" width="14" height="34" rx="5" fill={colors.accents} />
      <rect x="164" y="96" width="14" height="34" rx="5" fill={colors.accents} />
      <circle cx="262" cy="72" r="7" fill={colors.accents} />
      <rect x="260" y="79" width="4" height="51" fill={colors.accents} />
    </svg>
  );
}
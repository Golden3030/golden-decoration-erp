"use client";

// كارت «فهم تفضيلات العميل بالذكاء الاصطناعي»: ملاحظات حرة ← اقتراحات تراجعها وتختار منها قبل التطبيق.
// بيستدعي الخدمة بضغطة زرار صريحة فقط، ومفيش حاجة بتتطبق أو بتتحفظ تلقائياً.
import { useState } from "react";
import { Sparkles } from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { Card, INPUT_CLASS, SwatchRow } from "./fields";
import { requestColorPreferences } from "@/lib/designAiClient";
import {
  COLOR_PREFS_MAX_NOTES, applySuggestionPatch, suggestedFields,
  type ColorPreferenceSuggestion, type SuggestionField,
} from "@/lib/colorPreferences";
import type { DesignProjectForm } from "@/lib/designProjectsLogic";
import { findStyle } from "@/lib/designStyles";
import { AI_PREFS, ERRORS, LUXURY_LEVEL_LABELS } from "@/lib/designerLabels";

interface Props {
  form: DesignProjectForm;
  designProjectId: string | null;
  errorText?: string;
  onApply: (patch: Partial<DesignProjectForm>) => void;
}

function valueText(f: SuggestionField, s: ColorPreferenceSuggestion): string | null {
  if (f === "styleKey") return findStyle(s.styleKey)?.nameAr ?? null;
  if (f === "luxuryLevel") return s.luxuryLevel ? LUXURY_LEVEL_LABELS[s.luxuryLevel] : null;
  if (f === "needsSpaciousFeel") return s.needsSpaciousFeel === null ? null : s.needsSpaciousFeel ? AI_PREFS.yes : AI_PREFS.no;
  if (f === "keepFurniture") return s.keepFurniture === null ? null : s.keepFurniture ? AI_PREFS.yes : AI_PREFS.no;
  return null;
}

export default function AiPreferencesCard({ form, designProjectId, errorText, onApply }: Props) {
  const notes = form.clientNotes; // الملاحظات جزء من بيانات المشروع وبتتحفظ معاه
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<ColorPreferenceSuggestion | null>(null);
  const [selected, setSelected] = useState<SuggestionField[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [applied, setApplied] = useState(false);

  async function analyze() {
    setBusy(true);
    setError(null);
    setApplied(false);
    try {
      const res = await requestColorPreferences(notes.trim(), designProjectId);
      setSuggestion(res.suggestion);
      setSelected(suggestedFields(res.suggestion));
      setRemaining(res.usage.remainingToday);
    } catch (e) {
      setSuggestion(null);
      setError(e instanceof Error && e.message ? e.message : ERRORS.generic);
    } finally {
      setBusy(false);
    }
  }

  function toggle(f: SuggestionField, on: boolean) {
    setSelected((cur) => (on ? [...cur.filter((x) => x !== f), f] : cur.filter((x) => x !== f)));
  }

  function apply() {
    if (!suggestion) return;
    onApply(applySuggestionPatch(form, suggestion, selected));
    setApplied(true);
  }

  const fields = suggestion ? suggestedFields(suggestion) : [];

  return (
    <Card title={AI_PREFS.title} hint={AI_PREFS.hint}>
      <textarea
        value={notes}
        onChange={(e) => onApply({ clientNotes: e.target.value.slice(0, COLOR_PREFS_MAX_NOTES) })}
        rows={4}
        placeholder={AI_PREFS.placeholder}
        className={INPUT_CLASS.replace("h-11", "min-h-24") + " py-2"}
        aria-label={AI_PREFS.title}
      />
      {errorText && <p className="text-[11px] font-bold text-rose-400">{errorText}</p>}
      <div className="flex items-center justify-between text-[10px] text-gray-500">
        <span dir="ltr">{AI_PREFS.counter(notes.length, COLOR_PREFS_MAX_NOTES)}</span>
        {remaining !== null && <span>{AI_PREFS.remaining(remaining)}</span>}
      </div>
      <GoldButton size="fill" disabled={busy || notes.trim().length === 0} onClick={analyze}>
        <Sparkles size={14} /> {busy ? AI_PREFS.busy : AI_PREFS.button}
      </GoldButton>
      {error && <p className="text-[11px] font-bold text-rose-400">{error}</p>}

      {suggestion && (
        <div className="space-y-3 border-t border-[#243556] pt-3">
          {suggestion.summary && (
            <p className="text-xs text-[#F0E6D2] leading-relaxed">
              <span className="font-black text-[#D4AF37]">{AI_PREFS.understood}: </span>
              {suggestion.summary}
            </p>
          )}
          {fields.length === 0 ? (
            <p className="text-[11px] text-gray-400">{AI_PREFS.nothing}</p>
          ) : (
            <div className="space-y-3">
              {fields.map((f) => (
                <div key={f} className="space-y-1.5">
                  <ToggleSwitch checked={selected.includes(f)} onChange={(on) => toggle(f, on)} label={AI_PREFS.fields[f]} />
                  {f === "favoriteColors" && <SwatchRow hexes={suggestion.favoriteColors} />}
                  {f === "unwantedColors" && <SwatchRow hexes={suggestion.unwantedColors} />}
                  {valueText(f, suggestion) && <div className="text-xs font-bold text-[#F0E6D2] pr-1">{valueText(f, suggestion)}</div>}
                </div>
              ))}
              <GoldButton size="fill" disabled={selected.length === 0} onClick={apply}>{AI_PREFS.apply}</GoldButton>
              {applied && <p className="text-[11px] font-bold text-emerald-400">{AI_PREFS.applied}</p>}
            </div>
          )}
          {suggestion.unclear.length > 0 && (
            <div>
              <div className="text-[11px] font-black text-[#D4AF37] mb-1">{AI_PREFS.unclearTitle}</div>
              <ul className="list-disc pr-4 space-y-1 text-[11px] text-gray-300">
                {suggestion.unclear.map((q, i) => <li key={i}>{q}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
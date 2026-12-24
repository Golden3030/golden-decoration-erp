"use client";

// تبويب «الحصر»: بنود تشطيبات التصميم جنب بنود حصر التشطيب الموجودة في مقايسة العميل، مع حذف أي بند.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ActionButton } from "./ui";
import { Card } from "./fields";
import LoadingScreen from "./LoadingScreen";
import { supabase } from "@/lib/supabaseClient";
import { fetchLaborConfig } from "@/lib/laborLoader";
import { listSpaces } from "@/lib/designSpacesApi";
import type { DesignProjectRow } from "@/lib/designProjectsLogic";
import type { EstimateLineShape } from "@/lib/bomEngine";
import { designTakeoff } from "@/lib/designTakeoff";

type Line = EstimateLineShape;
type Spec = { lines: Line[]; enabled?: boolean; [k: string]: unknown };
const money = (n: number) => Math.round(n).toLocaleString("en-US");
const cost = (l: Line) => l.quantity * l.unitPrice + l.laborCost;

async function readSpec(projectId: string, category: string): Promise<Spec | null> {
  const { data, error } = await supabase.from("finishing_specs").select("value").eq("project_id", projectId).eq("category", category);
  if (error) throw error;
  return data?.length ? (JSON.parse(data[data.length - 1].value) as Spec) : null;
}

// الجديد يتكتب الأول وبعدين القديم يتمسح، عشان الفشل مايضيعش البنود
async function writeSpec(projectId: string, category: string, spec: Spec) {
  const old = await supabase.from("finishing_specs").select("id").eq("project_id", projectId).eq("category", category);
  if (old.error) throw old.error;
  const ins = await supabase.from("finishing_specs").insert({ project_id: projectId, category, item: "spec_data", value: JSON.stringify(spec), notes: "" });
  if (ins.error) throw ins.error;
  const ids = (old.data ?? []).map((x) => x.id);
  if (ids.length) {
    const del = await supabase.from("finishing_specs").delete().in("id", ids);
    if (del.error) throw del.error;
  }
}

function Lines({ lines, onDelete }: { lines: Line[]; onDelete: (i: number) => void }) {
  return (
    <ul className="divide-y divide-[#243556]">
      {lines.map((l, i) => (
        <li key={`${l.name}-${i}`} className="flex items-center gap-2 py-2 text-[11px] text-[#F0E6D2]">
          <span className="flex-1">{l.name}<span className="block text-gray-500">{l.quantity} {l.unit}</span></span>
          <span className={cost(l) > 0 ? "font-bold" : "font-bold text-amber-300"}>{cost(l) > 0 ? `${money(cost(l))} ج` : "غير مسعّر"}</span>
          <button type="button" aria-label={`حذف ${l.name}`} onClick={() => onDelete(i)} className="cursor-pointer text-rose-400 p-1"><X size={14} /></button>
        </li>
      ))}
    </ul>
  );
}

export default function DesignTakeoffTab({ project }: { project: DesignProjectRow }) {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [finishing, setFinishing] = useState<Spec | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const linked = project.project_id;

  async function compute(useSaved: boolean) {
    setBusy(true); setMessage(null);
    try {
      const [spaces, i, m, f, lab, design, quick] = await Promise.all([
        listSpaces(project.id),
        supabase.from("takeoff_items").select("*").order("sort_order"),
        supabase.from("takeoff_materials").select("*").order("sort_order"),
        supabase.from("takeoff_room_factors").select("*"),
        fetchLaborConfig(),
        linked ? readSpec(linked, "unitDesign") : null,
        linked ? readSpec(linked, "quickBom") : null,
      ]);
      if (i.error || m.error || f.error || lab.error || !lab.config) throw new Error("takeoff_tables");
      const r = designTakeoff(
        (i.data ?? []).map((x) => ({ ...x, labor_per_m2: Number(x.labor_per_m2 || 0) })),
        (m.data ?? []).map((x) => ({ ...x, coefficient: Number(x.coefficient), pack_size: Number(x.pack_size), unit_price: Number(x.unit_price || 0) })),
        (f.data ?? []).map((x) => ({ ...x, factor: Number(x.factor) })),
        lab.config!, spaces, project.ceiling_height_m,
      );
      const saved = useSaved && design?.enabled && Array.isArray(design.lines);
      setLines(saved ? design.lines : r.lines);
      setAdded(!!design?.enabled);
      setWarnings(r.warnings);
      setFinishing(quick?.enabled && Array.isArray(quick.lines) ? quick : null);
    } catch {
      setLines([]); setMessage("تعذّر حساب الحصر. تأكد من جداول معاملات الحصر وصلاحياتك.");
    } finally { setBusy(false); }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void compute(true); }, [project.id]);

  async function save(category: "unitDesign" | "quickBom", spec: Spec, done: string) {
    if (!linked) return false;
    setBusy(true); setMessage(null);
    try { await writeSpec(linked, category, spec); setMessage(done); return true; }
    catch { setMessage("تعذّر الحفظ في مقايسة العميل."); return false; }
    finally { setBusy(false); }
  }

  if (lines === null) return <LoadingScreen label="جاري حساب الحصر..." />;
  const designSpec = (l: Line[]): Spec => ({ enabled: l.length > 0, lines: l, createdAt: new Date().toISOString() });
  const materials = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const labor = lines.reduce((s, l) => s + l.laborCost, 0);
  const repeated = finishing ? finishing.lines.filter((q) => lines.some((l) => l.category === q.category)) : [];

  return (
    <div className="space-y-4">
      {warnings.length > 0 && <ul className="list-disc pr-4 text-[11px] font-bold text-amber-300">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <Card title="بنود تصميم الوحدة" hint="بدون خصم أبواب وشبابيك وبدون هالك غير قص البلاط. الإدارة والإشراف بتتحسب في المقايسة.">
        <Lines lines={lines} onDelete={(i) => {
          const next = lines.filter((_, k) => k !== i);
          setLines(next);
          if (added) void save("unitDesign", designSpec(next), "اتحذف من المقايسة.");
        }} />
        <p className="text-xs font-bold text-[#D4AF37]">خامات {money(materials)} ج + مصنعيات {money(labor)} ج = {money(materials + labor)} ج</p>
        <ActionButton variant="secondary" disabled={busy} onClick={() => compute(false)}>إعادة الحساب</ActionButton>
        <ActionButton disabled={busy || !linked || lines.length === 0} onClick={async () => { if (await save("unitDesign", designSpec(lines), "اتضافت للمقايسة.")) setAdded(true); }}>
          {added ? "تحديث المقايسة" : "إضافة للمقايسة"}
        </ActionButton>
        {!linked && <p className="text-[11px] font-bold text-amber-300">اربط المشروع بمشروع عميل مسجل من «بيانات المشروع» واحفظ.</p>}
        {message && <p role="status" className="text-[11px] font-bold text-emerald-400">{message}</p>}
      </Card>

      {finishing && repeated.length > 0 && (
        <Card title="بنود من حصر التشطيب في نفس الأقسام" hint="راجع المكرر واحذف اللي مش عايزه.">
          <Lines lines={repeated} onDelete={async (i) => {
            const spec = { ...finishing, lines: finishing.lines.filter((l) => l !== repeated[i]) };
            if (window.confirm("يتحذف من مقايسة العميل؟") && (await save("quickBom", spec, "اتحذف من حصر التشطيب."))) setFinishing(spec);
          }} />
        </Card>
      )}
    </div>
  );
}

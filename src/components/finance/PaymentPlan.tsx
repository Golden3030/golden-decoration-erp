"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Trash2 } from "lucide-react";
import DateInput from "@/components/ui/DateInput";
import { allocatePayments, packageContractValues, zeroUnsigned } from "@/lib/money";

// خطة دفعات العقود (مكانها المالية). ربط الاستحقاق بمرحلة بنفس أرقام مراحل المشاريع
const STAGES = ["التعديل المعماري", "أعمال المباني", "تأسيس السباكة", "تأسيس الكهرباء", "المحارة والمصيص", "الجبس بورد والأسقف", "الأرضيات", "تأسيس الدهانات", "الأبواب والنجارة", "الألوميتال والشبابيك", "التشطيبات النهائية", "النظافة والتسليم"];
const WEIGHTS = [5, 5, 10, 10, 15, 10, 15, 10, 5, 5, 5, 5];
const FIELD = "w-full h-10 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 text-xs outline-none focus:border-[#D4AF37]";

/** نسبة الإنجاز التراكمية اللي عندها المرحلة بتخلص، بعد استبعاد المراحل الملغية */
function stageCumulative(stageId: number, excluded: number[]) {
  const total = WEIGHTS.reduce((s, w, i) => (excluded.includes(i + 1) ? s : s + w), 0);
  const upto = WEIGHTS.reduce((s, w, i) => (i + 1 > stageId || excluded.includes(i + 1) ? s : s + w), 0);
  return total ? Math.round((upto / total) * 100) : 0;
}

export default function PaymentPlan({ refreshKey = 0 }: { refreshKey?: number }) {
  const [received, setReceived] = useState(0);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [name, setName] = useState("دفعة مقدمة عند توقيع العقد");
  const [percent, setPercent] = useState(40);
  const [dueDate, setDueDate] = useState("");
  const [stageId, setStageId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from("users").select("role").eq("id", user.id).single();
        setCanEdit(["admin", "owner", "manager", "accountant"].includes(String(data?.role || "").toLowerCase()));
      }
      const res = await supabase.from("projects").select("id, project_name, customer_id, area, contract_value, progress_percentage, stages_exclusions").order("project_name");
      if (res.error) alert("تعذر تحميل المشاريع: " + res.error.message);
      const terms = await supabase.from("crm_contract_terms").select("customer_id, path, package");
      const statuses = await supabase.from("customers").select("id, status");
      const values = zeroUnsigned(packageContractValues(res.data || [], terms.data || []), res.data || [], statuses.data || []);
      setProjects((res.data || []).map((p: any) => ({ ...p, contract_value: values[p.id] ?? p.contract_value })));
    })();
  }, []);

  const load = async (id: string) => {
    if (!id) {
      setReceived(0);
      return setRows([]);
    }
    const paid = await supabase.from("transactions").select("amount").eq("project_id", id).eq("type", "inflow");
    setReceived((paid.data || []).reduce((s, t) => s + Number(t.amount || 0), 0));
    const { data, error } = await supabase.from("project_installments").select("*").eq("project_id", id).order("due_date", { ascending: true });
    if (error) alert("تعذر تحميل الدفعات: " + error.message);
    setRows(data || []);
  };
  useEffect(() => { load(projectId); }, [projectId, refreshKey]);

  const project = projects.find((p) => String(p.id) === projectId);
  const value = Number(project?.contract_value || 0);
  const amount = Math.round((percent / 100) * value);
  const planned = rows.reduce((s, r) => s + Number(r.percentage || 0), 0);

  const add = async () => {
    if (!name.trim() || !amount) return alert("اكتب اسم الدفعة. وقيمة العقد بتظهر بعد ما العميل يبقى (تم التعاقد).");
    if (planned + percent > 100 && !window.confirm(`مجموع الدفعات هيبقى ${planned + percent}% (أكتر من 100%). تكمل؟`)) return;
    setSaving(true);
    const { error } = await supabase.from("project_installments").insert({
      project_id: projectId, milestone_name: name.trim(), percentage: percent, amount,
      due_date: dueDate || null, linked_stage_id: stageId ? Number(stageId) : null, status: "pending",
    });
    setSaving(false);
    if (error) return alert("فشل إضافة القسط: " + error.message);
    setName("");
    setDueDate("");
    setStageId("");
    load(projectId);
  };

  const remove = async (id: string) => {
    if (!window.confirm("هل أنت متأكد من حذف هذا القسط المجدول؟")) return;
    const { error } = await supabase.from("project_installments").delete().eq("id", id);
    if (error) return alert("فشل حذف القسط: " + error.message);
    load(projectId);
  };

  return (
    <div className="bg-[#07132a] border border-[#D4AF37]/30 rounded-3xl p-5 space-y-4 text-right" dir="rtl">
      <h3 className="text-[#D4AF37] font-black text-base">🧾 خطة الدفعات والأقساط</h3>
      <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={FIELD}>
        <option value="">-- اختر المشروع --</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.project_name}</option>)}
      </select>

      {project && (
        <>
          <p className="text-xs font-bold text-gray-400">إجمالي العقد: {value.toLocaleString("en-US")} ج.م — المجدول: {planned}% — المدفوع الفعلي: {received.toLocaleString("en-US")} ج.م</p>
          <div className="overflow-x-auto">
            <table className="app-table w-full">
              <thead>
                <tr><th>الدفعة</th><th>المرحلة</th><th>النسبة</th><th>القيمة (ج.م)</th><th>الاستحقاق</th><th>السداد</th><th></th></tr>
              </thead>
              <tbody>
                {allocatePayments(rows, received).map((r: any) => {
                  const due = r.remaining > 0 && r.linked_stage_id && Number(project.progress_percentage || 0) >= stageCumulative(r.linked_stage_id, project.stages_exclusions || []);
                  return (
                    <tr key={r.id}>
                      <td>{r.milestone_name}</td>
                      <td>{STAGES[r.linked_stage_id - 1] || "عام"}</td>
                      <td>{r.percentage}%</td>
                      <td>{Number(r.amount).toLocaleString("en-US")}</td>
                      <td>{r.due_date || "مع تقدم التنفيذ"}</td>
                      <td>{r.remaining <= 0 ? "تم السداد ✓" : r.covered > 0 ? `مدفوع ${r.covered.toLocaleString("en-US")} — باقي ${r.remaining.toLocaleString("en-US")}` : due ? "مستحقة الآن 🚨" : "في انتظار الموعد"}</td>
                      <td>{canEdit && r.covered === 0 && <button type="button" onClick={() => remove(r.id)} className="text-rose-400 cursor-pointer" aria-label="حذف"><Trash2 size={14} /></button>}</td>
                    </tr>
                  );
                })}
                {!rows.length && <tr><td colSpan={7}>لم تُجدول دفعات لهذا المشروع بعد.</td></tr>}
              </tbody>
            </table>
          </div>

          {canEdit && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الدفعة" className={FIELD} />
              <input type="number" min={1} max={100} value={percent} onChange={(e) => setPercent(Number(e.target.value))} placeholder="النسبة %" className={FIELD} />
              <DateInput value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              <select value={stageId} onChange={(e) => setStageId(e.target.value)} className={FIELD}>
                <option value="">بدون ربط بمرحلة</option>
                {STAGES.map((s, i) => <option key={s} value={i + 1}>{i + 1}. {s}</option>)}
              </select>
              <button type="button" disabled={saving} onClick={add} className="h-10 rounded-xl border border-[#D4AF37] text-[#D4AF37] text-xs font-black cursor-pointer disabled:opacity-50">
                إضافة {amount.toLocaleString("en-US")} ج.م
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

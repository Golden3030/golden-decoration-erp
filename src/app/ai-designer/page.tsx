"use client";

// Golden AI Designer: مستشار الألوان والتصميم الداخلي (بيانات المشروع، تصميم الوحدة، الخامات، التقرير).
import { ActionButton } from "@/components/ai-designer/ui";
import LoadingScreen from "@/components/ai-designer/LoadingScreen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Palette, Plus, Save, Trash2 } from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import ProjectDataTab from "@/components/ai-designer/ProjectDataTab";
import MaterialsTab from "@/components/ai-designer/MaterialsTab";
import UnitDesignTab from "@/components/ai-designer/UnitDesignTab";
import DesignTakeoffTab from "@/components/ai-designer/DesignTakeoffTab";
import UnitReportTab from "@/components/ai-designer/UnitReportTab";
import { Card, Swatch } from "@/components/ai-designer/fields";
import {
  DesignApiError, createDesignProject, deleteDesignProject, getCurrentUserRole, listCustomerProjects, listCustomersForLink,
  listDesignProjects, updateDesignProject, type CustomerOption,
} from "@/lib/designProjectsApi";
import { customerToFormPatch, projectToFormPatch, type AutoFillMap, type LinkedProject } from "@/lib/designAutofill";
import {
  canDeleteDesign, canManagePaintCatalog, canUseDesigner, emptyForm, formToPayload, rowToForm, validateForm,
  type DesignProjectForm, type DesignProjectRow, type FormErrors,
} from "@/lib/designProjectsLogic";
import { ERRORS, STATUS_LABELS } from "@/lib/designerLabels";
import { resolveStyle } from "@/lib/designStyles";
import { normalizeFloorPlan } from "@/lib/floorPlan";

type TabKey = "data" | "unit" | "materials" | "takeoff" | "report";
const TABS = [
  { key: "data" as const, label: "بيانات المشروع" },
  { key: "unit" as const, label: "تصميم الوحدة" },
  { key: "materials" as const, label: "الخامات" },
  { key: "takeoff" as const, label: "الحصر" },
  { key: "report" as const, label: "التقرير" },
];

const errMsg = (e: unknown) => (e instanceof DesignApiError ? e.message : ERRORS.generic);

export default function AiDesignerPage() {
  const [me, setMe] = useState<{ id: string; role: string } | null>(null);
  const [booting, setBooting] = useState(true);
  const [projects, setProjects] = useState<DesignProjectRow[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(false);

  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<DesignProjectRow | null>(null);
  const [form, setForm] = useState<DesignProjectForm>(emptyForm());
  const [errors, setErrors] = useState<FormErrors>({});
  const [tab, setTab] = useState<TabKey>("data");
  const [unitDirty, setUnitDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customersError, setCustomersError] = useState<string | null>(null);
  const [customerProjects, setCustomerProjects] = useState<LinkedProject[]>([]);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [autoFillNote, setAutoFillNote] = useState<string | null>(null);
  // آخر قيم اتعبّت تلقائياً (عشان ما نكتبش فوق اللي المستخدم كتبه بنفسه)
  const autoFilledRef = useRef<AutoFillMap>({});
  const formRef = useRef<DesignProjectForm>(form);
  useEffect(() => {
    formRef.current = form;
  }, [form]);

  const dirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(saved ? rowToForm(saved) : emptyForm()),
    [form, saved]
  );

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      setProjects(await listDesignProjects());
    } catch (e) {
      setListError(errMsg(e));
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const u = await getCurrentUserRole();
        setMe(u);
        if (u && canUseDesigner(u.role)) await loadList();
      } finally {
        setBooting(false);
      }
    })();
  }, [loadList]);

  async function openEditor(row: DesignProjectRow | null) {
    setSaved(row);
    setForm(row ? rowToForm(row) : emptyForm());
    setErrors({});
    setNotice(null);
    setConfirmLeave(false);
    setTab("data");
    setAutoFillNote(null);
    setProjectsError(null);
    setCustomerProjects([]);
    autoFilledRef.current = {};
    formRef.current = row ? rowToForm(row) : emptyForm();
    setEditing(true);
    if (row?.customer_id) void loadCustomerProjects(row.customer_id);
    if (me) {
      try {
        setCustomers(await listCustomersForLink(me.role, me.id));
        setCustomersError(null);
      } catch (e) {
        setCustomers([]);
        setCustomersError(errMsg(e));
      }
    }
  }

  function leaveEditor() {
    setEditing(false);
    setConfirmLeave(false);
    void loadList();
  }

  async function save() {
    const v = validateForm(form);
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setNotice({ ok: false, text: "راجع الحقول المظللة قبل الحفظ." });
      setTab("data");
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const payload = formToPayload(form);
      const row = saved ? await updateDesignProject(saved.id, payload) : await createDesignProject(payload);
      setSaved(row);
      setForm(rowToForm(row));
      setNotice({ ok: true, text: "تم الحفظ." });
    } catch (e) {
      setNotice({ ok: false, text: errMsg(e) });
    } finally {
      setSaving(false);
    }
  }

  // رفع المخطط محتاج مشروع محفوظ: بنحفظ الجديد تلقائياً
  async function ensureProject(): Promise<string | null> {
    if (saved) return saved.id;
    const v = validateForm(formRef.current);
    setErrors(v);
    if (Object.keys(v).length > 0) return null;
    const row = await createDesignProject(formToPayload(formRef.current));
    setSaved(row);
    setForm(rowToForm(row));
    return row.id;
  }

  async function remove(id: string) {
    try {
      await deleteDesignProject(id);
      setConfirmDeleteId(null);
      await loadList();
    } catch (e) {
      setConfirmDeleteId(null);
      setListError(errMsg(e));
    }
  }

  const patchForm = (patch: Partial<DesignProjectForm>) => setForm((f) => ({ ...f, ...patch }));

  async function loadCustomerProjects(customerId: string): Promise<LinkedProject[]> {
    try {
      const list = await listCustomerProjects(customerId);
      setCustomerProjects(list);
      setProjectsError(null);
      return list;
    } catch (e) {
      setCustomerProjects([]);
      setProjectsError(errMsg(e));
      return [];
    }
  }

  // تطبيق بيانات مشروع العميل على الفورم (الحقول الفاضية أو المتعبّية تلقائياً بس)
  function applyLinkedProject(p: LinkedProject, base: DesignProjectForm) {
    const r = projectToFormPatch(p, base, autoFilledRef.current);
    autoFilledRef.current = r.auto;
    patchForm({ projectId: p.id, ...r.patch });
    setAutoFillNote(`اتعبّت بيانات الوحدة من مشروع «${p.project_name || "بدون اسم"}». راجعها قبل الحفظ.`);
  }

  async function onCustomerChange(customerId: string) {
    setAutoFillNote(null);
    const base: DesignProjectForm = { ...formRef.current, customerId, projectId: "" };
    const customer = customers.find((c) => c.id === customerId);
    if (customer) {
      const r = customerToFormPatch(customer, base, autoFilledRef.current);
      autoFilledRef.current = r.auto;
      Object.assign(base, r.patch);
    }
    patchForm({ customerId, projectId: "", clientName: base.clientName, clientPhone: base.clientPhone });
    if (!customerId) {
      setCustomerProjects([]);
      return;
    }
    const list = await loadCustomerProjects(customerId);
    if (list.length === 1) applyLinkedProject(list[0], { ...formRef.current, ...base, projectId: "" });
  }

  function onProjectChange(projectId: string) {
    if (!projectId) {
      patchForm({ projectId: "" });
      setAutoFillNote(null);
      return;
    }
    const p = customerProjects.find((x) => x.id === projectId);
    if (p) applyLinkedProject(p, formRef.current);
  }

  // ---------- الهيكل العام ----------
  const shell = (children: React.ReactNode) => (
    <main className="min-h-screen bg-[#020B1C] relative overflow-hidden font-alexandria" dir="rtl">
      <Sidebar />
      <section className="flex-1 flex flex-col lg:pr-sidebar m-0">
        <Header />
        <div className="p-4 md:p-8 space-y-5 text-right max-w-5xl w-full">{children}</div>
      </section>
    </main>
  );

  if (booting) return shell(<LoadingScreen label="جاري تحميل Golden AI Designer..." />);

  if (!me || !canUseDesigner(me.role)) {
    return shell(
      <Card title="Golden AI Designer">
        <p className="text-xs text-[#F0E6D2]">الشاشة دي متاحة للأدوار الداخلية المصرح لها بوحدة التصميم فقط.</p>
      </Card>
    );
  }

  const title = (
    <div>
      <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2.5">
        <Palette size={22} /> Golden AI Designer
      </h1>
      <p className="text-white text-xs mt-2">مستشار ألوان وتصميم داخلي: ارفع مخطط الشقة وادخل البيانات، وجهّز تصميم كل فراغ.</p>
    </div>
  );

  // ---------- قائمة المشاريع ----------
  if (!editing) {
    return shell(
      <>
        {title}
        <ActionButton onClick={() => openEditor(null)}>
          <Plus size={14} /> مشروع تصميم جديد
        </ActionButton>
        {listError && <p className="text-xs font-bold text-rose-400">{listError}</p>}
        {listLoading && <p className="text-xs text-gray-400">جاري التحميل...</p>}
        {!listLoading && !listError && projects.length === 0 && (
          <Card title="لا توجد مشاريع تصميم بعد">
            <p className="text-xs text-gray-300">ابدأ بمشروع جديد، وهتلاقيه هنا لاستكماله في أي وقت.</p>
          </Card>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {projects.map((p) => (
            <div key={p.id} className="bg-[#07132a] border border-[#D4AF37]/40 rounded-2xl p-4 space-y-3">
              <button type="button" onClick={() => openEditor(p)} className="w-full text-right cursor-pointer space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-[#D4AF37]">{p.title}</span>
                  <span className="text-[10px] font-bold px-2 py-1 rounded-lg border border-[#243556] text-gray-300">
                    {STATUS_LABELS[p.status as keyof typeof STATUS_LABELS] ?? p.status}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-gray-400">
                  {p.anchor_hex && <Swatch hex={p.anchor_hex} size={18} />}
                  <span>{p.client_name || "بدون عميل"}</span>
                  {resolveStyle(p.style_key).labelAr && <span>· {resolveStyle(p.style_key).labelAr}</span>}
                  <span>· {new Date(p.updated_at).toLocaleDateString("ar-EG")}</span>
                </div>
              </button>
              {canDeleteDesign(me.role) &&
                (confirmDeleteId === p.id ? (
                  <div className="grid grid-cols-2 gap-2">
                    <ActionButton onClick={() => remove(p.id)}>تأكيد الحذف</ActionButton>
                    <ActionButton variant="secondary" onClick={() => setConfirmDeleteId(null)}>إلغاء</ActionButton>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(p.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 cursor-pointer hover:underline"
                  >
                    <Trash2 size={13} /> حذف
                  </button>
                ))}
            </div>
          ))}
        </div>
      </>
    );
  }

  // ---------- المحرر ----------
  return shell(
    <>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => (dirty ? setConfirmLeave(true) : leaveEditor())}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] cursor-pointer hover:underline"
        >
          <ArrowRight size={14} /> المشاريع
        </button>
        <span className={`text-[11px] font-bold ${dirty ? "text-amber-300" : "text-gray-500"}`}>
          {dirty ? "تعديلات غير محفوظة" : saved ? "محفوظ" : "مشروع جديد"}
        </span>
      </div>

      {confirmLeave && (
        <div className="rounded-xl border border-amber-400/60 bg-[#07132a] p-3 space-y-2">
          <p className="text-xs font-bold text-amber-300">في تعديلات غير محفوظة هتضيع لو خرجت.</p>
          <div className="grid grid-cols-2 gap-2">
            <ActionButton onClick={leaveEditor}>خروج بدون حفظ</ActionButton>
            <ActionButton variant="secondary" onClick={() => setConfirmLeave(false)}>رجوع للتعديل</ActionButton>
          </div>
        </div>
      )}

      <h1 className="text-lg font-black text-[#D4AF37]">{form.title.trim() || "مشروع تصميم جديد"}</h1>

      <SegmentedTabs ariaLabel="أقسام مشروع التصميم" options={TABS} value={tab} onChange={(t: TabKey) => { if (!unitDirty || window.confirm("فيه تعديلات غير محفوظة في الفراغ. تسيبها؟")) setTab(t); }} />

      {tab === "data" && (
        <ProjectDataTab
          form={form}
          errors={errors}
          customers={customers}
          customersError={customersError}
          customerProjects={customerProjects}
          projectsError={projectsError}
          autoFillNote={autoFillNote}
          designProjectId={saved?.id ?? null}
          onCustomerChange={onCustomerChange}
          onProjectChange={onProjectChange}
          onChange={patchForm}
          floorPlan={normalizeFloorPlan(saved?.floor_plan)}
          ensureProject={ensureProject}
          onPlanChange={(plan) => setSaved((s) => (s && plan.path.startsWith(`design/${s.id}/`) ? { ...s, floor_plan: plan } : s))}
        />
      )}
      {tab === "unit" &&
        (saved ? (
          <UnitDesignTab project={saved} onDirtyChange={setUnitDirty} />
        ) : (
          <Card title="تصميم الوحدة">
            <p className="text-xs text-[#F0E6D2]">احفظ المشروع الأول، وبعدها ارفع المخطط أو أضف الفراغات.</p>
          </Card>
        ))}

      {tab === "materials" &&
        (saved ? (
          <MaterialsTab canManage={canManagePaintCatalog(me.role)} />
        ) : (
          <Card title="الخامات">
            <p className="text-xs text-[#F0E6D2]">احفظ المشروع الأول، وبعدها تقدر تدير كتالوج الدهانات.</p>
          </Card>
        ))}

      {tab === "takeoff" &&
        (saved ? <DesignTakeoffTab project={saved} /> : (
          <Card title="الحصر"><p className="text-xs text-[#F0E6D2]">احفظ المشروع الأول، وبعدها أضف الفراغات.</p></Card>
        ))}

      {tab === "report" &&
        (saved ? (
          <UnitReportTab project={saved} />
        ) : (
          <Card title="التقرير">
            <p className="text-xs text-[#F0E6D2]">احفظ المشروع الأول، وبعدها صمّم الفراغات واعتمدها.</p>
          </Card>
        ))}

      <ActionButton disabled={saving || !dirty} onClick={save}>
        <Save size={14} /> {saving ? "جاري الحفظ..." : saved ? "حفظ التعديلات" : "حفظ المشروع"}
      </ActionButton>
      {notice && <p className={`text-xs font-bold ${notice.ok ? "text-emerald-400" : "text-rose-400"}`}>{notice.text}</p>}
    </>
  );
}
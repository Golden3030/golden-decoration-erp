"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { ShieldCheck, History, Loader2 } from "lucide-react";

const ACTION_LABELS: Record<string, string> = {
  view: "عرض",
  create: "إضافة",
  edit: "تعديل",
  approve: "اعتماد",
  cancel: "إلغاء",
  print: "طباعة",
  export: "تصدير"
};

const MODULE_LABELS: Record<string, string> = {
  finishing_portal: "بوابة التشطيبات والديكور",
  manufacturing_portal: "بوابة المطابخ والدريسنج والمصنع",
  factory_dashboard: "لوحة تحكم المصنع",
  warehouses: "إدارة المخازن ومواقع التخزين",
  inventory_items: "دليل الأصناف والخامات",
  inventory_balances: "أرصدة المخزون والتنبيهات",
  inventory_vouchers: "أذون المخازن",
  suppliers: "الموردون",
  purchasing: "المشتريات وفواتير الموردين",
  manufacturing_products: "منتجات المصنع وقوائم BOM",
  work_orders: "أوامر التشغيل والإنتاج",
  quality_control: "مراقبة الجودة",
  delivery_installation: "التسليم والتركيب",
  manufacturing_costs: "التكاليف والحسابات التصنيعية",
  rbac_management: "إدارة الصلاحيات",
  audit_logs: "سجل التدقيق والعمليات الحساسة"
};

export default function FactoryPermissionsPage() {
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [rolePermissions, setRolePermissions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [overrides, setOverrides] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedRole, setSelectedRole] = useState("factory_manager");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [tab, setTab] = useState<"matrix" | "users" | "audit">("matrix");

  useEffect(() => {
    document.title = "الصلاحيات وسجل التدقيق | Golden Decoration";
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/factory/permissions");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "غير مصرح لك بعرض شاشة الصلاحيات.");
      setRoles(data.roles || []);
      setPermissions(data.permissions || []);
      setRolePermissions(data.rolePermissions || []);
      setUsers(data.users || []);
      setOverrides(data.overrides || []);
      setAuditLogs(data.auditLogs || []);
      if (!selectedUserId && (data.users || []).length > 0) {
        setSelectedUserId(data.users[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleRolePerm(permissionId: string, currentlyEnabled: boolean) {
    setSavingKey(permissionId);
    try {
      const res = await fetch("/api/factory/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "role_permission",
          role_code: selectedRole,
          permission_id: permissionId,
          enabled: !currentlyEnabled
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل تحديث الصلاحية.");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingKey(null);
    }
  }

  async function changeUserRole(userId: string, newRole: string) {
    setSavingKey(`role:${userId}`);
    try {
      const res = await fetch("/api/factory/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "user_role", user_id: userId, role: newRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل تغيير دور الموظف.");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingKey(null);
    }
  }

  async function setUserOverride(userId: string, permissionId: string, state: "inherit" | "allow" | "deny") {
    setSavingKey(`ov:${userId}:${permissionId}`);
    try {
      const res = await fetch("/api/factory/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "user_override",
          user_id: userId,
          permission_id: permissionId,
          state
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل حفظ تخصيص المستخدم.");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingKey(null);
    }
  }

  const modules = Array.from(new Set(permissions.map((p) => p.module)));
  const actions = ["view", "create", "edit", "approve", "cancel", "print", "export"];

  return (
    <main className="min-h-screen flex bg-[#020B1C] relative overflow-hidden" dir="rtl">
      <Sidebar />
      <section className="w-full lg:pr-sidebar m-0 min-h-screen flex flex-col">
        <Header />

        <div className="p-4 md:p-8 space-y-6 text-right flex-1">
          <div className="border-b border-[#D4AF37]/20 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2">
                <ShieldCheck className="w-6 h-6" />
                <span>إدارة الصلاحيات الدقيقة وسجل التدقيق (Audit Log)</span>
              </h1>
              <p className="text-white text-xs mt-1.5">
                تخصيص مصفوفة الصلاحيات على مستوى الخادم وتوزيع الأدوار ومتابعة العمليات الحساسة.
              </p>
            </div>
            <div className="flex gap-2 bg-[#07132a] p-1 rounded-xl border border-[#D4AF37]/30 text-xs font-bold">
              <button
                type="button"
                onClick={() => setTab("matrix")}
                className={`px-4 py-2 rounded-lg cursor-pointer ${tab === "matrix" ? "bg-[#D4AF37] text-[#020B1C]" : "text-gray-300"}`}
              >
                مصفوفة الأدوار
              </button>
              <button
                type="button"
                onClick={() => setTab("users")}
                className={`px-4 py-2 rounded-lg cursor-pointer ${tab === "users" ? "bg-[#D4AF37] text-[#020B1C]" : "text-gray-300"}`}
              >
                الموظفون والاستثناءات
              </button>
              <button
                type="button"
                onClick={() => setTab("audit")}
                className={`px-4 py-2 rounded-lg cursor-pointer ${tab === "audit" ? "bg-[#D4AF37] text-[#020B1C]" : "text-gray-300"}`}
              >
                سجل التدقيق
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 text-rose-300 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="p-10 text-center text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-2">
              <Loader2 className="animate-spin w-4 h-4" />
              <span>جاري التحميل...</span>
            </div>
          ) : tab === "matrix" ? (
            <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-black text-[#D4AF37]">اختر الدور الوظيفي للتخصيص:</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="h-10 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 text-xs font-bold outline-none"
                >
                  {roles.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name_ar} ({r.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="app-table w-full text-right text-xs min-w-[750px]">
                  <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                    <tr>
                      <th className="p-3">الوحدة</th>
                      {actions.map((a) => (
                        <th key={a} className="p-3 text-center">
                          {ACTION_LABELS[a]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1f2d4d]">
                    {modules.map((mod) => (
                      <tr key={mod} className="hover:bg-[#020B1C]/40">
                        <td className="p-3 font-bold text-[#F0E6D2]">
                          {MODULE_LABELS[mod] || mod}
                          <span className="block text-[10px] text-gray-500 font-mono">{mod}</span>
                        </td>
                        {actions.map((act) => {
                          const perm = permissions.find((p) => p.module === mod && p.action === act);
                          if (!perm) return <td key={act} className="p-3 text-center text-gray-600">-</td>;
                          const enabled = rolePermissions.some(
                            (rp) => rp.role_code === selectedRole && rp.permission_id === perm.id
                          );
                          return (
                            <td key={act} className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={enabled}
                                disabled={savingKey === perm.id}
                                onChange={() => toggleRolePerm(perm.id, enabled)}
                                className="w-4 h-4 accent-[#D4AF37] cursor-pointer disabled:opacity-50"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === "users" ? (
            <div className="space-y-6">
              <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] overflow-hidden">
                <div className="p-4 bg-[#0b1b3d] border-b border-[#D4AF37]/30">
                  <h3 className="text-[#D4AF37] font-black text-sm">تعيين أدوار الموظفين</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="app-table w-full text-right text-xs min-w-[650px]">
                    <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                      <tr>
                        <th className="p-3.5">الاسم</th>
                        <th className="p-3.5">البريد الإلكتروني</th>
                        <th className="p-3.5">الدور الحالي وتعديله</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1f2d4d]">
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="p-3.5 font-bold text-white">{u.name}</td>
                          <td className="p-3.5 font-mono text-gray-400">{u.email}</td>
                          <td className="p-3.5">
                            <select
                              value={u.role || "sales"}
                              disabled={savingKey === `role:${u.id}`}
                              onChange={(e) => changeUserRole(u.id, e.target.value)}
                              className="h-9 rounded-lg bg-[#020B1C] border border-[#243556] text-[#D4AF37] px-3 font-bold"
                            >
                              {roles.map((r) => (
                                <option key={r.code} value={r.code}>
                                  {r.name_ar}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedUserId && (
                <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] p-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="text-xs font-black text-[#D4AF37]">استثناءات صلاحيات لموظف محدد:</label>
                    <select
                      value={selectedUserId}
                      onChange={(e) => setSelectedUserId(e.target.value)}
                      className="h-10 rounded-xl bg-[#020B1C] border border-[#243556] text-white px-3 text-xs font-bold outline-none"
                    >
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="app-table w-full text-right text-xs min-w-[750px]">
                      <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                        <tr>
                          <th className="p-3">الوحدة</th>
                          <th className="p-3">العملية</th>
                          <th className="p-3">حالة الصلاحية للمستخدم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1f2d4d]">
                        {permissions.map((perm) => {
                          const ov = overrides.find(
                            (o) => o.user_id === selectedUserId && o.permission_id === perm.id
                          );
                          const currentState = ov ? (ov.allowed ? "allow" : "deny") : "inherit";
                          return (
                            <tr key={perm.id}>
                              <td className="p-3 text-[#F0E6D2] font-bold">{MODULE_LABELS[perm.module] || perm.module}</td>
                              <td className="p-3 text-gray-300">{ACTION_LABELS[perm.action] || perm.action}</td>
                              <td className="p-3">
                                <select
                                  value={currentState}
                                  disabled={savingKey === `ov:${selectedUserId}:${perm.id}`}
                                  onChange={(e) =>
                                    setUserOverride(
                                      selectedUserId,
                                      perm.id,
                                      e.target.value as "inherit" | "allow" | "deny"
                                    )
                                  }
                                  className="h-9 rounded-lg bg-[#020B1C] border border-[#243556] text-white px-3 text-xs font-bold"
                                >
                                  <option value="inherit">حسب الدور الافتراضي</option>
                                  <option value="allow">سماح استثنائي ✓</option>
                                  <option value="deny">منع استثنائي ✕</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#07132a] border border-[#D4AF37]/50 rounded-[2rem] overflow-hidden">
              <div className="p-4 bg-[#0b1b3d] border-b border-[#D4AF37]/30 flex items-center gap-2 text-[#D4AF37] font-black text-sm">
                <History className="w-4 h-4" />
                <span>أحدث العمليات الحساسة المسجلة ({auditLogs.length})</span>
              </div>
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="app-table w-full text-right text-xs min-w-[850px]">
                  <thead className="bg-[#020B1C] text-[#D4AF37] border-b border-[#D4AF37]/30">
                    <tr>
                      <th className="p-3.5">التاريخ</th>
                      <th className="p-3.5">المستخدم</th>
                      <th className="p-3.5">الدور</th>
                      <th className="p-3.5">الوحدة / الإجراء</th>
                      <th className="p-3.5">البيان</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1f2d4d]">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#020B1C]/40">
                        <td className="p-3.5 font-mono text-gray-400">
                          {new Date(log.created_at).toLocaleString("ar-EG")}
                        </td>
                        <td className="p-3.5 font-bold text-white">{log.actor_name || "-"}</td>
                        <td className="p-3.5 font-mono text-[#D4AF37]">{log.actor_role || "-"}</td>
                        <td className="p-3.5 font-mono text-gray-300">
                          {(MODULE_LABELS[log.module] || log.module)} / {(ACTION_LABELS[log.action] || log.action)}
                        </td>
                        <td className="p-3.5 text-[#F0E6D2]">{log.summary}</td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-gray-500 font-bold">
                          لا توجد حركات مسجلة في سجل التدقيق بعد.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
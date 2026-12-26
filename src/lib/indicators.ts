// كل مؤشر بيرجّع null لو مفيش بيانات، بدل رقم مفترض
const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : null);

export const avgProgress = (projects: { progress_percentage: number | string | null }[]) =>
  projects.length ? Math.round(projects.reduce((s, p) => s + (Number(p.progress_percentage) || 0), 0) / projects.length) : null;

export const taskDone = (tasks: { status: string | null }[]) =>
  pct(tasks.filter((t) => t.status === "completed" || t.status === "done").length, tasks.length);

export const activeCustomers = (customers: { status: string | null }[]) =>
  pct(customers.filter((c) => c.status !== "ملغي" && c.status !== "مؤجل").length, customers.length);

// مشاريع ليها مقايسة نهائية من أول السنة لحد النهارده، مقارنة بنفس المدة من السنة اللي فاتت
export function contractGrowth(finals: { project_id: string; created_at: string }[], today: string): number | null {
  const year = Number(today.slice(0, 4));
  const monthDay = today.slice(5);
  const count = (y: number) => new Set(finals.filter((f) => f.created_at.startsWith(`${y}-`) && f.created_at.slice(5, 10) <= monthDay).map((f) => f.project_id)).size;
  const before = count(year - 1);
  return before ? Math.round(((count(year) - before) / before) * 100) : null;
}

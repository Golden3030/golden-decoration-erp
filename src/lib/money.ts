import { PACKAGES, MIN_AREA } from "@/lib/contractPath";

/** قيمة عقد الباقة = سعر متر الباقة × المساحة. أقل من 80 م² سعرها يدوي فبنرجع لقيمة المشروع */
export function packageContractValues(projects: any[], terms: any[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of projects) {
    const term = terms.find((t) => t.path === "package" && String(t.customer_id) === String(p.customer_id));
    if (!term) continue;
    const price = PACKAGES.find((x) => x.name === term.package)?.price;
    const area = Number(p.area || 0);
    const value = price && area >= MIN_AREA ? price * area : Number(p.contract_value || 0);
    if (value > 0) out[p.id] = value;
  }
  return out;
}

/** توزيع المدفوع الفعلي على الأقساط بالترتيب: كل قسط بياخد من المدفوع لحد ما يكتمل */
export function allocatePayments<T extends { amount: number | string }>(installments: T[], received: number) {
  let left = received;
  return installments.map((row) => {
    const amount = Number(row.amount || 0);
    const covered = Math.max(0, Math.min(amount, left));
    left -= covered;
    return { ...row, covered, remaining: amount - covered };
  });
}

export const CONTRACTED = "تم التعاقد";

/** القاعدة: العميل اللي لسه ماتعاقدش قيمة عقده صفر، أياً كان المكتوب في المقايسة أو المشروع */
export function zeroUnsigned(values: Record<string, number>, projects: any[], customers: any[]): Record<string, number> {
  const status = new Map(customers.map((c) => [String(c.id), c.status]));
  const out = { ...values };
  for (const p of projects) {
    const key = String(p.customer_id);
    if (status.has(key) && status.get(key) !== CONTRACTED) out[p.id] = 0;
  }
  return out;
}

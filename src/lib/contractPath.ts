// أسعار ملف الباقات (Golden Decoration Package)
export const PACKAGES = [
  { name: "Economic", price: 4000 }, { name: "Silver", price: 5000 }, { name: "Gold", price: 6000 },
  { name: "Platinum", price: 7000 }, { name: "Elite", price: 8000 }, { name: "Luxury", price: 10000 },
];

export type PathKind = "package" | "supervision" | "fixed";
export const MIN_AREA = 80;

const band = (area: number) => (area <= 100 ? 0 : area <= 150 ? 1 : 2);

// القيمة اللي بتتحدد من المساحة: نسبة الإشراف أو المبلغ للمتر. أقل من 80 م² مالهاش سعر معلن
export function autoRate(kind: "supervision" | "fixed", area: number): number | null {
  if (!(area >= MIN_AREA)) return null;
  return (kind === "supervision" ? [20, 18, 15] : [1000, 900, 800])[band(area)];
}

// الإجمالي للعميل. الباقة: المساحة × سعر المتر. الإشراف: التكلفة + النسبة. الثابتة: التكلفة + المساحة × المبلغ.
// أقل من 80 م² بتتاخد القيمة المكتوبة بعد مراجعة الإدارة. null يعني لسه مفيش بيانات كفاية
export function contractTotal(i: { path: PathKind | ""; area: number; packageName: string; manual: number; cost: number }): number | null {
  if (!i.path || !(i.area > 0)) return null;
  const small = i.area < MIN_AREA;
  const rate = small ? i.manual : i.path === "package" ? PACKAGES.find((p) => p.name === i.packageName)?.price : autoRate(i.path, i.area);
  if (!rate || !(rate > 0)) return null;
  if (i.path === "package") return Math.round(i.area * rate);
  if (!(i.cost > 0)) return null;
  return Math.round(i.path === "supervision" ? (i.cost * (100 + rate)) / 100 : i.cost + i.area * rate);
}

// أتعاب الإشراف في المقايسة: مبلغ ثابت لو المسار "نسبة ثابتة"، وإلا نسبة من التكلفة
export const supervisionFee = (direct: number, percent: number, fixed?: number | string | null) =>
  fixed !== null && fixed !== undefined && fixed !== "" ? Number(fixed) : (direct * percent) / 100;

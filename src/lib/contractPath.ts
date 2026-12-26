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

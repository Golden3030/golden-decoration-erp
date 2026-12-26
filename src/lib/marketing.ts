export interface SpendRow { campaign: string; ad: string; day: string; spend: number; impressions: number; clicks: number }

const pick = (r: Record<string, unknown>, ...names: string[]) => {
  const key = Object.keys(r).find((k) => names.includes(k.replace(/^\uFEFF/, "").trim().toLowerCase()));
  return key === undefined ? undefined : r[key];
};
const num = (v: unknown) => (v === undefined || v === "" ? 0 : Number(String(v).replace(/,/g, "")));

// يقرأ تصدير Meta Ads Manager (بالإنجليزي، مقسّم بالأيام) ويجمع الصفوف المتكررة لنفس الإعلان في نفس اليوم
export function parseSpendRows(rows: Record<string, unknown>[]): { rows: SpendRow[]; errors: string[] } {
  const map = new Map<string, SpendRow>();
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const campaign = String(pick(r, "campaign name") ?? "").trim();
    const ad = String(pick(r, "ad name") ?? "").trim();
    const day = String(pick(r, "day") ?? "").trim();
    const rawSpend = pick(r, "amount spent (egp)");
    if (!campaign && !ad) return; // صف الإجمالي
    const spend = num(rawSpend), impressions = num(pick(r, "impressions")), clicks = num(pick(r, "link clicks", "clicks (all)"));
    const validDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
    if (!campaign || !ad || !validDay || rawSpend === undefined || ![spend, impressions, clicks].every((n) => Number.isFinite(n) && n >= 0)) {
      errors.push(`صف ${i + 2}: لازم Campaign name و Ad name و Day و Amount spent (EGP) بقيم صحيحة`);
      return;
    }
    const key = JSON.stringify([campaign, ad, day]);
    const old = map.get(key);
    if (old) {
      old.spend = Math.round((old.spend + spend) * 100) / 100;
      old.impressions += impressions;
      old.clicks += clicks;
    } else map.set(key, { campaign, ad, day, spend, impressions, clicks });
  });
  return { rows: [...map.values()], errors };
}

export function responseMinutes(leadAt: string, firstAt: string): number | null {
  const m = (Date.parse(firstAt) - Date.parse(leadAt)) / 60000;
  return Number.isFinite(m) && m >= 0 ? Math.round(m) : null;
}

// فاصل الآلاف أثناء الكتابة: بيرجّع النص المعروض، وبيسيب العلامة العشرية زي ما هي
export function groupDigits(value: string): string {
  const clean = value.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[^\d.]/g, "");
  const [int, ...rest] = clean.split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (rest.length ? "." + rest.join("").slice(0, 2) : "");
}

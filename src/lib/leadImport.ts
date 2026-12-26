const AR = "٠١٢٣٤٥٦٧٨٩";

// أرقام Meta بتيجي p:+2010... والإكسيل بيشيل الصفر: كله بيرجع 01xxxxxxxxx
export function cleanMobile(raw: unknown): string {
  let m = String(raw ?? "").replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/^p:/i, "").replace(/[^\d+]/g, "");
  m = m.replace(/^(\+|00)?20(?=1\d{9}$)/, "0");
  return /^1[0125]\d{8}$/.test(m) ? "0" + m : m;
}

const norm = (h: string) => h.trim().toLowerCase().replace(/[\s_]+/g, " ");
export const isAdHeader = (h: string) => /^(campaign|ad|adset|ad set|form)( name| id)?$/.test(norm(h));

// اسم الحملة والإعلان من ملف ليدز Meta (لو موجودين)
export function adOfRow(row: Record<string, unknown>): { campaign: string; ad: string } | null {
  const get = (name: string) => String(row[Object.keys(row).find((k) => norm(k) === name) ?? ""] ?? "").trim();
  const campaign = get("campaign name"), ad = get("ad name");
  return campaign && ad ? { campaign, ad } : null;
}

// تنسيق الأرقام في حقول الإدخال: أرقام عربية/إنجليزية، فاصل الآلاف، وعشري اختياري.
// القيمة المخزنة في الفورم رقم خام بدون فواصل ("1500000")، والعرض بيتنسق (1,500,000).

// ينضّف اللي اتكتب: يحول الأرقام العربية، يشيل أي حرف غير الأرقام (والنقطة العشرية)، ويسيب أول نقطة بس
export function normalizeNumberTyping(typed: string, allowDecimals: boolean): string {
  const ascii = String(typed ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".");
  let out = "";
  let seenDot = false;
  for (const ch of ascii) {
    if (ch >= "0" && ch <= "9") out += ch;
    else if (ch === "." && allowDecimals && !seenDot) {
      out += ".";
      seenDot = true;
    }
  }
  return out;
}

// يحط فاصل الآلاف في الجزء الصحيح (النقطة الأخيرة بتتحفظ أثناء الكتابة: "1000." يفضل "1,000.")
export function formatGrouped(raw: string): string {
  if (!raw) return "";
  const [int, ...rest] = raw.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return rest.length ? grouped + "." + rest.join("") : grouped;
}
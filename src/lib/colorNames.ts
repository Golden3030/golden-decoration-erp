// وصف اللون بالعربي من كود HEX (وصف تقريبي من الدرجة والإضاءة، مش اسم ماركة دهان).
// قواعد ثابتة بدون عشوائية. لو غيّرت الحدود غيّرها هنا فقط.
import { hexToHsl } from "./colorAdvisor";

export function colorNameAr(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  const chroma = (1 - Math.abs(2 * l - 1)) * s;

  // ألوان محايدة (أبيض / رمادي / أسود)
  if (chroma < 0.04) {
    if (l >= 0.95) return "أبيض";
    if (l >= 0.88) return "أوف وايت";
    if (l >= 0.75) return "رمادي فاتح";
    if (l >= 0.4) return "رمادي";
    if (l >= 0.2) return "رمادي غامق";
    if (l >= 0.08) return "فحمي";
    return "أسود";
  }

  // عائلة البيج / البني / الذهبي / البرتقالي (درجة 15 إلى 50)
  if (h >= 15 && h < 50) {
    if (h >= 38 && s >= 0.45 && s < 0.8 && l >= 0.4 && l < 0.7) return "ذهبي";
    if (s >= 0.6 && l >= 0.45) return tone("برتقالي", l);
    if (l >= 0.78) return "بيج فاتح";
    if (l >= 0.6) return "بيج";
    if (l >= 0.4) return "بني فاتح";
    if (l >= 0.25) return "بني";
    return "بني غامق";
  }

  let family: string;
  if (h >= 345 || h < 15) family = "أحمر";
  else if (h < 70) family = "أصفر";
  else if (h < 165) family = "أخضر";
  else if (h < 195) family = "تركوازي";
  else if (h < 255) family = "أزرق";
  else if (h < 290) family = "بنفسجي";
  else family = "وردي";
  return tone(family, l);
}

function tone(family: string, l: number): string {
  if (l >= 0.85) return family + " فاتح جداً";
  if (l >= 0.7) return family + " فاتح";
  if (l >= 0.45) return family;
  if (l >= 0.25) return family + " غامق";
  return family + " غامق جداً";
}
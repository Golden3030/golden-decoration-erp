// استدعاء مساعد فهم تفضيلات العميل من المتصفح (بدون إعادة محاولة تلقائية عشان ما نكرر التكلفة).
import { fetchAiJson } from "./fetchAi";
import type { ColorPreferenceSuggestion } from "./colorPreferences";

export interface ColorPreferencesResponse {
  suggestion: ColorPreferenceSuggestion;
  usage: { model: string; promptTokens: number | null; outputTokens: number | null; remainingToday: number | null };
}

export async function requestColorPreferences(notes: string, projectId: string | null): Promise<ColorPreferencesResponse> {
  return fetchAiJson(
    "/api/ai/color-preferences",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notes, projectId }) },
    { retries: 0 }
  );
}
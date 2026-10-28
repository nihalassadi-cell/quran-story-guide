import { createHash } from "node:crypto";

export const NARRATION_VOICE_ID = "nPczCjzI2devNBz1zQrb";
export const NARRATION_MODEL = "eleven_multilingual_v2";
export const NARRATION_REVISION = "noor-story-brian-v1";

export const NARRATION_VOICE_SETTINGS = {
  stability: 0.6,
  similarity_boost: 0.8,
  style: 0.25,
  use_speaker_boost: true,
  speed: 0.92,
} as const;

export const SUPPORTED_LANGUAGES = [
  "en", "ur", "ru", "bn", "fa",
  "id", "ms", "tr", "fr", "de",
] as const;

export type NarrationLanguage =
  (typeof SUPPORTED_LANGUAGES)[number];

export type NarrationRequest = {
  text: string;
  lang: NarrationLanguage;
};

export function validateNarrationRequest(
  input: unknown,
): NarrationRequest {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    throw new Error("invalid_request");
  }

  const data = input as Record<string, unknown>;
  const text =
    typeof data.text === "string" ? data.text.trim() : "";

  const lang =
    typeof data.lang === "string"
      ? data.lang.toLowerCase()
      : "en";

  if (!text) throw new Error("missing_text");
  if (text.length > 4000) throw new Error("text_too_long");

  if (
    !SUPPORTED_LANGUAGES.includes(
      lang as NarrationLanguage,
    )
  ) {
    throw new Error("unsupported_language");
  }

  return {
    text,
    lang: lang as NarrationLanguage,
  };
}

export function narrationCacheKey(
  request: NarrationRequest,
): string {
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        revision: NARRATION_REVISION,
        voiceId: NARRATION_VOICE_ID,
        model: NARRATION_MODEL,
        voiceSettings: NARRATION_VOICE_SETTINGS,
        language: request.lang,
        text: request.text,
      }),
    )
    .digest("hex");

  return `story-narrations/${NARRATION_REVISION}/${digest}.mp3`;
}

// Android-only resolver for previously generated story narration.
// No ElevenLabs API calls or credentials are used here.

const STORAGE_BASE =
  "https://uponnojfyseqvvbjbxcf.supabase.co/storage/v1/object/public/narrations";

export const STORY_NARRATION_IDS = [
  "musa",
  "yunus",
  "maryam",
  "adam",
  "ibrahim",
  "ayyub",
] as const;

export const STORY_NARRATION_LANGUAGES = [
  "en", "ur", "ru", "bn", "fa",
  "id", "ms", "tr", "fr", "de",
] as const;

export function storyNarrationUrl(
  storyId: string,
  language: string,
  sceneIndex: number,
): string | null {
  if (!(STORY_NARRATION_IDS as readonly string[]).includes(storyId)) {
    return null;
  }

  if (!(STORY_NARRATION_LANGUAGES as readonly string[]).includes(language)) {
    return null;
  }

  if (
    !Number.isInteger(sceneIndex) ||
    sceneIndex < 0 ||
    sceneIndex >= 10
  ) {
    return null;
  }

  const scene = String(sceneIndex + 1).padStart(2, "0");

  return `${STORAGE_BASE}/${storyId}/${language}/scene-${scene}.mp3`;
}

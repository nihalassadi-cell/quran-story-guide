// Android-only fallback: no server credentials or server runtime.
export async function getKalimaAudio(
  _input: { data: { text: string; warmOnly?: boolean } },
): Promise<{ url: null; error: string }> {
  return { url: null, error: "android_tts_backend_not_configured" };
}

export const NARRATION_AUDIO_DRIVEN = true;

// Android-only playback of previously generated Prophet Stories audio.
// No API credentials, cloud generation, or device TTS fallback.

import { storyNarrationUrl } from "./story-narration-url";

export interface Narrator {
  audio: HTMLAudioElement | null;
  usedFallback: boolean;
  stop: () => void;
  onEnd: (cb: () => void) => void;
}

export type StoryNarrationContext = {
  storyId: string;
  sceneIndex: number;
};

function playbackUrl(
  lang: string,
  context?: StoryNarrationContext,
): string | null {
  if (!context) return null;
  return storyNarrationUrl(
    context.storyId,
    lang,
    context.sceneIndex,
  );
}

export function prefetchTTS(
  _text: string,
  lang = "en",
  context?: StoryNarrationContext,
): void {
  const url = playbackUrl(lang, context);
  if (!url) return;

  // Browser-managed preload. No ElevenLabs synthesis request.
  const audio = new Audio();
  audio.preload = "metadata";
  audio.src = url;
}

export async function speak(
  _text: string,
  opts: {
    lang?: string;
    volume?: number;
    context?: StoryNarrationContext;
    resumeAt?: number;
  } = {},
): Promise<Narrator> {
  const handlers: Array<() => void> = [];
  const emitEnd = () => {
    for (const handler of handlers) {
      try { handler(); } catch { /* noop */ }
    }
  };

  const url = playbackUrl(opts.lang ?? "en", opts.context);

  if (!url) {
    return {
      audio: null,
      usedFallback: true,
      stop: () => {},
      onEnd: (cb) => { handlers.push(cb); },
    };
  }

  const audio = new Audio(url);
  audio.preload = "auto";

  const resumeAt =
    typeof opts.resumeAt === "number" &&
    Number.isFinite(opts.resumeAt) &&
    opts.resumeAt > 0
      ? opts.resumeAt
      : 0;

  if (resumeAt > 0) {
    audio.addEventListener("loadedmetadata", () => {
      if (audio.duration > resumeAt) {
        audio.currentTime = resumeAt;
      }
    }, { once: true });
  }

  if (typeof opts.volume === "number") {
    audio.volume = Math.max(0, Math.min(1, opts.volume));
  }

  try {
    audio.addEventListener("ended", emitEnd);
    if (resumeAt > 0) {
      audio.load();
      await new Promise<void>((resolve) => {
        if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
          resolve();
          return;
        }

        let timeout: number | undefined;

        const finish = () => {
          if (timeout !== undefined) {
            window.clearTimeout(timeout);
            timeout = undefined;
          }

          audio.removeEventListener("loadedmetadata", finish);
          audio.removeEventListener("error", finish);
          resolve();
        };

        audio.addEventListener("loadedmetadata", finish, { once: true });
        audio.addEventListener("error", finish, { once: true });
        timeout = window.setTimeout(finish, 3000);
      });
    }
    await audio.play();

    return {
      audio,
      usedFallback: false,
      stop: () => {
        audio.pause();
        audio.currentTime = 0;
      },
      onEnd: (cb) => { handlers.push(cb); },
    };
  } catch (error) {
    console.warn("[Noor Android] Prerecorded narration unavailable", error);

    audio.pause();

    return {
      audio: null,
      usedFallback: true,
      stop: () => {},
      onEnd: (cb) => { handlers.push(cb); },
    };
  }
}

import type {
  NarrationAttempt,
} from "./narration-lifecycle";

import {
  MAX_NARRATION_AUDIO_BYTES,
} from "./narration-storage";

export type NarrationDownloadFile = {
  download(options: {
    validation: "md5";
  }): Promise<[Buffer]>;
};

export type NarrationDownloadBucket = {
  file(
    path: string,
    options: { generation: string },
  ): NarrationDownloadFile;
};

export async function downloadCompletedNarrationAudio(
  bucket: NarrationDownloadBucket,
  attempt: NarrationAttempt,
): Promise<Buffer> {
  if (
    attempt.status !== "completed" ||
    typeof attempt.storagePath !== "string" ||
    !/^story-narrations\/[^/]+\/[a-f0-9]{64}\.mp3$/.test(
      attempt.storagePath,
    ) ||
    typeof attempt.storageGeneration !== "string" ||
    !/^[1-9]\d*$/.test(attempt.storageGeneration)
  ) {
    throw new Error("invalid_completed_narration_identity");
  }

  const file = bucket.file(attempt.storagePath, {
    generation: attempt.storageGeneration,
  });

  const [audio] = await file.download({
    validation: "md5",
  });

  if (
    !Buffer.isBuffer(audio) ||
    audio.length <= 0 ||
    audio.length > MAX_NARRATION_AUDIO_BYTES
  ) {
    throw new Error("invalid_downloaded_narration_audio");
  }

  return audio;
}

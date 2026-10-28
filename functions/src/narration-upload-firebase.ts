import {
  narrationCacheKey,
  validateNarrationRequest,
  type NarrationRequest,
} from "./narration-contract";

import {
  MAX_NARRATION_AUDIO_BYTES,
} from "./narration-storage";

export type NarrationUploadFile = {
  save(
    data: Buffer,
    options: {
      resumable: false;
      validation: "md5";
      metadata: {
        contentType: "audio/mpeg";
      };
      preconditionOpts: {
        ifGenerationMatch: 0;
      };
    },
  ): Promise<void>;
};

export type NarrationUploadBucket = {
  file(path: string): NarrationUploadFile;
};

export async function uploadNarrationAudioCreateOnly(
  bucket: NarrationUploadBucket,
  narration: NarrationRequest,
  audio: Buffer,
): Promise<{ path: string }> {
  const validated = validateNarrationRequest(narration);
  const path = narrationCacheKey(validated);

  if (
    !Buffer.isBuffer(audio) ||
    audio.length <= 0 ||
    audio.length > MAX_NARRATION_AUDIO_BYTES
  ) {
    throw new Error("invalid_narration_audio_buffer");
  }

  await bucket.file(path).save(audio, {
    resumable: false,
    validation: "md5",
    metadata: {
      contentType: "audio/mpeg",
    },
    preconditionOpts: {
      ifGenerationMatch: 0,
    },
  });

  return { path };
}

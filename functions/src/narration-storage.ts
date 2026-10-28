import {
  narrationCacheKey,
  validateNarrationRequest,
  type NarrationRequest,
} from "./narration-contract";

export const MAX_NARRATION_AUDIO_BYTES = 20 * 1024 * 1024;

export type NarrationAudioMetadata = {
  size: number;
  contentType: string;
  generation?: string;
  md5Hash?: string;
};

export type NarrationStorageReader = {
  getMetadata(
    path: string,
  ): Promise<NarrationAudioMetadata | null>;
};

export async function verifyNarrationAudio(
  storage: NarrationStorageReader,
  narration: NarrationRequest,
): Promise<{
  path: string;
  size: number;
  contentType: string;
  generation?: string;
  md5Hash?: string;
}> {
  const validated = validateNarrationRequest(narration);
  const path = narrationCacheKey(validated);

  const metadata = await storage.getMetadata(path);

  if (metadata === null) {
    throw new Error("narration_audio_not_found");
  }

  if (
    !Number.isSafeInteger(metadata.size) ||
    metadata.size <= 0 ||
    metadata.size > MAX_NARRATION_AUDIO_BYTES
  ) {
    throw new Error("invalid_narration_audio_size");
  }

  if (metadata.contentType !== "audio/mpeg") {
    throw new Error("invalid_narration_audio_content_type");
  }

  return {
    path,
    size: metadata.size,
    contentType: metadata.contentType,
    ...(metadata.generation !== undefined
      ? { generation: metadata.generation }
      : {}),
    ...(metadata.md5Hash !== undefined
      ? { md5Hash: metadata.md5Hash }
      : {}),
  };
}

export async function verifyNarrationAudioIdentity(
  storage: NarrationStorageReader,
  narration: NarrationRequest,
): Promise<{
  path: string;
  size: number;
  contentType: string;
  generation: string;
  md5Hash?: string;
}> {
  const verified = await verifyNarrationAudio(storage, narration);

  // Cloud Storage generation identifiers are decimal integer strings.
  // Require an exact representation to avoid precision loss.
  if (
    typeof verified.generation !== "string" ||
    !/^[1-9]\d*$/.test(verified.generation)
  ) {
    throw new Error("invalid_narration_audio_generation");
  }

  if (verified.md5Hash !== undefined) {
    // Google Cloud Storage MD5 metadata is Base64-encoded
    // with a decoded length of exactly 16 bytes.
    if (
      typeof verified.md5Hash !== "string" ||
      !/^[A-Za-z0-9+/]{22}==$/.test(verified.md5Hash)
    ) {
      throw new Error("invalid_narration_audio_checksum");
    }
  }

  return {
    path: verified.path,
    size: verified.size,
    contentType: verified.contentType,
    generation: verified.generation,
    ...(verified.md5Hash !== undefined
      ? { md5Hash: verified.md5Hash }
      : {}),
  };
}

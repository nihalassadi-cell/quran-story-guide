import type {
  NarrationAudioMetadata,
  NarrationStorageReader,
} from "./narration-storage";

export type FirebaseStorageFile = {
  getMetadata(): Promise<[
    {
      size?: string | number;
      contentType?: string;
      generation?: string | number;
      md5Hash?: string;
    },
  ]>;
};

export type FirebaseStorageBucket = {
  file(path: string): FirebaseStorageFile;
};

export function createFirebaseNarrationStorageReader(
  bucket: FirebaseStorageBucket,
): NarrationStorageReader {
  return {
    async getMetadata(
      path: string,
    ): Promise<NarrationAudioMetadata | null> {
      try {
        const [metadata] = await bucket.file(path).getMetadata();

        const rawSize = metadata.size;

        let size: number;

        if (
          typeof rawSize === "string" &&
          /^\d+$/.test(rawSize)
        ) {
          size = Number(rawSize);
        } else if (typeof rawSize === "number") {
          size = rawSize;
        } else {
          size = NaN;
        }

        return {
          size,
          contentType:
            typeof metadata.contentType === "string"
              ? metadata.contentType
              : "",
          ...(metadata.generation !== undefined
            ? { generation: String(metadata.generation) }
            : {}),
          ...(typeof metadata.md5Hash === "string"
            ? { md5Hash: metadata.md5Hash }
            : {}),
        };
      } catch (error: unknown) {
        const candidate = error as {
          code?: unknown;
          statusCode?: unknown;
        } | null;

        if (
          candidate?.code === 404 ||
          candidate?.statusCode === 404
        ) {
          return null;
        }

        throw error;
      }
    },
  };
}

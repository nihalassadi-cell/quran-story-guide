import assert from "node:assert/strict";
import { test } from "node:test";

import type { NarrationAttempt } from "./narration-lifecycle";
import { MAX_NARRATION_AUDIO_BYTES } from "./narration-storage";

import {
  downloadCompletedNarrationAudio,
  type NarrationDownloadBucket,
} from "./narration-download-firebase";

const path = "story-narrations/noor-story-brian-v1/" +
  "a".repeat(64) + ".mp3";

function completed(
  overrides: Partial<NarrationAttempt> = {},
): NarrationAttempt {
  return {
    requestId: "download-test",
    status: "completed",
    createdAtMs: 1000,
    updatedAtMs: 2000,
    storagePath: path,
    storageGeneration: "987654321098765432109876543210",
    ...overrides,
  };
}

function makeBucket(
  result: Buffer | unknown = Buffer.from([0xff, 0xfb, 0x90, 0x64]),
  failure?: Error,
) {
  const calls: Array<{
    path: string;
    generation: string;
    validation: string;
  }> = [];

  const bucket: NarrationDownloadBucket = {
    file(objectPath, options) {
      return {
        async download(downloadOptions) {
          calls.push({
            path: objectPath,
            generation: options.generation,
            validation: downloadOptions.validation,
          });

          if (failure) throw failure;

          return [result as Buffer];
        },
      };
    },
  };

  return { bucket, calls };
}

test("download requests the exact persisted generation", async () => {
  const mock = makeBucket();
  const attempt = completed();

  const audio = await downloadCompletedNarrationAudio(
    mock.bucket,
    attempt,
  );

  assert.equal(audio.length, 4);
  assert.equal(mock.calls.length, 1);
  assert.equal(mock.calls[0].path, attempt.storagePath);
  assert.equal(
    mock.calls[0].generation,
    attempt.storageGeneration,
  );
  assert.equal(mock.calls[0].validation, "md5");
});

test("download preserves large generation identifiers", async () => {
  const generation = "987654321098765432109876543210";
  const mock = makeBucket();

  await downloadCompletedNarrationAudio(
    mock.bucket,
    completed({ storageGeneration: generation }),
  );

  assert.equal(mock.calls[0].generation, generation);
});

test("download rejects narration that is not completed", async () => {
  for (const status of [
    "reserved",
    "generating",
    "uncertain",
    "failed",
  ] as const) {
    const mock = makeBucket();

    await assert.rejects(
      downloadCompletedNarrationAudio(
        mock.bucket,
        completed({ status }),
      ),
      /invalid_completed_narration_identity/,
    );

    assert.equal(mock.calls.length, 0);
  }
});

test("download rejects missing or malformed generations", async () => {
  for (const generation of [
    undefined,
    null,
    "",
    "0",
    "-1",
    "01",
    "1.5",
    "abc",
  ]) {
    const mock = makeBucket();

    await assert.rejects(
      downloadCompletedNarrationAudio(
        mock.bucket,
        completed({
          storageGeneration: generation as string,
        }),
      ),
      /invalid_completed_narration_identity/,
    );

    assert.equal(mock.calls.length, 0);
  }
});

test("download rejects unsafe or missing Storage paths", async () => {
  for (const invalidPath of [
    null,
    "",
    "../other.mp3",
    "story-narrations/a/not-a-digest.mp3",
    "story-narrations/a/" + "g".repeat(64) + ".mp3",
  ]) {
    const mock = makeBucket();

    await assert.rejects(
      downloadCompletedNarrationAudio(
        mock.bucket,
        completed({
          storagePath: invalidPath as string,
        }),
      ),
      /invalid_completed_narration_identity/,
    );

    assert.equal(mock.calls.length, 0);
  }
});

test("download propagates missing object-generation errors", async () => {
  const error = Object.assign(
    new Error("Object generation not found"),
    { code: 404 },
  );

  const mock = makeBucket(undefined, error);

  await assert.rejects(
    downloadCompletedNarrationAudio(
      mock.bucket,
      completed(),
    ),
    (received: unknown) => received === error,
  );

  assert.equal(mock.calls.length, 1);
});

test("download never falls back after a Storage error", async () => {
  const error = Object.assign(
    new Error("Permission denied"),
    { code: 403 },
  );

  const mock = makeBucket(undefined, error);

  await assert.rejects(
    downloadCompletedNarrationAudio(
      mock.bucket,
      completed(),
    ),
    (received: unknown) => received === error,
  );

  assert.equal(mock.calls.length, 1);
});

test("download rejects empty audio", async () => {
  const mock = makeBucket(Buffer.alloc(0));

  await assert.rejects(
    downloadCompletedNarrationAudio(
      mock.bucket,
      completed(),
    ),
    /invalid_downloaded_narration_audio/,
  );
});

test("download rejects oversized audio", async () => {
  const mock = makeBucket(
    Buffer.alloc(MAX_NARRATION_AUDIO_BYTES + 1),
  );

  await assert.rejects(
    downloadCompletedNarrationAudio(
      mock.bucket,
      completed(),
    ),
    /invalid_downloaded_narration_audio/,
  );
});

test("download rejects non-buffer Storage results", async () => {
  const mock = makeBucket("not-a-buffer");

  await assert.rejects(
    downloadCompletedNarrationAudio(
      mock.bucket,
      completed(),
    ),
    /invalid_downloaded_narration_audio/,
  );
});

test("download accepts exactly maximum-size audio", async () => {
  const mock = makeBucket(
    Buffer.alloc(MAX_NARRATION_AUDIO_BYTES),
  );

  const result = await downloadCompletedNarrationAudio(
    mock.bucket,
    completed(),
  );

  assert.equal(result.length, MAX_NARRATION_AUDIO_BYTES);
  assert.equal(mock.calls.length, 1);
});

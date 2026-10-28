import assert from "node:assert/strict";
import { test } from "node:test";

import { narrationCacheKey } from "./narration-contract";
import { MAX_NARRATION_AUDIO_BYTES } from "./narration-storage";

import {
  uploadNarrationAudioCreateOnly,
  type NarrationUploadBucket,
} from "./narration-upload-firebase";

const narration = {
  text: "A story of patience",
  lang: "en" as const,
};

function makeBucket(failure?: Error) {
  const calls: Array<{
    path: string;
    audio: Buffer;
    options: {
      resumable: false;
      validation: "md5";
      metadata: { contentType: "audio/mpeg" };
      preconditionOpts: { ifGenerationMatch: 0 };
    };
  }> = [];

  const bucket: NarrationUploadBucket = {
    file(path) {
      return {
        async save(audio, options) {
          calls.push({ path, audio, options });
          if (failure) throw failure;
        },
      };
    },
  };

  return { bucket, calls };
}

test("upload uses create-only generation precondition", async () => {
  const mock = makeBucket();
  const audio = Buffer.from([0xff, 0xfb, 0x90, 0x64]);

  const result = await uploadNarrationAudioCreateOnly(
    mock.bucket,
    narration,
    audio,
  );

  assert.equal(result.path, narrationCacheKey(narration));
  assert.equal(mock.calls.length, 1);
  assert.equal(mock.calls[0].path, result.path);
  assert.equal(mock.calls[0].audio, audio);
  assert.equal(
    mock.calls[0].options.preconditionOpts.ifGenerationMatch,
    0,
  );
  assert.equal(mock.calls[0].options.resumable, false);
  assert.equal(mock.calls[0].options.validation, "md5");
  assert.equal(
    mock.calls[0].options.metadata.contentType,
    "audio/mpeg",
  );
});

test("upload rejects an empty audio buffer", async () => {
  const mock = makeBucket();

  await assert.rejects(
    uploadNarrationAudioCreateOnly(
      mock.bucket,
      narration,
      Buffer.alloc(0),
    ),
    /invalid_narration_audio_buffer/,
  );

  assert.equal(mock.calls.length, 0);
});

test("upload rejects audio exceeding maximum size", async () => {
  const mock = makeBucket();

  await assert.rejects(
    uploadNarrationAudioCreateOnly(
      mock.bucket,
      narration,
      Buffer.alloc(MAX_NARRATION_AUDIO_BYTES + 1),
    ),
    /invalid_narration_audio_buffer/,
  );

  assert.equal(mock.calls.length, 0);
});

test("upload accepts audio exactly at maximum size", async () => {
  const mock = makeBucket();

  const result = await uploadNarrationAudioCreateOnly(
    mock.bucket,
    narration,
    Buffer.alloc(MAX_NARRATION_AUDIO_BYTES),
  );

  assert.equal(result.path, narrationCacheKey(narration));
  assert.equal(mock.calls.length, 1);
});

test("upload rejects a non-buffer input at runtime", async () => {
  const mock = makeBucket();

  await assert.rejects(
    uploadNarrationAudioCreateOnly(
      mock.bucket,
      narration,
      "invalid" as unknown as Buffer,
    ),
    /invalid_narration_audio_buffer/,
  );

  assert.equal(mock.calls.length, 0);
});

test("upload propagates an existing-object precondition failure", async () => {
  const error = Object.assign(
    new Error("Precondition Failed"),
    { code: 412 },
  );

  const mock = makeBucket(error);

  await assert.rejects(
    uploadNarrationAudioCreateOnly(
      mock.bucket,
      narration,
      Buffer.from([0xff, 0xfb, 0x90, 0x64]),
    ),
    (received: unknown) =>
      received === error,
  );

  assert.equal(mock.calls.length, 1);
  assert.equal(
    mock.calls[0].options.preconditionOpts.ifGenerationMatch,
    0,
  );
});

test("upload propagates Storage permission failures", async () => {
  const error = Object.assign(
    new Error("Permission denied"),
    { code: 403 },
  );

  const mock = makeBucket(error);

  await assert.rejects(
    uploadNarrationAudioCreateOnly(
      mock.bucket,
      narration,
      Buffer.from([0xff, 0xfb, 0x90, 0x64]),
    ),
    (received: unknown) =>
      received === error,
  );

  assert.equal(mock.calls.length, 1);
});

test("different narration text produces a different upload path", async () => {
  const mock = makeBucket();
  const audio = Buffer.from([0xff, 0xfb, 0x90, 0x64]);

  const first = await uploadNarrationAudioCreateOnly(
    mock.bucket,
    narration,
    audio,
  );

  const second = await uploadNarrationAudioCreateOnly(
    mock.bucket,
    {
      text: "A different story",
      lang: "en",
    },
    audio,
  );

  assert.notEqual(first.path, second.path);
  assert.equal(mock.calls.length, 2);

  for (const call of mock.calls) {
    assert.equal(
      call.options.preconditionOpts.ifGenerationMatch,
      0,
    );
  }
});

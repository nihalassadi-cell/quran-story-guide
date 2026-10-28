import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createFirebaseNarrationStorageReader,
  type FirebaseStorageBucket,
} from "./narration-storage-firebase";

import {
  verifyNarrationAudio,
} from "./narration-storage";

import { narrationCacheKey } from "./narration-contract";

const narration = {
  text: "A story of patience",
  lang: "en" as const,
};

function mockBucket(
  metadata?: {
    size?: string | number;
    contentType?: string;
    generation?: string | number;
    md5Hash?: string;
  },
  failure?: unknown,
) {
  const paths: string[] = [];

  const bucket: FirebaseStorageBucket = {
    file(path) {
      paths.push(path);

      return {
        async getMetadata() {
          if (failure !== undefined) throw failure;
          return [metadata ?? {}];
        },
      };
    },
  };

  return { bucket, paths };
}

test("reads valid Firebase Storage metadata", async () => {
  const mock = mockBucket({
    size: "123456",
    contentType: "audio/mpeg",
  });

  const reader = createFirebaseNarrationStorageReader(
    mock.bucket,
  );

  const result = await verifyNarrationAudio(reader, narration);

  assert.equal(result.size, 123456);
  assert.equal(result.contentType, "audio/mpeg");
  assert.equal(result.path, narrationCacheKey(narration));
  assert.deepEqual(mock.paths, [result.path]);
});

test("accepts numeric metadata sizes", async () => {
  const mock = mockBucket({
    size: 1000,
    contentType: "audio/mpeg",
  });

  const result = await verifyNarrationAudio(
    createFirebaseNarrationStorageReader(mock.bucket),
    narration,
  );

  assert.equal(result.size, 1000);
});

test("treats numeric 404 errors as missing files", async () => {
  const mock = mockBucket(undefined, { code: 404 });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /narration_audio_not_found/,
  );
});

test("treats statusCode 404 as missing files", async () => {
  const mock = mockBucket(undefined, { statusCode: 404 });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /narration_audio_not_found/,
  );
});

test("propagates permission errors", async () => {
  const mock = mockBucket(undefined, {
    code: 403,
    message: "Permission denied",
  });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 403,
  );
});

test("propagates network errors", async () => {
  const mock = mockBucket(
    undefined,
    new Error("simulated_network_failure"),
  );

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /simulated_network_failure/,
  );
});

test("rejects missing metadata size", async () => {
  const mock = mockBucket({
    contentType: "audio/mpeg",
  });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /invalid_narration_audio_size/,
  );
});

test("rejects malformed metadata size strings", async () => {
  for (const size of ["abc", "-1", "1.5", ""]) {
    const mock = mockBucket({
      size,
      contentType: "audio/mpeg",
    });

    await assert.rejects(
      verifyNarrationAudio(
        createFirebaseNarrationStorageReader(mock.bucket),
        narration,
      ),
      /invalid_narration_audio_size/,
    );
  }
});

test("rejects oversized storage objects", async () => {
  const mock = mockBucket({
    size: "20971521",
    contentType: "audio/mpeg",
  });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /invalid_narration_audio_size/,
  );
});

test("rejects incorrect content types", async () => {
  const mock = mockBucket({
    size: "1024",
    contentType: "application/octet-stream",
  });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /invalid_narration_audio_content_type/,
  );
});

test("rejects missing content types", async () => {
  const mock = mockBucket({ size: "1024" });

  await assert.rejects(
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(mock.bucket),
      narration,
    ),
    /invalid_narration_audio_content_type/,
  );
});

test("preserves Firebase object generation and checksum", async () => {
  const mock = mockBucket({
    size: "123456",
    contentType: "audio/mpeg",
    generation: "1729000000000001",
    md5Hash: "CY9rzUYh03PK3k6DJie09g==",
  });

  const result = await verifyNarrationAudio(
    createFirebaseNarrationStorageReader(mock.bucket),
    narration,
  );

  assert.equal(result.generation, "1729000000000001");
  assert.equal(result.md5Hash, "CY9rzUYh03PK3k6DJie09g==");
});

test("preserves large generation identifiers without precision loss", async () => {
  const generation = "987654321098765432109876543210";

  const result = await verifyNarrationAudio(
    createFirebaseNarrationStorageReader(
      mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
        generation,
      }).bucket,
    ),
    narration,
  );

  assert.equal(result.generation, generation);
});

test("normalizes numeric generation identifiers to strings", async () => {
  const result = await verifyNarrationAudio(
    createFirebaseNarrationStorageReader(
      mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
        generation: 12345,
      }).bucket,
    ),
    narration,
  );

  assert.equal(result.generation, "12345");
});

test("preserves optional identity metadata when absent", async () => {
  const result = await verifyNarrationAudio(
    createFirebaseNarrationStorageReader(
      mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
      }).bucket,
    ),
    narration,
  );

  assert.equal(result.generation, undefined);
  assert.equal(result.md5Hash, undefined);
});

test("preserves distinct object generations for the same path", async () => {
  const makeResult = async (generation: string) =>
    verifyNarrationAudio(
      createFirebaseNarrationStorageReader(
        mockBucket({
          size: "1024",
          contentType: "audio/mpeg",
          generation,
        }).bucket,
      ),
      narration,
    );

  const first = await makeResult("1001");
  const second = await makeResult("1002");

  assert.equal(first.path, second.path);
  assert.notEqual(first.generation, second.generation);
});

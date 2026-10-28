import assert from "node:assert/strict";
import { test } from "node:test";

import {
  verifyNarrationAudio,
  verifyNarrationAudioIdentity,
  MAX_NARRATION_AUDIO_BYTES,
  type NarrationStorageReader,
  type NarrationAudioMetadata,
} from "./narration-storage";

import { narrationCacheKey } from "./narration-contract";

const narration = {
  text: "A story of patience",
  lang: "en" as const,
};

function reader(
  metadata: NarrationAudioMetadata | null,
): {
  storage: NarrationStorageReader;
  requestedPaths: string[];
} {
  const requestedPaths: string[] = [];

  return {
    requestedPaths,
    storage: {
      async getMetadata(path: string) {
        requestedPaths.push(path);
        return metadata;
      },
    },
  };
}

test("accepts valid narration audio metadata", async () => {
  const mock = reader({
    size: 120000,
    contentType: "audio/mpeg",
  });

  const result = await verifyNarrationAudio(
    mock.storage,
    narration,
  );

  assert.equal(result.size, 120000);
  assert.equal(result.contentType, "audio/mpeg");
  assert.equal(result.path, narrationCacheKey(narration));
  assert.deepEqual(mock.requestedPaths, [result.path]);
});

test("rejects missing audio", async () => {
  const mock = reader(null);

  await assert.rejects(
    verifyNarrationAudio(mock.storage, narration),
    /narration_audio_not_found/,
  );
});

test("rejects zero-byte audio", async () => {
  await assert.rejects(
    verifyNarrationAudio(
      reader({ size: 0, contentType: "audio/mpeg" }).storage,
      narration,
    ),
    /invalid_narration_audio_size/,
  );
});

test("rejects negative audio sizes", async () => {
  await assert.rejects(
    verifyNarrationAudio(
      reader({ size: -1, contentType: "audio/mpeg" }).storage,
      narration,
    ),
    /invalid_narration_audio_size/,
  );
});

test("accepts audio exactly at the maximum size", async () => {
  const result = await verifyNarrationAudio(
    reader({
      size: MAX_NARRATION_AUDIO_BYTES,
      contentType: "audio/mpeg",
    }).storage,
    narration,
  );

  assert.equal(result.size, MAX_NARRATION_AUDIO_BYTES);
});

test("rejects audio above the maximum size", async () => {
  await assert.rejects(
    verifyNarrationAudio(
      reader({
        size: MAX_NARRATION_AUDIO_BYTES + 1,
        contentType: "audio/mpeg",
      }).storage,
      narration,
    ),
    /invalid_narration_audio_size/,
  );
});

test("rejects non-integer audio sizes", async () => {
  for (const size of [1.5, NaN, Infinity]) {
    await assert.rejects(
      verifyNarrationAudio(
        reader({ size, contentType: "audio/mpeg" }).storage,
        narration,
      ),
      /invalid_narration_audio_size/,
    );
  }
});

test("rejects incorrect content types", async () => {
  for (const contentType of [
    "audio/wav",
    "application/octet-stream",
    "text/plain",
    "",
  ]) {
    await assert.rejects(
      verifyNarrationAudio(
        reader({ size: 1000, contentType }).storage,
        narration,
      ),
      /invalid_narration_audio_content_type/,
    );
  }
});

test("separates English and Urdu cache paths", async () => {
  const mock = reader({
    size: 1000,
    contentType: "audio/mpeg",
  });

  const english = await verifyNarrationAudio(
    mock.storage,
    narration,
  );

  const urdu = await verifyNarrationAudio(
    mock.storage,
    { ...narration, lang: "ur" },
  );

  assert.notEqual(english.path, urdu.path);
  assert.deepEqual(
    mock.requestedPaths,
    [english.path, urdu.path],
  );
});

test("rejects invalid narration before reading storage", async () => {
  const mock = reader({
    size: 1000,
    contentType: "audio/mpeg",
  });

  await assert.rejects(
    verifyNarrationAudio(
      mock.storage,
      { text: "   ", lang: "en" },
    ),
    /missing_text/,
  );

  assert.equal(mock.requestedPaths.length, 0);
});

test("propagates storage reader errors without completing", async () => {
  const storage: NarrationStorageReader = {
    async getMetadata() {
      throw new Error("simulated_storage_unavailable");
    },
  };

  await assert.rejects(
    verifyNarrationAudio(storage, narration),
    /simulated_storage_unavailable/,
  );
});

test("strict identity accepts valid object generation", async () => {
  const result = await verifyNarrationAudioIdentity(
    reader({
      size: 120000,
      contentType: "audio/mpeg",
      generation: "1729000000000001",
    }).storage,
    narration,
  );

  assert.equal(result.generation, "1729000000000001");
  assert.equal(result.path, narrationCacheKey(narration));
});

test("strict identity accepts valid generation and checksum", async () => {
  const checksum = "CY9rzUYh03PK3k6DJie09g==";

  const result = await verifyNarrationAudioIdentity(
    reader({
      size: 120000,
      contentType: "audio/mpeg",
      generation: "12345",
      md5Hash: checksum,
    }).storage,
    narration,
  );

  assert.equal(result.generation, "12345");
  assert.equal(result.md5Hash, checksum);
});

test("strict identity rejects missing generation", async () => {
  await assert.rejects(
    verifyNarrationAudioIdentity(
      reader({
        size: 120000,
        contentType: "audio/mpeg",
      }).storage,
      narration,
    ),
    /invalid_narration_audio_generation/,
  );
});

test("strict identity rejects malformed generations", async () => {
  for (const generation of [
    "",
    "0",
    "-1",
    "01",
    "1.5",
    "abc",
    " 123",
    "123 ",
    "1e10",
  ]) {
    await assert.rejects(
      verifyNarrationAudioIdentity(
        reader({
          size: 120000,
          contentType: "audio/mpeg",
          generation,
        }).storage,
        narration,
      ),
      /invalid_narration_audio_generation/,
    );
  }
});

test("strict identity preserves very large generations", async () => {
  const generation = "987654321098765432109876543210";

  const result = await verifyNarrationAudioIdentity(
    reader({
      size: 120000,
      contentType: "audio/mpeg",
      generation,
    }).storage,
    narration,
  );

  assert.equal(result.generation, generation);
});

test("strict identity rejects malformed checksums", async () => {
  for (const md5Hash of [
    "",
    "abc",
    "not-base64",
    "CY9rzUYh03PK3k6DJie09g=",
    "CY9rzUYh03PK3k6DJie09g===",
  ]) {
    await assert.rejects(
      verifyNarrationAudioIdentity(
        reader({
          size: 120000,
          contentType: "audio/mpeg",
          generation: "12345",
          md5Hash,
        }).storage,
        narration,
      ),
      /invalid_narration_audio_checksum/,
    );
  }
});

test("strict identity rejects missing audio", async () => {
  await assert.rejects(
    verifyNarrationAudioIdentity(
      reader(null).storage,
      narration,
    ),
    /narration_audio_not_found/,
  );
});

test("strict identity rejects invalid content type", async () => {
  await assert.rejects(
    verifyNarrationAudioIdentity(
      reader({
        size: 120000,
        contentType: "application/octet-stream",
        generation: "12345",
      }).storage,
      narration,
    ),
    /invalid_narration_audio_content_type/,
  );
});

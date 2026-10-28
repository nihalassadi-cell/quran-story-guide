import assert from "node:assert/strict";
import { test } from "node:test";

import {
  validateNarrationRequest,
  narrationCacheKey,
  NARRATION_VOICE_ID,
  NARRATION_MODEL,
  SUPPORTED_LANGUAGES,
} from "./narration-contract";

test("preserves the existing Brian voice and model", () => {
  assert.equal(NARRATION_VOICE_ID, "nPczCjzI2devNBz1zQrb");
  assert.equal(NARRATION_MODEL, "eleven_multilingual_v2");
});

test("supports the ten existing narration languages", () => {
  assert.deepEqual([...SUPPORTED_LANGUAGES], [
    "en", "ur", "ru", "bn", "fa",
    "id", "ms", "tr", "fr", "de",
  ]);
});

test("accepts valid English narration", () => {
  assert.deepEqual(
    validateNarrationRequest({ text: " A story of patience ", lang: "en" }),
    { text: "A story of patience", lang: "en" },
  );
});

test("defaults missing language to English", () => {
  assert.equal(
    validateNarrationRequest({ text: "A story" }).lang,
    "en",
  );
});

test("rejects empty narration", () => {
  assert.throws(
    () => validateNarrationRequest({ text: "   " }),
    /missing_text/,
  );
});

test("rejects narration above 4000 characters", () => {
  assert.throws(
    () => validateNarrationRequest({ text: "x".repeat(4001) }),
    /text_too_long/,
  );
});

test("accepts exactly 4000 characters", () => {
  assert.equal(
    validateNarrationRequest({ text: "x".repeat(4000) }).text.length,
    4000,
  );
});

test("rejects unsupported languages", () => {
  assert.throws(
    () => validateNarrationRequest({ text: "A story", lang: "xx" }),
    /unsupported_language/,
  );
});

test("rejects malformed request bodies", () => {
  for (const value of [null, [], 123, "text"]) {
    assert.throws(
      () => validateNarrationRequest(value),
      /invalid_request/,
    );
  }
});

test("produces stable cache keys", () => {
  const request = validateNarrationRequest({
    text: "A story of mercy",
    lang: "en",
  });

  assert.equal(
    narrationCacheKey(request),
    narrationCacheKey(request),
  );
});

test("separates different narration text", () => {
  const first = validateNarrationRequest({
    text: "A story of mercy",
    lang: "en",
  });
  const second = validateNarrationRequest({
    text: "A story of patience",
    lang: "en",
  });

  assert.notEqual(
    narrationCacheKey(first),
    narrationCacheKey(second),
  );
});

test("separates language variants", () => {
  const english = validateNarrationRequest({
    text: "A story of mercy",
    lang: "en",
  });
  const urdu = validateNarrationRequest({
    text: "A story of mercy",
    lang: "ur",
  });

  assert.notEqual(
    narrationCacheKey(english),
    narrationCacheKey(urdu),
  );
});

test("uses a safe deterministic storage path", () => {
  const key = narrationCacheKey({
    text: "A story of mercy",
    lang: "en",
  });

  assert.match(
    key,
    /^story-narrations\/noor-story-brian-v1\/[a-f0-9]{64}\.mp3$/,
  );
});

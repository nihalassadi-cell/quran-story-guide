import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DAILY_GENERATION_LIMIT,
  MAX_CONCURRENT_GENERATIONS_PER_USER,
  dailyUsageWindow,
  narrationUsageDocumentId,
  validateDailyGenerationCount,
} from "./narration-rate-limit";

test("daily generation limit is 20", () => {
  assert.equal(DAILY_GENERATION_LIMIT, 20);
});

test("concurrent generation limit is one", () => {
  assert.equal(MAX_CONCURRENT_GENERATIONS_PER_USER, 1);
});

test("UTC usage window starts at midnight", () => {
  const window = dailyUsageWindow(
    new Date("2026-10-15T14:30:00.000Z"),
  );

  assert.equal(window.date, "2026-10-15");
  assert.equal(window.startsAt.toISOString(), "2026-10-15T00:00:00.000Z");
  assert.equal(window.endsAt.toISOString(), "2026-10-16T00:00:00.000Z");
});

test("UTC day resets across midnight", () => {
  const before = dailyUsageWindow(
    new Date("2026-10-15T23:59:59.999Z"),
  );
  const after = dailyUsageWindow(
    new Date("2026-10-16T00:00:00.000Z"),
  );

  assert.equal(before.endsAt.getTime(), after.startsAt.getTime());
  assert.notEqual(before.date, after.date);
});

test("invalid usage time is rejected", () => {
  assert.throws(
    () => dailyUsageWindow(new Date(NaN)),
    /invalid_usage_time/,
  );
});

test("zero to nineteen generations are permitted", () => {
  for (let count = 0; count < DAILY_GENERATION_LIMIT; count++) {
    assert.doesNotThrow(
      () => validateDailyGenerationCount(count),
    );
  }
});

test("twentieth completed generation reaches the limit", () => {
  assert.throws(
    () => validateDailyGenerationCount(20),
    /daily_generation_limit_reached/,
  );
});

test("counts above the limit are rejected", () => {
  assert.throws(
    () => validateDailyGenerationCount(21),
    /daily_generation_limit_reached/,
  );
});

test("invalid usage counts are rejected", () => {
  for (const count of [-1, 1.5, NaN, Infinity]) {
    assert.throws(
      () => validateDailyGenerationCount(count),
      /invalid_usage_count/,
    );
  }
});

test("usage document IDs are stable", () => {
  assert.equal(
    narrationUsageDocumentId("user-a", "2026-10-15"),
    narrationUsageDocumentId("user-a", "2026-10-15"),
  );
});

test("different users receive different document IDs", () => {
  assert.notEqual(
    narrationUsageDocumentId("user-a", "2026-10-15"),
    narrationUsageDocumentId("user-b", "2026-10-15"),
  );
});

test("different dates receive different document IDs", () => {
  assert.notEqual(
    narrationUsageDocumentId("user-a", "2026-10-15"),
    narrationUsageDocumentId("user-a", "2026-10-16"),
  );
});

test("invalid document identity is rejected", () => {
  assert.throws(
    () => narrationUsageDocumentId("", "2026-10-15"),
    /invalid_user_id/,
  );
  assert.throws(
    () => narrationUsageDocumentId("user-a", "invalid"),
    /invalid_usage_date/,
  );
});

test("usage document ID is a 64-character hexadecimal hash", () => {
  assert.match(
    narrationUsageDocumentId("user-a", "2026-10-15"),
    /^[a-f0-9]{64}$/,
  );
});

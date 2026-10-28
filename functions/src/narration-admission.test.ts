import assert from "node:assert/strict";
import { test } from "node:test";

import {
  validateGenerationAdmission,
  type NarrationAdmissionState,
} from "./narration-admission";

const empty = (): NarrationAdmissionState => ({
  completedToday: 0,
  unresolvedToday: 0,
  activeRequestId: null,
});

test("accepts a new user with no usage", () => {
  assert.doesNotThrow(() => validateGenerationAdmission(empty()));
});

test("accepts nineteen completed generations", () => {
  assert.doesNotThrow(() =>
    validateGenerationAdmission({
      ...empty(),
      completedToday: 19,
    }),
  );
});

test("blocks the twenty-first generation", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      completedToday: 20,
    }),
    /daily_generation_limit_reached/,
  );
});

test("blocks usage above the daily limit", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      completedToday: 21,
    }),
    /daily_generation_limit_reached/,
  );
});

test("blocks unresolved generation with no completed usage", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      unresolvedToday: 1,
    }),
    /unresolved_generation_requires_reconciliation/,
  );
});

test("blocks unresolved generation at nineteen completions", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      completedToday: 19,
      unresolvedToday: 1,
    }),
    /unresolved_generation_requires_reconciliation/,
  );
});

test("blocks an active request even with zero daily usage", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      activeRequestId: "request-123",
    }),
    /generation_requires_reconciliation/,
  );
});

test("active request blocks admission after daily reset", () => {
  const state = {
    completedToday: 0,
    unresolvedToday: 0,
    activeRequestId: "previous-day-request",
  };

  assert.throws(
    () => validateGenerationAdmission(state),
    /generation_requires_reconciliation/,
  );
});

test("rejects negative counters", () => {
  for (const field of [
    "completedToday",
    "unresolvedToday",
  ] as const) {
    assert.throws(
      () => validateGenerationAdmission({
        ...empty(),
        [field]: -1,
      }),
      /invalid_admission_count/,
    );
  }
});

test("rejects fractional counters", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      completedToday: 1.5,
    }),
    /invalid_admission_count/,
  );
});

test("rejects non-finite counters", () => {
  for (const count of [NaN, Infinity]) {
    assert.throws(
      () => validateGenerationAdmission({
        ...empty(),
        unresolvedToday: count,
      }),
      /invalid_admission_count/,
    );
  }
});

test("rejects empty active request identifiers", () => {
  assert.throws(
    () => validateGenerationAdmission({
      ...empty(),
      activeRequestId: " ",
    }),
    /invalid_active_request_id/,
  );
});

test("reconciled request permits another generation", () => {
  const resolved = {
    completedToday: 1,
    unresolvedToday: 0,
    activeRequestId: null,
  };

  assert.doesNotThrow(
    () => validateGenerationAdmission(resolved),
  );
});

test("daily allowance resets with no active generation", () => {
  const newDay = {
    completedToday: 0,
    unresolvedToday: 0,
    activeRequestId: null,
  };

  assert.doesNotThrow(
    () => validateGenerationAdmission(newDay),
  );
});

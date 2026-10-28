import assert from "node:assert/strict";
import { test } from "node:test";

import {
  validateNarrationIdentity,
  validateNarrationBodySize,
  MAX_NARRATION_REQUEST_BYTES,
} from "./narration-policy";

test("accepts a verified Firebase identity", () => {
  assert.deepEqual(
    validateNarrationIdentity({
      uid: "test-user-123",
      email_verified: true,
    }),
    {
      uid: "test-user-123",
      emailVerified: true,
    },
  );
});

test("rejects missing authentication", () => {
  assert.throws(
    () => validateNarrationIdentity(null),
    /authentication_required/,
  );
});

test("rejects an empty user ID", () => {
  assert.throws(
    () => validateNarrationIdentity({
      uid: " ",
      email_verified: true,
    }),
    /authentication_required/,
  );
});

test("rejects unverified email", () => {
  assert.throws(
    () => validateNarrationIdentity({
      uid: "test-user",
      email_verified: false,
    }),
    /email_verification_required/,
  );
});

test("rejects a missing email verification claim", () => {
  assert.throws(
    () => validateNarrationIdentity({
      uid: "test-user",
    }),
    /email_verification_required/,
  );
});

test("accepts the maximum request size", () => {
  assert.doesNotThrow(
    () => validateNarrationBodySize(MAX_NARRATION_REQUEST_BYTES),
  );
});

test("rejects oversized requests", () => {
  assert.throws(
    () => validateNarrationBodySize(MAX_NARRATION_REQUEST_BYTES + 1),
    /request_too_large/,
  );
});

test("rejects negative request sizes", () => {
  assert.throws(
    () => validateNarrationBodySize(-1),
    /invalid_body_size/,
  );
});

test("rejects non-integer and non-finite sizes", () => {
  for (const size of [1.5, NaN, Infinity]) {
    assert.throws(
      () => validateNarrationBodySize(size),
      /invalid_body_size/,
    );
  }
});

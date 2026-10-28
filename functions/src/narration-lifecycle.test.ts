import assert from "node:assert/strict";
import { test } from "node:test";

import {
  transitionNarrationAttempt,
  canSafelyReleaseReservation,
  requiresReconciliation,
  type NarrationAttempt,
} from "./narration-lifecycle";

const reserved = (): NarrationAttempt => ({
  requestId: "request-123",
  status: "reserved",
  createdAtMs: 1000,
  updatedAtMs: 1000,
  storagePath: null,
});

test("reserved request can enter generating", () => {
  const next = transitionNarrationAttempt(
    reserved(), "generating", 2000,
  );

  assert.equal(next.status, "generating");
  assert.equal(next.updatedAtMs, 2000);
});

test("reserved request can fail before generation", () => {
  const next = transitionNarrationAttempt(
    reserved(), "failed", 2000,
  );

  assert.equal(next.status, "failed");
});

test("reserved request can become uncertain", () => {
  const next = transitionNarrationAttempt(
    reserved(), "uncertain", 2000,
  );

  assert.equal(next.status, "uncertain");
});

test("generating request can complete with an audio path", () => {
  const generating = transitionNarrationAttempt(
    reserved(), "generating", 2000,
  );

  const complete = transitionNarrationAttempt(
    generating,
    "completed",
    3000,
    "story-narrations/audio.mp3",
  );

  assert.equal(complete.status, "completed");
  assert.equal(
    complete.storagePath,
    "story-narrations/audio.mp3",
  );
});

test("generating request can definitively fail", () => {
  const generating = transitionNarrationAttempt(
    reserved(), "generating", 2000,
  );

  assert.equal(
    transitionNarrationAttempt(
      generating, "failed", 3000,
    ).status,
    "failed",
  );
});

test("generating request can become uncertain", () => {
  const generating = transitionNarrationAttempt(
    reserved(), "generating", 2000,
  );

  assert.equal(
    transitionNarrationAttempt(
      generating, "uncertain", 3000,
    ).status,
    "uncertain",
  );
});

test("uncertain request can be reconciled as completed", () => {
  const uncertain = transitionNarrationAttempt(
    reserved(), "uncertain", 2000,
  );

  assert.equal(
    transitionNarrationAttempt(
      uncertain,
      "completed",
      3000,
      "story-narrations/recovered.mp3",
    ).status,
    "completed",
  );
});

test("uncertain request can be reconciled as failed", () => {
  const uncertain = transitionNarrationAttempt(
    reserved(), "uncertain", 2000,
  );

  assert.equal(
    transitionNarrationAttempt(
      uncertain, "failed", 3000,
    ).status,
    "failed",
  );
});

test("completed state is terminal", () => {
  const generating = transitionNarrationAttempt(
    reserved(), "generating", 2000,
  );
  const complete = transitionNarrationAttempt(
    generating,
    "completed",
    3000,
    "story-narrations/audio.mp3",
  );

  assert.throws(
    () => transitionNarrationAttempt(
      complete, "generating", 4000,
    ),
    /invalid_narration_transition/,
  );
});

test("failed state is terminal", () => {
  const failed = transitionNarrationAttempt(
    reserved(), "failed", 2000,
  );

  assert.throws(
    () => transitionNarrationAttempt(
      failed, "generating", 3000,
    ),
    /invalid_narration_transition/,
  );
});

test("completed request requires an audio storage path", () => {
  const generating = transitionNarrationAttempt(
    reserved(), "generating", 2000,
  );

  assert.throws(
    () => transitionNarrationAttempt(
      generating, "completed", 3000,
    ),
    /completed_audio_path_required/,
  );
});

test("non-completed request rejects an audio path", () => {
  assert.throws(
    () => transitionNarrationAttempt(
      reserved(), "generating", 2000,
      "unexpected.mp3",
    ),
    /storage_path_not_allowed/,
  );
});

test("rejects invalid request IDs", () => {
  assert.throws(
    () => transitionNarrationAttempt(
      { ...reserved(), requestId: " " },
      "generating",
      2000,
    ),
    /invalid_request_id/,
  );
});

test("rejects backwards timestamps", () => {
  assert.throws(
    () => transitionNarrationAttempt(
      reserved(), "generating", 999,
    ),
    /invalid_transition_time/,
  );
});

test("only completed and failed attempts permit release", () => {
  for (const status of [
    "reserved", "generating", "uncertain",
  ] as const) {
    assert.equal(
      canSafelyReleaseReservation({
        ...reserved(), status,
      }),
      false,
    );
  }

  for (const status of [
    "completed", "failed",
  ] as const) {
    assert.equal(
      canSafelyReleaseReservation({
        ...reserved(), status,
      }),
      true,
    );
  }
});

test("generating and uncertain attempts need reconciliation", () => {
  for (const status of [
    "generating", "uncertain",
  ] as const) {
    assert.equal(
      requiresReconciliation({
        ...reserved(), status,
      }),
      true,
    );
  }

  for (const status of [
    "reserved", "completed", "failed",
  ] as const) {
    assert.equal(
      requiresReconciliation({
        ...reserved(), status,
      }),
      false,
    );
  }
});

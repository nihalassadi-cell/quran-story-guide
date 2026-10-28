import assert from "node:assert/strict";
import { test } from "node:test";

import {
  reserveGeneration,
  completeGeneration,
  releaseGeneration,
  RESERVATION_LEASE_MS,
  type GenerationReservation,
} from "./narration-reservation";

const empty = (): GenerationReservation => ({
  completed: 0,
  activeRequestId: null,
  activeExpiresAtMs: null,
});

test("creates a three-minute generation reservation", () => {
  const result = reserveGeneration(empty(), "request-1", 1000);

  assert.equal(result.completed, 0);
  assert.equal(result.activeRequestId, "request-1");
  assert.equal(result.activeExpiresAtMs, 1000 + RESERVATION_LEASE_MS);
});

test("blocks another request while reservation is active", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);

  assert.throws(
    () => reserveGeneration(active, "request-2", 2000),
    /generation_already_in_progress/,
  );
});

test("blocks duplicate requests while reservation is active", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);

  assert.throws(
    () => reserveGeneration(active, "request-1", 2000),
    /generation_already_in_progress/,
  );
});

test("successful completion increments daily count", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);
  const result = completeGeneration(active, "request-1");

  assert.deepEqual(result, {
    completed: 1,
    activeRequestId: null,
    activeExpiresAtMs: null,
  });
});

test("failed-generation release does not consume allowance", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);
  const result = releaseGeneration(active, "request-1");

  assert.deepEqual(result, empty());
});

test("rejects completion with a different request ID", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);

  assert.throws(
    () => completeGeneration(active, "request-2"),
    /reservation_mismatch/,
  );
});

test("rejects release with a different request ID", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);

  assert.throws(
    () => releaseGeneration(active, "request-2"),
    /reservation_mismatch/,
  );
});

test("expired reservation requires reconciliation", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);

  assert.throws(
    () => reserveGeneration(
      active,
      "request-2",
      1000 + RESERVATION_LEASE_MS,
    ),
    /expired_reservation_requires_reconciliation/,
  );
});

test("expired reservation remains blocked after further delay", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);

  assert.throws(
    () => reserveGeneration(
      active,
      "request-2",
      1000 + RESERVATION_LEASE_MS * 5,
    ),
    /expired_reservation_requires_reconciliation/,
  );
});

test("explicit release permits a new reservation", () => {
  const active = reserveGeneration(empty(), "request-1", 1000);
  const released = releaseGeneration(active, "request-1");

  const next = reserveGeneration(
    released,
    "request-2",
    1000 + RESERVATION_LEASE_MS,
  );

  assert.equal(next.activeRequestId, "request-2");
});

test("rejects malformed active reservation expiry", () => {
  assert.throws(
    () => reserveGeneration({
      completed: 0,
      activeRequestId: "request-1",
      activeExpiresAtMs: null,
    }, "request-2", 1000),
    /invalid_active_reservation/,
  );
});

test("rejects new reservation when daily allowance is exhausted", () => {
  assert.throws(
    () => reserveGeneration({
      completed: 20,
      activeRequestId: null,
      activeExpiresAtMs: null,
    }, "request-1", 1000),
    /daily_generation_limit_reached/,
  );
});

test("allows the twentieth generation", () => {
  const active = reserveGeneration({
    completed: 19,
    activeRequestId: null,
    activeExpiresAtMs: null,
  }, "request-20", 1000);

  assert.equal(
    completeGeneration(active, "request-20").completed,
    20,
  );
});

test("rejects invalid request IDs", () => {
  assert.throws(
    () => reserveGeneration(empty(), " ", 1000),
    /invalid_request_id/,
  );
});

test("rejects invalid timestamps", () => {
  for (const value of [-1, NaN, Infinity, 1.5]) {
    assert.throws(
      () => reserveGeneration(empty(), "request-1", value),
      /invalid_reservation_time/,
    );
  }
});

test("rejects invalid completed counts", () => {
  assert.throws(
    () => reserveGeneration({
      completed: -1,
      activeRequestId: null,
      activeExpiresAtMs: null,
    }, "request-1", 1000),
    /invalid_usage_count/,
  );
});

test("rejects completion that would exceed the daily limit", () => {
  assert.throws(
    () => completeGeneration({
      completed: 20,
      activeRequestId: "request-21",
      activeExpiresAtMs: 2000,
    }, "request-21"),
    /daily_generation_limit_reached/,
  );
});

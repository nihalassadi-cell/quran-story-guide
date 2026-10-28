"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_reservation_1 = require("./narration-reservation");
const empty = () => ({
    completed: 0,
    activeRequestId: null,
    activeExpiresAtMs: null,
});
(0, node_test_1.test)("creates a three-minute generation reservation", () => {
    const result = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.equal(result.completed, 0);
    strict_1.default.equal(result.activeRequestId, "request-1");
    strict_1.default.equal(result.activeExpiresAtMs, 1000 + narration_reservation_1.RESERVATION_LEASE_MS);
});
(0, node_test_1.test)("blocks another request while reservation is active", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)(active, "request-2", 2000), /generation_already_in_progress/);
});
(0, node_test_1.test)("blocks duplicate requests while reservation is active", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)(active, "request-1", 2000), /generation_already_in_progress/);
});
(0, node_test_1.test)("successful completion increments daily count", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    const result = (0, narration_reservation_1.completeGeneration)(active, "request-1");
    strict_1.default.deepEqual(result, {
        completed: 1,
        activeRequestId: null,
        activeExpiresAtMs: null,
    });
});
(0, node_test_1.test)("failed-generation release does not consume allowance", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    const result = (0, narration_reservation_1.releaseGeneration)(active, "request-1");
    strict_1.default.deepEqual(result, empty());
});
(0, node_test_1.test)("rejects completion with a different request ID", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.throws(() => (0, narration_reservation_1.completeGeneration)(active, "request-2"), /reservation_mismatch/);
});
(0, node_test_1.test)("rejects release with a different request ID", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.throws(() => (0, narration_reservation_1.releaseGeneration)(active, "request-2"), /reservation_mismatch/);
});
(0, node_test_1.test)("expired reservation requires reconciliation", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)(active, "request-2", 1000 + narration_reservation_1.RESERVATION_LEASE_MS), /expired_reservation_requires_reconciliation/);
});
(0, node_test_1.test)("expired reservation remains blocked after further delay", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)(active, "request-2", 1000 + narration_reservation_1.RESERVATION_LEASE_MS * 5), /expired_reservation_requires_reconciliation/);
});
(0, node_test_1.test)("explicit release permits a new reservation", () => {
    const active = (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", 1000);
    const released = (0, narration_reservation_1.releaseGeneration)(active, "request-1");
    const next = (0, narration_reservation_1.reserveGeneration)(released, "request-2", 1000 + narration_reservation_1.RESERVATION_LEASE_MS);
    strict_1.default.equal(next.activeRequestId, "request-2");
});
(0, node_test_1.test)("rejects malformed active reservation expiry", () => {
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)({
        completed: 0,
        activeRequestId: "request-1",
        activeExpiresAtMs: null,
    }, "request-2", 1000), /invalid_active_reservation/);
});
(0, node_test_1.test)("rejects new reservation when daily allowance is exhausted", () => {
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)({
        completed: 20,
        activeRequestId: null,
        activeExpiresAtMs: null,
    }, "request-1", 1000), /daily_generation_limit_reached/);
});
(0, node_test_1.test)("allows the twentieth generation", () => {
    const active = (0, narration_reservation_1.reserveGeneration)({
        completed: 19,
        activeRequestId: null,
        activeExpiresAtMs: null,
    }, "request-20", 1000);
    strict_1.default.equal((0, narration_reservation_1.completeGeneration)(active, "request-20").completed, 20);
});
(0, node_test_1.test)("rejects invalid request IDs", () => {
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)(empty(), " ", 1000), /invalid_request_id/);
});
(0, node_test_1.test)("rejects invalid timestamps", () => {
    for (const value of [-1, NaN, Infinity, 1.5]) {
        strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)(empty(), "request-1", value), /invalid_reservation_time/);
    }
});
(0, node_test_1.test)("rejects invalid completed counts", () => {
    strict_1.default.throws(() => (0, narration_reservation_1.reserveGeneration)({
        completed: -1,
        activeRequestId: null,
        activeExpiresAtMs: null,
    }, "request-1", 1000), /invalid_usage_count/);
});
(0, node_test_1.test)("rejects completion that would exceed the daily limit", () => {
    strict_1.default.throws(() => (0, narration_reservation_1.completeGeneration)({
        completed: 20,
        activeRequestId: "request-21",
        activeExpiresAtMs: 2000,
    }, "request-21"), /daily_generation_limit_reached/);
});
//# sourceMappingURL=narration-reservation.test.js.map
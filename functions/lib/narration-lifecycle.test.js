"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_lifecycle_1 = require("./narration-lifecycle");
const reserved = () => ({
    requestId: "request-123",
    status: "reserved",
    createdAtMs: 1000,
    updatedAtMs: 1000,
    storagePath: null,
});
(0, node_test_1.test)("reserved request can enter generating", () => {
    const next = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000);
    strict_1.default.equal(next.status, "generating");
    strict_1.default.equal(next.updatedAtMs, 2000);
});
(0, node_test_1.test)("reserved request can fail before generation", () => {
    const next = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "failed", 2000);
    strict_1.default.equal(next.status, "failed");
});
(0, node_test_1.test)("reserved request can become uncertain", () => {
    const next = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "uncertain", 2000);
    strict_1.default.equal(next.status, "uncertain");
});
(0, node_test_1.test)("generating request can complete with an audio path", () => {
    const generating = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000);
    const complete = (0, narration_lifecycle_1.transitionNarrationAttempt)(generating, "completed", 3000, "story-narrations/audio.mp3");
    strict_1.default.equal(complete.status, "completed");
    strict_1.default.equal(complete.storagePath, "story-narrations/audio.mp3");
});
(0, node_test_1.test)("generating request can definitively fail", () => {
    const generating = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000);
    strict_1.default.equal((0, narration_lifecycle_1.transitionNarrationAttempt)(generating, "failed", 3000).status, "failed");
});
(0, node_test_1.test)("generating request can become uncertain", () => {
    const generating = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000);
    strict_1.default.equal((0, narration_lifecycle_1.transitionNarrationAttempt)(generating, "uncertain", 3000).status, "uncertain");
});
(0, node_test_1.test)("uncertain request can be reconciled as completed", () => {
    const uncertain = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "uncertain", 2000);
    strict_1.default.equal((0, narration_lifecycle_1.transitionNarrationAttempt)(uncertain, "completed", 3000, "story-narrations/recovered.mp3").status, "completed");
});
(0, node_test_1.test)("uncertain request can be reconciled as failed", () => {
    const uncertain = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "uncertain", 2000);
    strict_1.default.equal((0, narration_lifecycle_1.transitionNarrationAttempt)(uncertain, "failed", 3000).status, "failed");
});
(0, node_test_1.test)("completed state is terminal", () => {
    const generating = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000);
    const complete = (0, narration_lifecycle_1.transitionNarrationAttempt)(generating, "completed", 3000, "story-narrations/audio.mp3");
    strict_1.default.throws(() => (0, narration_lifecycle_1.transitionNarrationAttempt)(complete, "generating", 4000), /invalid_narration_transition/);
});
(0, node_test_1.test)("failed state is terminal", () => {
    const failed = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "failed", 2000);
    strict_1.default.throws(() => (0, narration_lifecycle_1.transitionNarrationAttempt)(failed, "generating", 3000), /invalid_narration_transition/);
});
(0, node_test_1.test)("completed request requires an audio storage path", () => {
    const generating = (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000);
    strict_1.default.throws(() => (0, narration_lifecycle_1.transitionNarrationAttempt)(generating, "completed", 3000), /completed_audio_path_required/);
});
(0, node_test_1.test)("non-completed request rejects an audio path", () => {
    strict_1.default.throws(() => (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 2000, "unexpected.mp3"), /storage_path_not_allowed/);
});
(0, node_test_1.test)("rejects invalid request IDs", () => {
    strict_1.default.throws(() => (0, narration_lifecycle_1.transitionNarrationAttempt)({ ...reserved(), requestId: " " }, "generating", 2000), /invalid_request_id/);
});
(0, node_test_1.test)("rejects backwards timestamps", () => {
    strict_1.default.throws(() => (0, narration_lifecycle_1.transitionNarrationAttempt)(reserved(), "generating", 999), /invalid_transition_time/);
});
(0, node_test_1.test)("only completed and failed attempts permit release", () => {
    for (const status of [
        "reserved", "generating", "uncertain",
    ]) {
        strict_1.default.equal((0, narration_lifecycle_1.canSafelyReleaseReservation)({
            ...reserved(), status,
        }), false);
    }
    for (const status of [
        "completed", "failed",
    ]) {
        strict_1.default.equal((0, narration_lifecycle_1.canSafelyReleaseReservation)({
            ...reserved(), status,
        }), true);
    }
});
(0, node_test_1.test)("generating and uncertain attempts need reconciliation", () => {
    for (const status of [
        "generating", "uncertain",
    ]) {
        strict_1.default.equal((0, narration_lifecycle_1.requiresReconciliation)({
            ...reserved(), status,
        }), true);
    }
    for (const status of [
        "reserved", "completed", "failed",
    ]) {
        strict_1.default.equal((0, narration_lifecycle_1.requiresReconciliation)({
            ...reserved(), status,
        }), false);
    }
});
//# sourceMappingURL=narration-lifecycle.test.js.map
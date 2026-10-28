"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transitionNarrationAttempt = transitionNarrationAttempt;
exports.canSafelyReleaseReservation = canSafelyReleaseReservation;
exports.requiresReconciliation = requiresReconciliation;
const ALLOWED_TRANSITIONS = {
    reserved: ["generating", "failed", "uncertain"],
    generating: ["completed", "failed", "uncertain"],
    completed: [],
    failed: [],
    uncertain: ["completed", "failed"],
};
function transitionNarrationAttempt(current, nextStatus, nowMs, storagePath) {
    if (!current.requestId.trim()) {
        throw new Error("invalid_request_id");
    }
    if (!Number.isSafeInteger(nowMs) || nowMs < current.updatedAtMs) {
        throw new Error("invalid_transition_time");
    }
    if (!ALLOWED_TRANSITIONS[current.status]?.includes(nextStatus)) {
        throw new Error("invalid_narration_transition");
    }
    if (nextStatus === "completed" && !storagePath?.trim()) {
        throw new Error("completed_audio_path_required");
    }
    if (nextStatus !== "completed" && storagePath !== undefined) {
        throw new Error("storage_path_not_allowed");
    }
    return {
        ...current,
        status: nextStatus,
        updatedAtMs: nowMs,
        storagePath: nextStatus === "completed"
            ? storagePath
            : current.storagePath,
    };
}
function canSafelyReleaseReservation(attempt) {
    return attempt.status === "completed" ||
        attempt.status === "failed";
}
function requiresReconciliation(attempt) {
    return attempt.status === "uncertain" ||
        attempt.status === "generating";
}
//# sourceMappingURL=narration-lifecycle.js.map
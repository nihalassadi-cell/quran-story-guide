"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RESERVATION_LEASE_MS = void 0;
exports.reserveGeneration = reserveGeneration;
exports.completeGeneration = completeGeneration;
exports.releaseGeneration = releaseGeneration;
const narration_rate_limit_1 = require("./narration-rate-limit");
exports.RESERVATION_LEASE_MS = 3 * 60 * 1000;
function reserveGeneration(current, requestId, nowMs) {
    if (!requestId.trim())
        throw new Error("invalid_request_id");
    if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
        throw new Error("invalid_reservation_time");
    }
    if (!Number.isSafeInteger(current.completed) ||
        current.completed < 0) {
        throw new Error("invalid_usage_count");
    }
    if (current.activeRequestId !== null) {
        if (current.activeExpiresAtMs === null ||
            !Number.isSafeInteger(current.activeExpiresAtMs)) {
            throw new Error("invalid_active_reservation");
        }
        if (current.activeExpiresAtMs <= nowMs) {
            throw new Error("expired_reservation_requires_reconciliation");
        }
        throw new Error("generation_already_in_progress");
    }
    (0, narration_rate_limit_1.validateDailyGenerationCount)(current.completed);
    return {
        completed: current.completed,
        activeRequestId: requestId,
        activeExpiresAtMs: nowMs + exports.RESERVATION_LEASE_MS,
    };
}
function completeGeneration(current, requestId) {
    if (current.activeRequestId !== requestId) {
        throw new Error("reservation_mismatch");
    }
    if (current.completed >= narration_rate_limit_1.DAILY_GENERATION_LIMIT) {
        throw new Error("daily_generation_limit_reached");
    }
    return {
        completed: current.completed + 1,
        activeRequestId: null,
        activeExpiresAtMs: null,
    };
}
function releaseGeneration(current, requestId) {
    if (current.activeRequestId !== requestId) {
        throw new Error("reservation_mismatch");
    }
    return {
        completed: current.completed,
        activeRequestId: null,
        activeExpiresAtMs: null,
    };
}
//# sourceMappingURL=narration-reservation.js.map
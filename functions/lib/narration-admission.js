"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateGenerationAdmission = validateGenerationAdmission;
const narration_rate_limit_1 = require("./narration-rate-limit");
function validateGenerationAdmission(state) {
    const { completedToday, unresolvedToday, activeRequestId, } = state;
    for (const count of [
        completedToday,
        unresolvedToday,
    ]) {
        if (!Number.isSafeInteger(count) || count < 0) {
            throw new Error("invalid_admission_count");
        }
    }
    if (activeRequestId !== null &&
        (typeof activeRequestId !== "string" ||
            !activeRequestId.trim())) {
        throw new Error("invalid_active_request_id");
    }
    if (activeRequestId !== null) {
        throw new Error("generation_requires_reconciliation");
    }
    if (unresolvedToday > 0) {
        throw new Error("unresolved_generation_requires_reconciliation");
    }
    if (completedToday + unresolvedToday >=
        narration_rate_limit_1.DAILY_GENERATION_LIMIT) {
        throw new Error("daily_generation_limit_reached");
    }
}
//# sourceMappingURL=narration-admission.js.map
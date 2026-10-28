"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_CONCURRENT_GENERATIONS_PER_USER = exports.DAILY_GENERATION_LIMIT = void 0;
exports.dailyUsageWindow = dailyUsageWindow;
exports.narrationUsageDocumentId = narrationUsageDocumentId;
exports.validateDailyGenerationCount = validateDailyGenerationCount;
const node_crypto_1 = require("node:crypto");
exports.DAILY_GENERATION_LIMIT = 20;
exports.MAX_CONCURRENT_GENERATIONS_PER_USER = 1;
function dailyUsageWindow(now) {
    if (!Number.isFinite(now.getTime())) {
        throw new Error("invalid_usage_time");
    }
    const date = now.toISOString().slice(0, 10);
    const startsAt = new Date(`${date}T00:00:00.000Z`);
    const endsAt = new Date(startsAt.getTime() + 86_400_000);
    return { date, startsAt, endsAt };
}
function narrationUsageDocumentId(uid, date) {
    if (!uid.trim())
        throw new Error("invalid_user_id");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("invalid_usage_date");
    }
    return (0, node_crypto_1.createHash)("sha256")
        .update(JSON.stringify({ uid, date }))
        .digest("hex");
}
function validateDailyGenerationCount(currentCount) {
    if (!Number.isSafeInteger(currentCount) ||
        currentCount < 0) {
        throw new Error("invalid_usage_count");
    }
    if (currentCount >= exports.DAILY_GENERATION_LIMIT) {
        throw new Error("daily_generation_limit_reached");
    }
}
//# sourceMappingURL=narration-rate-limit.js.map
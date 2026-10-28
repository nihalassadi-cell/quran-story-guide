"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_rate_limit_1 = require("./narration-rate-limit");
(0, node_test_1.test)("daily generation limit is 20", () => {
    strict_1.default.equal(narration_rate_limit_1.DAILY_GENERATION_LIMIT, 20);
});
(0, node_test_1.test)("concurrent generation limit is one", () => {
    strict_1.default.equal(narration_rate_limit_1.MAX_CONCURRENT_GENERATIONS_PER_USER, 1);
});
(0, node_test_1.test)("UTC usage window starts at midnight", () => {
    const window = (0, narration_rate_limit_1.dailyUsageWindow)(new Date("2026-10-15T14:30:00.000Z"));
    strict_1.default.equal(window.date, "2026-10-15");
    strict_1.default.equal(window.startsAt.toISOString(), "2026-10-15T00:00:00.000Z");
    strict_1.default.equal(window.endsAt.toISOString(), "2026-10-16T00:00:00.000Z");
});
(0, node_test_1.test)("UTC day resets across midnight", () => {
    const before = (0, narration_rate_limit_1.dailyUsageWindow)(new Date("2026-10-15T23:59:59.999Z"));
    const after = (0, narration_rate_limit_1.dailyUsageWindow)(new Date("2026-10-16T00:00:00.000Z"));
    strict_1.default.equal(before.endsAt.getTime(), after.startsAt.getTime());
    strict_1.default.notEqual(before.date, after.date);
});
(0, node_test_1.test)("invalid usage time is rejected", () => {
    strict_1.default.throws(() => (0, narration_rate_limit_1.dailyUsageWindow)(new Date(NaN)), /invalid_usage_time/);
});
(0, node_test_1.test)("zero to nineteen generations are permitted", () => {
    for (let count = 0; count < narration_rate_limit_1.DAILY_GENERATION_LIMIT; count++) {
        strict_1.default.doesNotThrow(() => (0, narration_rate_limit_1.validateDailyGenerationCount)(count));
    }
});
(0, node_test_1.test)("twentieth completed generation reaches the limit", () => {
    strict_1.default.throws(() => (0, narration_rate_limit_1.validateDailyGenerationCount)(20), /daily_generation_limit_reached/);
});
(0, node_test_1.test)("counts above the limit are rejected", () => {
    strict_1.default.throws(() => (0, narration_rate_limit_1.validateDailyGenerationCount)(21), /daily_generation_limit_reached/);
});
(0, node_test_1.test)("invalid usage counts are rejected", () => {
    for (const count of [-1, 1.5, NaN, Infinity]) {
        strict_1.default.throws(() => (0, narration_rate_limit_1.validateDailyGenerationCount)(count), /invalid_usage_count/);
    }
});
(0, node_test_1.test)("usage document IDs are stable", () => {
    strict_1.default.equal((0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "2026-10-15"), (0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "2026-10-15"));
});
(0, node_test_1.test)("different users receive different document IDs", () => {
    strict_1.default.notEqual((0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "2026-10-15"), (0, narration_rate_limit_1.narrationUsageDocumentId)("user-b", "2026-10-15"));
});
(0, node_test_1.test)("different dates receive different document IDs", () => {
    strict_1.default.notEqual((0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "2026-10-15"), (0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "2026-10-16"));
});
(0, node_test_1.test)("invalid document identity is rejected", () => {
    strict_1.default.throws(() => (0, narration_rate_limit_1.narrationUsageDocumentId)("", "2026-10-15"), /invalid_user_id/);
    strict_1.default.throws(() => (0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "invalid"), /invalid_usage_date/);
});
(0, node_test_1.test)("usage document ID is a 64-character hexadecimal hash", () => {
    strict_1.default.match((0, narration_rate_limit_1.narrationUsageDocumentId)("user-a", "2026-10-15"), /^[a-f0-9]{64}$/);
});
//# sourceMappingURL=narration-rate-limit.test.js.map
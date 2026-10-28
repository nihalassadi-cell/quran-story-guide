"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_admission_1 = require("./narration-admission");
const empty = () => ({
    completedToday: 0,
    unresolvedToday: 0,
    activeRequestId: null,
});
(0, node_test_1.test)("accepts a new user with no usage", () => {
    strict_1.default.doesNotThrow(() => (0, narration_admission_1.validateGenerationAdmission)(empty()));
});
(0, node_test_1.test)("accepts nineteen completed generations", () => {
    strict_1.default.doesNotThrow(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        completedToday: 19,
    }));
});
(0, node_test_1.test)("blocks the twenty-first generation", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        completedToday: 20,
    }), /daily_generation_limit_reached/);
});
(0, node_test_1.test)("blocks usage above the daily limit", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        completedToday: 21,
    }), /daily_generation_limit_reached/);
});
(0, node_test_1.test)("blocks unresolved generation with no completed usage", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        unresolvedToday: 1,
    }), /unresolved_generation_requires_reconciliation/);
});
(0, node_test_1.test)("blocks unresolved generation at nineteen completions", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        completedToday: 19,
        unresolvedToday: 1,
    }), /unresolved_generation_requires_reconciliation/);
});
(0, node_test_1.test)("blocks an active request even with zero daily usage", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        activeRequestId: "request-123",
    }), /generation_requires_reconciliation/);
});
(0, node_test_1.test)("active request blocks admission after daily reset", () => {
    const state = {
        completedToday: 0,
        unresolvedToday: 0,
        activeRequestId: "previous-day-request",
    };
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)(state), /generation_requires_reconciliation/);
});
(0, node_test_1.test)("rejects negative counters", () => {
    for (const field of [
        "completedToday",
        "unresolvedToday",
    ]) {
        strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
            ...empty(),
            [field]: -1,
        }), /invalid_admission_count/);
    }
});
(0, node_test_1.test)("rejects fractional counters", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        completedToday: 1.5,
    }), /invalid_admission_count/);
});
(0, node_test_1.test)("rejects non-finite counters", () => {
    for (const count of [NaN, Infinity]) {
        strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
            ...empty(),
            unresolvedToday: count,
        }), /invalid_admission_count/);
    }
});
(0, node_test_1.test)("rejects empty active request identifiers", () => {
    strict_1.default.throws(() => (0, narration_admission_1.validateGenerationAdmission)({
        ...empty(),
        activeRequestId: " ",
    }), /invalid_active_request_id/);
});
(0, node_test_1.test)("reconciled request permits another generation", () => {
    const resolved = {
        completedToday: 1,
        unresolvedToday: 0,
        activeRequestId: null,
    };
    strict_1.default.doesNotThrow(() => (0, narration_admission_1.validateGenerationAdmission)(resolved));
});
(0, node_test_1.test)("daily allowance resets with no active generation", () => {
    const newDay = {
        completedToday: 0,
        unresolvedToday: 0,
        activeRequestId: null,
    };
    strict_1.default.doesNotThrow(() => (0, narration_admission_1.validateGenerationAdmission)(newDay));
});
//# sourceMappingURL=narration-admission.test.js.map
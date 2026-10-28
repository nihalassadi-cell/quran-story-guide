"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_policy_1 = require("./narration-policy");
(0, node_test_1.test)("accepts a verified Firebase identity", () => {
    strict_1.default.deepEqual((0, narration_policy_1.validateNarrationIdentity)({
        uid: "test-user-123",
        email_verified: true,
    }), {
        uid: "test-user-123",
        emailVerified: true,
    });
});
(0, node_test_1.test)("rejects missing authentication", () => {
    strict_1.default.throws(() => (0, narration_policy_1.validateNarrationIdentity)(null), /authentication_required/);
});
(0, node_test_1.test)("rejects an empty user ID", () => {
    strict_1.default.throws(() => (0, narration_policy_1.validateNarrationIdentity)({
        uid: " ",
        email_verified: true,
    }), /authentication_required/);
});
(0, node_test_1.test)("rejects unverified email", () => {
    strict_1.default.throws(() => (0, narration_policy_1.validateNarrationIdentity)({
        uid: "test-user",
        email_verified: false,
    }), /email_verification_required/);
});
(0, node_test_1.test)("rejects a missing email verification claim", () => {
    strict_1.default.throws(() => (0, narration_policy_1.validateNarrationIdentity)({
        uid: "test-user",
    }), /email_verification_required/);
});
(0, node_test_1.test)("accepts the maximum request size", () => {
    strict_1.default.doesNotThrow(() => (0, narration_policy_1.validateNarrationBodySize)(narration_policy_1.MAX_NARRATION_REQUEST_BYTES));
});
(0, node_test_1.test)("rejects oversized requests", () => {
    strict_1.default.throws(() => (0, narration_policy_1.validateNarrationBodySize)(narration_policy_1.MAX_NARRATION_REQUEST_BYTES + 1), /request_too_large/);
});
(0, node_test_1.test)("rejects negative request sizes", () => {
    strict_1.default.throws(() => (0, narration_policy_1.validateNarrationBodySize)(-1), /invalid_body_size/);
});
(0, node_test_1.test)("rejects non-integer and non-finite sizes", () => {
    for (const size of [1.5, NaN, Infinity]) {
        strict_1.default.throws(() => (0, narration_policy_1.validateNarrationBodySize)(size), /invalid_body_size/);
    }
});
//# sourceMappingURL=narration-policy.test.js.map
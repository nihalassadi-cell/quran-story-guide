"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_NARRATION_REQUEST_BYTES = void 0;
exports.validateNarrationIdentity = validateNarrationIdentity;
exports.validateNarrationBodySize = validateNarrationBodySize;
exports.MAX_NARRATION_REQUEST_BYTES = 16 * 1024;
function validateNarrationIdentity(token) {
    if (!token ||
        typeof token.uid !== "string" ||
        !token.uid.trim()) {
        throw new Error("authentication_required");
    }
    if (token.email_verified !== true) {
        throw new Error("email_verification_required");
    }
    return {
        uid: token.uid,
        emailVerified: true,
    };
}
function validateNarrationBodySize(bytes) {
    if (!Number.isSafeInteger(bytes) || bytes < 0) {
        throw new Error("invalid_body_size");
    }
    if (bytes > exports.MAX_NARRATION_REQUEST_BYTES) {
        throw new Error("request_too_large");
    }
}
//# sourceMappingURL=narration-policy.js.map
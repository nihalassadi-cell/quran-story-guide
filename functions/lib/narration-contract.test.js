"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_contract_1 = require("./narration-contract");
(0, node_test_1.test)("preserves the existing Brian voice and model", () => {
    strict_1.default.equal(narration_contract_1.NARRATION_VOICE_ID, "nPczCjzI2devNBz1zQrb");
    strict_1.default.equal(narration_contract_1.NARRATION_MODEL, "eleven_multilingual_v2");
});
(0, node_test_1.test)("supports the ten existing narration languages", () => {
    strict_1.default.deepEqual([...narration_contract_1.SUPPORTED_LANGUAGES], [
        "en", "ur", "ru", "bn", "fa",
        "id", "ms", "tr", "fr", "de",
    ]);
});
(0, node_test_1.test)("accepts valid English narration", () => {
    strict_1.default.deepEqual((0, narration_contract_1.validateNarrationRequest)({ text: " A story of patience ", lang: "en" }), { text: "A story of patience", lang: "en" });
});
(0, node_test_1.test)("defaults missing language to English", () => {
    strict_1.default.equal((0, narration_contract_1.validateNarrationRequest)({ text: "A story" }).lang, "en");
});
(0, node_test_1.test)("rejects empty narration", () => {
    strict_1.default.throws(() => (0, narration_contract_1.validateNarrationRequest)({ text: "   " }), /missing_text/);
});
(0, node_test_1.test)("rejects narration above 4000 characters", () => {
    strict_1.default.throws(() => (0, narration_contract_1.validateNarrationRequest)({ text: "x".repeat(4001) }), /text_too_long/);
});
(0, node_test_1.test)("accepts exactly 4000 characters", () => {
    strict_1.default.equal((0, narration_contract_1.validateNarrationRequest)({ text: "x".repeat(4000) }).text.length, 4000);
});
(0, node_test_1.test)("rejects unsupported languages", () => {
    strict_1.default.throws(() => (0, narration_contract_1.validateNarrationRequest)({ text: "A story", lang: "xx" }), /unsupported_language/);
});
(0, node_test_1.test)("rejects malformed request bodies", () => {
    for (const value of [null, [], 123, "text"]) {
        strict_1.default.throws(() => (0, narration_contract_1.validateNarrationRequest)(value), /invalid_request/);
    }
});
(0, node_test_1.test)("produces stable cache keys", () => {
    const request = (0, narration_contract_1.validateNarrationRequest)({
        text: "A story of mercy",
        lang: "en",
    });
    strict_1.default.equal((0, narration_contract_1.narrationCacheKey)(request), (0, narration_contract_1.narrationCacheKey)(request));
});
(0, node_test_1.test)("separates different narration text", () => {
    const first = (0, narration_contract_1.validateNarrationRequest)({
        text: "A story of mercy",
        lang: "en",
    });
    const second = (0, narration_contract_1.validateNarrationRequest)({
        text: "A story of patience",
        lang: "en",
    });
    strict_1.default.notEqual((0, narration_contract_1.narrationCacheKey)(first), (0, narration_contract_1.narrationCacheKey)(second));
});
(0, node_test_1.test)("separates language variants", () => {
    const english = (0, narration_contract_1.validateNarrationRequest)({
        text: "A story of mercy",
        lang: "en",
    });
    const urdu = (0, narration_contract_1.validateNarrationRequest)({
        text: "A story of mercy",
        lang: "ur",
    });
    strict_1.default.notEqual((0, narration_contract_1.narrationCacheKey)(english), (0, narration_contract_1.narrationCacheKey)(urdu));
});
(0, node_test_1.test)("uses a safe deterministic storage path", () => {
    const key = (0, narration_contract_1.narrationCacheKey)({
        text: "A story of mercy",
        lang: "en",
    });
    strict_1.default.match(key, /^story-narrations\/noor-story-brian-v1\/[a-f0-9]{64}\.mp3$/);
});
//# sourceMappingURL=narration-contract.test.js.map
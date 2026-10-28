"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPORTED_LANGUAGES = exports.NARRATION_VOICE_SETTINGS = exports.NARRATION_REVISION = exports.NARRATION_MODEL = exports.NARRATION_VOICE_ID = void 0;
exports.validateNarrationRequest = validateNarrationRequest;
exports.narrationCacheKey = narrationCacheKey;
const node_crypto_1 = require("node:crypto");
exports.NARRATION_VOICE_ID = "nPczCjzI2devNBz1zQrb";
exports.NARRATION_MODEL = "eleven_multilingual_v2";
exports.NARRATION_REVISION = "noor-story-brian-v1";
exports.NARRATION_VOICE_SETTINGS = {
    stability: 0.6,
    similarity_boost: 0.8,
    style: 0.25,
    use_speaker_boost: true,
    speed: 0.92,
};
exports.SUPPORTED_LANGUAGES = [
    "en", "ur", "ru", "bn", "fa",
    "id", "ms", "tr", "fr", "de",
];
function validateNarrationRequest(input) {
    if (typeof input !== "object" ||
        input === null ||
        Array.isArray(input)) {
        throw new Error("invalid_request");
    }
    const data = input;
    const text = typeof data.text === "string" ? data.text.trim() : "";
    const lang = typeof data.lang === "string"
        ? data.lang.toLowerCase()
        : "en";
    if (!text)
        throw new Error("missing_text");
    if (text.length > 4000)
        throw new Error("text_too_long");
    if (!exports.SUPPORTED_LANGUAGES.includes(lang)) {
        throw new Error("unsupported_language");
    }
    return {
        text,
        lang: lang,
    };
}
function narrationCacheKey(request) {
    const digest = (0, node_crypto_1.createHash)("sha256")
        .update(JSON.stringify({
        revision: exports.NARRATION_REVISION,
        voiceId: exports.NARRATION_VOICE_ID,
        model: exports.NARRATION_MODEL,
        voiceSettings: exports.NARRATION_VOICE_SETTINGS,
        language: request.lang,
        text: request.text,
    }))
        .digest("hex");
    return `story-narrations/${exports.NARRATION_REVISION}/${digest}.mp3`;
}
//# sourceMappingURL=narration-contract.js.map
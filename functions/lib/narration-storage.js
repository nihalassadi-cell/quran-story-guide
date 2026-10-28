"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_NARRATION_AUDIO_BYTES = void 0;
exports.verifyNarrationAudio = verifyNarrationAudio;
exports.verifyNarrationAudioIdentity = verifyNarrationAudioIdentity;
const narration_contract_1 = require("./narration-contract");
exports.MAX_NARRATION_AUDIO_BYTES = 20 * 1024 * 1024;
async function verifyNarrationAudio(storage, narration) {
    const validated = (0, narration_contract_1.validateNarrationRequest)(narration);
    const path = (0, narration_contract_1.narrationCacheKey)(validated);
    const metadata = await storage.getMetadata(path);
    if (metadata === null) {
        throw new Error("narration_audio_not_found");
    }
    if (!Number.isSafeInteger(metadata.size) ||
        metadata.size <= 0 ||
        metadata.size > exports.MAX_NARRATION_AUDIO_BYTES) {
        throw new Error("invalid_narration_audio_size");
    }
    if (metadata.contentType !== "audio/mpeg") {
        throw new Error("invalid_narration_audio_content_type");
    }
    return {
        path,
        size: metadata.size,
        contentType: metadata.contentType,
        ...(metadata.generation !== undefined
            ? { generation: metadata.generation }
            : {}),
        ...(metadata.md5Hash !== undefined
            ? { md5Hash: metadata.md5Hash }
            : {}),
    };
}
async function verifyNarrationAudioIdentity(storage, narration) {
    const verified = await verifyNarrationAudio(storage, narration);
    // Cloud Storage generation identifiers are decimal integer strings.
    // Require an exact representation to avoid precision loss.
    if (typeof verified.generation !== "string" ||
        !/^[1-9]\d*$/.test(verified.generation)) {
        throw new Error("invalid_narration_audio_generation");
    }
    if (verified.md5Hash !== undefined) {
        // Google Cloud Storage MD5 metadata is Base64-encoded
        // with a decoded length of exactly 16 bytes.
        if (typeof verified.md5Hash !== "string" ||
            !/^[A-Za-z0-9+/]{22}==$/.test(verified.md5Hash)) {
            throw new Error("invalid_narration_audio_checksum");
        }
    }
    return {
        path: verified.path,
        size: verified.size,
        contentType: verified.contentType,
        generation: verified.generation,
        ...(verified.md5Hash !== undefined
            ? { md5Hash: verified.md5Hash }
            : {}),
    };
}
//# sourceMappingURL=narration-storage.js.map
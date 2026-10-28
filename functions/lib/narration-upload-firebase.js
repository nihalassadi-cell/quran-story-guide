"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadNarrationAudioCreateOnly = uploadNarrationAudioCreateOnly;
const narration_contract_1 = require("./narration-contract");
const narration_storage_1 = require("./narration-storage");
async function uploadNarrationAudioCreateOnly(bucket, narration, audio) {
    const validated = (0, narration_contract_1.validateNarrationRequest)(narration);
    const path = (0, narration_contract_1.narrationCacheKey)(validated);
    if (!Buffer.isBuffer(audio) ||
        audio.length <= 0 ||
        audio.length > narration_storage_1.MAX_NARRATION_AUDIO_BYTES) {
        throw new Error("invalid_narration_audio_buffer");
    }
    await bucket.file(path).save(audio, {
        resumable: false,
        validation: "md5",
        metadata: {
            contentType: "audio/mpeg",
        },
        preconditionOpts: {
            ifGenerationMatch: 0,
        },
    });
    return { path };
}
//# sourceMappingURL=narration-upload-firebase.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadCompletedNarrationAudio = downloadCompletedNarrationAudio;
const narration_storage_1 = require("./narration-storage");
async function downloadCompletedNarrationAudio(bucket, attempt) {
    if (attempt.status !== "completed" ||
        typeof attempt.storagePath !== "string" ||
        !/^story-narrations\/[^/]+\/[a-f0-9]{64}\.mp3$/.test(attempt.storagePath) ||
        typeof attempt.storageGeneration !== "string" ||
        !/^[1-9]\d*$/.test(attempt.storageGeneration)) {
        throw new Error("invalid_completed_narration_identity");
    }
    const file = bucket.file(attempt.storagePath, {
        generation: attempt.storageGeneration,
    });
    const [audio] = await file.download({
        validation: "md5",
    });
    if (!Buffer.isBuffer(audio) ||
        audio.length <= 0 ||
        audio.length > narration_storage_1.MAX_NARRATION_AUDIO_BYTES) {
        throw new Error("invalid_downloaded_narration_audio");
    }
    return audio;
}
//# sourceMappingURL=narration-download-firebase.js.map
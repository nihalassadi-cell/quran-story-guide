"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.completeVerifiedNarration = completeVerifiedNarration;
const narration_firestore_1 = require("./narration-firestore");
const narration_storage_1 = require("./narration-storage");
async function completeVerifiedNarration(db, storage, input) {
    // Verify the audio object before changing Firestore usage.
    // If Storage is missing, invalid, or unavailable, propagate
    // the error and leave the reservation unresolved.
    const verified = await (0, narration_storage_1.verifyNarrationAudioIdentity)(storage, input.narration);
    // Transaction validates ownership, reservation, and state.
    // No external Storage calls occur inside the transaction.
    const attempt = await (0, narration_firestore_1.completeNarrationTransaction)(db, {
        ...input,
        audioGeneration: verified.generation,
    });
    if (attempt.storagePath !== verified.path) {
        throw new Error("verified_audio_path_mismatch");
    }
    return {
        attempt,
        audio: verified,
    };
}
//# sourceMappingURL=narration-completion.js.map
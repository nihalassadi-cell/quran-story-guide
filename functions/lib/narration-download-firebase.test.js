"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_storage_1 = require("./narration-storage");
const narration_download_firebase_1 = require("./narration-download-firebase");
const path = "story-narrations/noor-story-brian-v1/" +
    "a".repeat(64) + ".mp3";
function completed(overrides = {}) {
    return {
        requestId: "download-test",
        status: "completed",
        createdAtMs: 1000,
        updatedAtMs: 2000,
        storagePath: path,
        storageGeneration: "987654321098765432109876543210",
        ...overrides,
    };
}
function makeBucket(result = Buffer.from([0xff, 0xfb, 0x90, 0x64]), failure) {
    const calls = [];
    const bucket = {
        file(objectPath, options) {
            return {
                async download(downloadOptions) {
                    calls.push({
                        path: objectPath,
                        generation: options.generation,
                        validation: downloadOptions.validation,
                    });
                    if (failure)
                        throw failure;
                    return [result];
                },
            };
        },
    };
    return { bucket, calls };
}
(0, node_test_1.test)("download requests the exact persisted generation", async () => {
    const mock = makeBucket();
    const attempt = completed();
    const audio = await (0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, attempt);
    strict_1.default.equal(audio.length, 4);
    strict_1.default.equal(mock.calls.length, 1);
    strict_1.default.equal(mock.calls[0].path, attempt.storagePath);
    strict_1.default.equal(mock.calls[0].generation, attempt.storageGeneration);
    strict_1.default.equal(mock.calls[0].validation, "md5");
});
(0, node_test_1.test)("download preserves large generation identifiers", async () => {
    const generation = "987654321098765432109876543210";
    const mock = makeBucket();
    await (0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed({ storageGeneration: generation }));
    strict_1.default.equal(mock.calls[0].generation, generation);
});
(0, node_test_1.test)("download rejects narration that is not completed", async () => {
    for (const status of [
        "reserved",
        "generating",
        "uncertain",
        "failed",
    ]) {
        const mock = makeBucket();
        await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed({ status })), /invalid_completed_narration_identity/);
        strict_1.default.equal(mock.calls.length, 0);
    }
});
(0, node_test_1.test)("download rejects missing or malformed generations", async () => {
    for (const generation of [
        undefined,
        null,
        "",
        "0",
        "-1",
        "01",
        "1.5",
        "abc",
    ]) {
        const mock = makeBucket();
        await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed({
            storageGeneration: generation,
        })), /invalid_completed_narration_identity/);
        strict_1.default.equal(mock.calls.length, 0);
    }
});
(0, node_test_1.test)("download rejects unsafe or missing Storage paths", async () => {
    for (const invalidPath of [
        null,
        "",
        "../other.mp3",
        "story-narrations/a/not-a-digest.mp3",
        "story-narrations/a/" + "g".repeat(64) + ".mp3",
    ]) {
        const mock = makeBucket();
        await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed({
            storagePath: invalidPath,
        })), /invalid_completed_narration_identity/);
        strict_1.default.equal(mock.calls.length, 0);
    }
});
(0, node_test_1.test)("download propagates missing object-generation errors", async () => {
    const error = Object.assign(new Error("Object generation not found"), { code: 404 });
    const mock = makeBucket(undefined, error);
    await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed()), (received) => received === error);
    strict_1.default.equal(mock.calls.length, 1);
});
(0, node_test_1.test)("download never falls back after a Storage error", async () => {
    const error = Object.assign(new Error("Permission denied"), { code: 403 });
    const mock = makeBucket(undefined, error);
    await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed()), (received) => received === error);
    strict_1.default.equal(mock.calls.length, 1);
});
(0, node_test_1.test)("download rejects empty audio", async () => {
    const mock = makeBucket(Buffer.alloc(0));
    await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed()), /invalid_downloaded_narration_audio/);
});
(0, node_test_1.test)("download rejects oversized audio", async () => {
    const mock = makeBucket(Buffer.alloc(narration_storage_1.MAX_NARRATION_AUDIO_BYTES + 1));
    await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed()), /invalid_downloaded_narration_audio/);
});
(0, node_test_1.test)("download rejects non-buffer Storage results", async () => {
    const mock = makeBucket("not-a-buffer");
    await strict_1.default.rejects((0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed()), /invalid_downloaded_narration_audio/);
});
(0, node_test_1.test)("download accepts exactly maximum-size audio", async () => {
    const mock = makeBucket(Buffer.alloc(narration_storage_1.MAX_NARRATION_AUDIO_BYTES));
    const result = await (0, narration_download_firebase_1.downloadCompletedNarrationAudio)(mock.bucket, completed());
    strict_1.default.equal(result.length, narration_storage_1.MAX_NARRATION_AUDIO_BYTES);
    strict_1.default.equal(mock.calls.length, 1);
});
//# sourceMappingURL=narration-download-firebase.test.js.map
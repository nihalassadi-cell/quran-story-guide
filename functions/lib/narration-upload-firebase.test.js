"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_contract_1 = require("./narration-contract");
const narration_storage_1 = require("./narration-storage");
const narration_upload_firebase_1 = require("./narration-upload-firebase");
const narration = {
    text: "A story of patience",
    lang: "en",
};
function makeBucket(failure) {
    const calls = [];
    const bucket = {
        file(path) {
            return {
                async save(audio, options) {
                    calls.push({ path, audio, options });
                    if (failure)
                        throw failure;
                },
            };
        },
    };
    return { bucket, calls };
}
(0, node_test_1.test)("upload uses create-only generation precondition", async () => {
    const mock = makeBucket();
    const audio = Buffer.from([0xff, 0xfb, 0x90, 0x64]);
    const result = await (0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, audio);
    strict_1.default.equal(result.path, (0, narration_contract_1.narrationCacheKey)(narration));
    strict_1.default.equal(mock.calls.length, 1);
    strict_1.default.equal(mock.calls[0].path, result.path);
    strict_1.default.equal(mock.calls[0].audio, audio);
    strict_1.default.equal(mock.calls[0].options.preconditionOpts.ifGenerationMatch, 0);
    strict_1.default.equal(mock.calls[0].options.resumable, false);
    strict_1.default.equal(mock.calls[0].options.validation, "md5");
    strict_1.default.equal(mock.calls[0].options.metadata.contentType, "audio/mpeg");
});
(0, node_test_1.test)("upload rejects an empty audio buffer", async () => {
    const mock = makeBucket();
    await strict_1.default.rejects((0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, Buffer.alloc(0)), /invalid_narration_audio_buffer/);
    strict_1.default.equal(mock.calls.length, 0);
});
(0, node_test_1.test)("upload rejects audio exceeding maximum size", async () => {
    const mock = makeBucket();
    await strict_1.default.rejects((0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, Buffer.alloc(narration_storage_1.MAX_NARRATION_AUDIO_BYTES + 1)), /invalid_narration_audio_buffer/);
    strict_1.default.equal(mock.calls.length, 0);
});
(0, node_test_1.test)("upload accepts audio exactly at maximum size", async () => {
    const mock = makeBucket();
    const result = await (0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, Buffer.alloc(narration_storage_1.MAX_NARRATION_AUDIO_BYTES));
    strict_1.default.equal(result.path, (0, narration_contract_1.narrationCacheKey)(narration));
    strict_1.default.equal(mock.calls.length, 1);
});
(0, node_test_1.test)("upload rejects a non-buffer input at runtime", async () => {
    const mock = makeBucket();
    await strict_1.default.rejects((0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, "invalid"), /invalid_narration_audio_buffer/);
    strict_1.default.equal(mock.calls.length, 0);
});
(0, node_test_1.test)("upload propagates an existing-object precondition failure", async () => {
    const error = Object.assign(new Error("Precondition Failed"), { code: 412 });
    const mock = makeBucket(error);
    await strict_1.default.rejects((0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, Buffer.from([0xff, 0xfb, 0x90, 0x64])), (received) => received === error);
    strict_1.default.equal(mock.calls.length, 1);
    strict_1.default.equal(mock.calls[0].options.preconditionOpts.ifGenerationMatch, 0);
});
(0, node_test_1.test)("upload propagates Storage permission failures", async () => {
    const error = Object.assign(new Error("Permission denied"), { code: 403 });
    const mock = makeBucket(error);
    await strict_1.default.rejects((0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, Buffer.from([0xff, 0xfb, 0x90, 0x64])), (received) => received === error);
    strict_1.default.equal(mock.calls.length, 1);
});
(0, node_test_1.test)("different narration text produces a different upload path", async () => {
    const mock = makeBucket();
    const audio = Buffer.from([0xff, 0xfb, 0x90, 0x64]);
    const first = await (0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, narration, audio);
    const second = await (0, narration_upload_firebase_1.uploadNarrationAudioCreateOnly)(mock.bucket, {
        text: "A different story",
        lang: "en",
    }, audio);
    strict_1.default.notEqual(first.path, second.path);
    strict_1.default.equal(mock.calls.length, 2);
    for (const call of mock.calls) {
        strict_1.default.equal(call.options.preconditionOpts.ifGenerationMatch, 0);
    }
});
//# sourceMappingURL=narration-upload-firebase.test.js.map
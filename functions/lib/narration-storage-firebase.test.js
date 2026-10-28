"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_storage_firebase_1 = require("./narration-storage-firebase");
const narration_storage_1 = require("./narration-storage");
const narration_contract_1 = require("./narration-contract");
const narration = {
    text: "A story of patience",
    lang: "en",
};
function mockBucket(metadata, failure) {
    const paths = [];
    const bucket = {
        file(path) {
            paths.push(path);
            return {
                async getMetadata() {
                    if (failure !== undefined)
                        throw failure;
                    return [metadata ?? {}];
                },
            };
        },
    };
    return { bucket, paths };
}
(0, node_test_1.test)("reads valid Firebase Storage metadata", async () => {
    const mock = mockBucket({
        size: "123456",
        contentType: "audio/mpeg",
    });
    const reader = (0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket);
    const result = await (0, narration_storage_1.verifyNarrationAudio)(reader, narration);
    strict_1.default.equal(result.size, 123456);
    strict_1.default.equal(result.contentType, "audio/mpeg");
    strict_1.default.equal(result.path, (0, narration_contract_1.narrationCacheKey)(narration));
    strict_1.default.deepEqual(mock.paths, [result.path]);
});
(0, node_test_1.test)("accepts numeric metadata sizes", async () => {
    const mock = mockBucket({
        size: 1000,
        contentType: "audio/mpeg",
    });
    const result = await (0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration);
    strict_1.default.equal(result.size, 1000);
});
(0, node_test_1.test)("treats numeric 404 errors as missing files", async () => {
    const mock = mockBucket(undefined, { code: 404 });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /narration_audio_not_found/);
});
(0, node_test_1.test)("treats statusCode 404 as missing files", async () => {
    const mock = mockBucket(undefined, { statusCode: 404 });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /narration_audio_not_found/);
});
(0, node_test_1.test)("propagates permission errors", async () => {
    const mock = mockBucket(undefined, {
        code: 403,
        message: "Permission denied",
    });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), (error) => typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 403);
});
(0, node_test_1.test)("propagates network errors", async () => {
    const mock = mockBucket(undefined, new Error("simulated_network_failure"));
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /simulated_network_failure/);
});
(0, node_test_1.test)("rejects missing metadata size", async () => {
    const mock = mockBucket({
        contentType: "audio/mpeg",
    });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /invalid_narration_audio_size/);
});
(0, node_test_1.test)("rejects malformed metadata size strings", async () => {
    for (const size of ["abc", "-1", "1.5", ""]) {
        const mock = mockBucket({
            size,
            contentType: "audio/mpeg",
        });
        await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /invalid_narration_audio_size/);
    }
});
(0, node_test_1.test)("rejects oversized storage objects", async () => {
    const mock = mockBucket({
        size: "20971521",
        contentType: "audio/mpeg",
    });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /invalid_narration_audio_size/);
});
(0, node_test_1.test)("rejects incorrect content types", async () => {
    const mock = mockBucket({
        size: "1024",
        contentType: "application/octet-stream",
    });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /invalid_narration_audio_content_type/);
});
(0, node_test_1.test)("rejects missing content types", async () => {
    const mock = mockBucket({ size: "1024" });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration), /invalid_narration_audio_content_type/);
});
(0, node_test_1.test)("preserves Firebase object generation and checksum", async () => {
    const mock = mockBucket({
        size: "123456",
        contentType: "audio/mpeg",
        generation: "1729000000000001",
        md5Hash: "CY9rzUYh03PK3k6DJie09g==",
    });
    const result = await (0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mock.bucket), narration);
    strict_1.default.equal(result.generation, "1729000000000001");
    strict_1.default.equal(result.md5Hash, "CY9rzUYh03PK3k6DJie09g==");
});
(0, node_test_1.test)("preserves large generation identifiers without precision loss", async () => {
    const generation = "987654321098765432109876543210";
    const result = await (0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
        generation,
    }).bucket), narration);
    strict_1.default.equal(result.generation, generation);
});
(0, node_test_1.test)("normalizes numeric generation identifiers to strings", async () => {
    const result = await (0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
        generation: 12345,
    }).bucket), narration);
    strict_1.default.equal(result.generation, "12345");
});
(0, node_test_1.test)("preserves optional identity metadata when absent", async () => {
    const result = await (0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
    }).bucket), narration);
    strict_1.default.equal(result.generation, undefined);
    strict_1.default.equal(result.md5Hash, undefined);
});
(0, node_test_1.test)("preserves distinct object generations for the same path", async () => {
    const makeResult = async (generation) => (0, narration_storage_1.verifyNarrationAudio)((0, narration_storage_firebase_1.createFirebaseNarrationStorageReader)(mockBucket({
        size: "1024",
        contentType: "audio/mpeg",
        generation,
    }).bucket), narration);
    const first = await makeResult("1001");
    const second = await makeResult("1002");
    strict_1.default.equal(first.path, second.path);
    strict_1.default.notEqual(first.generation, second.generation);
});
//# sourceMappingURL=narration-storage-firebase.test.js.map
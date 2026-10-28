"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_storage_1 = require("./narration-storage");
const narration_contract_1 = require("./narration-contract");
const narration = {
    text: "A story of patience",
    lang: "en",
};
function reader(metadata) {
    const requestedPaths = [];
    return {
        requestedPaths,
        storage: {
            async getMetadata(path) {
                requestedPaths.push(path);
                return metadata;
            },
        },
    };
}
(0, node_test_1.test)("accepts valid narration audio metadata", async () => {
    const mock = reader({
        size: 120000,
        contentType: "audio/mpeg",
    });
    const result = await (0, narration_storage_1.verifyNarrationAudio)(mock.storage, narration);
    strict_1.default.equal(result.size, 120000);
    strict_1.default.equal(result.contentType, "audio/mpeg");
    strict_1.default.equal(result.path, (0, narration_contract_1.narrationCacheKey)(narration));
    strict_1.default.deepEqual(mock.requestedPaths, [result.path]);
});
(0, node_test_1.test)("rejects missing audio", async () => {
    const mock = reader(null);
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(mock.storage, narration), /narration_audio_not_found/);
});
(0, node_test_1.test)("rejects zero-byte audio", async () => {
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(reader({ size: 0, contentType: "audio/mpeg" }).storage, narration), /invalid_narration_audio_size/);
});
(0, node_test_1.test)("rejects negative audio sizes", async () => {
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(reader({ size: -1, contentType: "audio/mpeg" }).storage, narration), /invalid_narration_audio_size/);
});
(0, node_test_1.test)("accepts audio exactly at the maximum size", async () => {
    const result = await (0, narration_storage_1.verifyNarrationAudio)(reader({
        size: narration_storage_1.MAX_NARRATION_AUDIO_BYTES,
        contentType: "audio/mpeg",
    }).storage, narration);
    strict_1.default.equal(result.size, narration_storage_1.MAX_NARRATION_AUDIO_BYTES);
});
(0, node_test_1.test)("rejects audio above the maximum size", async () => {
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(reader({
        size: narration_storage_1.MAX_NARRATION_AUDIO_BYTES + 1,
        contentType: "audio/mpeg",
    }).storage, narration), /invalid_narration_audio_size/);
});
(0, node_test_1.test)("rejects non-integer audio sizes", async () => {
    for (const size of [1.5, NaN, Infinity]) {
        await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(reader({ size, contentType: "audio/mpeg" }).storage, narration), /invalid_narration_audio_size/);
    }
});
(0, node_test_1.test)("rejects incorrect content types", async () => {
    for (const contentType of [
        "audio/wav",
        "application/octet-stream",
        "text/plain",
        "",
    ]) {
        await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(reader({ size: 1000, contentType }).storage, narration), /invalid_narration_audio_content_type/);
    }
});
(0, node_test_1.test)("separates English and Urdu cache paths", async () => {
    const mock = reader({
        size: 1000,
        contentType: "audio/mpeg",
    });
    const english = await (0, narration_storage_1.verifyNarrationAudio)(mock.storage, narration);
    const urdu = await (0, narration_storage_1.verifyNarrationAudio)(mock.storage, { ...narration, lang: "ur" });
    strict_1.default.notEqual(english.path, urdu.path);
    strict_1.default.deepEqual(mock.requestedPaths, [english.path, urdu.path]);
});
(0, node_test_1.test)("rejects invalid narration before reading storage", async () => {
    const mock = reader({
        size: 1000,
        contentType: "audio/mpeg",
    });
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(mock.storage, { text: "   ", lang: "en" }), /missing_text/);
    strict_1.default.equal(mock.requestedPaths.length, 0);
});
(0, node_test_1.test)("propagates storage reader errors without completing", async () => {
    const storage = {
        async getMetadata() {
            throw new Error("simulated_storage_unavailable");
        },
    };
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudio)(storage, narration), /simulated_storage_unavailable/);
});
(0, node_test_1.test)("strict identity accepts valid object generation", async () => {
    const result = await (0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
        size: 120000,
        contentType: "audio/mpeg",
        generation: "1729000000000001",
    }).storage, narration);
    strict_1.default.equal(result.generation, "1729000000000001");
    strict_1.default.equal(result.path, (0, narration_contract_1.narrationCacheKey)(narration));
});
(0, node_test_1.test)("strict identity accepts valid generation and checksum", async () => {
    const checksum = "CY9rzUYh03PK3k6DJie09g==";
    const result = await (0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
        size: 120000,
        contentType: "audio/mpeg",
        generation: "12345",
        md5Hash: checksum,
    }).storage, narration);
    strict_1.default.equal(result.generation, "12345");
    strict_1.default.equal(result.md5Hash, checksum);
});
(0, node_test_1.test)("strict identity rejects missing generation", async () => {
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
        size: 120000,
        contentType: "audio/mpeg",
    }).storage, narration), /invalid_narration_audio_generation/);
});
(0, node_test_1.test)("strict identity rejects malformed generations", async () => {
    for (const generation of [
        "",
        "0",
        "-1",
        "01",
        "1.5",
        "abc",
        " 123",
        "123 ",
        "1e10",
    ]) {
        await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
            size: 120000,
            contentType: "audio/mpeg",
            generation,
        }).storage, narration), /invalid_narration_audio_generation/);
    }
});
(0, node_test_1.test)("strict identity preserves very large generations", async () => {
    const generation = "987654321098765432109876543210";
    const result = await (0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
        size: 120000,
        contentType: "audio/mpeg",
        generation,
    }).storage, narration);
    strict_1.default.equal(result.generation, generation);
});
(0, node_test_1.test)("strict identity rejects malformed checksums", async () => {
    for (const md5Hash of [
        "",
        "abc",
        "not-base64",
        "CY9rzUYh03PK3k6DJie09g=",
        "CY9rzUYh03PK3k6DJie09g===",
    ]) {
        await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
            size: 120000,
            contentType: "audio/mpeg",
            generation: "12345",
            md5Hash,
        }).storage, narration), /invalid_narration_audio_checksum/);
    }
});
(0, node_test_1.test)("strict identity rejects missing audio", async () => {
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudioIdentity)(reader(null).storage, narration), /narration_audio_not_found/);
});
(0, node_test_1.test)("strict identity rejects invalid content type", async () => {
    await strict_1.default.rejects((0, narration_storage_1.verifyNarrationAudioIdentity)(reader({
        size: 120000,
        contentType: "application/octet-stream",
        generation: "12345",
    }).storage, narration), /invalid_narration_audio_content_type/);
});
//# sourceMappingURL=narration-storage.test.js.map
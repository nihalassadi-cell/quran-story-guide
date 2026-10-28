"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFirebaseNarrationStorageReader = createFirebaseNarrationStorageReader;
function createFirebaseNarrationStorageReader(bucket) {
    return {
        async getMetadata(path) {
            try {
                const [metadata] = await bucket.file(path).getMetadata();
                const rawSize = metadata.size;
                let size;
                if (typeof rawSize === "string" &&
                    /^\d+$/.test(rawSize)) {
                    size = Number(rawSize);
                }
                else if (typeof rawSize === "number") {
                    size = rawSize;
                }
                else {
                    size = NaN;
                }
                return {
                    size,
                    contentType: typeof metadata.contentType === "string"
                        ? metadata.contentType
                        : "",
                    ...(metadata.generation !== undefined
                        ? { generation: String(metadata.generation) }
                        : {}),
                    ...(typeof metadata.md5Hash === "string"
                        ? { md5Hash: metadata.md5Hash }
                        : {}),
                };
            }
            catch (error) {
                const candidate = error;
                if (candidate?.code === 404 ||
                    candidate?.statusCode === 404) {
                    return null;
                }
                throw error;
            }
        },
    };
}
//# sourceMappingURL=narration-storage-firebase.js.map
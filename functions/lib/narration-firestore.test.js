"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const narration_firestore_1 = require("./narration-firestore");
const narration_contract_1 = require("./narration-contract");
const narration_completion_1 = require("./narration-completion");
function makeDatabase() {
    const records = new Map();
    let writes = 0;
    const db = {
        collection(name) {
            return {
                doc(id) {
                    return { path: name + "/" + id };
                },
            };
        },
        async runTransaction(callback) {
            const pending = [];
            let writing = false;
            const tx = {
                async get(ref) {
                    if (writing) {
                        throw new Error("read_after_write");
                    }
                    return {
                        exists: records.has(ref.path),
                        data: () => records.get(ref.path),
                    };
                },
                set(ref, value) {
                    writing = true;
                    pending.push({
                        kind: "set", path: ref.path, value,
                    });
                },
                update(ref, value) {
                    writing = true;
                    pending.push({
                        kind: "update", path: ref.path, value,
                    });
                },
                delete(ref) {
                    writing = true;
                    pending.push({
                        kind: "delete", path: ref.path,
                    });
                },
            };
            const result = await callback(tx);
            for (const operation of pending) {
                if (operation.kind === "delete") {
                    records.delete(operation.path);
                }
                else if (operation.kind === "update") {
                    const current = records.get(operation.path);
                    if (!current)
                        throw new Error("update_missing_document");
                    records.set(operation.path, {
                        ...current,
                        ...structuredClone(operation.value),
                    });
                }
                else {
                    records.set(operation.path, structuredClone(operation.value));
                }
                writes++;
            }
            return result;
        },
    };
    return {
        db: db,
        records,
        get writes() {
            return writes;
        },
    };
}
const narration = {
    text: "A story of patience",
    lang: "en",
};
const request = (requestId, text = narration.text) => ({
    uid: "test-user-123",
    requestId,
    narration: { text, lang: "en" },
    audioGeneration: "1729000000000001",
    now: new Date("2026-10-15T12:00:00.000Z"),
});
(0, node_test_1.test)("creates an atomic three-record reservation", async () => {
    const store = makeDatabase();
    const result = await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    strict_1.default.equal(result.kind, "created");
    strict_1.default.equal(result.attempt.status, "reserved");
    strict_1.default.equal(store.records.size, 3);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("same request ID returns existing attempt without writes", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const result = await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    strict_1.default.equal(result.kind, "existing");
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("same request ID with different text is rejected", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1", "A different narration")), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("another request is blocked while generation is unresolved", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-2")), /generation_requires_reconciliation/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("persists the canonical narration cache key", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const attempts = [...store.records.entries()]
        .filter(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.equal(attempts.length, 1);
    strict_1.default.equal(attempts[0][1].cacheKey, (0, narration_contract_1.narrationCacheKey)(narration));
});
(0, node_test_1.test)("persists one unresolved usage reservation", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const usage = [...store.records.entries()]
        .find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 0);
    strict_1.default.equal(usage[1].unresolved, 1);
});
(0, node_test_1.test)("rejects reuse of request ID with a different language", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, {
        ...request("request-1"),
        narration: {
            text: narration.text,
            lang: "ur",
        },
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("rejects an existing attempt with tampered ownership", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const entry = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(entry);
    entry[1].uidHash = "another-user";
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1")), /existing_attempt_identity_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("rejects an existing attempt with malformed status", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const entry = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(entry);
    entry[1].status = "unexpected_status";
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1")), /invalid_existing_attempt/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("independently enforces the daily limit without an active request", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    const active = [...store.records.keys()].find(path => path.startsWith("noor_narration_active_users/"));
    strict_1.default.ok(usage);
    strict_1.default.ok(active);
    usage[1].completed = 20;
    usage[1].unresolved = 0;
    store.records.delete(active);
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-2")), /daily_generation_limit_reached/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("blocks reservation when daily allowance is exhausted", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-1"));
    const usage = [...store.records.entries()]
        .find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    usage[1].completed = 20;
    usage[1].unresolved = 0;
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("request-2")), /generation_requires_reconciliation/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("double completion cannot increment daily usage twice", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("double-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "generating";
    const input = {
        ...request("double-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    };
    await (0, narration_firestore_1.completeNarrationTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, input), /narration_reservation_inconsistent|invalid_completion_state/);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
    strict_1.default.equal(store.writes, 6);
});
(0, node_test_1.test)("completion rejects a missing attempt", async () => {
    const store = makeDatabase();
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("missing-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_attempt_not_found/);
    strict_1.default.equal(store.writes, 0);
});
(0, node_test_1.test)("completion rejects a missing active reservation", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("active-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "generating";
    const activePath = [...store.records.keys()].find(path => path.startsWith("noor_narration_active_users/"));
    strict_1.default.ok(activePath);
    store.records.delete(activePath);
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("active-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_reservation_inconsistent/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("completion rejects corrupted unresolved usage", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("corrupt-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "generating";
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    usage[1].unresolved = 0;
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("corrupt-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_reservation_inconsistent/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("completion rejects tampered attempt ownership", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("owner-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].uidHash = "wrong-user";
    attempt[1].status = "generating";
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("owner-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /existing_attempt_identity_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("completion rejects a mismatched active request ID", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("match-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "generating";
    const active = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_active_users/"));
    strict_1.default.ok(active);
    active[1].requestId = "different-request";
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("match-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_reservation_inconsistent/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("completes generation and updates all three records", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("completion-1"));
    const entry = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(entry);
    // Simulate the separate generating transition.
    entry[1].status = "generating";
    const completed = await (0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("completion-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    strict_1.default.equal(completed.status, "completed");
    strict_1.default.equal(completed.storagePath, (0, narration_contract_1.narrationCacheKey)(narration));
    strict_1.default.equal(entry[1].status, "generating");
    const persisted = store.records.get(entry[0]);
    strict_1.default.equal(persisted?.status, "completed");
    strict_1.default.equal(persisted?.storageGeneration, "1729000000000001");
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
    const active = [...store.records.keys()].filter(path => path.startsWith("noor_narration_active_users/"));
    strict_1.default.equal(active.length, 0);
    strict_1.default.equal(store.writes, 6);
});
(0, node_test_1.test)("completion retains original usage day across midnight", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, {
        ...request("midnight-1"),
        now: new Date("2026-10-15T23:59:30.000Z"),
    });
    const entry = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(entry);
    entry[1].status = "generating";
    await (0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("midnight-1"),
        now: new Date("2026-10-16T00:01:00.000Z"),
    });
    const usage = [...store.records.entries()].filter(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.equal(usage.length, 1);
    strict_1.default.equal(usage[0][1].date, "2026-10-15");
    strict_1.default.equal(usage[0][1].completed, 1);
    strict_1.default.equal(usage[0][1].unresolved, 0);
});
(0, node_test_1.test)("rejects completion before generation starts", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("early-1"));
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("early-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /invalid_completion_state/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("rejects completion with a mismatched narration payload", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("mismatch-1"));
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("mismatch-1", "Different narration text"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("failure releases a reserved request without charging usage", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("failure-1"));
    const failed = await (0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("failure-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    strict_1.default.equal(failed.status, "failed");
    strict_1.default.equal(failed.storagePath, null);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 0);
    strict_1.default.equal(usage[1].unresolved, 0);
    const active = [...store.records.keys()].filter(path => path.startsWith("noor_narration_active_users/"));
    strict_1.default.equal(active.length, 0);
    strict_1.default.equal(store.writes, 6);
});
(0, node_test_1.test)("new request is allowed after definitive failure", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("failure-1"));
    await (0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("failure-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    const next = await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("failure-2"));
    strict_1.default.equal(next.kind, "created");
});
(0, node_test_1.test)("failure preserves the original usage day across midnight", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, {
        ...request("midnight-failure"),
        now: new Date("2026-10-15T23:59:30.000Z"),
    });
    await (0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("midnight-failure"),
        now: new Date("2026-10-16T00:01:00.000Z"),
    });
    const usage = [...store.records.entries()].filter(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.equal(usage.length, 1);
    strict_1.default.equal(usage[0][1].date, "2026-10-15");
    strict_1.default.equal(usage[0][1].completed, 0);
    strict_1.default.equal(usage[0][1].unresolved, 0);
});
(0, node_test_1.test)("failure refuses to release generating requests", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("generating-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "generating";
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("generating-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /failure_requires_reconciliation/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("failure refuses to release uncertain requests", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-1"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "uncertain";
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("uncertain-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /failure_requires_reconciliation/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("double failure cannot release or decrement twice", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("double-failure"));
    const input = {
        ...request("double-failure"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    };
    await (0, narration_firestore_1.failNarrationTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, input), /narration_reservation_inconsistent|failure_requires_reconciliation/);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].unresolved, 0);
    strict_1.default.equal(store.writes, 6);
});
(0, node_test_1.test)("failure rejects mismatched narration text", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("failure-payload"));
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("failure-payload", "Different text"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("failure rejects missing attempts", async () => {
    const store = makeDatabase();
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("missing-failure"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_attempt_not_found/);
    strict_1.default.equal(store.writes, 0);
});
(0, node_test_1.test)("generation start marks a reserved attempt as generating", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-1"));
    const started = await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-1"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    strict_1.default.equal(started.status, "generating");
    strict_1.default.equal(started.storagePath, null);
    strict_1.default.equal(store.writes, 4);
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    strict_1.default.equal(attempt[1].status, "generating");
});
(0, node_test_1.test)("duplicate generation start cannot authorize a second call", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-2"));
    const input = {
        ...request("start-2"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    };
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, input), /generation_start_not_permitted/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("generation start rejects missing attempts", async () => {
    const store = makeDatabase();
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("missing-start"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_attempt_not_found/);
    strict_1.default.equal(store.writes, 0);
});
(0, node_test_1.test)("generation start rejects mismatched narration text", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-text"));
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-text", "Different story"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("generation start rejects mismatched language", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-language"));
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-language"),
        narration: { text: narration.text, lang: "ur" },
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("generation start rejects tampered ownership", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-owner"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].uidHash = "incorrect-owner";
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-owner"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /existing_attempt_identity_mismatch/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("generation start rejects missing active reservation", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-active"));
    const active = [...store.records.keys()].find(path => path.startsWith("noor_narration_active_users/"));
    strict_1.default.ok(active);
    store.records.delete(active);
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-active"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /narration_reservation_inconsistent/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("generation start rejects already completed attempts", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-completed"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "completed";
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-completed"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /generation_start_not_permitted/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("generation start rejects uncertain attempts", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-uncertain"));
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].status = "uncertain";
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-uncertain"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /generation_start_not_permitted/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("generation start rejects backwards timestamps", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("start-time"));
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("start-time"),
        now: new Date("2026-10-15T11:59:00.000Z"),
    }), /generation_start_not_permitted/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("transaction callback retry does not duplicate reservation writes", async () => {
    const store = makeDatabase();
    const originalDb = store.db;
    let callbackRuns = 0;
    const retryingDb = {
        collection: originalDb.collection.bind(originalDb),
        async runTransaction(callback) {
            return originalDb.runTransaction(async (tx) => {
                // Simulate Firestore rerunning the callback after a conflict.
                // The first callback's buffered writes must not be committed.
                let discarded = false;
                const dryRunTx = {
                    get: tx.get.bind(tx),
                    set: () => { discarded = true; },
                    update: () => { discarded = true; },
                    delete: () => { discarded = true; },
                };
                callbackRuns++;
                await callback(dryRunTx);
                strict_1.default.equal(discarded, true);
                callbackRuns++;
                return callback(tx);
            });
        },
    };
    const result = await (0, narration_firestore_1.reserveNarrationTransaction)(retryingDb, request("retry-reservation"));
    strict_1.default.equal(result.kind, "created");
    strict_1.default.equal(callbackRuns, 2);
    strict_1.default.equal(store.writes, 3);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].unresolved, 1);
    strict_1.default.equal(usage[1].completed, 0);
});
(0, node_test_1.test)("retrying a committed generation start cannot authorize it twice", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("retry-start"));
    const input = {
        ...request("retry-start"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    };
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.startNarrationTransaction)(store.db, input), /generation_start_not_permitted/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("retrying a committed completion cannot double-count usage", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("retry-completion"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("retry-completion"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    const input = {
        ...request("retry-completion"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    };
    await (0, narration_firestore_1.completeNarrationTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, input), /narration_reservation_inconsistent|invalid_completion_state/);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
    strict_1.default.equal(store.writes, 7);
});
(0, node_test_1.test)("retrying a committed failure cannot decrement usage twice", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("retry-failure"));
    const input = {
        ...request("retry-failure"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    };
    await (0, narration_firestore_1.failNarrationTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, input), /narration_reservation_inconsistent|failure_requires_reconciliation/);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 0);
    strict_1.default.equal(usage[1].unresolved, 0);
    strict_1.default.equal(store.writes, 6);
});
(0, node_test_1.test)("uncertain transition preserves usage and active reservation", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-flow"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-flow"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    const result = await (0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-flow"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    });
    strict_1.default.equal(result.status, "uncertain");
    strict_1.default.equal(store.writes, 5);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 0);
    strict_1.default.equal(usage[1].unresolved, 1);
    const active = [...store.records.entries()].filter(([path]) => path.startsWith("noor_narration_active_users/"));
    strict_1.default.equal(active.length, 1);
    strict_1.default.equal(active[0][1].requestId, "uncertain-flow");
});
(0, node_test_1.test)("uncertain attempt blocks new generation", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-block"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-block"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    await (0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-block"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    });
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("another-request")), /generation_requires_reconciliation/);
    strict_1.default.equal(store.writes, 5);
});
(0, node_test_1.test)("duplicate uncertain transition is rejected", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-duplicate"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-duplicate"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    const input = {
        ...request("uncertain-duplicate"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    };
    await (0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, input);
    await strict_1.default.rejects((0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, input), /uncertain_transition_not_permitted/);
    strict_1.default.equal(store.writes, 5);
});
(0, node_test_1.test)("reserved attempt cannot directly enter uncertain transaction", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-reserved"));
    await strict_1.default.rejects((0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-reserved"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    }), /uncertain_transition_not_permitted/);
    strict_1.default.equal(store.writes, 3);
});
(0, node_test_1.test)("uncertain transition rejects mismatched narration", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-payload"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-payload"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    await strict_1.default.rejects((0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-payload", "Different narration"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("uncertain transition rejects tampered ownership", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-owner"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-owner"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    const entry = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(entry);
    entry[1].uidHash = "wrong-owner";
    await strict_1.default.rejects((0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-owner"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    }), /existing_attempt_identity_mismatch/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("recovered uncertain request can complete safely", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-recovered"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-recovered"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    await (0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-recovered"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    });
    // Simulate verified recovery of the audio object.
    // The in-memory test does not access Firebase Storage.
    const completed = await (0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("uncertain-recovered"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    strict_1.default.equal(completed.status, "completed");
    strict_1.default.equal(completed.storagePath, (0, narration_contract_1.narrationCacheKey)(narration));
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
    const active = [...store.records.keys()].filter(path => path.startsWith("noor_narration_active_users/"));
    strict_1.default.equal(active.length, 0);
    strict_1.default.equal(store.writes, 8);
});
(0, node_test_1.test)("uncertain request cannot be automatically failed", async () => {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("uncertain-failure"));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request("uncertain-failure"),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    await (0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
        ...request("uncertain-failure"),
        now: new Date("2026-10-15T12:02:00.000Z"),
    });
    await strict_1.default.rejects((0, narration_firestore_1.failNarrationTransaction)(store.db, {
        ...request("uncertain-failure"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /failure_requires_reconciliation/);
    strict_1.default.equal(store.writes, 5);
});
function completionStorage(metadata, failure) {
    const paths = [];
    return {
        paths,
        reader: {
            async getMetadata(path) {
                paths.push(path);
                if (failure)
                    throw failure;
                return metadata === null
                    ? null
                    : {
                        ...metadata,
                        generation: "1729000000000001",
                    };
            },
        },
    };
}
async function prepareVerifiedCompletion(id, uncertain = false) {
    const store = makeDatabase();
    await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request(id));
    await (0, narration_firestore_1.startNarrationTransaction)(store.db, {
        ...request(id),
        now: new Date("2026-10-15T12:01:00.000Z"),
    });
    if (uncertain) {
        await (0, narration_firestore_1.markNarrationUncertainTransaction)(store.db, {
            ...request(id),
            now: new Date("2026-10-15T12:02:00.000Z"),
        });
    }
    return store;
}
(0, node_test_1.test)("verified completion succeeds for valid stored audio", async () => {
    const store = await prepareVerifiedCompletion("verified-success");
    const storage = completionStorage({
        size: 125000,
        contentType: "audio/mpeg",
    });
    const result = await (0, narration_completion_1.completeVerifiedNarration)(store.db, storage.reader, {
        ...request("verified-success"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    strict_1.default.equal(result.attempt.status, "completed");
    strict_1.default.equal(result.audio.size, 125000);
    strict_1.default.equal(result.audio.path, (0, narration_contract_1.narrationCacheKey)(narration));
    strict_1.default.deepEqual(storage.paths, [result.audio.path]);
    strict_1.default.equal(store.writes, 7);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
    strict_1.default.equal([...store.records.keys()].filter(path => path.startsWith("noor_narration_active_users/")).length, 0);
});
(0, node_test_1.test)("missing audio prevents Firestore completion", async () => {
    const store = await prepareVerifiedCompletion("verified-missing");
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, completionStorage(null).reader, {
        ...request("verified-missing"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /narration_audio_not_found/);
    strict_1.default.equal(store.writes, 4);
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    strict_1.default.equal(attempt[1].status, "generating");
});
(0, node_test_1.test)("empty audio prevents Firestore completion", async () => {
    const store = await prepareVerifiedCompletion("verified-empty");
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, completionStorage({
        size: 0,
        contentType: "audio/mpeg",
    }).reader, {
        ...request("verified-empty"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /invalid_narration_audio_size/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("incorrect audio content type prevents completion", async () => {
    const store = await prepareVerifiedCompletion("verified-type");
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, completionStorage({
        size: 2000,
        contentType: "text/plain",
    }).reader, {
        ...request("verified-type"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /invalid_narration_audio_content_type/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("Storage outage prevents Firestore completion", async () => {
    const store = await prepareVerifiedCompletion("verified-outage");
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, completionStorage(null, new Error("simulated_storage_outage")).reader, {
        ...request("verified-outage"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /simulated_storage_outage/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("verified completion cannot charge usage twice", async () => {
    const store = await prepareVerifiedCompletion("verified-double");
    const storage = completionStorage({
        size: 150000,
        contentType: "audio/mpeg",
    });
    const input = {
        ...request("verified-double"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    };
    await (0, narration_completion_1.completeVerifiedNarration)(store.db, storage.reader, input);
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, storage.reader, input), /narration_reservation_inconsistent|invalid_completion_state/);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
    strict_1.default.equal(store.writes, 7);
});
(0, node_test_1.test)("uncertain narration completes after verified recovery", async () => {
    const store = await prepareVerifiedCompletion("verified-recovered", true);
    const result = await (0, narration_completion_1.completeVerifiedNarration)(store.db, completionStorage({
        size: 75000,
        contentType: "audio/mpeg",
    }).reader, {
        ...request("verified-recovered"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    strict_1.default.equal(result.attempt.status, "completed");
    strict_1.default.equal(store.writes, 8);
    const usage = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_daily_usage/"));
    strict_1.default.ok(usage);
    strict_1.default.equal(usage[1].completed, 1);
    strict_1.default.equal(usage[1].unresolved, 0);
});
(0, node_test_1.test)("verified completion rejects mismatched narration", async () => {
    const store = await prepareVerifiedCompletion("verified-mismatch");
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, completionStorage({
        size: 75000,
        contentType: "audio/mpeg",
    }).reader, {
        ...request("verified-mismatch", "Different story text"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /existing_attempt_payload_mismatch/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("completion refuses missing Storage generation", async () => {
    const store = await prepareVerifiedCompletion("identity-missing");
    const storage = {
        async getMetadata() {
            return { size: 120000, contentType: "audio/mpeg" };
        },
    };
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, storage, {
        ...request("identity-missing"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /invalid_narration_audio_generation/);
    strict_1.default.equal(store.writes, 4);
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    strict_1.default.equal(attempt[1].status, "generating");
});
(0, node_test_1.test)("completion refuses malformed Storage generations", async () => {
    for (const generation of ["0", "01", "-1", "abc", "1.5"]) {
        const id = "identity-invalid-" + generation;
        const store = await prepareVerifiedCompletion(id);
        const storage = {
            async getMetadata() {
                return {
                    size: 120000,
                    contentType: "audio/mpeg",
                    generation,
                };
            },
        };
        await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, storage, {
            ...request(id),
            now: new Date("2026-10-15T12:03:00.000Z"),
        }), /invalid_narration_audio_generation/);
        strict_1.default.equal(store.writes, 4);
    }
});
(0, node_test_1.test)("completion refuses malformed Storage checksum", async () => {
    const store = await prepareVerifiedCompletion("identity-checksum");
    const storage = {
        async getMetadata() {
            return {
                size: 120000,
                contentType: "audio/mpeg",
                generation: "1729000000000001",
                md5Hash: "invalid-checksum",
            };
        },
    };
    await strict_1.default.rejects((0, narration_completion_1.completeVerifiedNarration)(store.db, storage, {
        ...request("identity-checksum"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /invalid_narration_audio_checksum/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("completion returns the verified object generation", async () => {
    const store = await prepareVerifiedCompletion("identity-valid");
    const generation = "987654321098765432109876543210";
    const storage = {
        async getMetadata() {
            return {
                size: 120000,
                contentType: "audio/mpeg",
                generation,
            };
        },
    };
    const result = await (0, narration_completion_1.completeVerifiedNarration)(store.db, storage, {
        ...request("identity-valid"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    strict_1.default.equal(result.attempt.status, "completed");
    strict_1.default.equal(result.audio.generation, generation);
    strict_1.default.equal(result.attempt.storageGeneration, generation);
    const persisted = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(persisted);
    strict_1.default.equal(persisted[1].storageGeneration, generation);
    strict_1.default.equal(store.writes, 7);
});
(0, node_test_1.test)("direct completion rejects missing audio generation", async () => {
    const store = await prepareVerifiedCompletion("boundary-missing");
    await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("boundary-missing"),
        audioGeneration: undefined,
        now: new Date("2026-10-15T12:03:00.000Z"),
    }), /invalid_narration_audio_generation/);
    strict_1.default.equal(store.writes, 4);
});
(0, node_test_1.test)("direct completion rejects malformed generations", async () => {
    for (const audioGeneration of [
        "",
        "0",
        "-1",
        "01",
        "abc",
        "1.5",
        " 123 ",
    ]) {
        const id = "boundary-invalid-" + audioGeneration;
        const store = await prepareVerifiedCompletion(id);
        await strict_1.default.rejects((0, narration_firestore_1.completeNarrationTransaction)(store.db, {
            ...request(id),
            audioGeneration,
            now: new Date("2026-10-15T12:03:00.000Z"),
        }), /invalid_narration_audio_generation/);
        strict_1.default.equal(store.writes, 4);
    }
});
(0, node_test_1.test)("direct completion persists valid generation atomically", async () => {
    const store = await prepareVerifiedCompletion("boundary-valid");
    const generation = "987654321098765432109876543210";
    const completed = await (0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("boundary-valid"),
        audioGeneration: generation,
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    strict_1.default.equal(completed.status, "completed");
    strict_1.default.equal(completed.storageGeneration, generation);
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    strict_1.default.equal(attempt[1].storageGeneration, generation);
    strict_1.default.equal(store.writes, 7);
});
(0, node_test_1.test)("existing completed attempt restores persisted generation", async () => {
    const store = await prepareVerifiedCompletion("boundary-existing");
    const generation = "1729000000000009";
    await (0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("boundary-existing"),
        audioGeneration: generation,
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    const existing = await (0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("boundary-existing"));
    strict_1.default.equal(existing.kind, "existing");
    strict_1.default.equal(existing.attempt.status, "completed");
    strict_1.default.equal(existing.attempt.storageGeneration, generation);
    strict_1.default.equal(store.writes, 7);
});
(0, node_test_1.test)("tampered completed generation is rejected on retrieval", async () => {
    const store = await prepareVerifiedCompletion("boundary-tampered");
    await (0, narration_firestore_1.completeNarrationTransaction)(store.db, {
        ...request("boundary-tampered"),
        now: new Date("2026-10-15T12:03:00.000Z"),
    });
    const attempt = [...store.records.entries()].find(([path]) => path.startsWith("noor_narration_attempts/"));
    strict_1.default.ok(attempt);
    attempt[1].storageGeneration = "not-a-generation";
    await strict_1.default.rejects((0, narration_firestore_1.reserveNarrationTransaction)(store.db, request("boundary-tampered")), /invalid_existing_attempt/);
    strict_1.default.equal(store.writes, 7);
});
//# sourceMappingURL=narration-firestore.test.js.map
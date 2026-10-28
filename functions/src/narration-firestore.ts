import { createHash } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import {
  narrationCacheKey,
  validateNarrationRequest,
  type NarrationRequest,
} from "./narration-contract";

import {
  dailyUsageWindow,
  narrationUsageDocumentId,
} from "./narration-rate-limit";
import {
  validateGenerationAdmission,
} from "./narration-admission";
import {
  reserveGeneration,
  type GenerationReservation,
} from "./narration-reservation";
import type {
  NarrationAttempt,
} from "./narration-lifecycle";

export type ReservationResult =
  | { kind: "created"; attempt: NarrationAttempt }
  | { kind: "existing"; attempt: NarrationAttempt };

export async function reserveNarrationTransaction(
  db: Firestore,
  input: {
    uid: string;
    requestId: string;
    narration: NarrationRequest;
    now: Date;
  },
): Promise<ReservationResult> {
  const { uid, requestId, now } = input;
  const narration = validateNarrationRequest(input.narration);
  const expectedCacheKey = narrationCacheKey(narration);

  if (!uid.trim() || !requestId.trim()) {
    throw new Error("invalid_reservation_identity");
  }

  const nowMs = now.getTime();

  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("invalid_reservation_time");
  }

  const window = dailyUsageWindow(now);

  const userHash = createHash("sha256")
    .update(uid)
    .digest("hex");

  const requestHash = createHash("sha256")
    .update(JSON.stringify({ uid, requestId }))
    .digest("hex");

  const usageRef = db
    .collection("noor_narration_daily_usage")
    .doc(narrationUsageDocumentId(uid, window.date));

  const activeRef = db
    .collection("noor_narration_active_users")
    .doc(userHash);

  const attemptRef = db
    .collection("noor_narration_attempts")
    .doc(requestHash);

  return db.runTransaction(async tx => {
    // All reads precede every write.
    const [usageSnapshot, activeSnapshot, attemptSnapshot] =
      await Promise.all([
        tx.get(usageRef),
        tx.get(activeRef),
        tx.get(attemptRef),
      ]);

    if (attemptSnapshot.exists) {
      const data = attemptSnapshot.data();

      if (
        !data ||
        data.requestId !== requestId ||
        data.uidHash !== userHash
      ) {
        throw new Error("existing_attempt_identity_mismatch");
      }

      if (data.cacheKey !== expectedCacheKey) {
        throw new Error("existing_attempt_payload_mismatch");
      }

      if (
        !["reserved", "generating", "completed", "failed", "uncertain"]
          .includes(data.status) ||
        !Number.isSafeInteger(data.createdAtMs) ||
        data.createdAtMs < 0 ||
        !Number.isSafeInteger(data.updatedAtMs) ||
        data.updatedAtMs < data.createdAtMs ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.usageDate ?? "") ||
        (
          data.status === "completed" &&
          data.storagePath !== expectedCacheKey
        ) ||
        (
          data.status !== "completed" &&
          data.storagePath !== null
        ) ||
        (
          data.status === "completed" &&
          (
            typeof data.storageGeneration !== "string" ||
            !/^[1-9]\d*$/.test(data.storageGeneration)
          )
        )
      ) {
        throw new Error("invalid_existing_attempt");
      }

      const existing: NarrationAttempt = {
        requestId: data.requestId,
        status: data.status,
        createdAtMs: data.createdAtMs,
        updatedAtMs: data.updatedAtMs,
        storagePath: data.storagePath,
        storageGeneration:
          data.status === "completed"
            ? data.storageGeneration
            : null,
      };

      return { kind: "existing", attempt: existing };
    }

    const usage = usageSnapshot.data() ?? {};
    const active = activeSnapshot.data() ?? {};

    const completedToday = usage.completed ?? 0;
    const unresolvedToday = usage.unresolved ?? 0;

    validateGenerationAdmission({
      completedToday,
      unresolvedToday,
      activeRequestId: active.requestId ?? null,
    });

    const current: GenerationReservation = {
      completed: completedToday,
      activeRequestId: null,
      activeExpiresAtMs: null,
    };

    const reservation = reserveGeneration(
      current,
      requestId,
      nowMs,
    );

    const attempt: NarrationAttempt = {
      requestId,
      status: "reserved",
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      storagePath: null,
    };

    tx.set(attemptRef, {
      ...attempt,
      uidHash: userHash,
      cacheKey: expectedCacheKey,
      usageDate: window.date,
    });

    tx.set(usageRef, {
      uidHash: userHash,
      date: window.date,
      completed: completedToday,
      unresolved: unresolvedToday + 1,
      updatedAtMs: nowMs,
    });

    tx.set(activeRef, {
      requestId,
      attemptId: requestHash,
      expiresAtMs: reservation.activeExpiresAtMs,
      updatedAtMs: nowMs,
    });

    return { kind: "created", attempt };
  });
}


export async function completeNarrationTransaction(
  db: Firestore,
  input: {
    uid: string;
    requestId: string;
    narration: NarrationRequest;
    now: Date;
    audioGeneration: string;
  },
): Promise<NarrationAttempt> {
  const { uid, requestId, now } = input;

  if (!uid.trim() || !requestId.trim()) {
    throw new Error("invalid_reservation_identity");
  }

  const nowMs = now.getTime();

  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("invalid_reservation_time");
  }

  if (
    typeof input.audioGeneration !== "string" ||
    !/^[1-9]\d*$/.test(input.audioGeneration)
  ) {
    throw new Error("invalid_narration_audio_generation");
  }

  const narration = validateNarrationRequest(input.narration);
  const expectedCacheKey = narrationCacheKey(narration);

  const userHash = createHash("sha256")
    .update(uid)
    .digest("hex");

  const requestHash = createHash("sha256")
    .update(JSON.stringify({ uid, requestId }))
    .digest("hex");

  const attemptRef = db
    .collection("noor_narration_attempts")
    .doc(requestHash);

  const activeRef = db
    .collection("noor_narration_active_users")
    .doc(userHash);

  // The original usage date comes from the durable attempt,
  // not the completion time.
  return db.runTransaction(async tx => {
    const attemptSnapshot = await tx.get(attemptRef);

    if (!attemptSnapshot.exists) {
      throw new Error("narration_attempt_not_found");
    }

    const data = attemptSnapshot.data();

    if (
      !data ||
      data.requestId !== requestId ||
      data.uidHash !== userHash
    ) {
      throw new Error("existing_attempt_identity_mismatch");
    }

    if (data.cacheKey !== expectedCacheKey) {
      throw new Error("existing_attempt_payload_mismatch");
    }

    if (
      typeof data.usageDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.usageDate)
    ) {
      throw new Error("invalid_attempt_usage_date");
    }

    const usageRef = db
      .collection("noor_narration_daily_usage")
      .doc(narrationUsageDocumentId(uid, data.usageDate));

    const [usageSnapshot, activeSnapshot] = await Promise.all([
      tx.get(usageRef),
      tx.get(activeRef),
    ]);

    if (!usageSnapshot.exists || !activeSnapshot.exists) {
      throw new Error("narration_reservation_inconsistent");
    }

    const usage = usageSnapshot.data();
    const active = activeSnapshot.data();

    if (
      !usage ||
      usage.uidHash !== userHash ||
      usage.date !== data.usageDate ||
      !Number.isSafeInteger(usage.completed) ||
      usage.completed < 0 ||
      !Number.isSafeInteger(usage.unresolved) ||
      usage.unresolved < 1 ||
      !active ||
      active.requestId !== requestId ||
      active.attemptId !== requestHash
    ) {
      throw new Error("narration_reservation_inconsistent");
    }

    if (
      !["generating", "uncertain"].includes(data.status) ||
      !Number.isSafeInteger(data.createdAtMs) ||
      !Number.isSafeInteger(data.updatedAtMs) ||
      data.updatedAtMs < data.createdAtMs ||
      data.updatedAtMs > nowMs ||
      data.storagePath !== null
    ) {
      throw new Error("invalid_completion_state");
    }

    if (usage.completed >= 20) {
      throw new Error("daily_generation_limit_reached");
    }

    const attempt: NarrationAttempt = {
      requestId,
      status: "completed",
      createdAtMs: data.createdAtMs,
      updatedAtMs: nowMs,
      storagePath: expectedCacheKey,
      storageGeneration: input.audioGeneration,
    };

    // A successful audio-storage operation must occur before
    // this transaction is invoked. This transaction does not
    // itself check Firebase Storage.
    tx.update(attemptRef, {
      status: "completed",
      updatedAtMs: nowMs,
      storagePath: expectedCacheKey,
      storageGeneration: input.audioGeneration,
    });

    tx.update(usageRef, {
      completed: usage.completed + 1,
      unresolved: usage.unresolved - 1,
      updatedAtMs: nowMs,
    });

    tx.delete(activeRef);

    return attempt;
  });
}

export async function failNarrationTransaction(
  db: Firestore,
  input: {
    uid: string;
    requestId: string;
    narration: NarrationRequest;
    now: Date;
  },
): Promise<NarrationAttempt> {
  const { uid, requestId, now } = input;

  if (!uid.trim() || !requestId.trim()) {
    throw new Error("invalid_reservation_identity");
  }

  const nowMs = now.getTime();

  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("invalid_reservation_time");
  }

  const narration = validateNarrationRequest(input.narration);
  const expectedCacheKey = narrationCacheKey(narration);

  const userHash = createHash("sha256")
    .update(uid)
    .digest("hex");

  const requestHash = createHash("sha256")
    .update(JSON.stringify({ uid, requestId }))
    .digest("hex");

  const attemptRef = db
    .collection("noor_narration_attempts")
    .doc(requestHash);

  const activeRef = db
    .collection("noor_narration_active_users")
    .doc(userHash);

  return db.runTransaction(async tx => {
    const attemptSnapshot = await tx.get(attemptRef);

    if (!attemptSnapshot.exists) {
      throw new Error("narration_attempt_not_found");
    }

    const data = attemptSnapshot.data();

    if (
      !data ||
      data.requestId !== requestId ||
      data.uidHash !== userHash
    ) {
      throw new Error("existing_attempt_identity_mismatch");
    }

    if (data.cacheKey !== expectedCacheKey) {
      throw new Error("existing_attempt_payload_mismatch");
    }

    if (
      typeof data.usageDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.usageDate)
    ) {
      throw new Error("invalid_attempt_usage_date");
    }

    const usageRef = db
      .collection("noor_narration_daily_usage")
      .doc(narrationUsageDocumentId(uid, data.usageDate));

    // All reads occur before any transactional writes.
    const [usageSnapshot, activeSnapshot] = await Promise.all([
      tx.get(usageRef),
      tx.get(activeRef),
    ]);

    if (!usageSnapshot.exists || !activeSnapshot.exists) {
      throw new Error("narration_reservation_inconsistent");
    }

    const usage = usageSnapshot.data();
    const active = activeSnapshot.data();

    if (
      !usage ||
      usage.uidHash !== userHash ||
      usage.date !== data.usageDate ||
      !Number.isSafeInteger(usage.completed) ||
      usage.completed < 0 ||
      !Number.isSafeInteger(usage.unresolved) ||
      usage.unresolved < 1 ||
      !active ||
      active.requestId !== requestId ||
      active.attemptId !== requestHash
    ) {
      throw new Error("narration_reservation_inconsistent");
    }

    // Only a reserved attempt can be definitively failed
    // without ambiguity in this initial implementation.
    // Once an external call may have started, its outcome
    // requires reconciliation rather than automatic release.
    if (
      data.status !== "reserved" ||
      !Number.isSafeInteger(data.createdAtMs) ||
      data.createdAtMs < 0 ||
      !Number.isSafeInteger(data.updatedAtMs) ||
      data.updatedAtMs < data.createdAtMs ||
      data.updatedAtMs > nowMs ||
      data.storagePath !== null
    ) {
      throw new Error("failure_requires_reconciliation");
    }

    const attempt: NarrationAttempt = {
      requestId,
      status: "failed",
      createdAtMs: data.createdAtMs,
      updatedAtMs: nowMs,
      storagePath: null,
    };

    tx.update(attemptRef, {
      status: "failed",
      updatedAtMs: nowMs,
    });

    tx.update(usageRef, {
      unresolved: usage.unresolved - 1,
      updatedAtMs: nowMs,
    });

    tx.delete(activeRef);

    return attempt;
  });
}

export async function startNarrationTransaction(
  db: Firestore,
  input: {
    uid: string;
    requestId: string;
    narration: NarrationRequest;
    now: Date;
  },
): Promise<NarrationAttempt> {
  const { uid, requestId, now } = input;

  if (
    typeof uid !== "string" ||
    !uid.trim() ||
    typeof requestId !== "string" ||
    !requestId.trim()
  ) {
    throw new Error("invalid_reservation_identity");
  }

  const nowMs = now.getTime();

  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("invalid_reservation_time");
  }

  const narration = validateNarrationRequest(input.narration);
  const expectedCacheKey = narrationCacheKey(narration);

  const userHash = createHash("sha256")
    .update(uid)
    .digest("hex");

  const requestHash = createHash("sha256")
    .update(JSON.stringify({ uid, requestId }))
    .digest("hex");

  const attemptRef = db
    .collection("noor_narration_attempts")
    .doc(requestHash);

  const activeRef = db
    .collection("noor_narration_active_users")
    .doc(userHash);

  return db.runTransaction(async tx => {
    // Read all required documents before any writes.
    const [attemptSnapshot, activeSnapshot] = await Promise.all([
      tx.get(attemptRef),
      tx.get(activeRef),
    ]);

    if (!attemptSnapshot.exists) {
      throw new Error("narration_attempt_not_found");
    }

    const data = attemptSnapshot.data();

    if (
      !data ||
      data.requestId !== requestId ||
      data.uidHash !== userHash
    ) {
      throw new Error("existing_attempt_identity_mismatch");
    }

    if (data.cacheKey !== expectedCacheKey) {
      throw new Error("existing_attempt_payload_mismatch");
    }

    const active = activeSnapshot.data();

    if (
      !activeSnapshot.exists ||
      !active ||
      active.requestId !== requestId ||
      active.attemptId !== requestHash
    ) {
      throw new Error("narration_reservation_inconsistent");
    }

    if (
      data.status !== "reserved" ||
      !Number.isSafeInteger(data.createdAtMs) ||
      data.createdAtMs < 0 ||
      !Number.isSafeInteger(data.updatedAtMs) ||
      data.updatedAtMs < data.createdAtMs ||
      data.updatedAtMs > nowMs ||
      data.storagePath !== null
    ) {
      throw new Error("generation_start_not_permitted");
    }

    const attempt: NarrationAttempt = {
      requestId,
      status: "generating",
      createdAtMs: data.createdAtMs,
      updatedAtMs: nowMs,
      storagePath: null,
    };

    tx.update(attemptRef, {
      status: "generating",
      updatedAtMs: nowMs,
    });

    return attempt;
  });
}

export async function markNarrationUncertainTransaction(
  db: Firestore,
  input: {
    uid: string;
    requestId: string;
    narration: NarrationRequest;
    now: Date;
  },
): Promise<NarrationAttempt> {
  const { uid, requestId, now } = input;

  if (
    typeof uid !== "string" ||
    !uid.trim() ||
    typeof requestId !== "string" ||
    !requestId.trim()
  ) {
    throw new Error("invalid_reservation_identity");
  }

  const nowMs = now.getTime();

  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("invalid_reservation_time");
  }

  const narration = validateNarrationRequest(input.narration);
  const expectedCacheKey = narrationCacheKey(narration);

  const userHash = createHash("sha256")
    .update(uid)
    .digest("hex");

  const requestHash = createHash("sha256")
    .update(JSON.stringify({ uid, requestId }))
    .digest("hex");

  const attemptRef = db
    .collection("noor_narration_attempts")
    .doc(requestHash);

  const activeRef = db
    .collection("noor_narration_active_users")
    .doc(userHash);

  return db.runTransaction(async tx => {
    const [attemptSnapshot, activeSnapshot] = await Promise.all([
      tx.get(attemptRef),
      tx.get(activeRef),
    ]);

    if (!attemptSnapshot.exists) {
      throw new Error("narration_attempt_not_found");
    }

    const data = attemptSnapshot.data();

    if (
      !data ||
      data.requestId !== requestId ||
      data.uidHash !== userHash
    ) {
      throw new Error("existing_attempt_identity_mismatch");
    }

    if (data.cacheKey !== expectedCacheKey) {
      throw new Error("existing_attempt_payload_mismatch");
    }

    const active = activeSnapshot.data();

    if (
      !activeSnapshot.exists ||
      !active ||
      active.requestId !== requestId ||
      active.attemptId !== requestHash
    ) {
      throw new Error("narration_reservation_inconsistent");
    }

    if (
      data.status !== "generating" ||
      !Number.isSafeInteger(data.createdAtMs) ||
      data.createdAtMs < 0 ||
      !Number.isSafeInteger(data.updatedAtMs) ||
      data.updatedAtMs < data.createdAtMs ||
      data.updatedAtMs > nowMs ||
      data.storagePath !== null
    ) {
      throw new Error("uncertain_transition_not_permitted");
    }

    const attempt: NarrationAttempt = {
      requestId,
      status: "uncertain",
      createdAtMs: data.createdAtMs,
      updatedAtMs: nowMs,
      storagePath: null,
    };

    // Deliberately preserve the active reservation and
    // unresolved daily usage counter. Neither is released.
    tx.update(attemptRef, {
      status: "uncertain",
      updatedAtMs: nowMs,
    });

    return attempt;
  });
}

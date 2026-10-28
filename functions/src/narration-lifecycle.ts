export type NarrationStatus =
  | "reserved"
  | "generating"
  | "completed"
  | "failed"
  | "uncertain";

export type NarrationAttempt = {
  requestId: string;
  status: NarrationStatus;
  createdAtMs: number;
  updatedAtMs: number;
  storagePath: string | null;
  storageGeneration?: string | null;
};

const ALLOWED_TRANSITIONS: Record<
  NarrationStatus,
  readonly NarrationStatus[]
> = {
  reserved: ["generating", "failed", "uncertain"],
  generating: ["completed", "failed", "uncertain"],
  completed: [],
  failed: [],
  uncertain: ["completed", "failed"],
};

export function transitionNarrationAttempt(
  current: NarrationAttempt,
  nextStatus: NarrationStatus,
  nowMs: number,
  storagePath?: string,
): NarrationAttempt {
  if (!current.requestId.trim()) {
    throw new Error("invalid_request_id");
  }

  if (!Number.isSafeInteger(nowMs) || nowMs < current.updatedAtMs) {
    throw new Error("invalid_transition_time");
  }

  if (!ALLOWED_TRANSITIONS[current.status]?.includes(nextStatus)) {
    throw new Error("invalid_narration_transition");
  }

  if (nextStatus === "completed" && !storagePath?.trim()) {
    throw new Error("completed_audio_path_required");
  }

  if (nextStatus !== "completed" && storagePath !== undefined) {
    throw new Error("storage_path_not_allowed");
  }

  return {
    ...current,
    status: nextStatus,
    updatedAtMs: nowMs,
    storagePath:
      nextStatus === "completed"
        ? storagePath!
        : current.storagePath,
  };
}

export function canSafelyReleaseReservation(
  attempt: NarrationAttempt,
): boolean {
  return attempt.status === "completed" ||
    attempt.status === "failed";
}

export function requiresReconciliation(
  attempt: NarrationAttempt,
): boolean {
  return attempt.status === "uncertain" ||
    attempt.status === "generating";
}

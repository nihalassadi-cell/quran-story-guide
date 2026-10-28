import {
  DAILY_GENERATION_LIMIT,
} from "./narration-rate-limit";

export type NarrationAdmissionState = {
  completedToday: number;
  unresolvedToday: number;
  activeRequestId: string | null;
};

export function validateGenerationAdmission(
  state: NarrationAdmissionState,
): void {
  const {
    completedToday,
    unresolvedToday,
    activeRequestId,
  } = state;

  for (const count of [
    completedToday,
    unresolvedToday,
  ]) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error("invalid_admission_count");
    }
  }

  if (
    activeRequestId !== null &&
    (
      typeof activeRequestId !== "string" ||
      !activeRequestId.trim()
    )
  ) {
    throw new Error("invalid_active_request_id");
  }

  if (activeRequestId !== null) {
    throw new Error("generation_requires_reconciliation");
  }

  if (unresolvedToday > 0) {
    throw new Error("unresolved_generation_requires_reconciliation");
  }

  if (
    completedToday + unresolvedToday >=
    DAILY_GENERATION_LIMIT
  ) {
    throw new Error("daily_generation_limit_reached");
  }
}

import {
  DAILY_GENERATION_LIMIT,
  validateDailyGenerationCount,
} from "./narration-rate-limit";

export type GenerationReservation = {
  completed: number;
  activeRequestId: string | null;
  activeExpiresAtMs: number | null;
};

export const RESERVATION_LEASE_MS = 3 * 60 * 1000;

export function reserveGeneration(
  current: GenerationReservation,
  requestId: string,
  nowMs: number,
): GenerationReservation {
  if (!requestId.trim()) throw new Error("invalid_request_id");
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("invalid_reservation_time");
  }

  if (
    !Number.isSafeInteger(current.completed) ||
    current.completed < 0
  ) {
    throw new Error("invalid_usage_count");
  }

  if (current.activeRequestId !== null) {
    if (
      current.activeExpiresAtMs === null ||
      !Number.isSafeInteger(current.activeExpiresAtMs)
    ) {
      throw new Error("invalid_active_reservation");
    }

    if (current.activeExpiresAtMs <= nowMs) {
      throw new Error("expired_reservation_requires_reconciliation");
    }

    throw new Error("generation_already_in_progress");
  }

  validateDailyGenerationCount(current.completed);

  return {
    completed: current.completed,
    activeRequestId: requestId,
    activeExpiresAtMs: nowMs + RESERVATION_LEASE_MS,
  };
}

export function completeGeneration(
  current: GenerationReservation,
  requestId: string,
): GenerationReservation {
  if (current.activeRequestId !== requestId) {
    throw new Error("reservation_mismatch");
  }

  if (current.completed >= DAILY_GENERATION_LIMIT) {
    throw new Error("daily_generation_limit_reached");
  }

  return {
    completed: current.completed + 1,
    activeRequestId: null,
    activeExpiresAtMs: null,
  };
}

export function releaseGeneration(
  current: GenerationReservation,
  requestId: string,
): GenerationReservation {
  if (current.activeRequestId !== requestId) {
    throw new Error("reservation_mismatch");
  }

  return {
    completed: current.completed,
    activeRequestId: null,
    activeExpiresAtMs: null,
  };
}

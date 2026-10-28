import { createHash } from "node:crypto";

export const DAILY_GENERATION_LIMIT = 20;
export const MAX_CONCURRENT_GENERATIONS_PER_USER = 1;

export type DailyUsageWindow = {
  date: string;
  startsAt: Date;
  endsAt: Date;
};

export function dailyUsageWindow(now: Date): DailyUsageWindow {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("invalid_usage_time");
  }

  const date = now.toISOString().slice(0, 10);
  const startsAt = new Date(`${date}T00:00:00.000Z`);
  const endsAt = new Date(startsAt.getTime() + 86_400_000);

  return { date, startsAt, endsAt };
}

export function narrationUsageDocumentId(
  uid: string,
  date: string,
): string {
  if (!uid.trim()) throw new Error("invalid_user_id");

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("invalid_usage_date");
  }

  return createHash("sha256")
    .update(JSON.stringify({ uid, date }))
    .digest("hex");
}

export function validateDailyGenerationCount(
  currentCount: number,
): void {
  if (
    !Number.isSafeInteger(currentCount) ||
    currentCount < 0
  ) {
    throw new Error("invalid_usage_count");
  }

  if (currentCount >= DAILY_GENERATION_LIMIT) {
    throw new Error("daily_generation_limit_reached");
  }
}

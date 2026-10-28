/**
 * Shared calculated Hijri calendar engine for Noor.
 *
 * Uses the platform's Umm al-Qura calendar.
 * An optional civil-day adjustment supports local preferences.
 *
 * IMPORTANT:
 * Adjusted dates are calculated estimates, not independently
 * verified local moon-sighting announcements.
 */

export const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi al-Awwal",
  "Rabi al-Thani",
  "Jumada al-Awwal",
  "Jumada al-Thani",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qi'dah",
  "Dhu al-Hijjah",
] as const;

export type HijriDate = {
  day: number;
  month: number;
  year: number;
};

export type CalendarConvention = {
  id: "umm-al-qura" | "india-estimate";
  label: string;
  adjustmentDays: number;
  calculated: true;
};

export const CALENDAR_CONVENTIONS: Record<
  CalendarConvention["id"],
  CalendarConvention
> = {
  "umm-al-qura": {
    id: "umm-al-qura",
    label: "Saudi Umm al-Qura (calculated)",
    adjustmentDays: 0,
    calculated: true,
  },
  "india-estimate": {
    id: "india-estimate",
    label: "India-aligned estimate (one day behind Umm al-Qura)",
    adjustmentDays: -1,
    calculated: true,
  },
};

export const DEFAULT_CALENDAR_CONVENTION =
  CALENDAR_CONVENTIONS["india-estimate"];

/**
 * Calendar preferences live in a separate localStorage key.
 * They do not overwrite Noor's reading, language, or playback settings.
 */
export type CalendarPreferences = {
  convention: CalendarConvention["id"];
  adjustmentDays: number;
};

const CALENDAR_STORAGE_KEY = "noor:v2:islamic-calendar";
const CALENDAR_CHANGE_EVENT = "noor:calendar-preferences-change";

export const DEFAULT_CALENDAR_PREFERENCES: CalendarPreferences = {
  convention: "india-estimate",
  adjustmentDays: -1,
};

export function getCalendarPreferences(): CalendarPreferences {
  const fallback = { ...DEFAULT_CALENDAR_PREFERENCES };

  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
    if (!raw) return fallback;

    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return fallback;

    const stored = value as Record<string, unknown>;

    if (
      stored.convention !== "umm-al-qura" &&
      stored.convention !== "india-estimate"
    ) {
      return fallback;
    }

    if (
      !Number.isInteger(stored.adjustmentDays) ||
      typeof stored.adjustmentDays !== "number" ||
      stored.adjustmentDays < -2 ||
      stored.adjustmentDays > 2
    ) {
      return fallback;
    }

    return {
      convention: stored.convention,
      adjustmentDays: stored.adjustmentDays,
    };
  } catch {
    return fallback;
  }
}

export function setCalendarPreferences(
  preferences: CalendarPreferences,
): boolean {
  if (
    !Object.prototype.hasOwnProperty.call(
      CALENDAR_CONVENTIONS,
      preferences.convention,
    ) ||
    !Number.isInteger(preferences.adjustmentDays) ||
    preferences.adjustmentDays < -2 ||
    preferences.adjustmentDays > 2
  ) {
    return false;
  }

  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(
      CALENDAR_STORAGE_KEY,
      JSON.stringify(preferences),
    );

    window.dispatchEvent(new Event(CALENDAR_CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function subscribeCalendarPreferences(
  listener: () => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  const onStorage = (event: StorageEvent) => {
    if (event.key === CALENDAR_STORAGE_KEY) listener();
  };

  window.addEventListener(CALENDAR_CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(CALENDAR_CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}


function civilNoon(date: Date, adjustmentDays: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + adjustmentDays,
    12,
    0,
    0,
  );
}

export function getHijriDate(
  date: Date,
  adjustmentDays = DEFAULT_CALENDAR_CONVENTION.adjustmentDays,
): HijriDate | null {
  if (
    !Number.isFinite(date.getTime()) ||
    !Number.isInteger(adjustmentDays) ||
    adjustmentDays < -2 ||
    adjustmentDays > 2
  ) {
    return null;
  }

  try {
    const formatter = new Intl.DateTimeFormat(
      "en-u-ca-islamic-umalqura",
      {
        day: "numeric",
        month: "numeric",
        year: "numeric",
      },
    );

    if (
      formatter.resolvedOptions().calendar !== "islamic-umalqura"
    ) {
      return null;
    }

    const parts = formatter.formatToParts(
      civilNoon(date, adjustmentDays),
    );

    const read = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value);

    const result: HijriDate = {
      day: read("day"),
      month: read("month"),
      year: read("year"),
    };

    if (
      !Number.isInteger(result.day) ||
      result.day < 1 ||
      result.day > 30 ||
      !Number.isInteger(result.month) ||
      result.month < 1 ||
      result.month > 12 ||
      !Number.isInteger(result.year) ||
      result.year < 1300 ||
      result.year > 1700
    ) {
      return null;
    }

    return result;
  } catch {
    return null;
  }
}

export function localizedHijriMonth(
  monthNumber: number,
  locale = "en-US",
): string {
  const fallback = HIJRI_MONTHS[monthNumber - 1] ?? "";

  if (!fallback) return "";

  // Preserve Noor's established English month names.
  if (locale.toLowerCase().startsWith("en")) return fallback;

  try {
    const formatter = new Intl.DateTimeFormat(
      `${locale}-u-ca-islamic-umalqura`,
      { month: "long", timeZone: "UTC" },
    );

    if (formatter.resolvedOptions().calendar !== "islamic-umalqura") {
      return fallback;
    }

    // Find a reference date that belongs to the requested Hijri month.
    // Noon UTC prevents a date shift while locating month names.
    for (let index = 0; index < 370; index += 7) {
      const date = new Date(Date.UTC(2026, 0, 1 + index, 12));
      const hijri = getHijriDateUTCMonth(date);

      if (hijri === monthNumber) {
        const part = formatter
          .formatToParts(date)
          .find((item) => item.type === "month");

        return part?.value || fallback;
      }
    }
  } catch {
    // Some Android versions may have incomplete ICU locale data.
  }

  return fallback;
}

function getHijriDateUTCMonth(date: Date): number | null {
  try {
    const formatter = new Intl.DateTimeFormat(
      "en-u-ca-islamic-umalqura",
      { month: "numeric", timeZone: "UTC" },
    );

    if (formatter.resolvedOptions().calendar !== "islamic-umalqura") {
      return null;
    }

    const value = formatter
      .formatToParts(date)
      .find((part) => part.type === "month")?.value;

    const month = Number(value);
    return month >= 1 && month <= 12 ? month : null;
  } catch {
    return null;
  }
}

export function formatHijriDate(
  hijri: HijriDate | null,
  locale = "en-US",
): string | null {
  if (!hijri) return null;

  const month = localizedHijriMonth(hijri.month, locale);
  if (!month) return null;

  let day = String(hijri.day);
  let year = String(hijri.year);

  try {
    const formatter = new Intl.NumberFormat(locale, {
      useGrouping: false,
    });

    day = formatter.format(hijri.day);
    year = formatter.format(hijri.year);
  } catch {
    // Preserve ASCII numerals if locale formatting is unavailable.
  }

  return `${day} ${month} ${year} AH`;
}

export function sameHijriMonth(
  a: HijriDate,
  b: HijriDate,
): boolean {
  return a.month === b.month && a.year === b.year;
}

export function getHijriMonthDates(
  selected: Date,
  adjustmentDays = DEFAULT_CALENDAR_CONVENTION.adjustmentDays,
): Date[] {
  const target = getHijriDate(selected, adjustmentDays);
  if (!target) return [];

  const first = civilNoon(selected, 0);
  first.setDate(first.getDate() - 35);

  const dates: Date[] = [];

  for (let i = 0; i < 75; i++) {
    const current = new Date(
      first.getFullYear(),
      first.getMonth(),
      first.getDate() + i,
      12,
    );

    const hijri = getHijriDate(current, adjustmentDays);

    if (hijri && sameHijriMonth(hijri, target)) {
      dates.push(current);
    }
  }

  return dates;
}

/**
 * Noor Islamic Events & History
 *
 * Source-first event definitions.
 *
 * No event is treated as verified merely because it exists here.
 * Religious authenticity and historical date certainty are
 * separate classifications.
 */

export type IslamicEventCategory =
  | "religious-observance"
  | "sacred-month"
  | "prophetic-history"
  | "islamic-history";

export type EvidenceClassification =
  | "quran"
  | "sahih-hadith"
  | "hasan-hadith"
  | "historical-report"
  | "scholarly-opinion"
  | "unverified";

export type DateCertainty =
  | "established-hijri-day"
  | "traditional-date"
  | "disputed-date"
  | "approximate-date"
  | "unknown";

export type ReviewStatus =
  | "draft"
  | "source-checked"
  | "scholar-reviewed";

export type IslamicSource = {
  title: string;
  reference: string;
  url?: string;
  evidence: EvidenceClassification;
  note?: string;
};

export type IslamicEvent = {
  id: string;
  title: string;
  summary: string;
  description: string;

  category: IslamicEventCategory;

  hijriMonth: number;
  hijriDayStart: number;
  hijriDayEnd?: number;

  /** Only for historical events tied to a particular Hijri year. */
  hijriYear?: number;

  dateCertainty: DateCertainty;
  reviewStatus: ReviewStatus;

  /** Notes on competing opinions or regional observances. */
  dateNotes?: string;

  sources: IslamicSource[];
};

/**
 * Deliberately empty until entries receive source-level checks.
 *
 * Adding an event requires:
 * - source references
 * - evidence classification
 * - date certainty
 * - review status
 *
 * Date conversion from Hijri to Gregorian must use the
 * user's selected calendar convention separately.
 */
export const ISLAMIC_EVENTS: readonly IslamicEvent[] = [
  {
    id: "ashura-10-muharram",
    title: "Day of Ashura",
    summary: "The tenth day of Muharram, associated with fasting and the deliverance of Prophet Musa (AS).",
    description: "Sahih al-Bukhari reports that the Prophet Muhammad ﷺ fasted on Ashura after learning of the significance associated with the deliverance of Bani Israel. The event's religious significance is supported by authentic Hadith.",
    category: "religious-observance",
    hijriMonth: 1,
    hijriDayStart: 10,
    dateCertainty: "established-hijri-day",
    reviewStatus: "source-checked",
    sources: [
      {
        title: "Sahih al-Bukhari",
        reference: "2004",
        url: "https://sunnah.com/bukhari:2004",
        evidence: "sahih-hadith",
      },
    ],
  },
  {
    id: "ramadan-month",
    title: "The Month of Ramadan",
    summary: "The month of Quran revelation and obligatory fasting.",
    description: "Quran 2:185 identifies Ramadan as the month in which the Quran was revealed and gives the instruction concerning fasting, including allowances for illness and travel.",
    category: "religious-observance",
    hijriMonth: 9,
    hijriDayStart: 1,
    hijriDayEnd: 30,
    dateCertainty: "established-hijri-day",
    reviewStatus: "source-checked",
    dateNotes: "Ramadan lasts 29 or 30 days. Day 30 only exists in years when the month has 30 days.",
    sources: [
      {
        title: "The Quran",
        reference: "2:185",
        url: "https://quran.com/2/185",
        evidence: "quran",
      },
    ],
  },
  {
    id: "arafah-9-dhul-hijjah",
    title: "Day of Arafah",
    summary: "The ninth of Dhul Hijjah, a significant day associated with Hajj and voluntary fasting.",
    description: "Sahih Muslim reports the virtue of fasting on the Day of Arafah. Its Gregorian date depends on the selected Hijri calendar convention and relevant local religious guidance.",
    category: "religious-observance",
    hijriMonth: 12,
    hijriDayStart: 9,
    dateCertainty: "established-hijri-day",
    reviewStatus: "source-checked",
    sources: [
      {
        title: "Sahih Muslim",
        reference: "1162a",
        url: "https://sunnah.com/muslim:1162a",
        evidence: "sahih-hadith",
      },
    ],
  },
  {
    id: "dhul-hijjah-first-ten",
    title: "First Ten Days of Dhul Hijjah",
    summary: "A period of special significance for good deeds and worship.",
    description: "Sahih al-Bukhari records the special virtue of good deeds during the first ten days of Dhul Hijjah.",
    category: "religious-observance",
    hijriMonth: 12,
    hijriDayStart: 1,
    hijriDayEnd: 10,
    dateCertainty: "established-hijri-day",
    reviewStatus: "source-checked",
    sources: [
      {
        title: "Sahih al-Bukhari",
        reference: "969",
        url: "https://sunnah.com/bukhari:969",
        evidence: "sahih-hadith",
      },
    ],
  },
];

export function eventsForHijriDate(
  month: number,
  day: number,
  year?: number,
): IslamicEvent[] {
  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > 30
  ) {
    return [];
  }

  return ISLAMIC_EVENTS.filter((event) => {
    if (event.hijriMonth !== month) return false;

    if (
      event.hijriYear !== undefined &&
      event.hijriYear !== year
    ) {
      return false;
    }

    return (
      day >= event.hijriDayStart &&
      day <= (event.hijriDayEnd ?? event.hijriDayStart)
    );
  });
}

/**
 * Only reviewed entries may appear as established information.
 * Source-checked entries remain visibly provisional.
 */
export function isPublishableEvent(event: IslamicEvent): boolean {
  return (
    event.reviewStatus === "scholar-reviewed" &&
    event.sources.length > 0 &&
    event.dateCertainty !== "unknown"
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MoonStar,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  CALENDAR_CONVENTIONS,
  DEFAULT_CALENDAR_PREFERENCES,
  getCalendarPreferences,
  setCalendarPreferences,
  subscribeCalendarPreferences,
  type CalendarPreferences,
  formatHijriDate,
  getHijriDate,
  getHijriMonthDates,
  HIJRI_MONTHS,
  localizedHijriMonth,
} from "@/lib/islamic-calendar";
import { localeFor, useT } from "@/lib/i18n";
import { isRtl, useLanguage } from "@/lib/language";
import {
  eventsForHijriDate,
  type IslamicEvent,
} from "@/lib/islamic-events";

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "Islamic Calendar & History — Noor" },
      {
        name: "description",
        content: "Explore the Hijri calendar and Islamic history.",
      },
    ],
  }),
  component: IslamicCalendarPage,
});

function localNoon(date: Date, days = 0): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    12,
  );
}

function calendarKey(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function IslamicCalendarPage() {
  const [lang] = useLanguage();
  const t = useT();
  const locale = localeFor(lang);
  const rtl = isRtl(lang);

  const number = (value: number) =>
    new Intl.NumberFormat(locale, {
      useGrouping: false,
    }).format(value);

  const conventionLabels: Record<CalendarPreferences["convention"], string> = {
    "umm-al-qura": t("calendar.saudi"),
    "india-estimate": t("calendar.indiaEstimate"),
  };
  const [selected, setSelected] = useState(() => localNoon(new Date()));
  const [view, setView] = useState(() => localNoon(new Date()));

  const [preferences, setPreferences] = useState<CalendarPreferences>(
    DEFAULT_CALENDAR_PREFERENCES,
  );
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    const refresh = () => setPreferences(getCalendarPreferences());
    refresh();
    return subscribeCalendarPreferences(refresh);
  }, []);

  const adjustment = preferences.adjustmentDays;

  function updatePreferences(next: CalendarPreferences) {
    if (setCalendarPreferences(next)) {
      setPreferences(next);
      setSaveError(false);
    } else {
      setSaveError(true);
    }
  }

  const dates = useMemo(
    () => getHijriMonthDates(view, adjustment),
    [view, adjustment],
  );

  const selectedDateIsVisible = dates.some(
    (date) => calendarKey(date) === calendarKey(selected),
  );

  // Retain the user's selected day when possible. If a preference change
  // shifts the selected day outside the visible Hijri month, show the
  // first day of that month instead.
  const effectiveSelected =
    selectedDateIsVisible || dates.length === 0
      ? selected
      : dates[0];

  const viewedHijri = getHijriDate(view, adjustment);
  const selectedHijri = getHijriDate(effectiveSelected, adjustment);

  const selectedEvents = selectedHijri
    ? eventsForHijriDate(
        selectedHijri.month,
        selectedHijri.day,
        selectedHijri.year,
      )
    : [];

  const firstWeekday = dates.length ? dates[0].getDay() : 0;
  const cells: (Date | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...dates,
  ];

  while (cells.length % 7 !== 0) cells.push(null);

  const todayKey = calendarKey(new Date());
  const selectedKey = calendarKey(effectiveSelected);

  function moveMonth(direction: -1 | 1) {
    const anchor = dates.length
      ? direction === 1
        ? dates[dates.length - 1]
        : dates[0]
      : view;

    const nextAnchor = localNoon(anchor, direction);
    const nextMonthDates = getHijriMonthDates(nextAnchor, adjustment);
    const nextSelected = nextMonthDates[0] ?? nextAnchor;

    setView(nextSelected);
    setSelected(nextSelected);
  }

  function goToday() {
    const now = localNoon(new Date());
    setView(now);
    setSelected(now);
  }

  const heading = viewedHijri
    ? `${localizedHijriMonth(viewedHijri.month, locale)} ${number(viewedHijri.year)} AH`
    : "Islamic Calendar";

  const gregorianPeriod = dates.length
    ? `${dates[0].toLocaleDateString(localeFor(lang), {
        month: "short",
        year: "numeric",
      })} – ${dates[dates.length - 1].toLocaleDateString(localeFor(lang), {
        month: "short",
        year: "numeric",
      })}`
    : "";

  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-4 pb-12 pt-6 sm:px-5">
        <header className="mb-6">
          <Link
            to="/today"
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("calendar.today")}
          </Link>

          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#E5EDE3] text-[#245B49]">
              <CalendarDays className="h-6 w-6" />
            </span>

            <div>
              <h1 className="font-display-serif text-3xl text-foreground">
                {t("calendar.title")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t("calendar.subtitle")}
              </p>
            </div>
          </div>
        </header>

        <section className="rounded-3xl border border-border bg-card p-3 shadow-sm sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              aria-label={t("calendar.prev")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#E5EDE3] text-[#245B49]"
            >
              {rtl ? (
                <ChevronRight className="h-5 w-5" />
              ) : (
                <ChevronLeft className="h-5 w-5" />
              )}
            </button>

            <div className="min-w-0 text-center">
              <h2 className="text-lg font-bold text-[#213B31] sm:text-xl">
                {heading}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {gregorianPeriod}
              </p>
            </div>

            <button
              type="button"
              onClick={() => moveMonth(1)}
              aria-label={t("calendar.next")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#E5EDE3] text-[#245B49]"
            >
              {rtl ? (
                <ChevronLeft className="h-5 w-5" />
              ) : (
                <ChevronRight className="h-5 w-5" />
              )}
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, day) => {
              const reference = new Date(2026, 9, 18 + day);
              return (
                <span
                  key={`weekday-${day}`}
                  className="py-2 text-center text-[11px] font-semibold text-muted-foreground"
                >
                  {reference.toLocaleDateString(localeFor(lang), {
                    weekday: "short",
                  })}
                </span>
              );
            })}

            {cells.map((date, index) => {
              if (!date) {
                return <span key={`empty-${index}`} aria-hidden="true" />;
              }

              const hijri = getHijriDate(date, adjustment);
              const key = calendarKey(date);
              const active = key === selectedKey;
              const isToday = key === todayKey;
              const hasEvents = hijri
                ? eventsForHijriDate(
                    hijri.month,
                    hijri.day,
                    hijri.year,
                  ).length > 0
                : false;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(localNoon(date))}
                  aria-label={`${formatHijriDate(hijri, locale) ?? t("calendar.unknown")}, ${date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}
                  aria-pressed={active}
                  className={[
                    "relative flex min-h-14 flex-col items-center justify-center rounded-xl border px-0.5 py-1",
                    active
                      ? "border-[#245B49] bg-[#245B49] text-white"
                      : "border-transparent bg-[#F7F5EF] text-[#213B31]",
                  ].join(" ")}
                >
                  <span className="text-base font-bold">
                    {hijri ? number(hijri.day) : "—"}
                  </span>
                  <span
                    className={[
                      "mt-0.5 text-[10px]",
                      active ? "text-white/80" : "text-muted-foreground",
                    ].join(" ")}
                  >
                    {number(date.getDate())}
                  </span>
                  {hasEvents && !isToday && (
                    <span
                      aria-hidden="true"
                      className={[
                        "absolute bottom-1 h-1 w-1 rounded-full",
                        active ? "bg-[#E8C77B]" : "bg-[#C59A45]",
                      ].join(" ")}
                    />
                  )}
                  {isToday && (
                    <span
                      className={[
                        "absolute bottom-1 h-1 w-1 rounded-full",
                        active ? "bg-white" : "bg-[#245B49]",
                      ].join(" ")}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              {t("calendar.legend")}
            </p>
            <button
              type="button"
              onClick={goToday}
              className="shrink-0 rounded-full bg-[#E5EDE3] px-4 py-2 text-sm font-semibold text-[#245B49]"
            >
              {t("calendar.today")}
            </button>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-[#CDDCCF] bg-[#E5EDE3] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#245B49]">
                {t("calendar.selected")}
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-[#213B31]">
                {formatHijriDate(selectedHijri, localeFor(lang)) ?? t("calendar.unavailable")}
              </h2>
              <p className="mt-1 text-sm text-[#52675A]">
                {effectiveSelected.toLocaleDateString(localeFor(lang), {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
            <MoonStar className="h-7 w-7 shrink-0 text-[#245B49]" />
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {t("calendar.events")}
            </h2>
            <span className="text-xs text-muted-foreground">
              {number(selectedEvents.length)} {t("calendar.documented")}
            </span>
          </div>

          {selectedEvents.length ? (
            <div className="space-y-4">
              {selectedEvents.map((event: IslamicEvent) => (
                <article
                  key={event.id}
                  className="rounded-2xl border border-[#CDDCCF] bg-[#F7F5EF] p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#E5EDE3] px-3 py-1 text-xs font-semibold text-[#245B49]">
                      {event.category.replace(/-/g, " ")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {event.reviewStatus === "source-checked"
                        ? t("calendar.sourceChecked")
                        : event.reviewStatus === "scholar-reviewed"
                          ? t("calendar.scholarReviewed")
                          : t("calendar.draft")}
                    </span>
                  </div>

                  <h3 className="mt-3 text-xl font-semibold text-[#213B31]">
                    {event.title}
                  </h3>

                  <p className="mt-2 text-sm font-medium text-[#245B49]">
                    {event.summary}
                  </p>

                  <p className="mt-3 text-sm leading-relaxed text-[#52675A]">
                    {event.description}
                  </p>

                  {event.dateCertainty !== "established-hijri-day" && (
                    <p className="mt-3 rounded-xl bg-[#EFE5D7] p-3 text-xs text-[#66513B]">
                      {t("calendar.dateStatus")}: {event.dateCertainty.replace(/-/g, " ")}
                    </p>
                  )}

                  {event.dateNotes && (
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      {event.dateNotes}
                    </p>
                  )}

                  <div className="mt-4 border-t border-border pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#245B49]">
                      {t("calendar.sources")}
                    </p>

                    <div className="flex flex-col gap-2">
                      {event.sources.map((reference) => (
                        reference.url ? (
                          <a
                            key={reference.reference}
                            href={reference.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-[#245B49] underline underline-offset-4"
                          >
                            {reference.title} · {reference.reference}
                          </a>
                        ) : (
                          <span
                            key={reference.reference}
                            className="text-sm text-muted-foreground"
                          >
                            {reference.title} · {reference.reference}
                          </span>
                        )
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl bg-[#F7F5EF] p-4 text-sm leading-relaxed text-muted-foreground">
              {t("calendar.noEvents")}
            </p>
          )}
        </section>

        <section className="mt-5 rounded-3xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold text-[#213B31]">
            {t("calendar.settings")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("calendar.settingsHint")}
          </p>

          <label
            htmlFor="noor-calendar-convention"
            className="mt-5 block text-sm font-semibold"
          >
            {t("calendar.convention")}
          </label>
          <select
            id="noor-calendar-convention"
            value={preferences.convention}
            onChange={(event) => {
              const convention = event.target.value as CalendarPreferences["convention"];
              updatePreferences({
                convention,
                adjustmentDays: CALENDAR_CONVENTIONS[convention].adjustmentDays,
              });
            }}
            className="mt-2 w-full rounded-xl border border-border bg-[#F7F5EF] px-3 py-3 text-sm text-[#213B31]"
          >
            {Object.values(CALENDAR_CONVENTIONS).map((convention) => (
              <option key={convention.id} value={convention.id}>
                {conventionLabels[convention.id]}
              </option>
            ))}
          </select>

          <label
            htmlFor="noor-calendar-adjustment"
            className="mt-5 block text-sm font-semibold"
          >
            {t("calendar.adjust")}
          </label>
          <select
            id="noor-calendar-adjustment"
            value={preferences.adjustmentDays}
            onChange={(event) =>
              updatePreferences({
                ...preferences,
                adjustmentDays: Number(event.target.value),
              })
            }
            className="mt-2 w-full rounded-xl border border-border bg-[#F7F5EF] px-3 py-3 text-sm text-[#213B31]"
          >
            {[-2, -1, 0, 1, 2].map((days) => (
              <option key={days} value={days}>
                {days === 0
                  ? t("calendar.noAdjustment")
                  : `${days > 0 ? "+" : "−"}${number(Math.abs(days))}`}
              </option>
            ))}
          </select>

          {saveError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {t("calendar.saveError")}
            </p>
          )}

          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            {t("calendar.estimatedNote")}
          </p>
        </section>
      </main>
    </AppShell>
  );
}

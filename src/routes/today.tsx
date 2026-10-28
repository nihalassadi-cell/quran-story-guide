import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { getToday, pickTr } from "@/lib/today";
import { hasStory } from "@/lib/stories";
import { useLanguage, type LangCode } from "@/lib/language";
import { localeFor, useT } from "@/lib/i18n";
import {
  getHijriDate,
  formatHijriDate,
  getCalendarPreferences,
  subscribeCalendarPreferences,
  DEFAULT_CALENDAR_PREFERENCES,
  type CalendarPreferences,
} from "@/lib/islamic-calendar";
import { getProgress } from "@/lib/reading-progress";
import {
  getDailyGoal,
  setDailyGoal,
  readLedger,
  todayPractice,
  weeklyPracticeDays,
} from "@/lib/noor-v2-practice";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Headphones,
  Sparkles,
  CalendarDays,
  Check,
  Heart,
  Feather,
  Repeat,
  Film,
  Bookmark,
  Settings2,
} from "lucide-react";

export const Route = createFileRoute("/today")({
  head: () => ({
    meta: [
      { title: "Today — Noor" },
      {
        name: "description",
        content: "A gentle daily invitation to read and listen to the Quran.",
      },
    ],
  }),
  component: TodayPage,
});

type Cursor = {
  surah: number;
  verse: number;
  label: string;
};

type PracticeSnapshot = {
  goal: number;
  count: number;
  days: number;
  week: { key: string; label: string; practiced: boolean; today: boolean }[];
};

function getWeek(lang: LangCode): PracticeSnapshot["week"] {
  const ledger = readLedger();
  const now = new Date();
  const result: PracticeSnapshot["week"] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset,
    );
    const key = [
      day.getFullYear(),
      String(day.getMonth() + 1).padStart(2, "0"),
      String(day.getDate()).padStart(2, "0"),
    ].join("-");

    result.push({
      key,
      label: day.toLocaleDateString(localeFor(lang), { weekday: "short" }).replace(/\.$/, ""),
      practiced: (ledger[key]?.verseKeys?.length ?? 0) > 0,
      today: offset === 0,
    });
  }

  return result;
}

function readSnapshot(lang: LangCode): PracticeSnapshot {
  return {
    goal: getDailyGoal(),
    count: todayPractice().verseKeys.length,
    days: weeklyPracticeDays(),
    week: getWeek(lang),
  };
}

function TodayPage() {
  const [lang] = useLanguage();
  const t = useT();
  const [today] = useState(() => getToday());
  const [snapshot, setSnapshot] = useState<PracticeSnapshot>(() => ({
    goal: 6,
    count: 0,
    days: 0,
    week: [],
  }));
  const [cursor, setCursor] = useState<Cursor>({
    surah: 1,
    verse: 1,
    label: "Al-Fatihah",
  });

  useEffect(() => {
    let active = true;

    const refresh = () => {
      if (!active) return;
      setSnapshot(readSnapshot(lang));

      // The last displayed passage is a useful local resume fallback.
      try {
        const raw = localStorage.getItem("noor:lastPage");
        if (raw) {
          const last = JSON.parse(raw);
          if (
            Number.isInteger(last?.surah) &&
            last.surah >= 1 &&
            last.surah <= 114 &&
            Number.isInteger(last?.verse) &&
            last.verse >= 1
          ) {
            setCursor({
              surah: last.surah,
              verse: last.verse,
              label: last.surahName || `Surah ${last.surah}`,
            });
            return;
          }
        }
      } catch {
        // Keep the safe starting passage.
      }

      void getProgress()
        .then((progress) => {
          if (
            active &&
            Number.isInteger(progress.current_surah) &&
            progress.current_surah >= 1 &&
            progress.current_surah <= 114 &&
            Number.isInteger(progress.current_verse) &&
            progress.current_verse >= 1
          ) {
            setCursor({
              surah: progress.current_surah,
              verse: progress.current_verse,
              label: `Surah ${progress.current_surah}`,
            });
          }
        })
        .catch(() => {});
    };

    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("noor:practice-changed", refresh);
    const onVisibility = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("noor:practice-changed", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lang]);

  const date = new Date().toLocaleDateString(localeFor(lang), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  // Use the same persistent Hijri convention as Islamic Calendar.
  // Dates remain calculated estimates, not confirmed moon sightings.
  const [calendarPreferences, setCalendarPreferencesState] =
    useState<CalendarPreferences>(DEFAULT_CALENDAR_PREFERENCES);

  useEffect(() => {
    const refresh = () => {
      setCalendarPreferencesState(getCalendarPreferences());
    };

    refresh();
    return subscribeCalendarPreferences(refresh);
  }, []);

  const hijriDate = formatHijriDate(
    getHijriDate(new Date(), calendarPreferences.adjustmentDays),
    localeFor(lang),
  );

  const complete = snapshot.count >= snapshot.goal;
  const progress = Math.min(100, (snapshot.count / snapshot.goal) * 100);

  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-5 pt-6 pb-12">
        <header className="mb-7">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold uppercase tracking-[0.22em] text-primary">
              Noor
            </span>
            <div className="flex items-center gap-2">
              <Link
                to="/calendar"
                aria-label={t("home.calendar")}
                title={t("home.calendar")}
                className="grid h-12 w-12 place-items-center rounded-full border border-border bg-card text-primary"
              >
                <CalendarDays className="h-5 w-5" />
              </Link>
              <Link
                to="/library"
                aria-label={t("home.library")}
                className="grid h-12 w-12 place-items-center rounded-full border border-border bg-card text-primary"
              >
                <Bookmark className="h-5 w-5" />
              </Link>
              <Link
                to="/settings"
                aria-label={t("tab.settings")}
                className="grid h-12 w-12 place-items-center rounded-full border border-border bg-card text-primary"
              >
                <Settings2 className="h-5 w-5" />
              </Link>
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-[#CDDCCF] bg-[#E5EDE3] px-4 py-3">
            <div className="flex items-center gap-2 text-primary">
              <CalendarDays className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold">
                {t("home.hijri")}
              </span>
            </div>
            {hijriDate ? (
              <p className="mt-1 text-lg font-semibold text-[#213B31]">
                {hijriDate}
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#52675A]">
                {t("home.hijriUnavailable")}
              </p>
            )}
            <p className="mt-1 text-xs text-[#52675A]">{date}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-[#52675A]">
              {t("home.hijriNote")}
            </p>
          </div>
          <h1 className="mt-2 font-display-serif text-4xl leading-tight text-foreground">
            {t("home.greeting")}
          </h1>
          <p className="mt-2 text-base text-muted-foreground">
            {t("home.tagline")}
          </p>
        </header>

        <section
          aria-label={t("home.continue")}
          className="rounded-3xl border border-[#CDDCCF] bg-[#E5EDE3] p-5 sm:p-7"
        >
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.13em] text-primary">
            <BookOpen className="h-4 w-4" />
            {t("home.continue")}
          </p>
          <h2 className="mt-4 font-display-serif text-2xl leading-snug text-[#213B31]">
            {cursor.label}
          </h2>
          <p className="mt-1 text-sm text-[#52675A]">
            {t("quran.verses")} {cursor.verse}
          </p>
          <Link
            to="/surah/$number"
            params={{ number: String(cursor.surah) }}
            search={{ verse: cursor.verse, micro: 1 }}
            className="mt-5 flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground"
          >
            <span>{complete ? t("home.readMore") : t("home.read")}</span>
            <ArrowRight className="h-5 w-5" />
          </Link>
        </section>

        <section aria-label={t("home.dhikr")} className="mt-4 grid grid-cols-2 gap-3">
          <Link
            to="/dhikr"
            className="flex min-h-40 flex-col rounded-3xl bg-[#EFE5D7] p-4 text-[#3B342D]"
          >
            <Heart className="h-7 w-7 text-[#795A3F]" />
            <span className="mt-5 text-base font-semibold leading-snug">
              {t("home.dhikr")}
            </span>
            <span className="mt-2 text-xs leading-relaxed text-[#746558]">
              {t("home.dhikrSub")}
            </span>
          </Link>
          <Link
            to="/stories"
            className="flex min-h-40 flex-col rounded-3xl bg-[#E4E9E0] p-4 text-[#283B33]"
          >
            <Headphones className="h-7 w-7 text-[#315B4B]" />
            <span className="mt-5 text-base font-semibold leading-snug">
              {t("home.stories")}
            </span>
            <span className="mt-2 text-xs leading-relaxed text-[#647166]">
              {t("home.storiesSub")}
            </span>
          </Link>
        </section>

        <section className="mt-9">
          <div className="mb-4 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="font-display-serif text-2xl">{t("home.passage")}</h2>
          </div>
          <article className="rounded-3xl border border-border bg-card p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Quran {today.verse.surah}:{today.verse.verse}
            </p>
            <p dir="rtl" className="arabic mt-5 text-right text-3xl leading-[2.2]">
              {today.verse.arabic}
            </p>
            <div className="my-5 h-px bg-border" />
            <p className="text-base leading-relaxed text-foreground">
              {pickTr(today.verse.translation, lang)}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {today.verse.surahName}
            </p>
            <Link
              to="/surah/$number"
              params={{ number: String(today.verse.surah) }}
              search={{ verse: today.verse.verse }}
              className="mt-5 flex min-h-12 items-center justify-between rounded-xl border border-primary/30 px-4 text-sm font-semibold text-primary"
            >
              {t("home.readQuran")} <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        </section>

        <section className="mt-9" aria-label={t("today.eyebrow")}>
          <h2 className="font-display-serif text-2xl">{t("today.eyebrow")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("home.guidanceSub")}
          </p>

          <div className="mt-4 space-y-3">
            <article className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <Feather className="h-4 w-4" />
                {t("today.chip.hadith")}
              </div>
              <p className="mt-3 text-base leading-relaxed">
                {pickTr(today.hadith.text, lang)}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                {today.hadith.narrator
                  ? `${today.hadith.narrator} · ${today.hadith.source}`
                  : today.hadith.source}
              </p>
            </article>

            <article className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <Repeat className="h-4 w-4" />
                {t("today.chip.dhikr")}
              </div>
              <p dir="rtl" className="arabic mt-4 text-right text-2xl leading-loose">
                {today.dhikr.arabic}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {today.dhikr.transliteration}
              </p>
              <p className="mt-3 text-sm leading-relaxed">
                {pickTr(today.dhikr.translation, lang)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {today.dhikr.source} · {today.dhikr.count} {t("home.repetitions")}
              </p>
              <Link
                to="/animate"
                search={{ tab: "kalima" }}
                className="mt-4 flex min-h-12 items-center justify-between rounded-xl border border-primary/30 px-4 text-sm font-semibold text-primary"
              >
                {t("today.practice")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>

            <article className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <Film className="h-4 w-4" />
                {t("today.chip.story")}
              </div>
              <h3 className="mt-3 font-display-serif text-xl">
                {pickTr(today.story.title, lang)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {pickTr(today.story.blurb, lang)}
              </p>
              {hasStory(today.story.storyId) ? (
                <Link
                  to="/story/$id"
                  params={{ id: today.story.storyId }}
                  className="mt-4 flex min-h-12 items-center justify-between rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  {t("home.storyOpen")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to="/mood/$id"
                  params={{ id: today.story.moodId }}
                  className="mt-4 flex min-h-12 items-center justify-between rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  {t("home.exploreTheme")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </article>
          </div>
        </section>

        <section className="mt-9">
          <h2 className="font-display-serif text-2xl">{t("home.exploreMore")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("home.exploreSub")}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link
              to="/explore"
              className="flex min-h-24 items-center justify-between rounded-2xl border border-border bg-card p-5"
            >
              <span className="flex items-center gap-3">
                <Compass className="h-6 w-6 text-primary" />
                <span className="font-medium">{t("home.storiesThemes")}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-primary" />
            </Link>
            <Link
              to="/journey"
              className="flex min-h-24 items-center justify-between rounded-2xl border border-border bg-card p-5"
            >
              <span className="flex items-center gap-3">
                <Heart className="h-6 w-6 text-primary" />
                <span className="font-medium">{t("home.beginJourney")}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-primary" />
            </Link>
          </div>
          <Link
            to="/quran"
            className="mt-4 flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-primary"
          >
            <Headphones className="h-4 w-4" />
            {t("home.browseQuran")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
        {/* Quiet progress summary follows the daily content. */}
        <section
          aria-label={t("home.activity")}
          className="mt-6 rounded-3xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
                <CalendarDays className="h-4 w-4" />
                {t("home.weekly")}
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                {snapshot.days} {t("home.last7")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("home.weekNote")}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-2" aria-label={t("home.weekly")}>
            {snapshot.week.map((day) => (
              <div key={day.key} className="flex flex-col items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {day.label}
                </span>
                <span
                  aria-label={`${day.key}: ${day.practiced ? t("home.recorded") : t("home.notRecorded")}`}
                  className={`grid h-9 w-9 place-items-center rounded-full border text-sm ${
                    day.practiced
                      ? "border-primary bg-primary text-primary-foreground"
                      : day.today
                        ? "border-primary/70 bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {day.practiced ? <Check className="h-4 w-4" /> : "·"}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">{t("home.visits")}</span>
              <span className="text-sm font-semibold tabular-nums">
                {snapshot.count} / {snapshot.goal}
              </span>
            </div>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={t("home.visits")}
              aria-valuemin={0}
              aria-valuemax={snapshot.goal}
              aria-valuenow={Math.min(snapshot.count, snapshot.goal)}
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <label htmlFor="noor-daily-goal" className="text-sm text-muted-foreground">
                {t("home.goal")}
              </label>
              <select
                id="noor-daily-goal"
                value={snapshot.goal}
                onChange={(event) => setDailyGoal(Number(event.target.value))}
                className="min-h-12 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              >
                {[3, 6, 9, 12].map((value) => (
                  <option key={value} value={value}>
                    {value} {t("quran.verseSuffix")}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

      </main>
    </AppShell>
  );
}

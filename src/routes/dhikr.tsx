import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { MOODS } from "@/lib/moods";
import { useLanguage } from "@/lib/language";
import { moodLabel, useT } from "@/lib/i18n";
import { Heart, Repeat, ArrowRight, BookOpen } from "lucide-react";

export const Route = createFileRoute("/dhikr")({
  component: DhikrHome,
});

function DhikrHome() {
  const [lang] = useLanguage();
  const t = useT();

  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-5 pb-14 pt-7">
        <header>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            <Heart className="h-4 w-4" />
            {t("tab.dhikr")}
          </p>
          <h1 className="mt-4 font-display-serif text-4xl leading-tight text-foreground">
            {t("home.dhikr")}
          </h1>
          <p className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
            {t("home.dhikrSub")}
          </p>
        </header>

        <section className="mt-7 rounded-3xl border border-[#D6E2D5] bg-[#E5EDE3] p-6">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/75 text-primary">
            <Repeat className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-display-serif text-2xl leading-snug text-[#213B31]">
            {t("feel.tab.kalima")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#52675A]">
            {t("feel.sub.kalima")}
          </p>
          <Link
            to="/animate"
            search={{ tab: "kalima" }}
            className="mt-6 flex min-h-14 items-center justify-between rounded-2xl bg-primary px-5 font-semibold text-primary-foreground"
          >
            <span>{t("today.practice")}</span>
            <ArrowRight className="h-5 w-5" />
          </Link>
        </section>

        <div className="mt-9">
          <h2 className="font-display-serif text-2xl text-foreground">
            {t("feel.title")}
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {MOODS.map((mood) => (
            <Link
              key={mood.id}
              to="/mood/$id"
              params={{ id: mood.id }}
              className="flex min-h-36 flex-col justify-between gap-3 rounded-3xl border border-[#DBE3DA] bg-[#F2F4EE] p-4 transition-colors active:bg-[#E5EDE3]"
            >
              <span className="text-3xl" aria-hidden="true">{mood.emoji}</span>
              <span className="font-semibold leading-snug">
                {moodLabel(mood.id, mood.label, lang)}
              </span>
              <span
                dir="rtl"
                className="arabic line-clamp-2 text-right text-base leading-relaxed text-primary"
              >
                {mood.kalima.arabic}
              </span>
            </Link>
          ))}
        </div>

        <Link
          to="/quran"
          className="mt-8 flex min-h-14 items-center justify-between rounded-2xl border border-border px-5 text-sm font-semibold text-primary"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            {t("tab.quran")}
          </span>
          <ArrowRight className="h-5 w-5" />
        </Link>
      </main>
    </AppShell>
  );
}

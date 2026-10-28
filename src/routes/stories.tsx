import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { allStories } from "@/lib/stories";
import { useLanguage, tr } from "@/lib/language";
import { moodLabel, useT } from "@/lib/i18n";
import { MOODS } from "@/lib/moods";
import { Headphones, Play, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/stories")({
  component: StoriesHome,
});

function StoriesHome() {
  const [lang] = useLanguage();
  const t = useT();
  const stories = allStories();
  const featured = stories[0];
  const collection = featured
    ? stories.filter((story) => story.id !== featured.id)
    : stories;

  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-5 pb-14 pt-7">
        <header>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            <Headphones className="h-4 w-4" />
            {t("tab.stories")}
          </p>
          <h1 className="mt-4 font-display-serif text-4xl leading-tight">
            {t("stories.heading")}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {t("stories.subtitle")}
          </p>
        </header>

        {featured && (
          <Link
            to="/story/$id"
            params={{ id: featured.id }}
            className="group relative mt-7 block overflow-hidden rounded-[30px] bg-[#213B31] text-white shadow-lg"
          >
            {featured.scenes[0]?.image && (
              <img
                src={featured.scenes[0].image}
                alt=""
                className="aspect-[5/4] w-full object-cover transition-transform duration-700 group-active:scale-[1.02]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#10231D]/95 via-[#10231D]/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100">
                {t("stories.featured")}
              </p>
              <h2 className="mt-2 font-display-serif text-3xl leading-tight sm:text-4xl">
                {tr(featured.title, lang)}
              </h2>
              <div className="mt-4 inline-flex min-h-12 items-center gap-3 rounded-full bg-white px-5 text-sm font-semibold text-[#11261f]">
                <Play className="h-4 w-4" fill="currentColor" />
                {t("stories.listen")}
              </div>
            </div>
          </Link>
        )}

        <div className="mb-4 mt-9 flex items-center justify-between gap-2">
          <h2 className="font-display-serif text-2xl">
            {t("stories.all")}
          </h2>
          <span className="text-sm text-muted-foreground">
            {stories.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {collection.map((story) => {
            const mood = MOODS.find((m) => m.id === story.moodId);
            return (
              <Link
                key={story.id}
                to="/story/$id"
                params={{ id: story.id }}
                className="group overflow-hidden rounded-3xl border border-[#DBE3DA] bg-[#F2F4EE] transition-colors active:bg-[#E5EDE3]"
              >
                {story.scenes[0]?.image && (
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={story.scenes[0].image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-active:scale-[1.03]"
                    />
                    <span className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Play className="h-5 w-5" />
                    </span>
                  </div>
                )}
                <div className="p-4">
                  <h3 className="font-semibold">{tr(story.title, lang)}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {mood ? moodLabel(mood.id, mood.label, lang) : ""}
                    {mood ? " · " : ""}
                    {Math.round(story.durationSec / 60)} {t("micro.min")}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        <Link
          to="/journey"
          className="mt-8 flex min-h-14 items-center justify-between rounded-2xl border border-border px-5 text-sm font-semibold text-primary"
        >
          {t("stories.journey")}
          <ArrowRight className="h-5 w-5" />
        </Link>
      </main>
    </AppShell>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { allStories } from "@/lib/stories";
import { MOODS } from "@/lib/moods";
import { useLanguage, tr } from "@/lib/language";
import { BookOpen, ArrowRight, Compass, Heart, Play } from "lucide-react";

export const Route = createFileRoute("/explore")({
  component: ExplorePage,
});

function ExplorePage() {
  const [lang] = useLanguage();
  const stories = allStories();

  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-5 pt-7 pb-12 space-y-8">
        <header>
          <p className="text-xs uppercase tracking-[0.2em] text-primary">
            <Compass className="inline h-4 w-4 mr-2" />
            Explore
          </p>
          <h1 className="mt-3 text-4xl font-display-serif">
            Find a way in.
          </h1>
          <p className="mt-3 text-base text-muted-foreground leading-relaxed">
            Discover a story, reconnect through a short journey,
            or choose what you need today.
          </p>
        </header>

        <section className="rounded-3xl border border-primary/25 bg-card p-6">
          <span className="text-xs uppercase tracking-widest text-primary">
            Guided journey
          </span>
          <h2 className="mt-3 text-2xl font-display-serif">Begin Again</h2>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            Seven gentle reading sessions, each opening a Quran passage.
            Explanatory lessons are pending editorial review.
          </p>
          <Link
            to="/journey"
            className="mt-5 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground"
          >
            Explore the journey <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-display-serif">Prophet Stories</h2>
            <span className="text-xs text-muted-foreground">
              {stories.length} stories
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {stories.map((story) => (
              <Link
                key={story.id}
                to="/story/$id"
                params={{ id: story.id }}
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                {story.scenes[0]?.image && (
                  <div className="relative aspect-[16/10]">
                    <img
                      src={story.scenes[0].image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Play className="h-5 w-5" />
                    </span>
                  </div>
                )}
                <div className="p-4">
                  <h3 className="text-lg font-semibold">{tr(story.title, lang)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Illustrated story · {Math.round(story.durationSec / 60)} min
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-2xl font-display-serif">
            A moment for how you feel
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Choose a theme for Quran references and dhikr.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {MOODS.map((mood) => (
              <Link
                key={mood.id}
                to="/mood/$id"
                params={{ id: mood.id }}
                className="flex min-h-20 items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <span className="text-2xl">{mood.emoji}</span>
                <span className="text-sm font-medium">{tr(mood.label, lang)}</span>
              </Link>
            ))}
          </div>
          <Link
            to="/animate"
            className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-primary/30 text-primary"
          >
            <Heart className="h-4 w-4" />
            All stories and kalimahs
          </Link>
        </section>

        <Link
          to="/quran"
          className="flex items-center justify-between rounded-2xl border border-border p-4"
        >
          <span className="flex items-center gap-3">
            <BookOpen className="h-5 w-5 text-primary" />
            Open the Quran
          </span>
          <ArrowRight className="h-5 w-5" />
        </Link>
      </main>
    </AppShell>
  );
}

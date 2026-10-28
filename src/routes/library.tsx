import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Bookmark, BookOpen, Settings, ArrowRight, Library, NotebookPen } from "lucide-react";

export const Route = createFileRoute("/library")({
  component: LibraryPage,
});

type SavedPassage = { surah: number; verse: number };
type SavedNote = { surah: number; verse: number; text: string };
type LastPage = {
  surah: number;
  verse: number;
  surahName?: string;
};

function LibraryPage() {
  const [saved, setSaved] = useState<SavedPassage[]>([]);
  const [last, setLast] = useState<LastPage | null>(null);
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [notesError, setNotesError] = useState(false);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("noor:bookmarks") || "[]");
      if (Array.isArray(raw)) {
        setSaved(raw.filter((item): item is SavedPassage =>
          Number.isInteger(item?.surah) &&
          item.surah >= 1 &&
          item.surah <= 114 &&
          Number.isInteger(item?.verse) &&
          item.verse >= 1
        ));
      }
    } catch {
      setSaved([]);
    }

    try {
      const raw = localStorage.getItem("noor:lastPage");
      if (raw) {
        const value = JSON.parse(raw);
        if (
          Number.isInteger(value?.surah) &&
          value.surah >= 1 &&
          value.surah <= 114 &&
          Number.isInteger(value?.verse) &&
          value.verse >= 1
        ) {
          setLast(value);
        }
      }
    } catch {
      setLast(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const refreshNotes = () => {
      if (!active) return;

      try {
        const raw = localStorage.getItem("noor:v2:notes:v1");
        const parsed: unknown = raw ? JSON.parse(raw) : {};

        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("Invalid note storage");
        }

        const entries: SavedNote[] = [];

        for (const [reference, value] of Object.entries(parsed)) {
          const match = /^(\d+):(\d+)$/.exec(reference);
          if (!match || typeof value !== "string" || !value.trim()) continue;

          const surah = Number(match[1]);
          const verse = Number(match[2]);

          if (
            !Number.isInteger(surah) ||
            surah < 1 ||
            surah > 114 ||
            !Number.isInteger(verse) ||
            verse < 1
          ) continue;

          entries.push({ surah, verse, text: value });
        }

        entries.sort((a, b) => a.surah - b.surah || a.verse - b.verse);
        setNotes(entries);
        setNotesError(false);
      } catch {
        setNotesError(true);
      }
    };

    refreshNotes();
    window.addEventListener("focus", refreshNotes);
    window.addEventListener("noor:notes-changed", refreshNotes);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshNotes);
      window.removeEventListener("noor:notes-changed", refreshNotes);
    };
  }, []);

  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-5 pt-7 pb-12 space-y-7">
        <header>
          <p className="text-xs uppercase tracking-[0.2em] text-primary">
            <Library className="mr-2 inline h-4 w-4" />
            Your Library
          </p>
          <h1 className="mt-3 text-4xl font-display-serif">
            A place to return.
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            Your saved passages and reading place remain private on this device.
          </p>
        </header>

        {last && (
          <section className="rounded-3xl border border-primary/30 bg-card p-5">
            <p className="text-xs uppercase tracking-widest text-primary">
              Continue reading
            </p>
            <h2 className="mt-2 text-xl font-semibold">
              {last.surahName || `Surah ${last.surah}`}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Verse {last.verse}
            </p>
            <Link
              to="/surah/$number"
              params={{ number: String(last.surah) }}
              search={{ verse: last.verse }}
              className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground font-semibold"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        )}

        <section>
          <h2 className="flex items-center gap-2 text-2xl font-display-serif">
            <Bookmark className="h-5 w-5 text-primary" />
            Saved passages
          </h2>

          {saved.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">
                No saved passages yet. Bookmark a verse while reading
                to find it here.
              </p>
              <Link
                to="/quran"
                className="mt-4 inline-flex min-h-12 items-center gap-2 text-primary font-semibold"
              >
                <BookOpen className="h-4 w-4" />
                Open Quran
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {saved.map((item) => (
                <Link
                  key={`${item.surah}:${item.verse}`}
                  to="/surah/$number"
                  params={{ number: String(item.surah) }}
                  search={{ verse: item.verse }}
                  className="flex min-h-16 items-center justify-between rounded-2xl border border-border bg-card px-5 py-4"
                >
                  <span className="font-medium">
                    Quran {item.surah}:{item.verse}
                  </span>
                  <ArrowRight className="h-4 w-4 text-primary" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section aria-label="Private reflections">
          <h2 className="flex items-center gap-2 text-2xl font-display-serif">
            <NotebookPen className="h-5 w-5 text-primary" />
            My reflections
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Personal notes saved on this device. They are not synced or backed up.
          </p>

          {notesError ? (
            <div role="alert" className="mt-4 rounded-2xl border border-destructive/40 bg-card p-5">
              <p className="text-sm font-medium">
                Your saved notes could not be loaded.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Noor has not deleted or reset them. Please preserve your app data
                while we investigate.
              </p>
            </div>
          ) : notes.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                No reflections yet. Open a verse's Meaning &amp; source panel
                to write your first private reflection.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {notes.map((note) => (
                <Link
                  key={`${note.surah}:${note.verse}`}
                  to="/surah/$number"
                  params={{ number: String(note.surah) }}
                  search={{ verse: note.verse }}
                  className="flex min-h-20 items-start justify-between gap-4 rounded-2xl border border-border bg-card p-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-primary">
                      Quran {note.surah}:{note.verse}
                    </span>
                    <span className="mt-2 block whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                      {note.text.length > 180
                        ? `${note.text.slice(0, 180)}…`
                        : note.text}
                    </span>
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-primary" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Offline downloads</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Download management is not yet available.
          </p>
        </section>

        <Link
          to="/settings"
          className="flex min-h-14 items-center justify-between rounded-2xl border border-border bg-card px-5"
        >
          <span className="flex items-center gap-3">
            <Settings className="h-5 w-5 text-primary" />
            Preferences and settings
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </main>
    </AppShell>
  );
}

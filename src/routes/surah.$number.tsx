import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchSurahWithTranslation, ayahAudioUrl, RECITERS, TRANSLATION_LANGUAGES, hasTranslationAudio, type LanguageCode } from "@/lib/quran-api";
import { useLanguage, type LangCode } from "@/lib/language";
import { localizedSurahMeaning } from "@/lib/surah-names.i18n";
import { ChevronLeft, Play, Pause, ChevronRight, Bookmark, BookmarkCheck, Loader2, Volume2, VolumeX, Youtube } from "lucide-react";
import { track } from "@/lib/analytics";
import { toast } from "sonner";
import { saveCursor } from "@/lib/reading-progress";
import { recordPracticeSegment, getDailyGoal, todayPractice } from "@/lib/noor-v2-practice";
import { ContinueSheet } from "@/components/ContinueSheet";


type SurahSearch = { verse?: number; page?: number; micro?: number };

const EVERYAYAH_TRANSLATIONS: Record<string, string> = {
  en: "English/Sahih_Intnl_Ibrahim_Walk_192kbps",
  ur: "translations/urdu_shamshad_ali_khan_46kbps",
};
function translationAudioUrl(language: string, surah: number, verse: number): string | null {
  const folder = EVERYAYAH_TRANSLATIONS[language];
  if (!folder) return null;
  const s = String(surah).padStart(3, "0");
  const v = String(verse).padStart(3, "0");
  return `https://everyayah.com/data/${folder}/${s}${v}.mp3`;
}

const VERSES_PER_PAGE = 3;

export const Route = createFileRoute("/surah/$number")({
  validateSearch: (search: Record<string, unknown>): SurahSearch => {
    const v = Number(search.verse);
    const p = Number(search.page);
    const m = Number(search.micro);
    return {
      verse: Number.isFinite(v) && v >= 1 ? Math.floor(v) : undefined,
      page: Number.isFinite(p) && p >= 1 ? Math.floor(p) : undefined,
      micro: m === 1 ? 1 : undefined,
    };
  },
  head: ({ params }) => ({
    meta: [
      { title: `Surah ${params.number} — Noor` },
      { name: "description", content: `Read Surah ${params.number} in a Quran-style book layout with page-turn navigation.` },
    ],
  }),
  component: SurahPlayer,
});

function SurahPlayer() {
  const { number } = Route.useParams();
  const { verse, page, micro } = Route.useSearch();
  const navigate = useNavigate({ from: "/surah/$number" });
  const surahNum = parseInt(number, 10);
  const microMode = micro === 1;
  const [microPagesRead, setMicroPagesRead] = useState(() => typeof window === "undefined" ? 0 : todayPractice().verseKeys.length);
  const [showSheet, setShowSheet] = useState(false);

  const [data, setData] = useState<Awaited<ReturnType<typeof fetchSurahWithTranslation>> | null>(null);
  // Resolve an incoming verse reference to its reading section immediately.
  // Do not start at section one and overwrite the deep link before data loads.
  const [pageIdx, setPageIdx] = useState<number>(
    Math.max(0, (page ?? (verse ? Math.floor((verse - 1) / VERSES_PER_PAGE) + 1 : 1)) - 1),
  );
  const [activeVerse, setActiveVerse] = useState<number>(verse ?? 1);
  const [playing, setPlaying] = useState(false);
  const [reciter, setReciter] = useState<string>("ar.alafasy");
  const [globalLang, setGlobalLang] = useLanguage();
  const language: LanguageCode = globalLang as LanguageCode;
  const setLanguage = (l: LanguageCode) => setGlobalLang(l as LangCode);
  const [bookmarked, setBookmarked] = useState(false);
  const [voiceoverOn, setVoiceoverOn] = useState(true);
  const [ytOpen, setYtOpen] = useState(false);
  const [meaningOpen, setMeaningOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteLoadedKey, setNoteLoadedKey] = useState("");
  const [noteError, setNoteError] = useState("");

  const noteKey = `${surahNum}:${activeVerse}`;

  useEffect(() => {
    if (!meaningOpen) return;

    setNoteLoadedKey("");
    setNoteError("");

    try {
      const raw = localStorage.getItem("noor:v2:notes:v1");
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Invalid notes storage");
      }
      const notes = parsed as Record<string, unknown>;
      setNoteDraft(typeof notes[noteKey] === "string" ? notes[noteKey] : "");
    } catch {
      setNoteDraft("");
      setNoteError("Could not load your saved note. Editing is disabled to protect existing data.");
    }

    setNoteLoadedKey(noteKey);
  }, [meaningOpen, noteKey]);

  const updateVerseNote = (value: string) => {
    setNoteDraft(value);
    setNoteError("");

    try {
      const raw = localStorage.getItem("noor:v2:notes:v1");
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Invalid notes storage");
      }

      const notes = parsed as Record<string, unknown>;
      const updated = { ...notes };

      if (value.trim()) {
        updated[noteKey] = value;
      } else {
        delete updated[noteKey];
      }

      localStorage.setItem("noor:v2:notes:v1", JSON.stringify(updated));
      window.dispatchEvent(new Event("noor:notes-changed"));
    } catch {
      setNoteError(
        "Your change could not be saved. Keep this panel open and copy your note before leaving.",
      );
    }
  };
  const meaningButtonRef = useRef<HTMLButtonElement | null>(null);
  const meaningCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!meaningOpen) return;

    const previousFocus = document.activeElement;
    const frame = requestAnimationFrame(() => {
      meaningCloseRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMeaningOpen(false);
      }
      if (event.key !== "Tab") return;

      const dialog = meaningCloseRef.current?.closest('[role="dialog"]');
      const controls = dialog?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!controls?.length) return;

      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      } else {
        meaningButtonRef.current?.focus();
      }
    };
  }, [meaningOpen]);
  const [flipDir, setFlipDir] = useState<"next" | "prev" | null>(null);
  const [prevPageIdx, setPrevPageIdx] = useState<number | null>(null);
  const [wordIdx, setWordIdx] = useState<number>(-1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Load saved reciter from localStorage (language is global via useLanguage)
  useEffect(() => {
    try {
      const raw = localStorage.getItem("noor:settings");
      if (raw) {
        const s = JSON.parse(raw);
        if (s.reciter) setReciter(s.reciter);
      }
    } catch {}
  }, []);

  // Load Surah text + translation
  useEffect(() => {
    setData(null);
    fetchSurahWithTranslation(surahNum, language)
      .then((d) => {
        setData(d);
        track.surahOpened(surahNum, d?.name_en);
        try {
          if (localStorage.getItem("noor:autoplay") === "1") {
            localStorage.removeItem("noor:autoplay");
            setPageIdx(0);
            setActiveVerse(1);
            setPlaying(true);
          }
        } catch {}
      })
      .catch((e) => { console.error("[surah] fetch failed", e); toast.error("Failed to load Surah"); });
  }, [surahNum, language]);

  // Pages: chunk ayahs into fixed-size pages
  const pages = useMemo(() => {
    const ayahs = data?.ayahs ?? [];
    const out: typeof ayahs[] = [];
    for (let i = 0; i < ayahs.length; i += VERSES_PER_PAGE) {
      out.push(ayahs.slice(i, i + VERSES_PER_PAGE));
    }
    return out;
  }, [data]);

  const totalPages = pages.length;

  // If a saved verse was passed in search, jump to its page once data loads
  useEffect(() => {
    if (!data || !verse) return;
    const idx = Math.max(0, Math.floor((verse - 1) / VERSES_PER_PAGE));
    setPageIdx(idx);
    setActiveVerse(verse);
  }, [data, verse]);

  // Keep active verse pointing to the first verse of the page when changing pages
  useEffect(() => {
    const pageAyahs = pages[pageIdx];
    if (!pageAyahs || pageAyahs.length === 0) return;
    if (playing) return;
    if (!pageAyahs.find((a) => a.numberInSurah === activeVerse)) {
      setActiveVerse(pageAyahs[0].numberInSurah);
    }
  }, [activeVerse, pageIdx, pages, playing]);

  const turnToPage = useCallback((nextIdx: number, dir: "next" | "prev", verseToPlay?: number) => {
    if (!pages[nextIdx] || nextIdx === pageIdx || flipDir) return;
    setPrevPageIdx(pageIdx);
    setFlipDir(dir);
    setPageIdx(nextIdx);
    setActiveVerse(verseToPlay ?? pages[nextIdx][0].numberInSurah);
  }, [flipDir, pageIdx, pages]);

  // Bookmark check (local-only, no sign-in)
  useEffect(() => {
    try {
      const raw = localStorage.getItem("noor:bookmarks");
      const list: Array<{ surah: number; verse: number }> = raw ? JSON.parse(raw) : [];
      setBookmarked(list.some((b) => b.surah === surahNum && b.verse === activeVerse));
    } catch { setBookmarked(false); }
  }, [surahNum, activeVerse]);

  const ayah = useMemo(() => data?.ayahs.find((a) => a.numberInSurah === activeVerse), [data, activeVerse]);
  const translation = useMemo(
    () => data?.translations.find((t) => t.numberInSurah === activeVerse),
    [data, activeVerse],
  );

  // Sequenced playback + per-word highlight via linear progress
  useEffect(() => {
    if (!ayah) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const audio = audioRef.current;

    let cancelled = false;
    const ttsRef: { current: HTMLAudioElement | null } = { current: null };
    const wordCount = (ayah.text.trim().split(/\s+/).length) || 1;
    setWordIdx(playing ? 0 : -1);

    const onTime = () => {
      if (!audio.duration || !isFinite(audio.duration)) return;
      const p = Math.min(0.999, Math.max(0, audio.currentTime / audio.duration));
      setWordIdx(Math.min(wordCount - 1, Math.floor(p * wordCount)));
    };

    const advance = () => {
      if (cancelled || !data) return;
      setWordIdx(-1);
      if (activeVerse >= data.ayahs.length) {
        // End of surah — auto-proceed to next surah if available
        if (surahNum < 114) {
          try { localStorage.setItem("noor:autoplay", "1"); } catch {}
          setPlaying(false);
          toast.success(`Starting Surah ${surahNum + 1}`);
          navigate({ to: "/surah/$number", params: { number: String(surahNum + 1) }, search: { verse: 1, page: 1 } });
        } else {
          setPlaying(false);
          toast.success("You have completed the Quran 🌙");
        }
        return;
      }

      const nextVerse = activeVerse + 1;
      const nextPageIdx = pages.findIndex((pageAyahs) => pageAyahs.some((a) => a.numberInSurah === nextVerse));
      if (nextPageIdx >= 0 && nextPageIdx !== pageIdx) turnToPage(nextPageIdx, "next", nextVerse);
      else setActiveVerse(nextVerse);
    };
    const playTranslationThenAdvance = () => {
      setWordIdx(-1);
      if (!voiceoverOn || !translation?.text) { advance(); return; }
      const url = translationAudioUrl(language, surahNum, activeVerse);
      if (!url) { advance(); return; }
      const tts = new Audio(url);
      ttsRef.current = tts;
      tts.onended = advance;
      tts.onerror = advance;
      tts.play().catch(advance);
    };

    audio.src = ayahAudioUrl(ayah.number, reciter);
    audio.onended = playTranslationThenAdvance;
    audio.ontimeupdate = onTime;
    if (playing) audio.play().catch(() => setPlaying(false));
    else { audio.pause(); setWordIdx(-1); }

    return () => {
      cancelled = true;
      audio.pause();
      audio.ontimeupdate = null;
      if (ttsRef.current) ttsRef.current.pause();
    };
  }, [ayah, reciter, playing, data, activeVerse, translation?.text, voiceoverOn, language, surahNum, pages, pageIdx, turnToPage]);

  // Persist last page to localStorage so the home tab can offer "Continue reading"
  useEffect(() => {
    if (!data) return;
    try {
      const payload = {
        surah: surahNum,
        page: pageIdx + 1,
        verse: activeVerse,
        surahName: data.name_en ?? `Surah ${surahNum}`,
        ts: Date.now(),
      };
      localStorage.setItem("noor:lastPage", JSON.stringify(payload));
    } catch {}
  }, [data, surahNum, pageIdx, activeVerse]);

  // Sync URL with current page + verse (preserve micro flag)
  useEffect(() => {
    // Wait until the requested verse and its reading section are loaded.
    // Otherwise initial state can replace a saved-verse URL prematurely.
    if (!data || !pages[pageIdx]) return;
    if (!pages[pageIdx].some((ayah) => ayah.numberInSurah === activeVerse)) return;
    navigate({
      search: (prev: SurahSearch) => ({
        ...prev,
        verse: activeVerse,
        page: pageIdx + 1,
      }),
      replace: true,
    });
  }, [data, activeVerse, pageIdx, pages, navigate]);


  // Save cursor + notify when leaving in micro mode
  useEffect(() => {
    return () => {
      if (microMode) {
        void saveCursor(surahNum, activeVerse);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [microMode]);

  const goPage = (delta: number) => {
    const next = Math.max(0, Math.min(totalPages - 1, pageIdx + delta));
    if (next === pageIdx) return;

    if (microMode && delta > 0) {
      // The count only increases for distinct verses actually encountered. No dwell-time gate.
      const current = pages[pageIdx] ?? [];
      const outcome = recordPracticeSegment(surahNum, current.map((a) => a.numberInSurah));
      setMicroPagesRead(outcome.todayCount);
      if (outcome.newVerses > 0 && outcome.justCompleted) {
        setPlaying(false);
        setShowSheet(true);
        return;
      }
    }

    setPlaying(false);
    turnToPage(next, delta > 0 ? "next" : "prev");
  };


  const toggleBookmark = () => {
    try {
      const raw = localStorage.getItem("noor:bookmarks");
      const list: Array<{ surah: number; verse: number; page: number; surahName?: string; ts: number }> =
        raw ? JSON.parse(raw) : [];
      const exists = list.some((b) => b.surah === surahNum && b.verse === activeVerse);
      const next = exists
        ? list.filter((b) => !(b.surah === surahNum && b.verse === activeVerse))
        : [
            { surah: surahNum, verse: activeVerse, page: pageIdx + 1, surahName: data?.name_en ?? `Surah ${surahNum}`, ts: Date.now() },
            ...list,
          ];
      localStorage.setItem("noor:bookmarks", JSON.stringify(next));
      setBookmarked(!exists);
      if (exists) track.bookmarkRemoved(surahNum, activeVerse);
      else track.bookmarkAdded(surahNum, activeVerse);
      toast.success(exists ? "Section bookmark removed" : "Section saved");
      // Saving a page also updates "Continue reading" anchor
      if (!exists && data) {
        localStorage.setItem("noor:lastPage", JSON.stringify({
          surah: surahNum, page: pageIdx + 1, verse: activeVerse,
          surahName: data.name_en ?? `Surah ${surahNum}`,
          ts: Date.now(),
        }));
      }
    } catch {
      toast.error("Could not save bookmark");
    }
  };

  const currentPageAyahs = pages[pageIdx] ?? [];
  const prevPageAyahs = prevPageIdx != null ? (pages[prevPageIdx] ?? []) : [];

  const renderPageContent = (idx: number, ayahs: typeof currentPageAyahs) => {
    // Three-ayah reading groups are NOT standard Mushaf pages.
    return (
    <>
      <div className="px-4 sm:px-7 pt-4 pb-2 text-center shrink-0">
        {idx === 0 && (
          <div className="mb-3">
            <p className="text-[10px] uppercase tracking-[0.3em] opacity-60">Surah {surahNum}</p>
            <p className="arabic text-3xl sm:text-4xl gold-text leading-tight mt-0.5">{data?.name_ar ?? ""}</p>
            <p className="text-sm sm:text-base font-semibold mt-0.5" style={{ color: "oklch(0.35 0.10 60)" }}>
              {data ? localizedSurahMeaning(surahNum, globalLang, data.name_en ?? "") : ""}
            </p>
            <p className="text-[10px] opacity-60 mt-0.5">{data?.ayahs.length ?? 0} verses</p>
          </div>
        )}
        {idx === 0 && surahNum !== 1 && surahNum !== 9 && (
          <p className="arabic text-xl sm:text-2xl mb-2" style={{ color: "oklch(0.35 0.10 60)" }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
        )}
        <div className="flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.25em] opacity-70">
          <span className="page-divider h-px flex-1" />
          <span>Reading section {idx + 1}/{totalPages} · verses {ayahs[0]?.numberInSurah}–{ayahs[ayahs.length - 1]?.numberInSurah}</span>
          <span className="page-divider h-px flex-1" />
        </div>
      </div>
      <div className="px-4 sm:px-7 pb-16 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-6 sm:gap-7">
        {ayahs.map((a) => {
          const tr = data!.translations.find((t) => t.numberInSurah === a.numberInSurah);
          const isActive = a.numberInSurah === activeVerse && idx === pageIdx;
          const words = a.text.split(/\s+/).filter(Boolean);
          return (
            <div
              key={a.numberInSurah}
              onClick={() => { if (idx !== pageIdx) return; setActiveVerse(a.numberInSurah); setPlaying(true); }}
              className={`group cursor-pointer rounded-lg px-3 py-4 shrink-0 transition-colors ${isActive ? "bg-amber-500/15 ring-1 ring-amber-600/30" : "hover:bg-amber-500/10"}`}
            >
              <p className="arabic quran-verse-arabic text-right" dir="rtl">
                <span className="inline-flex items-center justify-center align-middle h-7 w-7 sm:h-8 sm:w-8 mx-1 rounded-full text-[11px] sm:text-xs font-bold verse-num">
                  {a.numberInSurah}
                </span>
                {words.map((w, i) => {
                  const highlight = isActive && playing && i === wordIdx;
                  return (
                    <span key={i} className={highlight ? "word-active" : "word"}>
                      {w}{i < words.length - 1 ? " " : ""}
                    </span>
                  );
                })}
              </p>
              {tr?.text && (
                <p className="ayah-translation text-[clamp(0.95rem,2vh,1.125rem)] leading-relaxed mt-3">
                  {tr.text}
                </p>
              )}
              {tr?.text && (
                <p className="mt-2 text-xs leading-relaxed text-amber-950/70">
                  Translation: {data!.translationName} ({data!.translationEdition})
                  {data!.translationFallback
                    ? " · Requested edition unavailable; another edition was used."
                    : ""}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {/* Per-page bookmark button — visible inside the page */}
      <button
        onClick={(e) => { e.stopPropagation(); if (idx === pageIdx) toggleBookmark(); }}
        className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border shadow-sm bg-white/70 backdrop-blur border-amber-700/30 text-amber-900 hover:bg-amber-100 transition-colors"
        aria-label="Save this page"
      >
        {bookmarked && idx === pageIdx
          ? <><BookmarkCheck className="h-4 w-4 text-amber-700" /> Saved</>
          : <><Bookmark className="h-4 w-4" /> Save section</>}
      </button>
    </>
    );
  };

  return (
    <div className="fixed inset-0 overflow-hidden flex flex-col bg-gradient-to-br from-background via-background to-accent/10">
      {/* Header */}
      <header className="relative z-20 flex items-center justify-between p-3 border-b border-border/50 bg-background/80 backdrop-blur">
        <Link to="/quran" className="rounded-full bg-card/70 backdrop-blur p-2 border border-border shrink-0">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="text-center min-w-0 flex-1 px-2 hidden sm:block">
          <p className="text-[10px] uppercase tracking-widest text-primary/80 truncate">Surah {surahNum} · {data ? localizedSurahMeaning(surahNum, globalLang, data.name_en ?? "...") : "..."}</p>
          <p className="arabic text-base sm:text-lg gold-text truncate">{data?.name_ar ?? "..."}</p>
        </div>
        <button onClick={toggleBookmark} className="rounded-full bg-card/70 backdrop-blur p-2 border border-border shrink-0" aria-label="Save section">
          {bookmarked ? <BookmarkCheck className="h-5 w-5 text-primary" /> : <Bookmark className="h-5 w-5" />}
        </button>
      </header>

      {/* Book stage */}
      <div className="book-stage relative z-10 flex-1 overflow-hidden flex items-stretch justify-center px-2 sm:px-6 py-3">
        {!data && (
          <div className="absolute inset-0 grid place-items-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {data && (
          <div className="relative w-full max-w-2xl h-full">
            {/* Incoming page (always rendered) */}
            <div
              key={`page-${surahNum}-${pageIdx}`}
              className={`mushaf-page parchment relative w-full rounded-xl overflow-hidden h-full flex flex-col ${flipDir ? "page-rise" : "fade-in"}`}
            >
              {renderPageContent(pageIdx, currentPageAyahs)}
            </div>

            {/* Outgoing page overlay during flip */}
            {flipDir && prevPageIdx != null && (
              <div
                key={`flip-${prevPageIdx}-${flipDir}`}
                className={`mushaf-page parchment page-flip-layer rounded-xl overflow-hidden ${flipDir === "next" ? "page-flip-next" : "page-flip-prev"}`}
                onAnimationEnd={() => { setFlipDir(null); setPrevPageIdx(null); }}
              >
                {renderPageContent(prevPageIdx, prevPageAyahs)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Page-turn controls — RTL Quran: Next section is on the left, Previous on the right */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3 py-2 bg-background/80 backdrop-blur border-t border-border/50">
        <button
          onClick={() => goPage(1)}
          disabled={pageIdx >= totalPages - 1}
          className="flex items-center gap-1.5 rounded-full bg-card/80 backdrop-blur px-3 py-2 border border-border disabled:opacity-30 text-sm"
        >
          <ChevronLeft className="h-4 w-4" /> Next section
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="rounded-full bg-gradient-to-br from-primary to-primary-glow text-primary-foreground p-3 glow-shadow"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
          </button>
        </div>

        <button
          onClick={() => goPage(-1)}
          disabled={pageIdx <= 0}
          className="flex items-center gap-1.5 rounded-full bg-card/80 backdrop-blur px-3 py-2 border border-border disabled:opacity-30 text-sm"
        >
          Previous section <ChevronRight className="h-4 w-4" />
        </button>
      </div>


      {/* Selected verse meaning and translation provenance */}
      <div className="relative z-20 border-t border-border/30 bg-background/80 px-4 py-2">
        <button
          type="button"
          ref={meaningButtonRef}
          onClick={() => setMeaningOpen(true)}
          disabled={!data}
          className="flex min-h-12 w-full items-center justify-between rounded-xl border border-primary/30 bg-card px-4 text-sm font-semibold text-primary disabled:opacity-50"
          aria-label={`View meaning and translation source for verse ${activeVerse}`}
        >
          <span>Meaning &amp; source · {surahNum}:{activeVerse}</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>

      {/* Quran text size — stored on this device */}
      {/* Secondary controls */}
      <div className="relative z-20 flex items-center gap-2 px-3 pb-3 pt-1 bg-background/80 backdrop-blur">
        <span className="text-[10px] text-muted-foreground shrink-0">V {activeVerse}/{data?.ayahs.length ?? 0}</span>
        <select
          value={reciter}
          onChange={(e) => setReciter(e.target.value)}
          className="flex-1 min-w-0 bg-card/70 backdrop-blur border border-border rounded px-2 py-1 text-[11px]"
        >
          {RECITERS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          className="flex-1 min-w-0 bg-card/70 backdrop-blur border border-border rounded px-2 py-1 text-[11px]"
        >
          {TRANSLATION_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
        {hasTranslationAudio(language) ? (
          <button
            onClick={() => setVoiceoverOn((v) => !v)}
            title={voiceoverOn ? "Mute translation voiceover" : "Enable translation voiceover"}
            className="rounded bg-card/70 backdrop-blur border border-border p-1.5 shrink-0"
          >
            {voiceoverOn ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
          </button>
        ) : (
          <span
            className="rounded border border-border/60 p-1.5 shrink-0 opacity-40"
            title="Translation audio not available in this language"
          >
            <VolumeX className="h-4 w-4" />
          </span>
        )}
        <button
          onClick={() => setYtOpen(true)}
          title="Watch full surah"
          className="rounded bg-card/70 backdrop-blur border border-border p-1.5 shrink-0"
        >
          <Youtube className="h-4 w-4 text-red-500" />
        </button>
      </div>

      {ytOpen && (
        <div className="fixed inset-0 z-[60] bg-black/95 backdrop-blur-md flex flex-col">
          <div className="flex items-center justify-between p-3 border-b border-border bg-background">
            <p className="text-sm font-medium truncate">Surah {data ? localizedSurahMeaning(surahNum, globalLang, data.name_en ?? String(surahNum)) : surahNum} — Mishary Alafasy</p>
            <button onClick={() => setYtOpen(false)} className="rounded-full bg-card border border-border px-3 py-1 text-xs shrink-0">Close</button>
          </div>
          <div className="flex-1 w-full">
            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/videoseries?list=PLOtPOkjqhbM3VfTZ8KV6WWSuTtUKB8rFr&index=${surahNum}&autoplay=1`}
              title={`Surah ${surahNum} — full recitation`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {microMode && (
        <div className="absolute top-14 inset-x-0 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto rounded-full bg-primary/15 border border-primary/30 backdrop-blur px-3 py-1 text-[11px] text-primary font-semibold shadow">
            Today: {microPagesRead}/{getDailyGoal()} verses
            <span className="ml-2 inline-block w-16 align-middle h-1 rounded-full bg-primary/20 overflow-hidden">
              <span
                className="block h-full bg-primary transition-all duration-500"
                style={{ width: `${(microPagesRead / getDailyGoal()) * 100}%` }}
              />
            </span>
          </div>
        </div>
      )}

      {meaningOpen && data && (
        <div
          className="fixed inset-0 z-[65] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-5"
          role="presentation"
          onClick={() => setMeaningOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Meaning and translation source for verse ${surahNum}:${activeVerse}`}
            className="flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-border bg-background text-foreground shadow-2xl sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Meaning &amp; source
                </p>
                <h2 className="mt-1 font-display-serif text-xl">
                  Quran {surahNum}:{activeVerse}
                </h2>
              </div>
              <button
                ref={meaningCloseRef}
                type="button"
                onClick={() => setMeaningOpen(false)}
                className="min-h-12 rounded-xl border border-border px-4 text-sm font-semibold"
              >
                Close
              </button>
            </header>

            <div className="overflow-y-auto overscroll-contain px-5 py-6">
              {(() => {
                const verseData = data.ayahs.find(
                  (ayah) => ayah.numberInSurah === activeVerse,
                );
                const translated = data.translations.find(
                  (ayah) => ayah.numberInSurah === activeVerse,
                );

                return (
                  <>
                    {verseData && (
                      <p
                        dir="rtl"
                        className="arabic text-right leading-[2.1]"
                        style={{ fontSize: "32px" }}
                      >
                        {verseData.text}
                      </p>
                    )}

                    <div className="my-5 border-t border-border" />

                    <h3 className="text-sm font-semibold">Translation</h3>
                    <p className="mt-3 text-base leading-relaxed">
                      {translated?.text || "Translation unavailable for this verse."}
                    </p>

                    <div className="mt-5 rounded-2xl border border-border bg-card p-4">
                      <p className="text-sm font-semibold">Translation source</p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {data.translationName}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Edition: {data.translationEdition} · Language: {data.translationLanguage}
                      </p>
                      {data.translationFallback && (
                        <p className="mt-2 text-sm text-amber-600">
                          The requested translation edition was unavailable.
                          This passage uses a different edition.
                        </p>
                      )}
                    </div>

                    <div className="mt-6 border-t border-border pt-5">
                      <label
                        htmlFor="noor-private-verse-note"
                        className="block text-sm font-semibold"
                      >
                        My reflection
                      </label>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        Your personal note for Quran {surahNum}:{activeVerse}.
                        Saved on this device as you type. Not shared or cloud-backed up.
                      </p>
                      <textarea
                        id="noor-private-verse-note"
                        value={noteLoadedKey === noteKey ? noteDraft : ""}
                        onChange={(event) => updateVerseNote(event.target.value)}
                        disabled={noteLoadedKey !== noteKey || Boolean(noteError && noteError.startsWith("Could not load"))}
                        placeholder="What would you like to remember?"
                        rows={5}
                        maxLength={10000}
                        className="mt-3 min-h-32 w-full resize-y rounded-2xl border border-border bg-card p-4 text-base leading-relaxed text-foreground placeholder:text-muted-foreground"
                      />
                      {noteError ? (
                        <p role="alert" className="mt-2 text-sm text-destructive">
                          {noteError}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {noteDraft ? "Saved locally as you type." : "Only you can see this note in Noor on this device."}
                        </p>
                      )}
                    </div>

                    <div className="mt-6 border-t border-border pt-5">
                      <h3 className="text-sm font-semibold">Tafsir / commentary</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        Reviewed scholarly commentary is not yet available
                        for this verse in Noor. The translation above is
                        not a substitute for tafsir.
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
          </section>
        </div>
      )}

      <ContinueSheet
        open={showSheet}
        onEnd={() => {
          setShowSheet(false);
          void saveCursor(surahNum, activeVerse);
          navigate({ to: "/today" });
        }}
        onContinue={() => {
          setShowSheet(false);
          // Allow further page turns without re-gating; reset microPagesRead so target isn't retriggered.
          // Keep the real daily count; never fabricate a new session.
          const next = Math.min(totalPages - 1, pageIdx + 1);
          if (next !== pageIdx) turnToPage(next, "next");
        }}
      />
    </div>
  );
}

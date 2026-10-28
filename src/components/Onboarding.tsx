import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BookOpen, Heart, Headphones, Languages, ArrowRight, Check } from "lucide-react";
import {
  SUPPORTED_LANGUAGES,
  setLanguage,
  getLanguage,
  type LangCode,
} from "@/lib/language";
import { getDailyGoal, setDailyGoal } from "@/lib/noor-v2-practice";

const KEY = "noor:onboarded:v1";
const INTENTION_KEY = "noor:v2:intention";

type Intention = "read" | "understand" | "listen";

const intentions: {
  value: Intention;
  title: string;
  description: string;
  icon: typeof BookOpen;
}[] = [
  {
    value: "read",
    title: "Build a reading habit",
    description: "Return to a small Quran passage at your own pace.",
    icon: BookOpen,
  },
  {
    value: "understand",
    title: "Understand a little more",
    description: "Read translations and explore source-linked stories.",
    icon: Heart,
  },
  {
    value: "listen",
    title: "Make time to listen",
    description: "Begin with Quran recitation and follow along.",
    icon: Headphones,
  },
];

export function Onboarding() {
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);
  const [intention, setIntention] = useState<Intention>("read");
  const [lang, setLang] = useState<LangCode>("en");
  const [langTouched, setLangTouched] = useState(false);
  const [goal, setGoal] = useState(6);

  useEffect(() => {
    try {
      setShow(!localStorage.getItem(KEY));
      setLang(getLanguage());
      setGoal(getDailyGoal());
      const previous = localStorage.getItem(INTENTION_KEY);
      if (previous === "read" || previous === "understand" || previous === "listen") {
        setIntention(previous);
      }
    } catch {
      setShow(true);
    }
  }, []);

  if (!show) return null;

  const finish = () => {
    try {
      if (langTouched) setLanguage(lang);
      setDailyGoal(goal);
      localStorage.setItem(INTENTION_KEY, intention);
      localStorage.setItem(KEY, "1");
    } catch {
      // Stay in onboarding rather than claiming the preferences were saved.
      return;
    }
    setShow(false);
    void navigate({
      to: "/surah/$number",
      params: { number: "1" },
      search: { verse: 1, micro: 1 },
    });
  };

  const skip = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      return;
    }
    setShow(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+24px)]">
        <div className="flex items-center justify-between">
          <span className="text-xl font-semibold tracking-[0.12em] text-primary">noor</span>
          <button
            type="button"
            onClick={skip}
            className="min-h-12 rounded-xl px-4 text-sm text-muted-foreground"
          >
            Skip
          </button>
        </div>

        <div className="mt-10 flex gap-2" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className={`h-1.5 flex-1 rounded-full ${
                index <= step ? "bg-primary" : "bg-border"
              }`}
            />
          ))}
        </div>

        <div className="mt-12 flex-1">
          {step === 0 && (
            <section>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                A place to begin
              </p>
              <h1 className="mt-4 font-display-serif text-4xl leading-tight">
                What brings you to the Quran today?
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Choose what feels useful. You can explore everything in Noor.
              </p>
              <div className="mt-9 space-y-3">
                {intentions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setIntention(option.value)}
                      aria-pressed={intention === option.value}
                      className={`flex w-full items-start gap-4 rounded-2xl border p-5 text-left ${
                        intention === option.value
                          ? "border-primary bg-primary/10"
                          : "border-border bg-card"
                      }`}
                    >
                      <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
                      <span className="flex-1">
                        <span className="block text-base font-semibold">
                          {option.title}
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                      {intention === option.value && <Check className="h-5 w-5 text-primary" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {step === 1 && (
            <section>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                <Languages className="h-4 w-4" />
                Your language
              </p>
              <h1 className="mt-4 font-display-serif text-4xl">
                Read in a language you understand.
              </h1>
              <p className="mt-4 text-base text-muted-foreground">
                You can change your language later in settings.
                Available translations and narration vary by language.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {SUPPORTED_LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setLang(item.code);
                      setLangTouched(true);
                    }}
                    aria-pressed={lang === item.code}
                    className={`min-h-16 rounded-2xl border p-3 text-left ${
                      lang === item.code
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card"
                    }`}
                  >
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="block text-xs text-muted-foreground">{item.native}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 2 && (
            <section>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                A gentle daily goal
              </p>
              <h1 className="mt-4 font-display-serif text-4xl">
                Start small. Return when you can.
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Choose a target for distinct verses visited. It is not a measure
                of faith or time spent reading.
              </p>
              <div className="mt-9 grid grid-cols-2 gap-3">
                {[3, 6, 9, 12].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGoal(value)}
                    aria-pressed={goal === value}
                    className={`min-h-24 rounded-2xl border p-4 text-left ${
                      goal === value
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card"
                    }`}
                  >
                    <span className="block text-3xl font-semibold">{value}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      verses visited
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-5 text-sm text-muted-foreground">
                No reminders, account, or permissions required to begin.
              </p>
            </section>
          )}
        </div>

        <div className="mt-10 flex items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="min-h-14 rounded-2xl border border-border px-5 font-medium"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => step < 2 ? setStep(step + 1) : finish()}
            className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 font-semibold text-primary-foreground"
          >
            {step === 2 ? "Start reading" : "Continue"}
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

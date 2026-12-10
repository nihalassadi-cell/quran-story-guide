import { createFileRoute, Link } from "@tanstack/react-router";
import noorLogo from "@/assets/noor-logo.png.asset.json";

const SUPPORT_EMAIL = "mailme.noorguides@gmail.com";

const SUPPORT_CSS = `
.noor-support { --deep:#07271d; --deep-2:#0b3527; --line:rgba(232,200,116,.22); --gold:#e8c874; --gold-soft:#f4e3b8; --cream:#f7f2e4; --muted:rgba(247,242,228,.72); position:relative; isolation:isolate; min-height:100vh; overflow:hidden; background:var(--deep); color:var(--cream); font-family:"Outfit",sans-serif; }
.noor-support * { box-sizing:border-box; }
.noor-support-backdrop { position:fixed; inset:0; z-index:-1; pointer-events:none; background:radial-gradient(1200px 700px at 15% -10%, rgba(30,94,70,.55), transparent 60%), radial-gradient(900px 600px at 100% 110%, rgba(16,66,50,.6), transparent 60%), linear-gradient(160deg, #07271d 0%, #0b3527 55%, #051d16 100%); }
.noor-support-shell { width:min(100% - 48px, 1040px); min-height:100vh; margin:0 auto; display:flex; flex-direction:column; }
.noor-support-header { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:28px 0; border-bottom:1px solid var(--line); }
.noor-support-brand { display:inline-flex; align-items:center; gap:12px; color:var(--cream); text-decoration:none; }
.noor-support-mark { width:44px; height:44px; flex:none; overflow:hidden; border:1px solid var(--line); border-radius:14px; }
.noor-support-mark img { width:100%; height:100%; object-fit:cover; display:block; }
.noor-support-wordmark { font-family:"Cormorant Garamond",serif; font-size:26px; font-weight:600; }
.noor-support-wordmark span { color:var(--gold); }
.noor-support-nav { color:var(--gold-soft); font-size:14px; text-underline-offset:4px; }
.noor-support-nav:focus-visible, .noor-support-email:focus-visible { outline:2px solid var(--gold); outline-offset:4px; }
.noor-support-main { width:min(100%, 720px); margin:auto; padding:72px 0 84px; text-align:center; }
.noor-support-kicker { color:var(--gold-soft); font-size:13px; letter-spacing:.16em; text-transform:uppercase; }
.noor-support-title { margin:16px 0 24px; color:var(--cream); font-family:"Cormorant Garamond",serif; font-size:52px; font-weight:600; line-height:1.08; }
.noor-support-copy { max-width:640px; margin:0 auto 16px; color:var(--muted); font-size:17px; font-weight:300; line-height:1.8; }
.noor-support-email { display:inline-block; margin-top:18px; padding:12px 0; color:var(--gold); font-size:18px; font-weight:500; text-decoration:underline; text-underline-offset:5px; }
.noor-support-footer { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:20px 0 28px; border-top:1px solid var(--line); color:rgba(247,242,228,.55); font-size:13px; }
.noor-support-footer a { color:var(--gold-soft); text-underline-offset:4px; }
@media (max-width:560px) { .noor-support-shell { width:min(100% - 36px, 1040px); } .noor-support-header { padding:20px 0; } .noor-support-main { padding:64px 0 72px; } .noor-support-title { font-size:42px; } .noor-support-copy { font-size:16px; } .noor-support-footer { align-items:flex-start; flex-direction:column; } }
`;

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Noor Support" },
      { name: "description", content: "Contact Noor Support for app issues, questions, feedback, or feature requests." },
      { property: "og:title", content: "Noor Support" },
      { property: "og:description", content: "Contact Noor Support for app issues, questions, feedback, or feature requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href: "https://quran-story-guide.lovable.app/support" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Outfit:wght@300;400;500;600&display=swap" },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  return (
    <main className="noor-support">
      <style>{SUPPORT_CSS}</style>
      <div className="noor-support-backdrop" />
      <div className="noor-support-shell">
        <header className="noor-support-header">
          <Link to="/" className="noor-support-brand" aria-label="Noor home">
            <span className="noor-support-mark"><img src={noorLogo.url} alt="Noor app logo" /></span>
            <span className="noor-support-wordmark">N<span>oo</span>r</span>
          </Link>
          <Link to="/privacy" className="noor-support-nav">Privacy Policy</Link>
        </header>

        <section className="noor-support-main" aria-labelledby="noor-support-title">
          <p className="noor-support-kicker">Noor Support</p>
          <h1 className="noor-support-title" id="noor-support-title">Noor Support</h1>
          <p className="noor-support-copy">Need help with Noor? Email us for app issues, questions, feedback, or feature requests.</p>
          <p className="noor-support-copy">For a bug, include your device model, Noor app version, and what happened.</p>
          <p className="noor-support-copy">Please don’t send passwords or sensitive information.</p>
          <a className="noor-support-email" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </section>

        <footer className="noor-support-footer">
          <span>Noor – The Quran App · Read, Reflect &amp; Remember</span>
          <Link to="/privacy">Privacy Policy</Link>
        </footer>
      </div>
    </main>
  );
}
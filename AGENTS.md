# Noor — Project Rules

- The public Noor website uses `/` for its landing page and `/support`, `/privacy`, and `/terms` for public information pages; app-only pages stay native-only so website updates preserve the installed app without exposing app screens on the website.
- The Android app on Google Play is built separately via Capacitor from this repo; if rebuilt after the removal, it opens the landing page too. The user is aware.
- The user's brand logo is the uploaded ornate Quran-crescent icon (`src/assets/noor-logo.png.asset.json`); favicon and launcher icons use the same artwork.
- Use `bun`/`bunx` (never npm) for installs and scripts.
- Lovable Cloud (Supabase) backend still exists with reading-progress/story data, but no frontend uses it now; keep backend tables/functions untouched unless asked.
- Narration/voice convention (if audio work returns): single voice "Brian".

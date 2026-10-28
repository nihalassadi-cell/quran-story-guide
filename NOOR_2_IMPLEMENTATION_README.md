# Noor 2.0 source implementation candidate — NOT production-ready

This package is a SOURCE CODE CANDIDATE built from the user-supplied app archive. It is not a deployed build and must not be represented as the full 22-feature PRD implementation.

## Implemented in this candidate
- Corrected the confirmed 94:5 Arabic/reference mismatch in the `today.ts` entry (other content requires editorial validation).
- Removed fictitious `Quran N/total` physical-page labels and reworded the three-verse UI as reading sections.
- Removed the 20-second forward-turn gate in micro mode.
- Added distinct-ayah, per-local-day practice ledger and user-selectable 3/6/9/12 verse goals, without rewriting legacy page counts.
- Added a simplified daily call-to-action in Today and an accessible `Begin Again` reference-only seven-session navigation path.
- Added best-effort Cache API fallback for previously viewed Quran text, but NOT offline Android cold startup.

## NOT COMPLETE / release blockers
- No native offline cold-launch bundle or verified Arabic/translation licensing; the Capacitor shell still points at a hosted URL.
- No safe multi-device / guest-to-account synchronization for the new practice ledger. This ledger is browser-local and may be lost if browser storage is cleared.
- No vetted tafsir, source drawer, scholarly-reviewed journey narratives, Arabic corpus-wide content validation, story attribution audit, optional notes, or complete redesigned audio system.
- No proof of Android/browser UI acceptance, performance, analytics instrumentation, working network providers or observed retention.
- Current source still uses its previous signed-in legacy `reading_sessions` and streak APIs elsewhere; those are NOT migrated.
- Journey passages are editorial candidates, not approved explanatory content.

## Before release
1. Review all manually authored sacred content against authoritative source references.
2. Verify database migrations, accounts, progress import rules and an idempotent server session event contract before turning on cross-device syncing.
3. Implement a native offline bootstrap architecture and run airplane-mode cold-start tests on real Android devices.
4. Test route generation, reading flow, permissions, RTL, TalkBack and local timezone rollover.
5. Verify availability/rights and fallback behavior for every language and reciter in scope.

This candidate does not mutate production. The .env file and native local credential JSON files were excluded from the release archive.

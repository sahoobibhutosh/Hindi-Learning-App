# Validation and coverage

## Build status

The Gradle release build succeeds with access to the official React Native artifact host, `repo.reactnative.dev`. The signed APK built for arm64-v8a and x86_64 passed APK signature and 16 KB ZIP alignment checks. The packaged manifest omits Internet permission, and the package contains its Hermes bundle.

A fresh Android 14 emulator installed and launched the release with airplane mode on and Wi-Fi and mobile data off. The test completed onboarding, passed the first lesson with five correct answers and three stars, and confirmed that 107 XP persisted after force-stopping and relaunching the app. The native audio and TalkBack checks still need a device pass.

## Automated checks

- TypeScript, ESLint, and the curriculum integrity validator pass.
- 40 Jest tests cover agreement, deterministic question selection, answer normalization, spaced review, streaks, transaction idempotency, session persistence, backup round-trip, and representative React Native UI interactions.
- The database tests use real SQLite via a test adapter for Expo's calls. React Native UI tests use the Jest renderer.
- `scripts/smoke-android.sh` checks the signature, application ID and permissions on a built APK and installs and launches it on a connected device already in airplane mode. Run a manual first-launch lesson with Wi-Fi off, switch among the three scripts, use backup/restore, deny microphone permission, and check voice-pack fallback for a complete device pass.

## Curriculum

Run `npm run validate:curriculum` for current counts. It checks stable IDs, reference integrity, branch and story answers, full lesson question counts, and each generated question's accepted answer. Linguistic review by a professional is pending.

| Category | Bundled | Brief target |
| --- | ---: | ---: |
| Nouns | 234 | 500 |
| Adjectives | 26 | 100 |
| Verbs | 20 | 100 |
| Curated ending exceptions | 18 | 50 |
| Loanwords | 38 | 50 |
| Vocabulary context examples | 606 | 1,500 |
| Conversational phrases | 30 | 300 |
| Grammar rule explanations | 16 | 80 |
| Dialogues | 5 | 50 |
| Stories | 4 | 30 |
| Generated exercise records | 4,485 | 3,000 |
| Lessons | 100 | 100 |
| Units | 20 | 20 |

The engine uses a smaller set of reusable construction families than the requested 100 separately validated templates. The records contain 4,149 distinct prompt-and-answer combinations. The practice tab exposes 30 activities with shared exercise mechanics. In the current source, advanced game options, full native pronunciation validation, extensive per-skill analytics, optional sounds, virtual coins and unlockable themes are incomplete. Plural oblique forms are included for the subset with explicitly curated forms. Session duration is an estimate capped at 15 minutes per session. Teaching content uses standard contemporary Hindi, with variation flagged on selected nouns.

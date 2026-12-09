# Validation and coverage

## Build status

The Android Gradle release build did not finish in the current cloud environment. Maven Central redirected React Native 0.88.2's release AAR to `repo.reactnative.dev`, and the cloud proxy returned HTTP 403. A source-build attempt also encountered a blocked Boost download and a native dependency that still tried to fetch the AAR. The environment draft includes the React Native artifact host under restricted access. The running instance still enforces its previous policy.

Expo Prebuild generated the Android project and release configuration. The Android JavaScript export produced a Hermes bundle and local assets. The generated application manifest includes the removal rule for Internet permission and disables Android backup. That is a configuration inspection. The final packaged manifest, APK installation, native speech, notifications, TalkBack, and behavior on a physical device remain unverified.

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

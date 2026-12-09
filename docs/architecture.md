# Architecture and design

## App

Expo Prebuild generates the Android project from `app.config.js` and the plugins in `plugins/`. The React Native app uses React Navigation for five bottom tabs, Zustand for the in-memory view of SQLite, and bundled Fraunces, DM Sans, and illustration assets. Android supplies its Devanagari font. Reanimated handles progress and feedback transitions, Gesture Handler supports flashcard swipes, and React Native SVG renders graphics and the activity chart.

The visual system uses a warm paper background, pine-green actions, and an original Indian ring-necked parakeet. Script rendering supports Devanagari, Romanized Hindi, or both. The layout uses large touch targets, text labels for gender, and buttons for gesture-driven activities. System theme, reduced motion, and text scale settings apply in the app.

## Learning data

- `assets/curriculum/` contains bundled nouns, adjective and verb forms, units, conversational phrases, dialogues, and stories.
- `src/grammar/engine.ts` selects explicit forms using number, gender and case. Its token structure carries agreement controller indices and explanations for Sentence X-Ray.
- `src/grammar/exercises.ts` uses curated verb-object links and adjective contexts to generate questions locally. `sessions.ts` selects questions for lessons, skill practice, and review.
- `src/db/storage.ts` separates immutable curriculum indexes and mutable learner records. SQLite uses WAL, schema and curriculum versions, transactional writes, and per-attempt and reward keys for idempotence.
- `src/db/progress.ts` schedules review using an SM-2-inspired rule. Again returns a card in ten minutes, first correct reviews in one day, and Easy can start at three days. Later intervals grow with an ease factor and Hard uses smaller increments. Adaptive practice gives priority to due and weak items before sampling familiar and new material.
- Backup and restore use the Android file chooser, validated versioned JSON, and a transaction on restore. The manifest disables Android cloud backup.

## Native speech and notifications

`modules/hindi-speech/` is a local Kotlin Expo module. Its TTS code selects Hindi voices that advertise no network requirement. Recognition uses Android's explicit on-device recognizer and checks installed Hindi support when the system supplies that API. It never falls back to the network recognizer. The speaking screen offers in-app recording and playback when recognition is unavailable. Recognition compares transcripts with the expected text and produces no phoneme scores.

Daily reminders use local Android notifications. No push token is provisioned. The generated Android manifest removes Internet permission for release, and the APK build script audits the packaged permission when the APK is available.

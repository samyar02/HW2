# Leitner Box

A Persian RTL flashcard app for spaced repetition. Create decks and ordinary or cloze cards, study due cards, and search questions and answers across decks. The app runs entirely in the browser.

**Stack:** React, strict TypeScript, Vite, pnpm, and CSS. Tests use Vitest and React Testing Library.

## Run locally

Use Node.js 24 and pnpm 11.25.0. The submission was verified with Node.js 24.11.1.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite.

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm test --maxWorkers=2
pnpm build
```

The production build is written to `dist/`.

## Study and bonus features

- Study a deck's due cards oldest first. Normal study reveals the answer before grading. Timed study gives each displayed card 15 seconds, with a warning in the final five seconds. A timeout counts as incorrect. Reload restores the unfinished session and gives the current timed card a fresh timer.
- **Minute mode:** In **تنظیمات → فاصلهٔ مرور**, choose **دقیقه (حالت آزمایشی)**. The box intervals are 1, 2, 4, 8, and 16 in the selected unit. The next interval comes from the destination box. Changing the unit affects future grades. Existing review dates keep their timestamps.
- **Cloze cards:** Each `[[answer]]` creates an independent card. Editing surrounding text or moving an existing blank keeps that card's progress. A new blank or a changed answer starts in box 1 and is due immediately.
- **Bonuses:** Normal study supports one-step Undo/Redo. The restored progress is saved, and the history clears on reload or session end. The written quiz trims both answers before comparison, preserves case and internal whitespace, and shows mistakes alongside their correct answers. Practice leaves review progress intact.

## Storage and backups

Decks, cards, review dates, settings, one unfinished study session, and the latest study result are saved in LocalStorage for the current browser origin. If saved data is malformed, the recovery screen offers a download of the original value.

Use **تنظیمات → پشتیبان‌گیری و بازیابی** to export or import JSON. Backups contain decks, card progress, and cloze source links. Import validates the file before asking for confirmation. A successful import replaces the collection, clears the unfinished session and latest result, and keeps local review settings. Invalid or canceled imports preserve the current collection.

## Where to start

- `types.ts` defines the deck, card, cloze source, and study session models.
- `src/collection.ts`, `src/scheduling.ts`, and `src/study.ts` contain the core collection and review rules.
- `src/snapshot.ts` validates saved data. `src/storage.ts` owns browser storage access. `src/backup.ts` handles JSON backups.
- `src/App.tsx` connects the routes and saved state to the feature screens. Tests live next to the files they cover.

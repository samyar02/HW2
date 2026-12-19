# Leitner Box

A client-side flashcard app with a Persian RTL interface. It supports deck and card management, Leitner reviews, timed study, cloze cards, written practice, and JSON backups.

## Run locally

Use Node.js 24 and pnpm 11.25.0, the versions used for project verification.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. Study progress is saved in LocalStorage for that browser origin. Use **تنظیمات → پشتیبان‌گیری و بازیابی** to download a backup or restore a collection.

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm test --maxWorkers=2
pnpm build
```

The production build is written to `dist/`.

## Where to start

- `types.ts` defines the deck, card, cloze source, and study session models.
- `src/collection.ts`, `src/scheduling.ts`, and `src/study.ts` contain the core collection and review rules.
- `src/snapshot.ts` validates saved data. `src/storage.ts` owns browser storage access. `src/backup.ts` handles JSON backups.
- `src/App.tsx` connects the routes and saved state to the feature screens. Tests live next to the files they cover.

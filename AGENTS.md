# Working on Leitner Box

Read PRD.md and the relevant assignment section before changing anything. Work on one feature at a time. If a requirement is unclear, point it out before making a decision that could change stored data.

## Planned commands

Use React, strict TypeScript, Vite and pnpm. These are the intended commands once the project is set up. Check package.json before running them.

- `pnpm install` installs dependencies.
- `pnpm dev` starts the development server.
- `pnpm typecheck` checks types.
- `pnpm lint` checks code style and common mistakes.
- `pnpm test` runs the tests.
- `pnpm build` creates the production build.

## Keep the code simple

- Leave the core types and changes to these two documents to me. Flag issues for review.
- Keep scheduling and session transitions in pure functions. Pass in the current time so tests can use a fixed clock.
- Keep form and session state close to the components that use it. Derive counts and filtered lists from the original cards.
- Keep LocalStorage access in one place. Read external data as unknown and validate it before use. Avoid any, unchecked type assertions and compiler suppression.
- Use ordinary forms and CSS where possible. Share colors, spacing and font sizes through CSS variables. Explain the purpose of each new dependency for the report.

## Mistakes to check for

- Calculate intervals from the destination box. A correct answer in box 5 does not count as a box change.
- Never save an empty initial state over existing data during startup. Reject a bad import before changing memory or storage.
- Use a deadline for timed cards. Clean up timers and listeners on card changes and unmount. A timeout and a click must never grade the same card twice.
- Preserve unaffected cloze cards when editing. Test inserting a blank before two existing blanks, including repeated answers.
- Keep Undo history temporary. Persist the restored progress after Undo. A quiz must never update a review date.

## Before finishing a change

Run relevant tests, typecheck, lint and build. Inspect the diff. Report what passed, what failed and what still needs a browser check. Do not weaken expected results to make tests pass.

Keep commits focused and describe the actual change. Track source, shared configuration, package.json and the lockfile. Ignore node_modules/, dist/, logs and local settings such as .env.local. Never rewrite history to change the order of work.

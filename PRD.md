# Leitner Box

I want to open the app, see which decks need attention and start reviewing without setting up an account. Everything stays in the current browser.

## What counts as done

- **Decks and cards.** I can create, view, rename and delete decks and see total and due counts for each. Reject blank or duplicate names. Confirm deletion and remove the deck's cards and unfinished session with it. I can add, edit and delete cards. Both sides need text. Editing a card keeps its progress.
- **Scheduling.** New cards start in box 1 and are due immediately. A correct answer moves a card up one box, capped at 5. A wrong answer sends it to box 1. Schedule from the answer time using the new box's interval of 1, 2, 4, 8 or 16 days. Settings can switch future calculations to minutes for testing.
- **Study.** Start with one deck's due cards, oldest first, including cards due exactly now. If none are due, show the next review time when available. Show the question before revealing the answer. Only then allow a grade. Show progress and correct and wrong counts. Save each grade once and advance. Keep only one unfinished session and resume on the same card after reload. Ending early leaves unanswered cards alone.
- **Timed study.** Allow 15 seconds per card from question display through grading. Warn in the last five seconds. Revealing the answer or switching tabs never resets the clock. Expiry counts as one wrong answer, even if a click arrives at the same time. Reload gives the current card a fresh 15 seconds.
- **Results.** Show correct and wrong counts, success rate over answered cards, duration, actual box changes and timed-out cards in timed mode. Handle an early exit with zero answers.
- **All cards.** Search questions and answers as I type, ignoring English letter case. Combine search with all, due or upcoming cards. Clearing both controls restores the full list.
- **Storage and backup.** Save decks, cards, schedules, settings and unfinished study automatically in LocalStorage. Reopening restores them. Bad stored data must not crash the app. Export decks and cards as JSON. Validate the entire import before replacing anything and ask before replacement. Invalid files leave current data untouched.
- **Cloze cards.** Each [[blank]] creates a separate card hiding only that occurrence. Adding or removing a blank must preserve the IDs, boxes and review times of unaffected cards. Reject missing, empty or unclosed blanks.
- **Interface.** Make decks, cards, study, all cards and settings easy to reach on mobile and desktop. Keep the study card in focus. Show useful empty, loading and error states. Respect reduced motion.

## Bonus features

- In normal study, Undo restores the card and session statistics. Redo reapplies the same result. A new answer clears Redo. Clear history on reload or session end and disable it in timed mode.
- A written quiz shows the question first, trims both answers before comparison and shows the correct answer after submission. Finish with totals and each missed question alongside both answers. Leave review schedules and unfinished study untouched.

## Out of scope

Accounts, a backend, cloud sync and sharing decks online. JSON files are enough for moving data between browsers.

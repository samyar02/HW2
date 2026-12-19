import type { Flashcard } from '../types';

export function parseCloze(source: string) {
  const parts: { text: string; blank: boolean }[] = [];
  let start = 0;
  let inside = false;
  let found = false;
  for (const delimiter of source.matchAll(/\[\[|\]\]/g)) {
    const opening = delimiter[0] === '[[';
    if (opening === inside) {
      return inside ? 'جای خالی تودرتو مجاز نیست.' : 'نشانهٔ پایان جای خالی بدون آغاز است.';
    }
    const text = source.slice(start, delimiter.index);
    if (inside && !text.trim()) return 'پاسخ جای خالی را وارد کنید.';
    parts.push({ text, blank: inside });
    found ||= inside;
    inside = opening;
    start = delimiter.index + 2;
  }
  if (inside) return 'نشانهٔ پایان جای خالی را وارد کنید.';
  if (!found) return 'دست‌کم یک جای خالی وارد کنید.';
  parts.push({ text: source.slice(start), blank: false });
  return parts;
}

// The editor carries IDs with their occurrences. It supplies a fresh ID for
// an insertion or a changed answer, even when another occurrence has that answer.
export function reconcileCloze(
  source: string,
  occurrenceIds: readonly string[],
  previous: readonly Flashcard[],
  deckId: string,
  now: number,
) {
  const parts = parseCloze(source);
  if (typeof parts === 'string') return parts;
  const blanks = parts.filter((part) => part.blank);
  const ids = new Set(occurrenceIds);
  if (blanks.length !== occurrenceIds.length || ids.size !== occurrenceIds.length
    || occurrenceIds.some((id) => !id.trim() || id !== id.trim())) {
    return 'شناسه‌های جای خالی معتبر نیستند.';
  }
  const existing = new Map(previous.map((card) => [card.id, card]));
  const cards: Flashcard[] = [];
  let occurrence = 0;
  for (const part of parts) {
    if (!part.blank) continue;
    const id = occurrenceIds[occurrence++];
    if (id === undefined) return 'شناسهٔ جای خالی موجود نیست.';
    const old = existing.get(id);
    const answer = part.text.trim();
    if (old && (old.answer !== answer || old.deckId !== deckId)) {
      return 'برای پاسخ تغییریافته باید شناسهٔ تازه تعیین شود.';
    }
    const question = parts.map((item) => item === part ? '[…]' : item.text).join('');
    cards.push(old ? { ...old, question } : { id, deckId, question, answer, box: 1, nextReviewAt: now });
  }
  return { cards, removedIds: previous.filter((card) => !ids.has(card.id)).map((card) => card.id) };
}

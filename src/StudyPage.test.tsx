// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { emptySnapshot } from './snapshot';
import type { Snapshot } from './snapshot';
import { loadStorage, STORAGE_KEY } from './storage';

const now = 1_700_000_000_000;
const fixture: Snapshot = {
  ...emptySnapshot(),
  settings: { intervalUnit: 'minutes' },
  decks: [{ id: 'a', name: 'Algebra' }, { id: 'b', name: 'Biology' }, { id: 'c', name: 'Empty' }],
  cards: [
    { id: 'second', deckId: 'a', question: 'Second question', answer: 'Second answer', box: 2, nextReviewAt: now },
    { id: 'first', deckId: 'a', question: 'First question', answer: 'First answer', box: 1, nextReviewAt: now - 1 },
    { id: 'future', deckId: 'b', question: 'Future question', answer: 'Future answer', box: 1, nextReviewAt: now + 1000 },
  ],
};

function openStudy() {
  window.history.replaceState(null, '', '/#/study');
  return render(<App />);
}

function begin() {
  fireEvent.change(screen.getByLabelText('دستهٔ مطالعه'), { target: { value: 'a' } });
  fireEvent.click(screen.getByRole('button', { name: 'شروع مطالعه' }));
}

function seed() {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fixture));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
  localStorage.removeItem(STORAGE_KEY);
});

test('shows separate empty and upcoming states and never saves an empty session', () => {
  seed();
  openStudy();
  fireEvent.change(screen.getByLabelText('دستهٔ مطالعه'), { target: { value: 'c' } });
  expect(screen.getByText('این دسته کارتی ندارد.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('دستهٔ مطالعه'), { target: { value: 'b' } });
  expect(screen.getByText(/هنوز کارتی آمادهٔ مرور نیست/)).toBeTruthy();
  expect(screen.getByText(new Date(now + 1000).toLocaleString('fa-IR')).getAttribute('datetime'))
    .toBe(new Date(now + 1000).toISOString());
  fireEvent.click(screen.getByRole('button', { name: 'شروع مطالعه' }));
  expect(loadStorage()).toMatchObject({ kind: 'ready', snapshot: fixture });
});

test('restores both reveal states, saves each grade and cannot grade twice with the old button', () => {
  seed();
  const firstMount = openStudy();
  begin();
  expect(screen.getByRole('heading', { name: 'First question' })).toBeTruthy();
  firstMount.unmount();

  const hiddenMount = openStudy();
  expect(screen.getByRole('heading', { name: 'First question' })).toBeTruthy();
  expect(screen.queryByText('First answer')).toBeNull();
  expect(screen.queryByRole('button', { name: 'بلد بودم' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  hiddenMount.unmount();

  const revealedMount = openStudy();
  expect(screen.getByText('First answer')).toBeTruthy();
  const grade = screen.getByRole('button', { name: 'بلد بودم' });
  fireEvent.click(grade);
  fireEvent.click(grade);
  expect(screen.getByRole('heading', { name: 'Second question' })).toBeTruthy();
  expect(loadStorage()).toMatchObject({
    kind: 'ready',
    snapshot: {
      cards: [fixture.cards[0], { ...fixture.cards[1], box: 2, nextReviewAt: now + 120_000 }, fixture.cards[2]],
      unfinishedSession: { currentIndex: 1, isAnswerVisible: false, correctCount: 1, incorrectCount: 0 },
    },
  });
  revealedMount.unmount();

  const lastMount = openStudy();
  expect(screen.getByRole('heading', { name: 'Second question' })).toBeTruthy();
  expect(screen.getByText('1 پاسخ از 2 کارت')).toBeTruthy();
  expect(screen.getByText('1 درست · 0 نادرست')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'شروع مطالعه' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  fireEvent.click(screen.getByRole('button', { name: 'بلد نبودم' }));
  expect(screen.getByRole('heading', { name: 'مطالعه کامل شد' })).toBeTruthy();
  expect(screen.getByText('1 درست · 1 نادرست')).toBeTruthy();
  expect(screen.getByText('50%')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'بازگشت به دسته' }).getAttribute('href')).toBe('#/cards?deck=a');
  expect(screen.getByRole('link', { name: 'بازگشت به دسته‌ها' }).getAttribute('href')).toBe('#/decks');
  expect(loadStorage()).toMatchObject({
    kind: 'ready',
    snapshot: {
      cards: [{ ...fixture.cards[0], box: 1, nextReviewAt: now + 60_000 }, expect.anything(), fixture.cards[2]],
      unfinishedSession: null,
    },
  });
  lastMount.unmount();
  openStudy();
  expect(screen.getByRole('heading', { name: 'مطالعه کامل شد' })).toBeTruthy();
  expect(screen.getByText('50%')).toBeTruthy();
});

test('cancels a failed grade without advancing and ending early keeps the saved and unanswered schedules', () => {
  seed();
  openStudy();
  begin();
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  const before = localStorage.getItem(STORAGE_KEY);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Full', 'QuotaExceededError');
  });
  fireEvent.click(screen.getByRole('button', { name: 'بلد بودم' }));
  expect(screen.getByRole('alert').textContent).toMatch(/ذخیره ممکن نبود/);
  expect(screen.getByRole('heading', { name: 'First question' })).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(before);

  fireEvent.click(screen.getByRole('button', { name: 'بلد بودم' }));
  fireEvent.click(screen.getByRole('button', { name: 'پایان مطالعه' }));
  expect(screen.getByRole('heading', { name: 'مطالعه زودتر پایان یافت' })).toBeTruthy();
  expect(screen.getByText('1 پاسخ از 2 کارت')).toBeTruthy();
  expect(loadStorage()).toMatchObject({
    kind: 'ready',
    snapshot: {
      cards: [fixture.cards[0], { ...fixture.cards[1], box: 2, nextReviewAt: now + 120_000 }, fixture.cards[2]],
      unfinishedSession: null,
    },
  });
});
test('undo and redo persist exact schedules, branch on a new grade, and lose history on reload', () => {
  seed();
  const mount = openStudy();
  begin();
  const undo = screen.getByRole<HTMLButtonElement>('button', { name: 'واگرد پاسخ' });
  const redo = screen.getByRole<HTMLButtonElement>('button', { name: 'انجام دوباره' });
  expect(undo.disabled).toBe(true);
  expect(redo.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'نمایش پاسخ' }));
  const original = loadStorage();
  fireEvent.click(screen.getByRole('button', { name: 'بلد بودم' }));
  const graded = loadStorage();
  fireEvent.click(undo);
  fireEvent.click(undo);
  expect(loadStorage()).toEqual(original);
  expect(undo.disabled).toBe(true);
  expect(screen.getByText('First answer')).toBeTruthy();
  vi.spyOn(Date, 'now').mockReturnValue(now + 500);
  fireEvent.click(redo);
  expect(loadStorage()).toEqual(graded);
  fireEvent.click(undo);
  expect(loadStorage()).toEqual(original);
  fireEvent.click(screen.getByRole('button', { name: 'بلد نبودم' }));
  expect(redo.disabled).toBe(true);
  expect(loadStorage()).toMatchObject({
    snapshot: { cards: [fixture.cards[0], { id: 'first', box: 1, nextReviewAt: now + 60_500 }, fixture.cards[2]],
      unfinishedSession: { correctCount: 0, incorrectCount: 1, changedBoxCount: 0 } },
  });
  fireEvent.click(undo);
  const restored = loadStorage();
  mount.unmount();
  openStudy();
  expect(loadStorage()).toEqual(restored);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'واگرد پاسخ' }).disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'انجام دوباره' }).disabled).toBe(true);
});

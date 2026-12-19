import { expect, test } from 'vitest';
import { resolvePage } from './navigation';

test.each([
  ['#/decks', 'دسته‌ها'],
  ['#/cards', 'کارت‌های دسته'],
  ['#/study', 'مطالعه'],
  ['#/quiz', 'تمرین نوشتاری'],
  ['#/all-cards', 'همهٔ کارت‌ها'],
  ['#/settings', 'تنظیمات'],
  ['', 'دسته‌ها'],
  ['#/unknown', 'دسته‌ها'],
])('resolves %j to %s', (hash, title) => {
  expect(resolvePage(hash).title).toBe(title);
});

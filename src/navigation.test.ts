import { expect, test } from 'vitest';
import { resolvePage } from './navigation';

test.each([
  ['#/decks', 'Decks'],
  ['#/cards', 'Deck cards'],
  ['#/study', 'Study'],
  ['#/all-cards', 'All cards'],
  ['#/settings', 'Settings'],
  ['', 'Decks'],
  ['#/unknown', 'Decks'],
])('resolves %j to %s', (hash, title) => {
  expect(resolvePage(hash).title).toBe(title);
});

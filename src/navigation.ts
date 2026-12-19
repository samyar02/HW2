const decksPage = { hash: '#/decks', title: 'Decks' };

export const pages = [
  decksPage,
  { hash: '#/cards', title: 'Deck cards' },
  { hash: '#/study', title: 'Study' },
  { hash: '#/all-cards', title: 'All cards' },
  { hash: '#/settings', title: 'Settings' },
];

export function resolvePage(hash: string) {
  return pages.find((page) => page.hash === hash) ?? decksPage;
}

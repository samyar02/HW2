const decksPage = { hash: '#/decks', title: 'دسته‌ها' };

export const pages = [
  decksPage,
  { hash: '#/cards', title: 'کارت‌های دسته' },
  { hash: '#/study', title: 'مطالعه' },
  { hash: '#/quiz', title: 'تمرین نوشتاری' },
  { hash: '#/all-cards', title: 'همهٔ کارت‌ها' },
  { hash: '#/settings', title: 'تنظیمات' },
];

export function resolvePage(hash: string) {
  return pages.find((page) => page.hash === hash.split('?')[0]) ?? decksPage;
}

export function deckCardsHref(deckId: string) {
  return `#/cards?${new URLSearchParams({ deck: deckId })}`;
}

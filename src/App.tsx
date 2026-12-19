import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AllCardsPage } from './AllCardsPage';
import { BackupPanel } from './BackupPanel';
import { CardsPage, DecksPage } from './CollectionPages';
import { QuizPage } from './QuizPage';
import { SettingsPage } from './SettingsPage';
import { StorageRecovery } from './StorageRecovery';
import { StudyPage } from './StudyPage';
import type { Collection } from './collection';
import { deckCardsHref, pages, resolvePage } from './navigation';
import type { Snapshot } from './snapshot';
import { loadStorage, saveStorage } from './storage';

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readHash() {
  return window.location.hash;
}

export function App() {
  const hash = useSyncExternalStore(subscribeToHash, readHash);
  const activePage = resolvePage(hash);
  const [loaded, setLoaded] = useState(() => loadStorage());
  const collection = loaded.kind === 'unavailable' ? undefined : loaded.snapshot;
  const selectedDeckId = new URLSearchParams(hash.split('?')[1]).get('deck');
  const selectedDeck = collection?.decks.find((deck) => deck.id === selectedDeckId);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousHash = useRef(hash);

  useEffect(() => {
    if (previousHash.current !== hash) {
      heading.current?.focus();
      previousHash.current = hash;
    }
  }, [hash]);

  function commit(result: Collection | string) {
    if (typeof result === 'string') return result;
    if (loaded.kind !== 'ready') return 'Restore storage access before editing.';
    return persist({ ...loaded.snapshot, ...result }, loaded.raw);
  }

  function persist(snapshot: Snapshot, raw: string | null) {
    const saved = saveStorage(snapshot, raw);
    if (typeof saved === 'string') return saved;
    setLoaded(saved);
  }

  function recover() {
    if (loaded.kind !== 'recovery') return;
    return persist(loaded.snapshot, loaded.raw);
  }

  let content;
  const canView = loaded.kind === 'ready' || (loaded.kind === 'recovery' && loaded.hasCollection);
  if (collection && canView && activePage.hash === '#/decks') {
    content = <DecksPage collection={collection} commit={commit} readOnly={loaded.kind !== 'ready'} />;
  }
  if (collection && canView && activePage.hash === '#/all-cards') {
    content = <AllCardsPage cards={collection.cards} decks={collection.decks} />;
  }
  const onQuizPage = activePage.hash === '#/quiz';
  if (collection && canView && onQuizPage) {
    content = <QuizPage decks={collection.decks} cards={collection.cards} />;
  }
  if (collection && canView && activePage.hash === '#/cards') {
    content = selectedDeck ? (
      <CardsPage key={selectedDeck.id} collection={collection}
        deck={selectedDeck} commit={commit} readOnly={loaded.kind !== 'ready'} />
    ) : (
      <>
        {selectedDeckId && <p role="status">این دسته در دسترس نیست.</p>}
        {collection.decks.length ? (
          <ul>
            {collection.decks.map((deck) => (
              <li key={deck.id}><a href={deckCardsHref(deck.id)}>{deck.name}</a></li>
            ))}
          </ul>
        ) : <p><a href="#/decks">مشاهدهٔ دسته‌ها</a></p>}
      </>
    );
  }
  if (loaded.kind === 'ready' && activePage.hash === '#/settings') {
    content = (
      <>
        <SettingsPage unit={loaded.snapshot.settings.intervalUnit} onChange={(intervalUnit) => (
          persist({ ...loaded.snapshot, settings: { ...loaded.snapshot.settings, intervalUnit } }, loaded.raw)
        )} />
        <BackupPanel collection={loaded.snapshot} replace={(backup) => persist({
          ...loaded.snapshot, ...backup, clozeSources: backup.clozeSources, unfinishedSession: null, lastStudyResult: null,
        }, loaded.raw)} />
      </>
    );
  }
  const onStudyPage = activePage.hash === '#/study';

  return (
    <>
      <header className="app-header">
        <div className="app-header-content">
          <span className="app-name">جعبهٔ لایتنر</span>
          <nav className="app-nav" aria-label="ناوبری اصلی">
            {pages.map((page) => (
              <a
                key={page.hash}
                href={page.hash}
                aria-current={page === activePage ? 'page' : undefined}
              >
                {page.title}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="page">
        <h1 ref={heading} tabIndex={-1}>{activePage.title}</h1>
        {loaded.kind !== 'ready' && (
          <StorageRecovery message={loaded.message}
            raw={loaded.kind === 'recovery' ? loaded.raw : undefined}
            hasCollection={loaded.kind === 'recovery' && loaded.hasCollection}
            onRecover={recover}
            onRetry={() => setLoaded(loadStorage())} />
        )}
        {content}
        {loaded.kind === 'ready' && (onStudyPage || loaded.snapshot.unfinishedSession) && (
          <div hidden={!onStudyPage}>
            <StudyPage snapshot={loaded.snapshot} visible={onStudyPage} practicing={onQuizPage}
              persist={(snapshot) => persist(snapshot, loaded.raw)} />
          </div>
        )}
      </main>
    </>
  );
}

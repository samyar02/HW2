import { useEffect, useRef, useSyncExternalStore } from 'react';
import { pages, resolvePage } from './navigation';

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
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPage = useRef(activePage);

  useEffect(() => {
    if (previousPage.current !== activePage) {
      heading.current?.focus();
      previousPage.current = activePage;
    }
  }, [activePage]);

  return (
    <>
      <header className="app-header">
        <div className="app-header-content">
          <span className="app-name">Leitner Box</span>
          <nav className="app-nav" aria-label="Main">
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
        <p className="placeholder">This screen is a placeholder for a later phase.</p>
      </main>
    </>
  );
}

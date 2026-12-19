// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { App } from './App';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

test('opens a direct link and marks exactly one navigation item as current', () => {
  window.history.replaceState(null, '', '/#/study');
  render(<App />);

  expect(screen.getByRole('heading', { name: 'Study', level: 1 })).toBeTruthy();
  const currentLink = screen.getByRole('link', { current: 'page' });
  expect(currentLink.textContent).toBe('Study');
});

test('follows navigation and returns to the previous screen through browser history', async () => {
  render(<App />);

  screen.getByRole('link', { name: 'Settings' }).click();
  const settings = await screen.findByRole('heading', { name: 'Settings', level: 1 });
  expect(window.location.hash).toBe('#/settings');
  expect(document.activeElement).toBe(settings);

  window.history.back();
  await screen.findByRole('heading', { name: 'Decks', level: 1 });
  expect(screen.getByRole('link', { name: 'Decks', current: 'page' })).toBeTruthy();
});

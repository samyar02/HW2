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

  expect(screen.getByRole('heading', { name: 'مطالعه', level: 1 })).toBeTruthy();
  const currentLink = screen.getByRole('link', { current: 'page' });
  expect(currentLink.textContent).toBe('مطالعه');
});

test('follows navigation and returns to the previous screen through browser history', async () => {
  render(<App />);

  screen.getByRole('link', { name: 'تنظیمات' }).click();
  const settings = await screen.findByRole('heading', { name: 'تنظیمات', level: 1 });
  expect(window.location.hash).toBe('#/settings');
  expect(document.activeElement).toBe(settings);

  window.history.back();
  await screen.findByRole('heading', { name: 'دسته‌ها', level: 1 });
  expect(screen.getByRole('link', { name: 'دسته‌ها', current: 'page' })).toBeTruthy();
});

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { emptySnapshot } from './snapshot';
import { STORAGE_KEY } from './storage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(STORAGE_KEY);
});

test('saves once per submission in StrictMode and restores after mounting afresh', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const { unmount } = render(<StrictMode><App /></StrictMode>);
  expect(write).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('نام دسته'), { target: { value: 'History' } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت دسته' }));
  expect(write).toHaveBeenCalledExactlyOnceWith(STORAGE_KEY, expect.any(String));
  const raw = localStorage.getItem(STORAGE_KEY);
  unmount();
  render(<StrictMode><App /></StrictMode>);
  expect(screen.getByRole('link', { name: 'History' })).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  expect(write).toHaveBeenCalledOnce();
});

test('opens malformed data without writing, leaves it on cancel, and replaces it on confirmation', () => {
  const raw = '{broken';
  localStorage.setItem(STORAGE_KEY, raw);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  render(<StrictMode><App /></StrictMode>);

  expect(screen.getByRole('status').textContent).toBe('دادهٔ ذخیره‌شده JSON معتبر نیست.');
  expect(screen.queryByRole('button', { name: 'ساخت دسته' })).toBeNull();
  expect(screen.getByRole('button', { name: 'دریافت دادهٔ اصلی' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'شروع با مجموعهٔ خالی' }));
  fireEvent.click(screen.getByRole('button', { name: 'لغو بازیابی' }));
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  expect(write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'شروع با مجموعهٔ خالی' }));
  fireEvent.click(screen.getByRole('button', { name: 'تأیید بازیابی' }));
  expect(screen.getByRole('button', { name: 'ساخت دسته' })).toBeTruthy();
  expect(write).toHaveBeenCalledOnce();
});

test('shows valid decks read-only while repairing an invalid session', () => {
  const raw = JSON.stringify({
    ...emptySnapshot(), decks: [{ id: 'a', name: 'History' }], unfinishedSession: {},
  });
  localStorage.setItem(STORAGE_KEY, raw);
  render(<App />);
  expect(screen.getByRole('link', { name: 'History' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'حذف دسته' })).toBeNull();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  fireEvent.click(screen.getByRole('button', { name: 'بازیابی داده‌ها' }));
  fireEvent.click(screen.getByRole('button', { name: 'تأیید بازیابی' }));
  expect(screen.getByRole('link', { name: 'History' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'حذف دسته' })).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toContain('"unfinishedSession":null');
});

test('keeps form drafts and confirmed deletions pending when their writes fail', () => {
  render(<App />);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const deny = () => { throw new DOMException('Full', 'QuotaExceededError'); };

  write.mockImplementationOnce(deny);
  fireEvent.change(screen.getByLabelText('نام دسته'), { target: { value: 'History' } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت دسته' }));
  expect(screen.getByRole('alert').textContent).toMatch(/ذخیره ممکن نبود/);
  expect(screen.queryByRole('link', { name: 'History' })).toBeNull();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'ساخت دسته' }));
  expect(screen.getByRole('link', { name: 'History' })).toBeTruthy();
  const saved = localStorage.getItem(STORAGE_KEY);

  write.mockImplementationOnce(deny);
  fireEvent.click(screen.getByRole('button', { name: 'حذف دسته' }));
  fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف' }));
  expect(screen.getByRole('link', { name: 'History' })).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toMatch(/ذخیره ممکن نبود/);
  expect(localStorage.getItem(STORAGE_KEY)).toBe(saved);
  fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف' }));
  expect(screen.queryByRole('link', { name: 'History' })).toBeNull();
});

test('allows retry after denied startup access', () => {
  const read = vi.spyOn(Storage.prototype, 'getItem');
  read.mockImplementationOnce(() => { throw new DOMException('Denied', 'SecurityError'); });
  render(<App />);
  expect(screen.getByRole('heading', { name: 'دسترسی به حافظهٔ مرورگر ممکن نیست' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'ساخت دسته' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }));
  expect(screen.getByRole('button', { name: 'ساخت دسته' })).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});

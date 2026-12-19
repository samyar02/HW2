// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { App } from './App';
import { STORAGE_KEY } from './storage';

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(STORAGE_KEY);
  window.history.replaceState(null, '', '/');
});

function createDeck(name: string) {
  fireEvent.change(screen.getByLabelText('نام دسته'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت دسته' }));
}

test('validates deck names, supports canceling edits and deletion, then deletes on confirmation', () => {
  render(<App />);
  expect(screen.getByText('هنوز دسته‌ای ندارید. برای افزودن کارت، یک دسته بسازید.')).toBeTruthy();
  createDeck('   ');
  expect(screen.getByRole('alert').textContent).toBe('نام دسته را وارد کنید.');
  createDeck(' Biology ');
  createDeck('BIOLOGY');
  expect(screen.getByRole('alert').textContent).toBe('دسته‌ای با این نام وجود دارد.');

  const row = within(screen.getByRole('listitem'));
  fireEvent.click(row.getByRole('button', { name: 'ویرایش دسته' }));
  fireEvent.change(row.getByLabelText('نام دسته'), { target: { value: 'Draft' } });
  fireEvent.click(row.getByRole('button', { name: 'لغو ویرایش' }));
  expect(row.getByRole('link', { name: 'Biology' })).toBeTruthy();
  fireEvent.click(row.getByRole('button', { name: 'ویرایش دسته' }));
  fireEvent.change(row.getByLabelText('نام دسته'), { target: { value: 'Ecology' } });
  fireEvent.click(row.getByRole('button', { name: 'ذخیرهٔ دسته' }));
  expect(row.getByRole('link', { name: 'Ecology' })).toBeTruthy();

  const trigger = row.getByRole('button', { name: 'حذف دسته' });
  fireEvent.click(trigger);
  fireEvent.click(row.getByRole('button', { name: 'لغو حذف' }));
  expect(document.activeElement).toBe(trigger);
  expect(row.getByRole('link', { name: 'Ecology' })).toBeTruthy();
  fireEvent.click(trigger);
  fireEvent.click(row.getByRole('button', { name: 'تأیید حذف' }));
  expect(screen.getByText('هنوز دسته‌ای ندارید. برای افزودن کارت، یک دسته بسازید.')).toBeTruthy();
});

test('creates and edits a card within a deck and updates the derived counts after deletion', async () => {
  render(<App />);
  createDeck('Biology');
  screen.getByRole('link', { name: 'Biology' }).click();
  await screen.findByText('این دسته هنوز کارتی ندارد.');

  fireEvent.change(screen.getByLabelText('پرسش'), { target: { value: 'Which kingdom?' } });
  fireEvent.change(screen.getByLabelText('پاسخ'), { target: { value: '   ' } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت کارت' }));
  expect(screen.getByRole('alert').textContent).toBe('پاسخ را وارد کنید.');
  fireEvent.change(screen.getByLabelText('پاسخ'), { target: { value: 'Fungi' } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت کارت' }));
  expect(screen.getByText('Fungi')).toBeTruthy();

  const row = within(screen.getByRole('listitem'));
  fireEvent.click(row.getByRole('button', { name: 'ویرایش کارت' }));
  fireEvent.change(row.getByLabelText('پاسخ'), { target: { value: 'Fungi kingdom' } });
  fireEvent.click(row.getByRole('button', { name: 'ذخیرهٔ کارت' }));
  expect(row.getByText('Fungi kingdom')).toBeTruthy();

  screen.getByRole('link', { name: 'دسته‌ها' }).click();
  await screen.findByText('1 کارت · 1 آمادهٔ مرور');
  screen.getByRole('link', { name: 'Biology' }).click();
  await screen.findByText('Fungi kingdom');
  fireEvent.click(screen.getByRole('button', { name: 'حذف کارت' }));
  fireEvent.click(screen.getByRole('button', { name: 'لغو حذف' }));
  expect(screen.getByText('Fungi kingdom')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'حذف کارت' }));
  fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف' }));
  expect(screen.getByText('این دسته هنوز کارتی ندارد.')).toBeTruthy();
  screen.getByRole('link', { name: 'دسته‌ها' }).click();
  await screen.findByText('0 کارت · 0 آمادهٔ مرور');
});

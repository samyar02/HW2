import { emptySnapshot, validateSnapshot } from './snapshot';
import type { Snapshot } from './snapshot';

export const STORAGE_KEY = 'leitner-box';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type OpenStore = () => Store;

type Loaded =
  | { kind: 'ready'; snapshot: Snapshot; raw: string | null }
  | { kind: 'recovery'; snapshot: Snapshot; raw: string; message: string; hasCollection: boolean }
  | { kind: 'unavailable'; message: string };

const openBrowserStorage = () => window.localStorage;

function damaged(raw: string, message: string): Loaded {
  return { kind: 'recovery', snapshot: emptySnapshot(), raw, message, hasCollection: false };
}

export function loadStorage(open: OpenStore = openBrowserStorage): Loaded {
  let raw: string | null;
  try {
    raw = open().getItem(STORAGE_KEY);
  } catch {
    return { kind: 'unavailable', message: 'LocalStorage could not be read. Check browser access and try again.' };
  }

  if (raw === null) return { kind: 'ready', snapshot: emptySnapshot(), raw };
  if (!raw.trim()) return damaged(raw, 'The saved value is empty.');

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return damaged(raw, 'The saved data is not valid JSON.');
  }

  const result = validateSnapshot(value);
  if (typeof result === 'string') return damaged(raw, result);
  const { snapshot, issues } = result;
  if (issues.length) return { kind: 'recovery', snapshot, raw, message: issues.join(' '), hasCollection: true };
  return { kind: 'ready', snapshot, raw };
}

export function saveStorage(snapshot: Snapshot, expectedRaw: string | null, open: OpenStore = openBrowserStorage) {
  const validated = validateSnapshot(snapshot);
  if (typeof validated === 'string' || validated.issues.length) {
    return 'This change could not be saved because its data is invalid.';
  }
  try {
    const store = open();
    if (store.getItem(STORAGE_KEY) !== expectedRaw) {
      return 'Saved data changed since it was loaded. Reload before trying again.';
    }
    const raw = JSON.stringify(validated.snapshot);
    store.setItem(STORAGE_KEY, raw);
    return { kind: 'ready', raw, snapshot: validated.snapshot } satisfies Loaded;
  } catch {
    return 'The change could not be saved. Check browser storage access or available space, then try again.';
  }
}
